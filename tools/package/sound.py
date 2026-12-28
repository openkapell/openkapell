"""새 곡(new.py)과 크기 고치기(level.py)가 함께 쓰는 소리 도구. 필요한 것: ffmpeg, fluidsynth, numpy, mido
악기마다 따로 연주해 numpy 로 더한다. 그래서 완성본, '이 악기만 크게', 함께 듣기의 크기 표가 셈으로 맞아떨어진다."""
import os, re, subprocess, sys, tempfile
import numpy as np
SR = 44100; BIN = {**os.environ, 'PATH': '/opt/homebrew/bin:/usr/local/bin:' + os.environ.get('PATH', '/usr/bin:/bin')}
UNDER = .2            # '이 악기만 크게' 파일에 까는 완성본의 크기(-14dB). public/ensemble.js 가 이만큼 빼고 듣는다
DELAY = 1105          # mp3 로 구우면 앞에 붙는 표본 수. 이름표(Xing)가 없는 파일을 풀면 그대로 남아 있다


def run(cmd, data=None):
    r = subprocess.run(cmd, env=BIN, input=data, capture_output=True)
    if r.returncode: raise SystemExit(f'✗ {os.path.basename(cmd[0])} 가 멈췄습니다: {r.stderr.decode("utf8", "replace")[-400:].strip()}')
    return r


def decode(f):
    """소리 파일 -> (표본 수, 2) 꼴의 실수. 우리 mp3 는 앞에 붙은 빈 표본을 떼어 낸다"""
    x = np.frombuffer(run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']).stdout, np.float32).reshape(-1, 2)
    if f.endswith('.mp3'):
        with open(f, 'rb') as g: head = g.read(8192)
        if b'Xing' not in head and b'Info' not in head: x = x[DELAY:]
    return x


LAME = {'96k': .95, '112k': .95, '128k': .95, '160k': .95, '192k': .97}     # mp3 를 굽는 LAME 은 비트율이 낮으면 소리를 이만큼 줄인다(재어 본 값). 굽기 전에 그만큼 올려 둔다


def encode(x, f, rate):
    """mp3(비트율이 늘 같고 꼬리표가 없는 것) 또는 m4a. 옆에 다 구운 뒤에 바꿔 끼운다. 하드링크로 이어진 다른 파일은 그대로 남는다"""
    os.makedirs(os.path.dirname(f), exist_ok=True); t = f'{f}.part'; x = x / np.float32(LAME.get(rate, 1.) if f.endswith('.mp3') else 1.)
    how = ['-c:a', 'libmp3lame', '-b:a', rate, '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3'] if f.endswith('.mp3') else ['-c:a', 'aac', '-b:a', rate, '-movflags', '+faststart', '-f', 'mp4']
    run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-map_metadata', '-1', *how, t], x.astype(np.float32).tobytes()); os.replace(t, f)


def loud(x):
    """전체 크기(LUFS)"""
    e = run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], x.astype(np.float32).tobytes()).stderr.decode('utf8', 'replace')
    v = re.findall(r'I:\s+(-?[\d.]+) LUFS', e); return float(v[-1]) if v else -70.


def limit(x, top=.86):
    """순간적으로 넘치는 곳만 부드럽게 누른다"""
    n = SR // 200; k = -(-len(x) // n); p = np.array([np.abs(x[i * n:(i + 1) * n]).max(initial=0) for i in range(k)]); g = np.minimum(1, top / np.maximum(p, 1e-9))
    if g.min() >= 1: return x
    pad = np.pad(g, 6, mode='edge'); low = np.min(np.lib.stride_tricks.sliding_window_view(pad, 13), axis=1); s = np.convolve(np.pad(low, 3, mode='edge'), np.ones(7) / 7, 'valid')
    return x * np.interp(np.arange(len(x)), (np.arange(k) + .5) * n, np.minimum(s, 1)).astype(np.float32)[:, None]


def synth(mid, sf2, gain=.5):
    """MIDI 하나를 소리로. 홀의 울림은 fluidsynth 의 것"""
    with tempfile.TemporaryDirectory() as d:
        f = f'{d}/a.raw'; run(['fluidsynth', '-ni', '-g', str(gain), '-r', str(SR), '-O', 'float', '-T', 'raw', '-o', 'synth.polyphony=512', '-o', 'synth.reverb.active=1', '-o', 'synth.reverb.room-size=0.62', '-o', 'synth.reverb.damp=0.42', '-o', 'synth.reverb.width=0.90', '-o', 'synth.reverb.level=0.26', '-o', 'synth.chorus.active=0', '-F', f, sf2, mid])
        return np.fromfile(f, np.float32).reshape(-1, 2)


def levels(stems):
    """{악기: 소리} -> {악기: dB}. 울리는 동안의 크기를 가장 큰 악기와 견준다. 소리를 듣지 못하는 AI 가 가락이 묻히는지 본다"""
    v = {i: float(10 * np.log10((x[on] ** 2).mean())) for i, x in stems.items() if (on := np.abs(x).max(axis=1) > 1e-3).any()}; top = max(v.values(), default=0); return {i: x - top for i, x in v.items()}


def mix(stems, lufs=-16.):
    """{악기: 소리} -> (완성본, {악기: 크게 듣기}, 크기 표). 악기가 하나면 크게 듣기는 만들지 않는다"""
    n = max(map(len, stems.values())); S = {k: np.pad(v, ((0, n - len(v)), (0, 0))) for k, v in stems.items()}; M = sum(S.values(), np.zeros((n, 2), np.float32)); I = loud(M)
    if I < -60: raise SystemExit('✗ 소리가 거의 나지 않습니다. 악보의 세기(velocity)와 악기 번호(program)를 확인하세요')
    g = 10 ** ((lufs - I) / 20); M = limit(M * g)
    if len(S) < 2: return M, {}, None
    solo, w = {}, {}
    for i, s in S.items():
        a = s * g; on = np.abs(a).max(axis=1) > 1e-3; r = np.sqrt((a[on] ** 2).mean()) if on.any() else 1.
        k = float(np.clip(.12 / r, 1, 8)); k = max(1., min(k, float((.9 - UNDER * np.abs(M).max()) / max(np.abs(a).max(), 1e-9)))); solo[i] = np.clip(UNDER * M + k * a, -.98, .98); w[i] = round(1 / k, 3)
    return M, solo, {'c': UNDER, 'w': w, 'r': 0.0}

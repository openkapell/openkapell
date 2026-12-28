#!/usr/bin/env python3
"""정오의 오케스트라 원샷 음향·파트 진단 도구 (100% 읽기 전용 · 쓰기 없음).

에이전트가 Bash 명령을 수십 번 쪼개거나 스펙트럼 PNG를 20~30장 열기 전에,
단 1회 호출로 품질 검사에 필요한 핵심 숫자를 한 화면에 요약해 의심 구간만 좁힌다.

사용법:
  .venv/bin/python tools/inspect-song.py <완성음원.mp3|wav|flac> [--midi scores/<곡>.mid] [--at 60,180] [--seg 20] [--blips] [--json]
  .venv/bin/python tools/inspect-song.py <파트별_WAV_또는_FLAC_폴더> [--blips] [--floor -68] [--json]

필요: ffmpeg, ffprobe, numpy, scipy, soundfile (.venv 권장). mido는 --midi 검사 시 선택 사용.
"""
import argparse
import glob
import json
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy import signal

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(TOOLS_DIR, '..'))
CONDUCT_DIR = os.path.join(TOOLS_DIR, 'conduct')
if CONDUCT_DIR not in sys.path:
    sys.path.insert(0, CONDUCT_DIR)

try:
    from blips import blips as detect_blips
except Exception:
    detect_blips = None

SR = 44100
K_WEIGHT = np.vstack([
    signal.tf2sos([1.53084123, -2.65097999, 1.16907559], [1, -1.66363794, 0.71259543]),
    signal.butter(2, 38, 'high', fs=SR, output='sos'),
])
BANDS = [
    ('Sub', 20, 60),
    ('Bass', 60, 200),
    ('LoMid', 200, 500),
    ('Mid', 500, 2000),
    ('HiMid', 2000, 6000),
    ('Air', 6000, 16000),
]
LOW_INSTRUMENT_RE = re.compile(
    r'(?:viola|vla|cello|vc\b|violoncello|contrabass|double.?bass|cb\b|bassoon|bn\b|cbn|contrabassoon|tuba|tu\b|bass.?trombone|tb.?b|timpani|timp|bass.?drum|bd\b|비올라|첼로|콘트라|더블베이스|바순|튜바|팀파니)',
    re.I,
)
FLUTE_RE = re.compile(r'(?:flute|fl\d|piccolo|pic\d|플루트|피콜로)', re.I)


def fmt_time(sec):
    sec = max(0.0, float(sec))
    m = int(sec // 60)
    s = sec - m * 60
    return f'{m}:{s:04.1f}'


def ffprobe_info(path):
    p = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'a:0',
         '-show_entries', 'stream=channels,sample_rate,codec_name:format=duration',
         '-of', 'json', path],
        capture_output=True, text=True, check=True,
    )
    d = json.loads(p.stdout)
    st = (d.get('streams') or [{}])[0]
    dur = float((d.get('format') or {}).get('duration') or 0.0)
    return {
        'duration': dur,
        'channels': int(st.get('channels') or 2),
        'sample_rate': int(st.get('sample_rate') or SR),
        'codec': st.get('codec_name') or '?',
    }


def ffmpeg_loudness(path):
    o = subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-i', path,
         '-af', 'aformat=sample_fmts=flt,ebur128=peak=true', '-f', 'null', '-'],
        capture_output=True, text=True,
    ).stderr
    pick = lambda pat: (re.findall(pat, o) or [None])[-1]
    vals = []
    for pat in (r'I:\s+(-?[\d.]+) LUFS', r'LRA:\s+([\d.]+) LU', r'Peak:\s+(-?[\d.]+|-inf) dBFS'):
        v = pick(pat)
        vals.append(None if v is None or 'inf' in v else float(v))
    return {'lufs': vals[0], 'lra': vals[1], 'true_peak': vals[2]}


def read_stereo_f32(path, start=None, dur=None, sr=SR):
    cmd = ['ffmpeg', '-v', 'error']
    if start is not None:
        cmd += ['-ss', f'{max(0.0, start):.3f}']
    if dur is not None:
        cmd += ['-t', f'{dur:.3f}']
    cmd += ['-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(sr), '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    n = len(raw) // 8 * 8
    return np.frombuffer(raw[:n], dtype='<f4').reshape(-1, 2)


def lufs_approx(x):
    if len(x) < 1024:
        return -99.0
    y = signal.sosfilt(K_WEIGHT, x, axis=0)
    return float(-0.691 + 10.0 * np.log10((y ** 2).sum(1).mean() + 1e-12))


def spectrum_metrics(mono, sr=SR):
    n = 16384
    if len(mono) < n:
        pad = np.zeros(n, dtype='f4')
        pad[:len(mono)] = mono
        frames = [pad]
    else:
        step = n // 2
        frames = [mono[i:i + n] for i in range(0, len(mono) - n + 1, step)]
    win = np.hanning(n).astype('f4')
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    power = np.mean([np.abs(np.fft.rfft(fr * win)) ** 2 for fr in frames], axis=0)

    def band_db(lo, hi):
        mask = (freqs >= lo) & (freqs < hi)
        return float(10.0 * np.log10(power[mask].sum() + 1e-20))

    total_db = band_db(20, min(16000, sr // 2 - 1))
    bands = {name: round(band_db(lo, hi) - total_db, 1) for name, lo, hi in BANDS}
    low_ratio = round(band_db(30, 120) - band_db(250, 4000), 1)
    harsh_ratio = round(band_db(2700, 9500) - band_db(250, 2000), 1)
    below_g3 = round(band_db(28, 196) - band_db(200, 4000), 1)
    return {
        'bands_rel_db': bands,
        'low_30_120_vs_250_4k': low_ratio,
        'harsh_2k7_9k5_vs_250_2k': harsh_ratio,
        'below_g3_vs_mid': below_g3,
    }


def scan_blips_array(mono, sr=SR, floor=-68.0):
    if detect_blips is None or len(mono) < 4096:
        return []
    out = []
    chunk = sr * 20
    for i in range(0, len(mono), chunk):
        seg = mono[i:i + chunk]
        if len(seg) > 4096 and float(np.abs(seg).max()) > 1e-5:
            out.extend(detect_blips(seg, i / sr, sr, floor=floor))
    return out


def midi_summary(midi_path):
    if not midi_path or not os.path.exists(midi_path):
        return None
    try:
        import mido
        m = mido.MidiFile(midi_path)
        notes = sum(1 for t in m.tracks for msg in t if msg.type == 'note_on' and msg.velocity > 0)
        return {'path': midi_path, 'duration': round(float(m.length), 2), 'notes': notes}
    except Exception as e:
        return {'path': midi_path, 'error': str(e)}


def guess_midi_path(audio_path):
    base = os.path.basename(audio_path)
    m = re.match(r'^synth-(.+?)(?:--[^.]+)?\.(?:mp3|wav|flac|m4a)$', base)
    if not m:
        return None
    cand = os.path.join(REPO_ROOT, 'scores', m.group(1) + '.mid')
    return cand if os.path.exists(cand) else None


def inspect_file(path, midi_path=None, at_times=(), seg_sec=None, run_blips=True, floor=-68.0):
    meta = ffprobe_info(path)
    loud = ffmpeg_loudness(path)
    x = read_stereo_f32(path)
    mono = x.mean(1)
    peak_lin = float(np.abs(x).max()) if len(x) else 0.0
    peak_db = round(float(20.0 * np.log10(peak_lin + 1e-12)), 2)
    clip_samples = int(np.sum(np.abs(x) >= 0.999))
    spec = spectrum_metrics(mono, SR)

    dur = meta['duration']
    if seg_sec is None:
        seg_sec = 20 if dur <= 360 else 30 if dur <= 660 else 45

    segments = []
    silent_20s = []
    for s in range(0, max(1, int(dur) - 19), 20):
        sl = x[s * SR:(s + 20) * SR]
        if len(sl) >= SR and float(np.sqrt((sl ** 2).mean())) < 1e-4:
            silent_20s.append(s)

    blip_list = scan_blips_array(mono, SR, floor=floor) if run_blips else []

    for s in range(0, int(np.ceil(dur)), seg_sec):
        sl = x[s * SR:min(len(x), (s + seg_sec) * SR)]
        if len(sl) < SR:
            continue
        sm = sl.mean(1)
        lu = round(lufs_approx(sl), 1)
        pk = round(float(20.0 * np.log10(float(np.abs(sl).max()) + 1e-12)), 1)
        sp = spectrum_metrics(sm, SR)
        seg_blips = sum(1 for b in blip_list if s <= b[0] < s + seg_sec)
        flags = []
        if pk > -0.3:
            flags.append('PEAK')
        if sp['harsh_2k7_9k5_vs_250_2k'] > -5.5 and lu > -28:
            flags.append('HARSH')
        if sp['low_30_120_vs_250_4k'] < -13.0 and lu > -22:
            flags.append('THIN_LOW')
        if seg_blips >= 5:
            flags.append(f'BLIP({seg_blips})')
        segments.append({
            'start': s,
            'end': min(int(round(dur)), s + seg_sec),
            'lufs': lu,
            'peak': pk,
            'low_ratio': sp['low_30_120_vs_250_4k'],
            'harsh_ratio': sp['harsh_2k7_9k5_vs_250_2k'],
            'blips': seg_blips,
            'flags': flags,
        })

    # First 0.5s opening impact check (proc §4)
    head_db = round(lufs_approx(x[:int(0.5 * SR)]), 1) if len(x) >= int(0.5 * SR) else None

    # Optional tutti impact checkpoints (--at, matching conduct/check.py)
    tutti = []
    for t in at_times:
        i0 = max(0, int((t - 2.0) * SR))
        im = int(t * SR)
        i1 = min(len(x), int((t + 2.0) * SR))
        i12 = min(len(x), int((t + 12.0) * SR))
        if im > i0 + 1024 and i1 > im + 1024:
            pre = round(lufs_approx(x[i0:im]), 1)
            post = round(lufs_approx(x[im:i1]), 1)
            low_after = spectrum_metrics(x[im:i12].mean(1), SR)['low_30_120_vs_250_4k'] if i12 > im + 4096 else None
            dip_sl = x[max(0, im - 13230):min(len(x), im + 4410)]
            n441 = len(dip_sl) // 441 * 441
            dip_db = round(float((10 * np.log10((dip_sl[:n441] ** 2).sum(1).reshape(-1, 441).mean(1) + 1e-10)).min()), 1) if n441 >= 441 else None
            tutti.append({'at': t, 'pre': pre, 'post': post, 'step': round(post - pre, 1), 'low_ratio': low_after, 'dip': dip_db})

    midi = midi_summary(midi_path or guess_midi_path(path))
    warnings = []
    if loud['lufs'] is not None and not (-19.0 <= loud['lufs'] <= -13.5):
        warnings.append(f"음량 {loud['lufs']} LUFS (기준 -19~-13.5)")
    if loud['true_peak'] is not None and loud['true_peak'] > -0.3:
        warnings.append(f"TruePeak {loud['true_peak']} dBFS (> -0.3)")
    if clip_samples > 0:
        warnings.append(f'잘린 표본 {clip_samples}개(|x|>=0.999)')
    if silent_20s:
        warnings.append(f'20초 빈 칸: {[fmt_time(s) for s in silent_20s]}')
    if midi and 'duration' in midi and not (-0.5 < dur - midi['duration'] < 8.0):
        warnings.append(f"음원({dur:.1f}s) vs MIDI({midi['duration']:.1f}s) 길이 차 큼")
    if spec['harsh_2k7_9k5_vs_250_2k'] > -6.0:
        warnings.append(f"고역 따가움 주의(2.7-9.5kHz vs 중역 {spec['harsh_2k7_9k5_vs_250_2k']} dB)")
    if len(blip_list) >= 20:
        warnings.append(f'8.5kHz+ 짧은 튐 {len(blip_list)}곳 — 파트별 blips 확인 권장')

    return {
        'mode': 'file',
        'path': path,
        'meta': meta,
        'loudness': loud,
        'peak_dbfs': peak_db,
        'clip_samples': clip_samples,
        'head_05s_lufs': head_db,
        'midi': midi,
        'spectrum': spec,
        'silent_20s': silent_20s,
        'blips_count': len(blip_list),
        'blips_top5': sorted(blip_list, key=lambda z: -z[2])[:5],
        'tutti': tutti,
        'segments': segments,
        'warnings': warnings,
    }


def inspect_dir(folder, run_blips=True, floor=-68.0):
    files = sorted(
        f for ext in ('*.wav', '*.WAV', '*.flac', '*.FLAC')
        for f in glob.glob(os.path.join(folder, ext))
    )
    rows = []
    warnings = []
    for p in files:
        name = os.path.basename(p)
        try:
            info = sf.info(p)
            sr = info.samplerate
            dur = info.duration
            data, _ = sf.read(p, dtype='float32', always_2d=True)
        except Exception:
            meta = ffprobe_info(p)
            sr = SR
            dur = meta['duration']
            data = read_stereo_f32(p, sr=SR)
        mono = data.mean(1)
        peak_lin = float(np.abs(data).max()) if len(data) else 0.0
        peak_db = round(float(20.0 * np.log10(peak_lin + 1e-12)), 1)
        rms_db = round(float(20.0 * np.log10(float(np.sqrt((mono ** 2).mean())) + 1e-12)), 1)
        clips = int(np.sum(np.abs(data) >= 0.9999))
        sp = spectrum_metrics(mono, sr) if peak_lin > 1e-6 else {'below_g3_vs_mid': -99.0, 'low_30_120_vs_250_4k': -99.0, 'harsh_2k7_9k5_vs_250_2k': -99.0}
        bl = scan_blips_array(mono, sr, floor=floor) if (run_blips and peak_lin > 1e-5) else []
        flags = []
        if peak_lin < 1e-5:
            flags.append('SILENT')
        if peak_lin >= 1.0 or clips > 0:
            flags.append(f'CLIP({clips})')
        if LOW_INSTRUMENT_RE.search(name) and peak_lin > 1e-5 and sp['below_g3_vs_mid'] < -30.0:
            flags.append('NO_LOW_G3')
        if FLUTE_RE.search(name) and len(bl) >= 10:
            flags.append('WIND_CLEAN')
        if flags:
            warnings.append(f"{name}: {', '.join(flags)}")
        rows.append({
            'file': name,
            'duration': round(dur, 2),
            'peak_db': peak_db,
            'rms_db': rms_db,
            'clips': clips,
            'below_g3_vs_mid': sp['below_g3_vs_mid'],
            'blips': len(bl),
            'blips_top2': sorted(bl, key=lambda z: -z[2])[:2],
            'flags': flags,
        })
    return {'mode': 'dir', 'path': folder, 'count': len(rows), 'parts': rows, 'warnings': warnings}


def print_report(res):
    if res['mode'] == 'file':
        m, l, sp = res['meta'], res['loudness'], res['spectrum']
        print(f"=== 원샷 음향 진단: {os.path.basename(res['path'])} ===")
        print(f"기본: {fmt_time(m['duration'])} ({m['duration']:.2f}s) | {m['sample_rate']}Hz {m['channels']}ch {m['codec']} | I={l['lufs']} LUFS | LRA={l['lra']} LU | TruePeak={l['true_peak']} dBFS | 클립={res['clip_samples']} | 첫0.5초={res['head_05s_lufs']} LUFS")
        if res['midi']:
            md = res['midi']
            if 'duration' in md:
                print(f"MIDI: {os.path.basename(md['path'])} ({md['duration']}s, 음표 {md['notes']:,}, 차이 {m['duration'] - md['duration']:+.2f}s)")
        b = sp['bands_rel_db']
        band_str = '  '.join(f'{k}:{v:+5.1f}' for k, v in b.items())
        print(f"6대역(전체 대비 dB): {band_str}")
        print(f"핵심비율: 저음(30-120 vs 250-4k)={sp['low_30_120_vs_250_4k']:+.1f}dB [목표 -4~-7] | 따가움(2.7-9.5k vs 250-2k)={sp['harsh_2k7_9k5_vs_250_2k']:+.1f}dB | 8.5kHz+튐={res['blips_count']}곳")
        if res['blips_top5']:
            top_s = ', '.join(f"{fmt_time(t)}({khz}k,{db}dB)" for t, khz, db in res['blips_top5'])
            print(f"  상위 튐 5곳: {top_s}")
        if res['tutti']:
            print('총주 계단(--at):')
            for t in res['tutti']:
                print(f"  {fmt_time(t['at'])} | {t['pre']:5.1f}→{t['post']:5.1f} ({t['step']:+.1f}dB, 목표≥+3) | 뒤12초 저음비 {t['low_ratio']}dB | 앞골 {t['dip']}dB")
        print(f"구간 흐름 ({len(res['segments'])}구간, 이상 구간만 * 표시):")
        print('  구간           LUFS   Peak   저음비  따가움  튐  비고')
        for s in res['segments']:
            mark = '* ' + ','.join(s['flags']) if s['flags'] else ''
            print(f"  {fmt_time(s['start']):>5}-{fmt_time(s['end']):<5} {s['lufs']:6.1f} {s['peak']:6.1f} {s['low_ratio']:+6.1f} {s['harsh_ratio']:+6.1f} {s['blips']:3d}  {mark}")
        if res['warnings']:
            print('⚠ 주의/확인:')
            for w in res['warnings']:
                print('  -', w)
        else:
            print('✓ 주요 숫자 경고 없음 (최종 확인은 1차 청음·사람이 듣고 정합니다)')
    else:
        print(f"=== 원샷 파트 진단: {res['path']} ({res['count']}개) ===")
        print(f"  {'파일명':38} {'길이':>6} {'Peak':>6} {'RMS':>6} {'G3↓비':>6} {'튐':>4}  비고")
        for r in res['parts']:
            fl = ','.join(r['flags'])
            top2 = ' '.join(f"{fmt_time(t)}({khz}k)" for t, khz, _ in r['blips_top2']) if r['blips'] >= 5 else ''
            print(f"  {r['file'][:38]:38} {r['duration']:6.1f} {r['peak_db']:6.1f} {r['rms_db']:6.1f} {r['below_g3_vs_mid']:+6.1f} {r['blips']:4d}  {fl} {top2}".rstrip())
        if res['warnings']:
            print('⚠ 파트 경고:')
            for w in res['warnings']:
                print('  -', w)
        else:
            print('✓ 모든 파트 무음/잘림/낮은음/치직 경고 없음')


def main():
    ap = argparse.ArgumentParser(description='정오의 오케스트라 원샷 음향·파트 진단 (읽기 전용)')
    ap.add_argument('target', help='완성 음원 파일(mp3/wav/flac) 또는 파트별 WAV/FLAC 폴더')
    ap.add_argument('--midi', help='대조할 MIDI 경로(미지정 시 synth-<slug>에서 자동 탐색)')
    ap.add_argument('--at', default='', help='총주 계단 검사 시각(초, 쉼표 구분 예: 120.5,310.0)')
    ap.add_argument('--seg', type=int, default=None, help='구간 흐름 간격(초)')
    ap.add_argument('--no-blips', action='store_true', help='8.5kHz+ 짧은 튐 검사 생략(빠른 스캔)')
    ap.add_argument('--floor', type=float, default=-68.0, help='blips 바닥 dB (기본 -68)')
    ap.add_argument('--json', action='store_true', help='JSON 출력')
    args = ap.parse_args()

    target = os.path.abspath(args.target)
    if not os.path.exists(target):
        print(f'오류: 대상이 없습니다: {target}', file=sys.stderr)
        sys.exit(2)

    if os.path.isdir(target):
        res = inspect_dir(target, run_blips=not args.no_blips, floor=args.floor)
    else:
        ats = [float(v) for v in args.at.split(',') if v.strip()]
        res = inspect_file(target, midi_path=args.midi, at_times=ats, seg_sec=args.seg,
                           run_blips=not args.no_blips, floor=args.floor)

    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        print_report(res)


if __name__ == '__main__':
    main()

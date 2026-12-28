#!/usr/bin/env python3
"""
3단 하이브리드 콘서트홀 오케스트라 렌더러
- 피아노(GM 0~7)      → SteinwayGrand.sf2 (스타인웨이 그랜드 피아노 단독 샘플)
- 현악기(GM 40~51)    → TimbresOfHeaven.sf2 (풍성하고 따뜻한 현악 사운드)
- 관·타악(목관·금관·타악) → MuseScore_General.sf2 (정통 심포니 관·타악기)
- (MuseSounds가 설치되어 있으면 MuseScore 4 엔진 최우선 사용)
"""
import argparse
import os
import random
import subprocess
import sys
import tempfile
import mido

BIN_ENV = {**os.environ, 'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'}


def orchestra_pan_for_program(prog: int, channel: int) -> int:
    if channel == 9:
        return 74
    if 0 <= prog <= 7:
        return 60  # 독주 피아노: 중앙 살짝 왼쪽
    if prog == 40:
        return 38
    if prog == 41:
        return 76
    if prog == 42:
        return 88
    if prog == 43:
        return 96
    if 44 <= prog <= 51:
        return 56
    if prog in (72, 73):
        return 48
    if prog in (68, 69):
        return 62
    if prog == 71:
        return 72
    if prog == 70:
        return 66
    if prog == 60:
        return 46
    if prog == 56:
        return 64
    if prog in (57, 58):
        return 82
    if prog == 47:
        return 60
    return 64


def classify_bucket(prog: int, channel: int) -> str:
    if channel == 9:
        return 'winds'
    if 0 <= prog <= 7:
        return 'piano'
    if (40 <= prog <= 46) or (48 <= prog <= 51):
        return 'strings'
    return 'winds'


def split_and_prepare_midis(src_midi: str, piano_midi: str, strings_midi: str, winds_midi: str):
    mid = mido.MidiFile(src_midi)
    rng = random.Random(42)

    outs = {
        'piano': mido.MidiFile(type=mid.type, ticks_per_beat=mid.ticks_per_beat),
        'strings': mido.MidiFile(type=mid.type, ticks_per_beat=mid.ticks_per_beat),
        'winds': mido.MidiFile(type=mid.type, ticks_per_beat=mid.ticks_per_beat),
    }
    has_notes = {'piano': False, 'strings': False, 'winds': False}

    for track in mid.tracks:
        tracks = {'piano': mido.MidiTrack(), 'strings': mido.MidiTrack(), 'winds': mido.MidiTrack()}
        acc = {'piano': 0, 'strings': 0, 'winds': 0}
        seen_ch = set()
        ch_prog = {}

        for msg in track:
            for k in acc:
                acc[k] += msg.time

            if msg.is_meta:
                for k in tracks:
                    tracks[k].append(msg.copy(time=acc[k]))
                    acc[k] = 0
                continue

            ch = getattr(msg, 'channel', 0)
            if ch not in seen_ch:
                seen_ch.add(ch)
                for k in tracks:
                    rev = 42 if k == 'piano' else 36
                    tracks[k].append(mido.Message('control_change', channel=ch, control=91, value=rev, time=acc[k]))
                    tracks[k].append(mido.Message('control_change', channel=ch, control=93, value=0, time=0))
                    if ch == 9:
                        tracks[k].append(mido.Message('control_change', channel=ch, control=10, value=74, time=0))
                    acc[k] = 0

            if msg.type == 'program_change':
                ch_prog[ch] = msg.program
                pan = orchestra_pan_for_program(msg.program, ch)
                for k in tracks:
                    # 스타인웨이 단독 SF2는 프로그램 0(Acoustic Grand Piano)으로 고정
                    p_msg = msg.copy(program=0, time=acc[k]) if k == 'piano' else msg.copy(time=acc[k])
                    tracks[k].append(p_msg)
                    tracks[k].append(mido.Message('control_change', channel=ch, control=10, value=pan, time=0))
                    acc[k] = 0
                continue

            prog = ch_prog.get(ch, 0)
            bucket = classify_bucket(prog, ch)

            if msg.type in ('note_on', 'note_off'):
                vel = getattr(msg, 'velocity', 0)
                if msg.type == 'note_on' and vel > 0:
                    jitter = rng.randint(-3, 3)
                    if ch == 9 and msg.note in (49, 51, 52, 55, 57, 59):
                        vel = max(18, min(88, int(vel * 0.80) + jitter))
                    elif prog == 56:
                        vel = max(18, min(94, int(vel * 0.86) + jitter))
                    else:
                        vel = max(18, min(125, vel + jitter))
                    m_copy = msg.copy(velocity=vel)
                    has_notes[bucket] = True
                else:
                    m_copy = msg.copy()
                tracks[bucket].append(m_copy.copy(time=acc[bucket]))
                acc[bucket] = 0
            else:
                for k in tracks:
                    tracks[k].append(msg.copy(time=acc[k]))
                    acc[k] = 0

        for k in outs:
            outs[k].tracks.append(tracks[k])

    outs['piano'].save(piano_midi)
    outs['strings'].save(strings_midi)
    outs['winds'].save(winds_midi)
    return has_notes


def run_fluidsynth(sf2_path: str, midi_path: str, wav_path: str, gain: str = '0.68', rev_level: str = '0.24'):
    fs_cmd = [
        'fluidsynth', '-ni',
        '-g', gain,
        '-r', '48000',
        '-O', 'float',  # 중간 파일을 16비트로 쓰면 큰 소리에서 파형이 잘려 '지직' 소리가 남 (2026-12-22)
        '-o', 'synth.polyphony=512',
        '-o', 'synth.reverb.active=1',
        '-o', 'synth.reverb.room-size=0.62',
        '-o', 'synth.reverb.damp=0.42',
        '-o', 'synth.reverb.width=0.90',
        '-o', f'synth.reverb.level={rev_level}',
        '-o', 'synth.chorus.active=0',
        '-F', wav_path,
        sf2_path,
        midi_path,
    ]
    res = subprocess.run(fs_cmd, env=BIN_ENV, capture_output=True, text=True)
    if res.returncode != 0 or not os.path.exists(wav_path):
        raise RuntimeError(res.stderr[-300:] or f'fluidsynth failed ({res.returncode})')


def has_musesounds() -> bool:
    candidates = [
        '/Users/Shared/MuseHub/Instruments',
        os.path.expanduser('~/Library/Application Support/MuseSampler/lib/libMuseSamplerCoreLib.dylib'),
        os.path.expanduser('~/Library/Application Support/MuseSampler/libMuseSamplerCoreLib.dylib'),
        '/usr/local/lib/libMuseSamplerCoreLib.dylib',
    ]
    return any(os.path.exists(c) for c in candidates)


def render_with_musescore(midi_path: str, out_mp3: str):
    cmd = ['mscore', '-o', out_mp3, midi_path]
    res = subprocess.run(cmd, env=BIN_ENV, capture_output=True, text=True)
    if res.returncode != 0 or not os.path.exists(out_mp3) or os.path.getsize(out_mp3) < 10000:
        raise RuntimeError(res.stderr[-300:] or f'mscore failed ({res.returncode})')


def render(midi_path: str, sf2_strings: str, out_mp3: str, sf2_winds: str = '', sf2_piano: str = '', prefer_musescore: bool = False):
    if prefer_musescore and has_musesounds():
        try:
            render_with_musescore(midi_path, out_mp3)
            return 'musescore4-musesounds'
        except Exception as e:
            print(f'[warn] mscore fallback: {e}', file=sys.stderr)

    sf2_winds = sf2_winds if (sf2_winds and os.path.exists(sf2_winds)) else sf2_strings
    sf2_piano = sf2_piano if (sf2_piano and os.path.exists(sf2_piano)) else sf2_winds

    with tempfile.TemporaryDirectory() as tmpdir:
        mids = {
            'piano': os.path.join(tmpdir, 'piano.mid'),
            'strings': os.path.join(tmpdir, 'strings.mid'),
            'winds': os.path.join(tmpdir, 'winds.mid'),
        }
        has_notes = split_and_prepare_midis(midi_path, mids['piano'], mids['strings'], mids['winds'])

        wavs = []
        if has_notes['piano']:
            w = os.path.join(tmpdir, 'piano.wav')
            run_fluidsynth(sf2_piano, mids['piano'], w, gain='0.78', rev_level='0.30')
            wavs.append(w)
        if has_notes['strings']:
            w = os.path.join(tmpdir, 'strings.wav')
            run_fluidsynth(sf2_strings, mids['strings'], w, gain='0.70', rev_level='0.24')
            wavs.append(w)
        if has_notes['winds']:
            w = os.path.join(tmpdir, 'winds.wav')
            run_fluidsynth(sf2_winds, mids['winds'], w, gain='0.64', rev_level='0.24')
            wavs.append(w)

        if not wavs:
            raise RuntimeError('MIDI에서 연주할 노트를 찾지 못했습니다.')

        if len(wavs) == 1:
            ff_cmd = [
                'ffmpeg', '-y', '-loglevel', 'error',
                '-i', wavs[0], '-vn',
                '-af', 'loudnorm=I=-15:TP=-1.5:LRA=13',
                '-b:a', '256k', out_mp3,
            ]
        else:
            inputs = []
            for w in wavs:
                inputs.extend(['-i', w])
            ff_cmd = [
                'ffmpeg', '-y', '-loglevel', 'error',
                *inputs,
                '-filter_complex', f'amix=inputs={len(wavs)}:duration=longest:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=13',
                '-b:a', '256k', out_mp3,
            ]

        res2 = subprocess.run(ff_cmd, env=BIN_ENV, capture_output=True, text=True)
        if res2.returncode != 0:
            raise RuntimeError(res2.stderr[-300:] or f'ffmpeg failed ({res2.returncode})')


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--midi', required=True)
    p.add_argument('--sf2', required=True)
    p.add_argument('--sf2-winds', default='')
    p.add_argument('--sf2-piano', default='')
    p.add_argument('--out', required=True)
    args = p.parse_args()
    try:
        render(args.midi, args.sf2, args.out, args.sf2_winds, args.sf2_piano)
        print('OK')
    except Exception as e:
        print(str(e), file=sys.stderr)
        sys.exit(1)

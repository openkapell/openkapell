#!/usr/bin/env python3
"""
오디오(유튜브/MP3/M4A) ↔ MIDI(또는 렌더링 오디오) 고정밀 DTW 정렬 엔진
- 앞뒤 무음 자동 트림 (librosa.effects.trim)
- 화음(Chroma CENS, 0.9초 스무딩) + 박자 타격(Onset Strength) 결합 특징
- 대각선 선호 가중치(weights_mul) + 기울기 제한([1,1], [1,2], [2,1])으로 멈춤/점프 원천 차단
- 경로 이동평균 스무딩으로 물 흐르듯 부드러운 지휘자 템포 곡선 생성
"""
import argparse
import json
import sys
import numpy as np
import mido
import librosa

SR = 22050
HOP = 2205  # 0.1초 해상도 (10Hz)
STEP_SEC = HOP / SR


def normalize_cols(mat: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(mat, axis=0, keepdims=True)
    return np.where(norms > 1e-6, mat / np.maximum(norms, 1e-6), 1.0 / np.sqrt(mat.shape[0]))


def audio_to_features(audio_path: str, trim_silence: bool = True):
    y, sr = librosa.load(audio_path, sr=SR, mono=True)
    full_dur = float(len(y) / sr)

    trim_start_sec = 0.0
    if trim_silence and len(y) > sr * 2:
        y_trim, idx = librosa.effects.trim(y, top_db=36)
        if len(y_trim) > sr * 5:
            trim_start_sec = float(idx[0] / sr)
            y = y_trim

    # 1) 화음 특징 (CENS, 9프레임=0.9초 스무딩으로 음색 차이에 강하면서도 반응 빠름)
    cens = librosa.feature.chroma_cens(y=y, sr=sr, hop_length=HOP, win_len_smooth=9)
    # 2) 박자/타격 특징 (Onset strength, 심벌즈·팀파니·강박 정렬 정확도 대폭 향상)
    onset = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)
    n_frames = min(cens.shape[1], len(onset))
    cens = cens[:, :n_frames]
    onset = onset[:n_frames]
    if np.max(onset) > 1e-6:
        onset = onset / np.max(onset)
    # 화음(가중치 1.0) + 박자(가중치 0.35) 결합 13차원 벡터
    feat = np.vstack([cens, onset[np.newaxis, :] * 0.35]).astype(np.float32)
    return normalize_cols(feat), full_dur, trim_start_sec


def midi_to_features(midi_path: str):
    mid = mido.MidiFile(midi_path)
    duration = float(mid.length)
    n_frames = max(10, int(np.ceil(duration / STEP_SEC)) + 2)
    chroma = np.zeros((12, n_frames), dtype=np.float32)
    onset = np.zeros(n_frames, dtype=np.float32)

    merged = mido.merge_tracks(mid.tracks)
    tempo = 500000
    cur_sec = 0.0
    active = {}

    for msg in merged:
        if msg.time > 0:
            cur_sec += mido.tick2second(msg.time, mid.ticks_per_beat, tempo)
        if msg.type == 'set_tempo':
            tempo = msg.tempo
        elif msg.type == 'note_on' and msg.velocity > 0:
            ch = getattr(msg, 'channel', 0)
            vel = msg.velocity / 127.0
            f_on = min(n_frames - 1, max(0, int(cur_sec / STEP_SEC)))
            onset[f_on] += vel
            if ch != 9:
                active[(ch, msg.note)] = (cur_sec, vel)
        elif msg.type == 'note_off' or (msg.type == 'note_on' and msg.velocity == 0):
            key = (getattr(msg, 'channel', 0), msg.note)
            if key in active:
                st, vel = active.pop(key)
                f1 = max(0, int(st / STEP_SEC))
                f2 = min(n_frames - 1, max(f1, int(cur_sec / STEP_SEC)))
                chroma[msg.note % 12, f1:f2 + 1] += vel

    if np.max(onset) > 1e-6:
        onset = onset / np.max(onset)
    feat = np.vstack([chroma, onset[np.newaxis, :] * 0.35]).astype(np.float32)
    return normalize_cols(feat), duration, 0.0


def align(midi_path: str, audio_path: str, out_path: str, ref_audio_path: str = None):
    midi_dur = float(mido.MidiFile(midi_path).length)
    if ref_audio_path:
        ref_feat, _, ref_trim_start = audio_to_features(ref_audio_path, trim_silence=True)
    else:
        ref_feat, _, ref_trim_start = midi_to_features(midi_path)

    aud_feat, audio_dur, aud_trim_start = audio_to_features(audio_path, trim_silence=True)

    # 0.5x ~ 2.0x 범위 내에서 대각선(1:1)을 선호하는 정석 음악 DTW
    # (비율이 1.9배를 초과하는 극단적 길이 차이일 때만 안전 폴백)
    ratio = max(aud_feat.shape[1], ref_feat.shape[1]) / max(1, min(aud_feat.shape[1], ref_feat.shape[1]))
    if ratio < 1.85:
        step_sizes = np.array([[1, 1], [1, 2], [2, 1]], dtype=np.int32)
        weights_mul = np.array([1.0, 1.5, 1.5], dtype=np.float32)
        _, wp = librosa.sequence.dtw(
            X=aud_feat,
            Y=ref_feat,
            metric='cosine',
            step_sizes_sigma=step_sizes,
            weights_mul=weights_mul,
        )
    else:
        _, wp = librosa.sequence.dtw(X=aud_feat, Y=ref_feat, metric='cosine')

    wp = wp[::-1]  # [audio_frame, ref_frame]

    # 오디오 프레임별 평균 MIDI 시간 추출
    audio_to_ref = {}
    for af, rf in wp:
        audio_to_ref.setdefault(int(af), []).append(int(rf))

    af_keys = sorted(audio_to_ref.keys())
    raw_a = np.array([aud_trim_start + af * STEP_SEC for af in af_keys], dtype=np.float64)
    raw_m = np.array([ref_trim_start + float(np.mean(audio_to_ref[af])) * STEP_SEC for af in af_keys], dtype=np.float64)

    # 5프레임(0.5초) 이동평균 스무딩 + 단조 증가 보장
    if len(raw_m) >= 5:
        kernel = np.ones(5) / 5.0
        smooth_m = np.convolve(np.pad(raw_m, (2, 2), mode='edge'), kernel, mode='valid')
    else:
        smooth_m = raw_m

    points = []
    if aud_trim_start > 0.2:
        points.append([0.0, 0.0])

    last_m = 0.0
    for i in range(0, len(raw_a), 2):  # 0.2초 간격 저장
        a_sec = round(float(raw_a[i]), 2)
        m_sec = round(float(max(last_m, min(midi_dur, smooth_m[i]))), 2)
        last_m = m_sec
        points.append([a_sec, m_sec])

    # 마지막 지점 보강
    if points[-1][0] < audio_dur:
        points.append([round(audio_dur, 2), round(min(midi_dur, last_m), 2)])

    result = {
        'ok': True,
        'mode': 'audio-to-audio-cens-onset' if ref_audio_path else 'audio-to-midi-onset',
        'audioDuration': round(audio_dur, 2),
        'midiDuration': round(midi_dur, 2),
        'trimStartSec': round(aud_trim_start, 2),
        'pointCount': len(points),
        'points': points,
    }
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(result, f)
    print(json.dumps({
        'ok': True,
        'mode': result['mode'],
        'audioDuration': result['audioDuration'],
        'midiDuration': result['midiDuration'],
        'trimStartSec': result['trimStartSec'],
        'pointCount': result['pointCount'],
    }))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--midi', required=True)
    parser.add_argument('--audio', required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--ref-audio', default='')
    args = parser.parse_args()
    try:
        align(args.midi, args.audio, args.out, args.ref_audio or None)
    except Exception as e:
        print(json.dumps({'ok': False, 'error': str(e)}), file=sys.stderr)
        sys.exit(1)

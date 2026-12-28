// 0-dependency 표준 MIDI(SMF Format 0/1) 브라우저 파서
// 템포 맵을 정확히 추적하여 모든 노트의 startSec / endSec 및 악기 목록을 계산합니다.

window.parseMidiBuffer = function parseMidiBuffer(arrayBuffer) {
  const data = new DataView(arrayBuffer);
  const bytes = new Uint8Array(arrayBuffer);
  let pos = 0;

  function readAscii(len) {
    let out = '';
    for (let i = 0; i < len; i++) out += String.fromCharCode(bytes[pos + i] || 0);
    pos += len;
    return out;
  }
  function readU32() { const v = data.getUint32(pos); pos += 4; return v; }
  function readU16() { const v = data.getUint16(pos); pos += 2; return v; }
  function readVarLen() {
    let val = 0;
    for (let i = 0; i < 4 && pos < bytes.length; i++) { // 길이는 네 바이트까지다. 더 길게 적힌 파일은 자리가 뒤로 돌아가 끝나지 않는다
      const b = bytes[pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) return val;
    }
    if (pos < bytes.length) throw new Error(tr('MIDI 악보의 모양이 맞지 않습니다.', 'This MIDI score has an invalid shape.'));
    return val;
  }

  const headerId = readAscii(4);
  if (headerId !== 'MThd') throw new Error(tr('표준 MIDI(MThd) 헤더가 아닙니다.', 'This is not a standard MIDI (MThd) header.'));
  const headerLen = readU32();
  const format = readU16();
  const trackCount = readU16();
  const division = readU16();
  if (headerLen > 6) pos += (headerLen - 6);
  const ticksPerQuarter = division & 0x7fff;
  if (division & 0x8000 || !ticksPerQuarter) throw new Error(tr('이 MIDI 악보의 박자 단위는 읽을 수 없습니다.', 'The time unit of this MIDI score cannot be read.')); // 영상용 시간 단위(SMPTE)와 0
  const MOST = 200000; // 우리 곡 가운데 가장 많은 것이 48,000개다. 음이 끝없이 든 파일이 화면을 멈추지 못하게 한다

  const tempoEvents = [{ tick: 0, usPerQuarter: 500000 }]; // 기본 120 BPM
  const rawNotes = []; // { startTick, endTick, note, velocity, instId, channel }
  const trackNames = [];

  for (let t = 0; t < trackCount && pos < bytes.length; t++) {
    const chunkId = readAscii(4);
    const chunkLen = readU32();
    const chunkEnd = Math.min(pos + chunkLen, bytes.length); // 파일보다 길다고 적혀 있어도 파일 끝에서 멈춘다
    if (chunkId !== 'MTrk') {
      pos = chunkEnd;
      continue;
    }

    let tick = 0;
    let runningStatus = 0;
    let trackName = '';
    const channelProgram = new Array(16).fill(0);
    const activeNotes = new Map(); // key: `${ch}:${note}` -> { startTick, velocity, program }

    while (pos < chunkEnd) {
      const delta = readVarLen();
      tick += delta;
      if (pos >= chunkEnd) break;

      let status = bytes[pos];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        const metaType = bytes[pos++];
        const len = readVarLen();
        if (metaType === 0x03) {
          trackName = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(pos, pos + len)).trim();
        } else if (metaType === 0x51 && len === 3) {
          const us = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          tempoEvents.push({ tick, usPerQuarter: us });
        }
        pos += len;
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen();
        pos += len;
      } else {
        const hi = status & 0xf0;
        const ch = status & 0x0f;
        if (hi === 0xc0) {
          channelProgram[ch] = bytes[pos++];
        } else if (hi === 0xd0) {
          pos += 1;
        } else {
          const d1 = bytes[pos++];
          const d2 = bytes[pos++];
          const key = `${ch}:${d1}`;
          if (hi === 0x90 && d2 > 0) {
            if (!activeNotes.has(key)) {
              activeNotes.set(key, { startTick: tick, velocity: d2, program: channelProgram[ch] });
            }
          } else if (hi === 0x80 || (hi === 0x90 && d2 === 0)) {
            const open = activeNotes.get(key);
            if (open) {
              activeNotes.delete(key);
              const instId = window.resolveInstrumentId({
                trackName,
                program: open.program,
                channel: ch,
                note: d1,
                trackIndex: t
              });
              if (rawNotes.length >= MOST) throw new Error(tr('음이 너무 많은 악보입니다.', 'This score has too many notes.')); rawNotes.push({
                startTick: open.startTick,
                endTick: Math.max(open.startTick + 1, tick),
                note: d1,
                velocity: open.velocity,
                instId,
                channel: ch
              });
            }
          }
        }
      }
    }

    // 닫히지 않은 노트 정리
    activeNotes.forEach((open, key) => {
      const [chStr, noteStr] = key.split(':');
      const ch = Number(chStr);
      const d1 = Number(noteStr);
      const instId = window.resolveInstrumentId({
        trackName,
        program: open.program,
        channel: ch,
        note: d1,
        trackIndex: t
      });
      if (rawNotes.length >= MOST) throw new Error(tr('음이 너무 많은 악보입니다.', 'This score has too many notes.')); rawNotes.push({
        startTick: open.startTick,
        endTick: Math.max(open.startTick + ticksPerQuarter, tick),
        note: d1,
        velocity: open.velocity,
        instId,
        channel: ch
      });
    });

    if (trackName) trackNames.push(trackName);
    pos = chunkEnd;
  }

  // 첼로만 나오는 곡은 협주 독주자가 아니라 그냥 첼로다
  if (rawNotes.every((n) => n.instId === 'cello' || n.instId === 'solo_cello')) rawNotes.forEach((n) => { n.instId = 'cello'; });

  // 템포 맵 정렬 및 누적 초 계산
  tempoEvents.sort((a, b) => a.tick - b.tick);
  const tempoMap = [];
  let accSec = 0;
  let prevTick = 0;
  let prevUs = 500000;
  for (const ev of tempoEvents) {
    if (ev.tick > prevTick) {
      accSec += ((ev.tick - prevTick) / ticksPerQuarter) * (prevUs / 1e6);
    }
    tempoMap.push({ tick: ev.tick, sec: accSec, usPerQuarter: ev.usPerQuarter });
    prevTick = ev.tick;
    prevUs = ev.usPerQuarter;
  }

  function tickToSec(targetTick) {
    let lo = 0;
    let hi = tempoMap.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (tempoMap[mid].tick <= targetTick) lo = mid;
      else hi = mid - 1;
    }
    const seg = tempoMap[lo];
    return seg.sec + ((targetTick - seg.tick) / ticksPerQuarter) * (seg.usPerQuarter / 1e6);
  }

  // 노트 시간 변환 + 악기별 통계
  const instCounts = new Map();
  let durationSec = 0;
  const notes = rawNotes.map((n) => {
    const startSec = tickToSec(n.startTick);
    const endSec = Math.max(startSec + 0.06, tickToSec(n.endTick));
    if (endSec > durationSec) durationSec = endSec;
    instCounts.set(n.instId, (instCounts.get(n.instId) || 0) + 1);
    return {
      start: startSec,
      end: endSec,
      note: n.note,
      vel: n.velocity / 127,
      inst: n.instId
    };
  });

  notes.sort((a, b) => a.start - b.start);

  // 감지된 악기 목록 (오케스트라 열 순서대로)
  const instruments = Array.from(instCounts.entries())
    .filter(([, count]) => count > 0)
    .map(([id, count]) => ({
      ...(window.INSTRUMENT_CATALOG[id] || window.INSTRUMENT_CATALOG.strings_ens),
      noteCount: count
    }))
    .sort((a, b) => a.row - b.row || a.ord - b.ord);

  return {
    format,
    trackCount,
    trackNames,
    durationSec,
    notes,
    instruments
  };
};

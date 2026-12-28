// 곡 파일로 내보내기 (2026-12-27 마루): 곡 메뉴의 한 줄과 내보내기 창. 묶어서 보내는 것은 서버의 export.js 다
// 파일은 둘이다. 곡 파일(<곡>.orchestra)만으로 들을 수 있고, 악기별 소리(<곡>.extra.orchestra)는 곡 파일과 함께 연다(openfile.js)
window.SongOut = (() => {
  const UP = 'M12 15.500V4M7.500 8L12 3.500L16.500 8M5 13v5.500A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500V13', mb = (b) => `${Math.max(1, Math.round(b / 1e6))} MB`, own = new Set(window.SONGS.pieces.map((p) => p.id)); let busy = false;
  const idOf = (t) => (t.rid || t.p.loose ? '' : t.p.pkg || (own.has(t.p.id) ? t.p.id : '')); // 더한 연주, 내 버전, 새로 올린 악보, 파일로 열어만 둔 곡은 내보낼 묶음이 없다
  const row = (t, v) => (idOf(t) ? `<button class="mi" type="button" data-act="song-out" data-v="${v}">${plIcon(UP)}<span><span class="n">${tr('곡 파일로 내보내기', 'Export as a piece file')}</span><span class="s">${tr('다른 기기에서 열 수 있는 파일로 받습니다', 'A file you can open on another device')}</span></span></button>` : '');
  async function ask(url, opt) { // 까닭을 그대로 보일 수 있는 오류만 던진다
    let r, j = null; try { r = await fetch(url, { cache: 'no-store', ...opt }); j = await r.json(); } catch (_) { /* 아래에서 */ } if (j && j.ok) return j; throw new Error((j && tr.said(j.error)) || tr('앱이 설치된 컴퓨터에 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요.', 'Could not reach the computer where the app is installed. Please try again shortly.'));
  }
  async function open(key) {
    const t = track(key), id = t && idOf(t); if (!id) return; let x; try { x = await ask(`/api/export/${id}`); } catch (e) { closeSheet('sheet-menu'); toast(e.message, 5000); return; }
    const many = x.versions > 1 ? `${tr(`버전 ${x.versions}개`, `${tr.n(x.versions, 'version')}`)}` : '', line = (kind, n, size, s, gold) => `<div class="xrow"><span class="c"><span class="n">${n}<b>${mb(size)}</b></span><span class="s">${s}</span></span><button class="btn${gold ? ' gold' : ''}" type="button" data-act="song-get" data-v="${id}" data-k="${kind}" aria-label="${tr(`${n} 받기`, `Download ${n}`)}">${tr('받기', 'Download')}</button></div>`;
    menuSheet(`<div class="mt">${tr('곡 파일로 내보내기', 'Export as a piece file')}</div>${menuHead({ ...t, who: '', ver: many && `${tr(`${many} 모두`, `${many}, all`)}` })}${line('base', tr('곡 파일', 'Piece file'), x.base, `${tr(`${many && `${many}, `}연주, 악보, 표지, 해설`, `${many ? `${many}, ` : ''}performance, score, cover, guide`)}`, true)}${x.extra ? line('extra', x.solo ? tr('악기별 소리', 'Instrument sounds') : tr('피아노 음색', 'Piano sounds'), x.extra, `${tr(`곡 파일과 함께 엽니다${x.extra > 5e7 ? tr(' · 와이파이 권장', ' · Wi-Fi recommended') : ''}`, `Open together with the piece file${x.extra > 5e7 ? tr(' · 와이파이 권장', ' · Wi-Fi recommended') : ''}`)}`) : ''}${x.rights === 'private' ? `<p class="xwarn">${tr('<b>개인 감상용이 든 곡입니다</b>내 기기에서만 들으세요. 남에게 주거나 인터넷에 올리면 안 됩니다.', '<b>This piece includes parts for personal listening only</b>Listen on your own devices. Do not give it to others or post it online.')}</p>` : x.rights === 'unknown' ? `<p class="off-note" style="margin:10px 0 0">${tr('나눠도 되는지 아직 확인하지 않은 곡입니다. 지금은 내 기기에서만 들으세요.', 'We have not confirmed whether this piece can be shared. For now, listen on your own devices only.')}</p>` : ''}`, tr('곡 파일로 내보내기', 'Export as a piece file'));
  }
  async function get(id, el) { // 서버가 묶고 나면 브라우저가 내려받는다
    if (busy) return; busy = true; el.textContent = tr('준비 중', 'Preparing'); el.setAttribute('aria-busy', 'true');
    try {
      const x = await ask(`/api/export/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: el.dataset.k }) }), a = document.createElement('a');
      a.href = x.url; a.download = x.name; a.hidden = true; document.body.append(a); a.click(); a.remove(); toast(`${tr(`내려받기를 시작했습니다. ${x.name} · ${mb(x.bytes)}`, `Download started. ${x.name} · ${mb(x.bytes)}`)}`, 5000);
    } catch (e) { toast(e.message, 5000); }
    busy = false; el.textContent = tr('받기', 'Download'); el.removeAttribute('aria-busy');
  }
  return { row, acts: { 'song-out': open, 'song-get': get } };
})();

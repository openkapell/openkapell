// 곡 목록. tools/package/list.py 가 packages/ 와 people/ 에서 만든다. 손으로 고치지 않는다: 패키지를 고친 뒤 다시 만든다
window.SONGS = {
"composers":{
"pachelbel":["파헬벨","요한 파헬벨",1653,1706,"","Johann Pachelbel"],
"bach":["바흐","요한 제바스티안 바흐",1685,1750,"03-31","Johann Sebastian Bach"],
"burns":["번스","로버트 번스",1759,1796,"01-25","Robert Burns"],
"chopin":["쇼팽","프레데리크 쇼팽",1810,1849,"03-01","Frédéric Chopin"],
"suppe":["주페","프란츠 폰 주페",1819,1895,"04-18","Franz von Suppé"],
"tchaikovsky":["차이콥스키","표트르 차이콥스키",1840,1893,"05-07","Pyotr Ilyich Tchaikovsky"],
"grieg":["그리그","에드바르 그리그",1843,1907,"06-15","Edvard Grieg"],
"satie":["사티","에리크 사티",1866,1925,"05-17","Erik Satie"]
},
"pieces":[
{"id":"pachelbel-canon","by":"pachelbel","title":"캐논 D장조","short":"캐논","cover":"pachelbel-canon-maru","files":[["pachelbel-canon-maru.mid","마루","세 바이올린의 돌림노래","현악 합주 · 하프시코드"]],"season":{"path":["봄"],"why":"낮은 반주에서 시작해 성부가 포개지며 따뜻하게 피어난다","by":"나래"},"themes":["strings"],"en":"Canon in D Major"},
{"id":"bach-cello1","by":"bach","title":"무반주 첼로 모음곡 1번 전주곡","short":"무반주 첼로 1번","cover":"bach-cello-suite1-prelude","files":[["bach-cello-suite1-prelude-chris.mid","Chris (첼로)","바닥음 보강: 마루 · CC0"]],"season":{"path":["가을"],"why":"따뜻하고 깊은 첼로 선율이 노래하다 여운을 남기며 차분히 잦아든다"},"themes":["strings"],"en":"Cello Suite No. 1 in G Major, BWV 1007: Prélude"},
{"id":"satie-gym1","by":"satie","title":"짐노페디 1번","short":"짐노페디 1번","cover":"satie-gymnopedie-1-maru","files":[["satie-gymnopedie-1-maru.mid","마루","느리고 담백하게","야마하 C5"]],"season":{"path":["겨울"],"why":"투명하고 서늘한 화음과 느린 여백이 끝까지 고요히 이어진다","by":"나래"},"en":"Gymnopédie No. 1"},
{"id":"chopin-et1","by":"chopin","title":"에튀드 op.10-1","short":"에튀드 1번","cover":"chopin-etude-10-1-maru","files":[["chopin-etude-10-1-maru.mid","마루","건반을 오르내리는 아르페지오","야마하 C5"]],"season":{"path":["여름"],"why":"저음 울림과 거침없이 솟구치는 아르페지오가 힘차게 터진다","by":"나래"},"en":"Étude in C Major, Op. 10 No. 1"},
{"id":"grieg-king","by":"grieg","title":"산속 마왕의 궁전에서","short":"산속 마왕의 궁전에서","cover":"grieg-mountain-king-maru","files":[["grieg-mountain-king-blaze-maru.mid","힘찬 오케스트라","원전 편성 · 17악기 · 금관과 큰북을 앞으로","쿵짝이 또렷한 추격"],["grieg-mountain-king-maru.mid","오케스트라","원전 편성 · 17악기","점점 빨라지는 추격"],["grieg-mountain-king-metal-maru.mid","메탈 밴드","메탈 밴드 · 기타와 드럼 · 10악기","전기 기타와 드럼"]],"season":{"path":["여름"],"why":"조용히 숨어드는 시작에서 가속과 함께 폭발적인 관현악 절정으로 치닫는다","by":"나래"},"themes":["practice"],"en":"Peer Gynt Suite No. 1, Op. 46: In the Hall of the Mountain King"},
{"id":"poet-peasant","by":"suppe","title":"시인과 농부 서곡","short":"시인과 농부","cover":"suppe-poet-and-peasant-maru-ring","files":[["suppe-poet-and-peasant-maru.mid","마루","첼로 독주 · 하프","원전 편성"]],"season":{"path":["겨울","봄","여름"],"why":"장중한 서주에서 경쾌한 왈츠를 거쳐 활기찬 질주와 대단원으로 터진다","by":"나래"},"en":"Dichter und Bauer (Poet and Peasant): Overture"},
{"id":"tchaik-december","by":"tchaikovsky","title":"사계 중 12월 · 크리스마스","short":"12월 크리스마스","cover":"tchaikovsky-seasons-december-maru","files":[["tchaikovsky-seasons-december-maru.mid","마루","귀에 익은 왈츠 · 도슨트","야마하 C5"]],"season":{"path":["겨울"],"why":"제목(12월) 예외 규칙에 따라 겨울로 둔다","by":"나래"},"themes":["waltz","christmas"],"en":"The Seasons, Op. 37a: December (Christmas)"},
{"id":"auld-lang-syne","by":"burns","title":"올드 랭 사인","short":"올드 랭 사인","cover":"auld-lang-syne-maru","files":[["auld-lang-syne-newyear-open-maru.mid","오케스트라","같은 악보와 지휘 · 자유 이용 소리"]],"season":{"path":["겨울","봄"],"why":"눈 덮인 밤에 말들이 떠나고, 종이 열두 번 울리면 풀밭에 해가 떠 양들이 뛰논다","by":"마루"},"themes":["newyear"],"en":"Auld Lang Syne"}
],
"versions":{
"pachelbel-canon-maru.mid":{"agent":"maru"},
"bach-cello-suite1-prelude-chris.mid":{"real":true},
"satie-gymnopedie-1-maru.mid":{"agent":"maru"},
"chopin-etude-10-1-maru.mid":{"agent":"maru"},
"grieg-mountain-king-blaze-maru.mid":{"agent":"maru"},
"grieg-mountain-king-maru.mid":{"agent":"maru"},
"grieg-mountain-king-metal-maru.mid":{"agent":"maru"},
"suppe-poet-and-peasant-maru.mid":{"agent":"maru"},
"tchaikovsky-seasons-december-maru.mid":{"agent":"maru"},
"auld-lang-syne-newyear-open-maru.mid":{"agent":"maru"}
},
"credits":{
"pachelbel-canon-maru.mid":"소리: MuseScore_General (MIT) · 악보: Mutopia 2047, Michael Fischer v. Mollard (CC BY 4.0)",
"bach-cello-suite1-prelude-chris.mid":"연주: Chris(위키미디어 공용 Fopseh), 2024 (CC0, 저작권 없음. 바닥음 보강·잔향·음량 조정: 마루) · 악보: Mutopia BWV 1007, Schirmer 1916 (저작권 없음)",
"satie-gymnopedie-1-maru.mid":"피아노 소리: Salamander Grand Piano V3, Alexander Holm (CC BY 3.0) · 악보: Mutopia 37 (저작권 없음)",
"chopin-etude-10-1-maru.mid":"피아노 소리: Salamander Grand Piano V3, Alexander Holm (CC BY 3.0) · 악보: Mutopia, Roland Goretzki (Public Domain)",
"grieg-mountain-king-blaze-maru.mid":"소리: 금관·타악 VSCO 2 Community Edition (CC0), 나머지 MuseScore_General (MIT) · 악보: Brandon Amaro 조판 총보 (저작권 포기)",
"grieg-mountain-king-maru.mid":"소리: MuseScore_General (MIT) · 악보: Brandon Amaro 조판 총보 (저작권 포기)",
"grieg-mountain-king-metal-maru.mid":"소리: MuseScore_General (MIT), 기타·베이스·오르간은 앰프 효과를 더함 · 악보: Brandon Amaro 조판 총보 (저작권 포기)",
"suppe-poet-and-peasant-maru.mid":"소리: MuseScore_General (MIT) · 악보: Jawher Matmati 조판 총보 (CC BY 3.0)",
"tchaikovsky-seasons-december-maru.mid":"피아노 소리: Salamander Grand Piano V3, Alexander Holm (CC BY 3.0) · 악보: Schirmer 1909 (저작권 만료)",
"auld-lang-syne-newyear-open-maru.mid":"소리: MuseScore_General (MIT), 말발굽과 손뼉 장단은 계산으로 만듦 · 가락: 스코틀랜드 옛 노래 (저작권 없음) · 편곡: 새로 씀"
},
"lead":{

},
"covers":{
"pachelbel-canon-maru":{"bg":"#1a1430","glow":"#33265c","make":"rounds"},
"bach-cello-suite1-prelude":{"bg":"#e9dcc3","c":{"s":"#7a2e1d"},"r":[0.1,0.43],"w":5.5,"a":0.92},
"satie-gymnopedie-1-maru":{"bg":"#e8e4da","hi":"#3f5d73","lo":"#a9b4b3","r":[0.12,0.45],"w":9,"a":0.95,"cap":6},
"chopin-etude-10-1-maru":{"bg":"#0d1b2e","glow":"#1b3350","make":"star"},
"grieg-mountain-king-maru":{"bg":"#10131a","glow":"#1c1a22","make":"chase"},
"suppe-poet-and-peasant-maru-ring":{"bg":"#b9c79c","c":{"s":"#24463a","b":"#b5482a","w":"#6d7f2f","p":"#fbf6e3","solo":"#7a2433","harp":"#fbf6e3"},"fat":{"solo_cello":1.7},"w":2.6,"a":0.66},
"tchaikovsky-seasons-december-maru":{"bg":"#7d1e25","hi":"#fbe9d8","lo":"#e8a596","r":[0.09,0.46],"w":5.5,"a":0.98},
"auld-lang-syne-maru":{"bg":"#141a45","glow":"#7a3a52","c":{"s":"#ffcf86","w":"#9fe0c0","b":"#ff927c","p":"#fff4dc"},"own":{"harp":"#bdb6ff"},"r":[0.1,0.46],"w":3,"a":0.8}
},
"bowing":{

},
"about":{"pieces":{
"pachelbel-canon":{"year":1919,"orig":"Canon in D Major"},
"bach-cello1":{"year":1720,"orig":"Cello Suite No. 1 in G Major, BWV 1007: Prélude"},
"satie-gym1":{"year":1888,"orig":"Gymnopédie No. 1"},
"chopin-et1":{"year":1833,"orig":"Étude in C Major, Op. 10 No. 1"},
"grieg-king":{"year":1875,"orig":"Peer Gynt Suite No. 1, Op. 46: In the Hall of the Mountain King"},
"poet-peasant":{"year":1846,"orig":"Dichter und Bauer (Poet and Peasant): Overture"},
"tchaik-december":{"year":1876,"orig":"The Seasons, Op. 37a: December (Christmas)"},
"auld-lang-syne":{"year":1788,"orig":"Auld Lang Syne"}
},"people":{
"pachelbel":{"find":"Pachelbel","from":"독일 뉘른베르크"},
"bach":{"find":"Bach","from":"독일 아이제나흐","face":1},
"burns":{"find":"Robert Burns","from":"스코틀랜드 앨러웨이"},
"chopin":{"find":"Chopin","from":"폴란드 젤라조바볼라","face":1},
"suppe":{"find":"Suppé","from":"달마티아 스플리트(지금의 크로아티아)","face":1},
"tchaikovsky":{"find":"Tchaikovsky","from":"러시아 봇킨스크","face":1},
"grieg":{"find":"Grieg","from":"노르웨이 베르겐","face":1},
"satie":{"find":"Satie","from":"프랑스 옹플뢰르","face":1}
}},
"texts":{
"pachelbel-canon":"6d2f637249",
"bach-cello1":"f7fb18c3af",
"satie-gym1":"3d35ccdf5c",
"chopin-et1":"1f988f2873",
"grieg-king":"77d98a372f",
"poet-peasant":"560e5dc0a8",
"tchaik-december":"387e79cfed",
"auld-lang-syne":"e6480bd6c5",
"who-pachelbel":"f502f75a54",
"who-bach":"c2b3433693",
"who-burns":"258fe4bb39",
"who-chopin":"dca2c3ef07",
"who-suppe":"471b90465d",
"who-tchaikovsky":"e9ebdc6920",
"who-grieg":"cc142db111",
"who-satie":"a532d9fb7e",
"all":"bd2aedf2ec"
},
"en":{
"composers":{"pachelbel":["Pachelbel","Johann Pachelbel"],"bach":["Bach","Johann Sebastian Bach"],"burns":["Burns","Robert Burns"],"chopin":["Chopin","Frédéric Chopin"],"suppe":["Suppé","Franz von Suppé"],"tchaikovsky":["Tchaikovsky","Pyotr Ilyich Tchaikovsky"],"grieg":["Grieg","Edvard Grieg"],"satie":["Satie","Erik Satie"]},
"pieces":{"pachelbel-canon":{"short":"Canon","files":{"pachelbel-canon-maru.mid":["Maru","A round for three violins","Strings · Harpsichord"]}},"bach-cello1":{"short":"Cello Suite No. 1","files":{"bach-cello-suite1-prelude-chris.mid":["Chris (cello)","Low notes brought out by Maru · CC0"]}},"satie-gym1":{"short":"Gymnopédie No. 1","files":{"satie-gymnopedie-1-maru.mid":["Maru","Slow and plain","Yamaha C5"]}},"chopin-et1":{"short":"Étude No. 1","files":{"chopin-etude-10-1-maru.mid":["Maru","Arpeggios up and down the keyboard","Yamaha C5"]}},"grieg-king":{"short":"In the Hall of the Mountain King","files":{"grieg-mountain-king-blaze-maru.mid":["Grand orchestra","Original scoring · 17 instruments · Brass and bass drum in front","A chase with a clear oom-pah"],"grieg-mountain-king-maru.mid":["Orchestra","Original scoring · 17 instruments","A chase that gets faster and faster"],"grieg-mountain-king-metal-maru.mid":["Metal band","Metal band · Guitars and drums · 10 instruments","Electric guitars and drums"]}},"poet-peasant":{"short":"Poet and Peasant","files":{"suppe-poet-and-peasant-maru.mid":["Maru","Cello solo · Harp","Original scoring"]}},"tchaik-december":{"short":"December (Christmas)","files":{"tchaikovsky-seasons-december-maru.mid":["Maru","The familiar waltz · With commentary","Yamaha C5"]}},"auld-lang-syne":{"short":"Auld Lang Syne","files":{"auld-lang-syne-newyear-open-maru.mid":["Orchestra","Same score and conducting · Free sounds"]}}},
"credits":{"pachelbel-canon-maru.mid":"Sound: MuseScore_General (MIT) · Score: Mutopia 2047, Michael Fischer v. Mollard (CC BY 4.0)","bach-cello-suite1-prelude-chris.mid":"Played by Chris (Fopseh on Wikimedia Commons), 2024 (CC0, no copyright. Low notes, reverb and level adjusted by Maru) · Score: Mutopia BWV 1007, Schirmer 1916 (public domain)","satie-gymnopedie-1-maru.mid":"Piano sound: Salamander Grand Piano V3, Alexander Holm (CC BY 3.0) · Score: Mutopia 37 (public domain)","chopin-etude-10-1-maru.mid":"Piano sound: Salamander Grand Piano V3, Alexander Holm (CC BY 3.0) · Score: Mutopia, Roland Goretzki (Public Domain)","grieg-mountain-king-blaze-maru.mid":"Sound: brass and percussion VSCO 2 Community Edition (CC0), the rest MuseScore_General (MIT) · Score: full score engraved by Brandon Amaro (copyright waived)","grieg-mountain-king-maru.mid":"Sound: MuseScore_General (MIT) · Score: full score engraved by Brandon Amaro (copyright waived)","grieg-mountain-king-metal-maru.mid":"Sound: MuseScore_General (MIT), with amp effects on guitar, bass and organ · Score: full score engraved by Brandon Amaro (copyright waived)","suppe-poet-and-peasant-maru.mid":"Sound: MuseScore_General (MIT) · Score: full score engraved by Jawher Matmati (CC BY 3.0)","tchaikovsky-seasons-december-maru.mid":"Piano sound: Salamander Grand Piano V3, Alexander Holm (CC BY 3.0) · Score: Schirmer 1909 (copyright expired)","auld-lang-syne-newyear-open-maru.mid":"Sound: MuseScore_General (MIT), with computed hoofbeats and claps · Tune: traditional Scottish (public domain) · Arrangement: newly written"},
"people":{"pachelbel":{"find":"Pachelbel","from":"Nuremberg, Germany"},"bach":{"find":"Bach","from":"Eisenach, Germany","face":1},"burns":{"find":"Robert Burns","from":"Alloway, Scotland"},"chopin":{"find":"Chopin","from":"Żelazowa Wola, Poland","face":1},"suppe":{"find":"Suppé","from":"Split, Dalmatia (now Croatia)","face":1},"tchaikovsky":{"find":"Tchaikovsky","from":"Votkinsk, Russia","face":1},"grieg":{"find":"Grieg","from":"Bergen, Norway","face":1},"satie":{"find":"Satie","from":"Honfleur, France","face":1}},
"texts":{"pachelbel-canon":"6eb20869ee","bach-cello1":"8d8e954819","satie-gym1":"aeac919f81","chopin-et1":"acda287037","grieg-king":"030275916d","poet-peasant":"dbe3f07ba5","tchaik-december":"1daa3b1ed5","auld-lang-syne":"7bab658e43","who-pachelbel":"fa6d46c91c","who-bach":"a0769277f3","who-burns":"73dff049b8","who-chopin":"b41c203a5d","who-suppe":"078a2b8359","who-tchaikovsky":"7c69c089ae","who-grieg":"ef9644c06b","who-satie":"85f35de2ff","all":"8e08f72936"}
}
};
// 화면이 부르는 이름
window.ABOUT = window.SONGS.about; window.BOWING = window.SONGS.bowing; window.DEFAULT_ESSAYS = {}; // 해설과 긴 글은 texts.js 가 그 곡을 열 때 받아 채운다

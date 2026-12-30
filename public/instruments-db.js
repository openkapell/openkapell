// 범용 오케스트라 악기 백과 & General MIDI / 트랙명 자동 매핑
// row: 0=독주(스포트라이트), 1=현악, 2=목관, 3=금관, 4=타악/건반

window.tr = window.tr || Object.assign((ko) => ko, { en: false, loc: 'ko-KR' }); // 화면 밖(서버, 도구, 시험)에서 읽을 때는 lang.js 가 없다. 한국어로 준다
window.INSTRUMENT_CATALOG = {
  solo_violin: {
    id: 'solo_violin', name: '독주 바이올린', en: 'Solo Violin', family: '협주 독주자', row: 0, color: '#f59e0b',
    desc: tr('지휘자 바로 왼쪽 앞에 서서 오케스트라 전체와 대화를 나누는 협주곡의 주인공입니다.', 'The star of a concerto, standing just to the left of the conductor and talking with the whole orchestra.'),
    hint: tr('가장 또렷하고 빛나며, 화려한 기교와 노래를 자유롭게 펼치는 소리', 'The clearest, brightest sound, free to show off and to sing'),
    wave: 'sawtooth', filterFreq: 2500, sampleNote: 587.33
  },
  solo_piano: {
    id: 'solo_piano', name: '피아노', en: 'Piano', family: '건반 · 협주', row: 0, color: '#eab308',
    desc: tr('88개 건반으로 화음과 선율을 동시에 그려내는 작은 오케스트라 같은 악기입니다.', 'With 88 keys it plays harmony and melody at once, like a small orchestra.'),
    hint: tr('또렷하게 울려 퍼졌다가 부드럽게 사그라드는 맑은 타건 소리', 'Clear notes that ring out, then gently fade'),
    wave: 'triangle', filterFreq: 2400, sampleNote: 440.00
  },
  violin1: {
    id: 'violin1', name: '제1바이올린', en: '1st Violin', family: '현악기', row: 1, color: '#3b82f6',
    desc: tr('오케스트라에서 가장 높은 현악 소리를 내며 주선율을 이끌어 가는 리더입니다.', 'The leader. It plays the highest string part and usually carries the main melody.'),
    hint: tr('매끄럽고 빛나며, 가장 잘 들리는 높은 현악 선율', 'Smooth and bright, the high string melody you notice first'),
    wave: 'sawtooth', filterFreq: 2100, sampleNote: 587.33
  },
  violin2: {
    id: 'violin2', name: '제2바이올린', en: '2nd Violin', family: '현악기', row: 1, color: '#60a5fa',
    desc: tr('제1바이올린 바로 아래에서 화음을 채워 넣어 소리에 입체감을 더합니다.', 'Fills in the harmony just below the first violins and gives the sound its depth.'),
    hint: tr('주선율 아래를 감싸며 풍성함을 채워 주는 따뜻한 결', 'A warm layer that wraps around the melody from below'),
    wave: 'sawtooth', filterFreq: 1650, sampleNote: 440.00
  },
  viola: {
    id: 'viola', name: '비올라', en: 'Viola', family: '현악기', row: 1, color: '#6366f1',
    desc: tr('바이올린과 첼로의 중간 음역으로, 사람의 중저음 목소리처럼 포근합니다.', 'Sits between the violin and the cello, as cozy as a low speaking voice.'),
    hint: tr('화려하기보다 깊고 묵직하게 속을 채우는 중음', 'Not showy, but deep and full in the middle'),
    wave: 'triangle', filterFreq: 1150, sampleNote: 349.23
  },
  cello: {
    id: 'cello', name: '첼로', en: 'Cello', family: '현악기', row: 1, color: '#8b5cf6',
    desc: tr('사람의 노래 목소리에 가장 가깝고 감정이 풍부한 저음 현악기입니다.', 'A low string instrument full of feeling, the closest of all to a singing voice.'),
    hint: tr('가슴이 울리는 듯한 깊고 따뜻한 저음·중저음', 'Deep and warm, a low sound you feel in your chest'),
    wave: 'sawtooth', filterFreq: 780, sampleNote: 196.00
  },
  contrabass: {
    id: 'contrabass', name: '콘트라베이스', en: 'Double Bass', family: '현악기', row: 1, color: '#7c3aed',
    desc: tr('오케스트라에서 가장 크고 낮은 소리로 전체의 바닥을 잡아 주는 주춧돌입니다.', 'The largest and lowest of the strings. It is the foundation the whole orchestra stands on.'),
    hint: tr('귀보다 바닥과 가슴으로 느껴지는 묵직한 저음', 'A heavy low sound you feel in the floor more than hear'),
    wave: 'triangle', filterFreq: 360, sampleNote: 98.00
  },
  strings_ens: {
    id: 'strings_ens', name: '현악 합주', en: 'String Ensemble', family: '현악기', row: 1, color: '#3b82f6',
    desc: tr('바이올린·비올라·첼로·베이스가 한 덩어리로 숨을 맞춰 풍성한 바다 같은 화음을 만듭니다.', 'Violins, violas, cellos and basses breathing as one, making harmonies as wide as the sea.'),
    hint: tr('넓고 부드럽게 공간을 감싸는 활의 합주 울림', 'A broad, soft sound of many bows all around you'),
    wave: 'sawtooth', filterFreq: 1400, sampleNote: 329.63
  },
  harp: {
    id: 'harp', name: '하프', en: 'Harp', family: '현악기', row: 1, color: '#a855f7',
    desc: tr('손가락으로 줄을 뜯어 물결처럼 반짝이는 아르페지오를 만들어 냅니다.', 'Fingers pluck the strings to make sparkling arpeggios that move like waves.'),
    hint: tr('물방울이 흩어지듯 영롱하고 투명하게 번지는 소리', 'Clear and bright, like drops of water scattering'),
    wave: 'sine', filterFreq: 2600, sampleNote: 523.25
  },
  piccolo: {
    id: 'piccolo', name: '피콜로', en: 'Piccolo', family: '목관악기', row: 2, color: '#14b8a6',
    desc: tr('플루트의 절반 크기지만 한 옥타브 더 높은 반짝이는 고음을 냅니다.', 'Half the size of a flute and an octave higher, with a sparkling top.'),
    hint: tr('오케스트라 전체를 뚫고 나오는 맑고 날카로운 고음', 'A clear, sharp high note that cuts through the whole orchestra'),
    wave: 'sine', filterFreq: 4200, sampleNote: 1046.50
  },
  flute: {
    id: 'flute', name: '플루트', en: 'Flute', family: '목관악기', row: 2, color: '#10b981',
    desc: tr('은빛 관에 바람을 불어 맑고 투명한 목소리를 내는 목관의 꽃입니다.', 'Air blown across a silver tube gives this flower of the woodwinds its clear voice.'),
    hint: tr('바람 결이 살짝 섞인 맑고 가벼운 높은 소리', 'Light, clear and high, with a little breath in it'),
    wave: 'sine', filterFreq: 3000, sampleNote: 783.99
  },
  oboe: {
    id: 'oboe', name: '오보에', en: 'Oboe', family: '목관악기', row: 2, color: '#059669',
    desc: tr('오케스트라 조율의 기준음(라)을 내는 악기로, 애절하고 또렷한 음색을 가집니다.', 'It gives the A that the orchestra tunes to. Its sound is plaintive and easy to pick out.'),
    hint: tr('살짝 코맹맹이 같으면서도 맑고 서정적인 독백 소리', 'A little nasal, yet clear and lyrical, like someone thinking aloud'),
    wave: 'sawtooth', filterFreq: 1450, sampleNote: 440.00
  },
  english_horn: {
    id: 'english_horn', name: '잉글리시 호른', en: 'English Horn', family: '목관악기', row: 2, color: '#047857',
    desc: tr('오보에보다 길고 낮아, 깊고 쓸쓸한 그리움의 선율을 노래합니다.', 'Longer and lower than the oboe, it sings deep, lonely melodies of longing.'),
    hint: tr('오보에보다 한결 낮고 따뜻한 가을 오후 같은 목소리', 'Lower and warmer than an oboe, like a late autumn afternoon'),
    wave: 'sawtooth', filterFreq: 1150, sampleNote: 349.23
  },
  clarinet: {
    id: 'clarinet', name: '클라리넷', en: 'Clarinet', family: '목관악기', row: 2, color: '#22c55e',
    desc: tr('속삭이는 저음부터 맑은 고음까지 둥글고 부드럽게 노래하는 나무 관악기입니다.', 'A wooden instrument that sings smoothly, from whispered low notes to clear high ones.'),
    hint: tr('모서리가 둥글고 부드럽게 번지는 따뜻한 나무 울림', 'Warm and woody, with rounded edges'),
    wave: 'triangle', filterFreq: 1550, sampleNote: 493.88
  },
  bassoon: {
    id: 'bassoon', name: '바순', en: 'Bassoon', family: '목관악기', row: 2, color: '#16a34a',
    desc: tr('목관악기 중 가장 낮은 소리를 담당하며, 유머와 깊은 사색을 모두 표현합니다.', 'The low voice of the woodwinds, equally good at jokes and at deep thought.'),
    hint: tr('낮고 약간 건조하면서도 정겨운 나무 울림', 'Low, a little dry, and friendly'),
    wave: 'sawtooth', filterFreq: 540, sampleNote: 146.83
  },
  horn: {
    id: 'horn', name: '호른', en: 'French Horn', family: '금관악기', row: 3, color: '#f97316',
    desc: tr('금관의 웅장함과 목관의 부드러움을 모두 품어 숲이나 노을을 떠올리게 합니다.', 'As grand as brass and as gentle as a woodwind, it brings forests and sunsets to mind.'),
    hint: tr('멀리서 메아리치듯 둥글고 넉넉하게 퍼지는 금관 소리', 'Round, generous brass, like an echo from far away'),
    wave: 'triangle', filterFreq: 900, sampleNote: 261.63
  },
  trumpet: {
    id: 'trumpet', name: '트럼펫', en: 'Trumpet', family: '금관악기', row: 3, color: '#ea580c',
    desc: tr('금관 중 가장 밝고 찬란한 고음으로 팡파르와 클라이맥스를 빛냅니다.', 'The brightest of the brass. It lights up fanfares and climaxes.'),
    hint: tr('또렷하고 찬란하게 뻗어 나가는 금속성 울림', 'Metallic and brilliant, reaching straight out'),
    wave: 'sawtooth', filterFreq: 2000, sampleNote: 523.25
  },
  trombone: {
    id: 'trombone', name: '트롬본', en: 'Trombone', family: '금관악기', row: 3, color: '#dc2626',
    desc: tr('슬라이드를 밀고 당겨 장엄하고 힘 있는 중저음 금관 화음을 만듭니다.', 'The player moves a slide in and out to make solemn, powerful harmonies.'),
    hint: tr('넓고 장엄하게 공간을 채우는 묵직한 금관 소리', 'Wide, weighty brass that fills the room'),
    wave: 'sawtooth', filterFreq: 700, sampleNote: 146.83
  },
  tuba: {
    id: 'tuba', name: '튜바', en: 'Tuba', family: '금관악기', row: 3, color: '#b91c1c',
    desc: tr('금관악기 중 가장 크고 낮은 소리로 오케스트라의 바닥을 강하게 울립니다.', 'The largest and lowest of the brass, shaking the floor of the orchestra.'),
    hint: tr('웅장하고 묵직하게 깔리는 가장 낮은 금관 저음', 'The deepest brass, broad and heavy underneath'),
    wave: 'triangle', filterFreq: 320, sampleNote: 73.42
  },
  timpani: {
    id: 'timpani', name: '팀파니', en: 'Timpani', family: '타악기', row: 4, color: '#ec4899',
    desc: tr('구리 솥 모양의 큰 북으로 정확한 음높이를 내며 오케스트라의 심장 박동을 맡습니다.', 'Large copper bowls with exact pitches. They are the heartbeat of the orchestra.'),
    hint: tr('천둥이 멀리서 울리듯 낮고 둥글게 깔리는 북 소리', 'Low and round, like thunder in the distance'),
    wave: 'sine', filterFreq: 220, sampleNote: 82.41
  },
  cymbals: {
    id: 'cymbals', name: '심벌즈', en: 'Cymbals', family: '타악기', row: 4, color: '#f43f5e',
    desc: tr('두 개의 놋쇠 원반을 부딪쳐 곡의 절정 순간을 화려하게 터뜨립니다.', 'Two brass discs struck together to set off the peak of the music.'),
    hint: tr('짜랑— 하고 공기를 가르며 번지는 금속성 빛깔', 'A crash of metal that spreads through the air'),
    wave: 'sawtooth', filterFreq: 4800, sampleNote: 1200
  },
  bass_drum: {
    id: 'bass_drum', name: '큰북', en: 'Bass Drum', family: '타악기', row: 4, color: '#e11d48',
    desc: tr('웅장한 타격으로 극적인 긴장감과 폭발력을 만들어 내는 대형 북입니다.', 'A very large drum whose strokes build tension and explode.'),
    hint: tr('가슴을 쿵 하고 울리는 깊고 강한 타격음', 'A deep, strong thump in your chest'),
    wave: 'sine', filterFreq: 140, sampleNote: 55.00
  },
  snare: {
    id: 'snare', name: '작은북', en: 'Snare Drum', family: '타악기', row: 4, color: '#db2777',
    desc: tr('행진곡의 리듬이나 긴장감 넘치는 드럼롤(두두두두)을 담당합니다.', 'It plays march rhythms and tense drum rolls.'),
    hint: tr('찰랑거리는 금속 줄 울림이 섞인 경쾌한 타격음', 'A crisp stroke with a rattle of metal wires'),
    wave: 'triangle', filterFreq: 2400, sampleNote: 220.00
  },
  percussion_other: {
    id: 'percussion_other', name: '타악기(트라이앵글 등)', en: 'Percussion', family: '타악기', row: 4, color: '#be185d',
    desc: tr('트라이앵글·글로켄슈필·탬버린 등 색채와 반짝임을 더하는 타악기들입니다.', 'Triangle, glockenspiel, tambourine and others that add color and sparkle.'),
    hint: tr('짧고 선명하게 반짝이며 리듬에 포인트를 주는 소리', 'Short, bright flashes that point up the rhythm'),
    wave: 'sine', filterFreq: 3600, sampleNote: 1567.98
  }
};

// 사진: 위키미디어 공용. by=찍은 이, lic=이용 조건, url=원본 쪽
window.INSTRUMENT_PHOTOS = {
  "violin": {
    "by": "Just plain Bill",
    "lic": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:Violin_VL100.png",
    "fit": "contain",
    "w": 399,
    "h": 654
  },
  "viola": {
    "by": "Just plain Bill",
    "lic": "Public domain",
    "url": "https://commons.wikimedia.org/wiki/File:Bratsche.jpg",
    "fit": "contain",
    "w": 452,
    "h": 720
  },
  "cello": {
    "by": "Georg Feitscher",
    "lic": "CC BY 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Cello_front_side.png",
    "fit": "contain",
    "w": 404,
    "h": 670
  },
  "contrabass": {
    "by": "AndrewKepert",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:AGK_bass1_full.jpg",
    "fit": "contain",
    "w": 456,
    "h": 697
  },
  "strings_ens": {
    "by": "Jordan Fischer from Chicago",
    "lic": "CC BY 2.0",
    "url": "https://commons.wikimedia.org/wiki/File:Chicago_Symphony_Orchestra_2005.jpg",
    "fit": "cover",
    "w": 500,
    "h": 365
  },
  "harp": {
    "by": "N.S.M. s.p.a.",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Salvi_harp_Diana.jpg",
    "fit": "contain",
    "w": 313,
    "h": 720
  },
  "piccolo": {
    "by": "Caesura",
    "lic": "Public domain",
    "url": "https://commons.wikimedia.org/wiki/File:Piccolo.jpg",
    "fit": "contain",
    "w": 456,
    "h": 132
  },
  "flute": {
    "by": "Tubamirum",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Fl%C3%BBte_traversi%C3%A8re.png",
    "fit": "contain",
    "w": 500,
    "h": 195
  },
  "alto_flute": {
    "by": "Yamaha Corporation",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Flute_YFL-A421U.png",
    "fit": "contain",
    "w": 500,
    "h": 64
  },
  "oboe": {
    "by": tr("Fratelli Patricola (편집 Gisbert K)", 'Fratelli Patricola (edited by Gisbert K)'),
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Oboe_Patricola_Artista_PT1.jpg",
    "fit": "contain",
    "w": 500,
    "h": 337
  },
  "english_horn": {
    "by": "Hustvedt",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:English_Horn_picture.jpg",
    "fit": "contain",
    "w": 461,
    "h": 465
  },
  "clarinet": {
    "by": "Leitner & Kraus GmbH",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Leitner%2BKraus_410_320.png",
    "fit": "contain",
    "w": 720,
    "h": 374,
    "note": tr("가로로 돌려 실음", 'turned sideways')
  },
  "bass_clarinet": {
    "by": "Gisbert König",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:BC_basscl_Prestige_1193_%2B_Yamaha_VCL_622.jpg",
    "fit": "contain",
    "w": 460,
    "h": 720
  },
  "bassoon": {
    "by": "Yamaha Corporation",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Bassoon_YFG-812_II.tif",
    "fit": "contain",
    "w": 720,
    "h": 106,
    "note": tr("가로로 돌려 실음", 'turned sideways')
  },
  "contrabassoon": {
    "by": "Buffet Crampon",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Kontrafagott_W._Schreiber.jpg",
    "fit": "contain",
    "w": 500,
    "h": 152
  },
  "saxophone": {
    "by": tr("Yamaha Corporation (배경 지움 Habitator terrae)", 'Yamaha Corporation (background removed by Habitator terrae)'),
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Saxophone_YAS-62.png",
    "fit": "contain",
    "w": 316,
    "h": 720
  },
  "horn": {
    "by": tr("Yamaha Corporation (배경 지움 Habitator terrae)", 'Yamaha Corporation (background removed by Habitator terrae)'),
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Horn_YHR-667V.png",
    "fit": "contain",
    "w": 500,
    "h": 321
  },
  "trumpet": {
    "by": "Yamaha Corporation",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Trumpet_YTR-8335LA_crop.jpg",
    "fit": "contain",
    "w": 472,
    "h": 157
  },
  "cornet": {
    "by": "Yamaha Corporation",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Cornet_YCR-6330II_crop.png",
    "fit": "contain",
    "w": 445,
    "h": 242
  },
  "trombone": {
    "by": "Yamaha Corporation",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Tenor_trombone_YSL-891Z_(re-crop).jpg",
    "fit": "contain",
    "w": 487,
    "h": 124
  },
  "bass_trombone": {
    "by": "Yamaha Corporation",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Bass_trombone_YBL-830_horizontal.tif",
    "fit": "contain",
    "w": 495,
    "h": 137
  },
  "euphonium": {
    "by": "Besson / Buffet Crampon",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:BC_Euphonium_ed1.jpg",
    "fit": "contain",
    "w": 458,
    "h": 720
  },
  "tuba": {
    "by": "Yamaha Corporation",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Bass_tuba_YFB-822.tif",
    "fit": "contain",
    "w": 440,
    "h": 720
  },
  "wagner_tuba": {
    "by": "University of Edinburgh",
    "lic": "CC BY 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:MIMEd_5973._Wagner_Tuba_in_Bb-F_Alexander.jpg",
    "fit": "contain",
    "w": 341,
    "h": 720
  },
  "timpani": {
    "by": "Guido Rückel",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:HardtkePauken.jpg",
    "fit": "cover",
    "w": 500,
    "h": 353
  },
  "snare": {
    "by": "Englishteacher68",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Pearl_Reference_Snare_drum.jpg",
    "fit": "cover",
    "w": 480,
    "h": 720
  },
  "bass_drum": {
    "by": "Yooperz",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Mounted_concert_bass_drum.jpg",
    "fit": "cover",
    "w": 469,
    "h": 720
  },
  "cymbals": {
    "by": "Andrew Alder",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Aaclashcymbals.jpg",
    "fit": "cover",
    "w": 500,
    "h": 265
  },
  "triangle": {
    "by": tr("작가 미상", 'Unknown'),
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Triangle_001.jpg",
    "fit": "cover",
    "w": 500,
    "h": 375
  },
  "tambourine": {
    "by": "Xelo2004",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Pandei_exter.jpg",
    "fit": "cover",
    "w": 400,
    "h": 334
  },
  "tamtam": {
    "by": "Andrew Alder",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Chau_gong.jpg",
    "fit": "cover",
    "w": 250,
    "h": 178
  },
  "glockenspiel": {
    "by": "flamurai",
    "lic": "Public domain",
    "url": "https://commons.wikimedia.org/wiki/File:Glockenspiel-malletech.jpg",
    "fit": "contain",
    "w": 499,
    "h": 258
  },
  "xylophone": {
    "by": "Roumpf",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Xylophone.jpg",
    "fit": "cover",
    "w": 500,
    "h": 310
  },
  "marimba": {
    "by": "Marimbaone",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Marimba_One_4000_Series.jpg",
    "fit": "cover",
    "w": 500,
    "h": 253
  },
  "vibraphone": {
    "by": "Drummerfrodo",
    "lic": "Public domain",
    "url": "https://commons.wikimedia.org/wiki/File:Vibraphones.jpg",
    "fit": "cover",
    "w": 500,
    "h": 375
  },
  "tubular_bells": {
    "by": "Xylosmygame",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Yamaha_Deagan_chimes_(from_LA_Percussion_Rentals).jpg",
    "fit": "cover",
    "w": 426,
    "h": 720
  },
  "castanets": {
    "by": "Rijksmuseum",
    "lic": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:Castagnetten,_BK-NM-11430-78.jpg",
    "fit": "cover",
    "w": 500,
    "h": 390
  },
  "wood_block": {
    "by": "Ferbr1",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Dos_bloques.JPG",
    "fit": "cover",
    "w": 500,
    "h": 312
  },
  "sleigh_bells": {
    "by": "Richard Wheeler at en.wikipedia",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Sleigh_Bells.jpg",
    "fit": "contain",
    "w": 431,
    "h": 226
  },
  "solo_piano": {
    "by": "Gryffindor",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Steinway_Vienna_002.JPG",
    "fit": "cover",
    "w": 500,
    "h": 594
  },
  "celesta": {
    "by": "Schiedmayer Celesta GmbH",
    "lic": "CC BY-SA 4.0",
    "url": "https://commons.wikimedia.org/wiki/File:Celesta_Schiedmayer_Studio.jpg",
    "fit": "contain",
    "w": 402,
    "h": 326
  },
  "harpsichord": {
    "by": "Gérard Janot",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:ClavecinRuckers%26Taskin.JPG",
    "fit": "cover",
    "w": 500,
    "h": 667
  },
  "organ": {
    "by": "Manuel Greim",
    "lic": "CC BY-SA 3.0",
    "url": "https://commons.wikimedia.org/wiki/File:Hauptorgel_im_Dom_zu_Speyer.jpg",
    "fit": "cover",
    "w": 500,
    "h": 342
  },
  "electric_guitar": {
    "by": "Pinotto992",
    "lic": "CC0",
    "url": "https://commons.wikimedia.org/wiki/File:Les_Paul_Custom.jpg",
    "fit": "cover",
    "w": 295,
    "h": 585
  },
  "bass_guitar": {
    "by": "Octagon",
    "lic": "Public domain",
    "url": "https://commons.wikimedia.org/wiki/File:70%27s_Fender_Jazz_Bass.jpg",
    "fit": "contain",
    "w": 228,
    "h": 720
  },
  "rock_organ": {
    "by": "Cliff",
    "lic": "CC BY 2.0",
    "url": "https://commons.wikimedia.org/wiki/File:Hammond_B3_at_RCA_Studio_B.jpg",
    "fit": "cover",
    "w": 598,
    "h": 500
  },
  "drum_kit": {
    "by": "Stephan Czuratis",
    "lic": "CC BY-SA 2.5",
    "url": "https://commons.wikimedia.org/wiki/File:2006-07-06_drum_set.jpg",
    "fit": "cover",
    "w": 599,
    "h": 640
  }
};

// ===== 2026-12-22 확장: 관현악 편성에 쓰이는 악기 전체 =====
// short: 무대 좌석 이름, tone: 어두운 화면용 색, ord: 같은 줄에서 왼쪽→오른쪽 순서, photo: 사진 파일 이름
(function extendCatalog() {
  const C = window.INSTRUMENT_CATALOG;
  const add = (id, name, short, en, family, row, tone, desc, hint, more = {}) => {
    C[id] = { id, name, en, family, row, color: tone, desc, hint, wave: 'triangle', filterFreq: 2000, sampleNote: 440, ...more, short, tone };
  };
  add('solo_cello', '독주 첼로', tr('독주 첼로', 'Solo Cello'), 'Solo Cello', '협주 독주자', 0, '#e8c15c', tr('지휘자 앞 작은 단 위에 앉아 오케스트라와 마주 이야기하는 협주곡의 주인공입니다.', 'The star of a cello concerto, seated on a small platform before the conductor, face to face with the orchestra.'), tr('사람 목소리처럼 낮게 말하다가 높은 음에서 간절하게 노래하는 소리', 'Speaks low like a human voice, then pleads and sings up high'), { sampleNote: 220 });
  add('alto_flute', '알토 플루트', tr('알토플루트', 'Alto Flute'), 'Alto Flute', '목관악기', 2, '#4fd6b8', tr('플루트보다 길고 음이 낮아, 머리 부분을 구부려 만든 것도 있습니다. 어둡고 부드러운 색이 필요할 때 등장합니다.', 'Longer and lower than the flute, sometimes with a bent head. It appears when a dark, soft color is needed.'), tr('바람이 많이 섞인 듯 나직하고 포근한 플루트 소리', 'A quiet, cozy flute sound with plenty of breath'), { sampleNote: 293.66 });
  add('bass_clarinet', '베이스 클라리넷', tr('베이스클라', 'Bass Clar.'), 'Bass Clarinet', '목관악기', 2, '#8fd05f', tr('클라리넷을 한 옥타브 낮춘 악기입니다. 아래쪽 금속 나팔이 위로 굽어 있어 알아보기 쉽습니다.', 'A clarinet an octave lower. Look for the metal bell curving up at the bottom.'), tr('속이 빈 나무통이 울리는 듯 어둡고 매끄러운 낮은 소리', 'Dark, smooth and low, like a hollow tree'), { sampleNote: 146.83 });
  add('contrabassoon', '콘트라바순', tr('콘트라바순', 'Contrabsn.'), 'Contrabassoon', '목관악기', 2, '#a9b84f', tr('관을 다 펴면 5미터가 넘는, 목관에서 가장 낮은 악기입니다. 콘트라베이스와 함께 바닥을 받칩니다.', 'The lowest woodwind. Stretched out, its tube is over five meters long. It supports the floor with the double basses.'), tr('음이라기보다 떨림으로 느껴지는 굵고 거친 저음', 'So low and rough you feel it as a tremble more than a note'), { sampleNote: 65.41 });
  add('saxophone', '색소폰', tr('색소폰', 'Sax'), 'Saxophone', '목관악기', 2, '#c6d66b', tr('몸은 금속이지만 나무 리드를 불어 소리 내므로 목관악기입니다. 라벨의 〈볼레로〉처럼 특별한 색이 필요할 때 초대됩니다.', 'The body is metal, but it is a woodwind because a wooden reed makes the sound. It is invited when a special color is needed, as in Ravel’s “Boléro”.'), tr('달콤하고 끈적하며 사람 목소리에 가까운 소리', 'Sweet and smooth, close to a human voice'), { sampleNote: 349.23 });
  add('cornet', '코넷', tr('코넷', 'Cornet'), 'Cornet', '금관악기', 3, '#ffd98a', tr('트럼펫을 짧게 감아 놓은 모양입니다. 관이 점점 넓어져 트럼펫보다 둥글고 다정한 소리가 납니다.', 'Like a trumpet wound up short. Its widening tube makes a rounder, friendlier sound.'), tr('트럼펫의 모서리를 둥글게 깎은 듯 부드러운 금관', 'Soft brass, like a trumpet with its corners rounded off'), { sampleNote: 466.16 });
  add('bass_trombone', '베이스 트롬본', tr('베이스트롬', 'Bass Trb.'), 'Bass Trombone', '금관악기', 3, '#f07a5e', tr('트롬본보다 관이 굵고 밸브가 더 달려 있습니다. 튜바와 함께 금관의 바닥을 단단하게 만듭니다.', 'A thicker tube than the trombone and an extra valve. With the tuba, it makes the floor of the brass solid.'), tr('크게 불면 종이를 찢는 듯한 날이 서는 묵직한 저음', 'A heavy low sound that tears like paper when played loud'), { sampleNote: 110 });
  add('euphonium', '유포니움', tr('유포니움', 'Euphonium'), 'Euphonium', '금관악기', 3, '#f4a86a', tr('작은 튜바처럼 생겼고 관악 합주에서는 첼로 같은 역할을 합니다. 홀스트의 〈행성〉에 나오는 테너 튜바 자리를 맡기도 합니다.', 'It looks like a small tuba and plays the part of a cello in wind bands. It sometimes takes the tenor tuba part in Holst’s “The Planets”.'), tr('둥글고 따뜻하게 노래하는 중저음 금관', 'Round, warm brass that sings in the low middle'), { sampleNote: 174.61 });
  add('wagner_tuba', '바그너 튜바', tr('바그너튜바', 'Wagner Tuba'), 'Wagner Tuba', '금관악기', 3, '#e0925a', tr('바그너가 〈니벨룽의 반지〉를 위해 만들게 한 악기입니다. 호른 연주자가 호른 마우스피스로 붑니다.', 'Wagner had it made for “The Ring of the Nibelung”. Horn players play it with a horn mouthpiece.'), tr('호른과 튜바의 중간, 안개 낀 듯 장중한 소리', 'Between a horn and a tuba, solemn as if in mist'), { sampleNote: 174.61 });
  add('triangle', '트라이앵글', tr('트라이앵글', 'Triangle'), 'Triangle', '타악기', 4, '#ffc4e6', tr('쇠막대를 세모로 구부린 작은 악기지만, 오케스트라가 아무리 커도 그 위로 들립니다.', 'Only a small steel bar bent into a triangle, yet you can hear it over the largest orchestra.'), tr('맑게 반짝이며 길게 남는 높은 울림', 'A clear, high ring that shines and lingers'), { sampleNote: 1567.98 });
  add('tambourine', '탬버린', tr('탬버린', 'Tambourine'), 'Tambourine', '타악기', 4, '#ff8fb5', tr('가죽을 씌운 둥근 틀에 작은 금속 방울이 달려 있습니다. 치고, 흔들고, 엄지로 문질러 소리 냅니다.', 'A round frame with a skin and small metal jingles. It is struck, shaken, or rubbed with the thumb.'), tr('찰랑거리는 방울과 짧은 북소리가 함께 나는 소리', 'Jingling metal together with a short drum sound'), { sampleNote: 880 });
  add('tamtam', '탐탐', tr('탐탐', 'Tam-tam'), 'Tam-tam', '타악기', 4, '#e07fa0', tr('정해진 음높이가 없는 커다란 징입니다. 죽음이나 재앙, 신비로운 장면을 알릴 때 자주 쓰입니다.', 'A very large gong with no fixed pitch. It often announces death, disaster or mystery.'), tr('낮게 시작해 쏴아 하고 부풀어 오르는 긴 울림', 'Starts low and swells into a long wash of sound'), { sampleNote: 110 });
  add('glockenspiel', '글로켄슈필', tr('글로켄슈필', 'Glock.'), 'Glockenspiel', '타악기', 4, '#f3b4ff', tr('작은 금속 판을 건반처럼 늘어놓고 단단한 채로 칩니다. 독일어로 ‘종 놀이’라는 뜻입니다.', 'Small metal bars laid out like a keyboard and struck with hard mallets. The name is German for “bell play”.'), tr('유리구슬이 구르는 듯 높고 또렷한 종소리', 'High, clear bells, like glass beads rolling'), { sampleNote: 1567.98 });
  add('xylophone', '실로폰', tr('실로폰', 'Xylophone'), 'Xylophone', '타악기', 4, '#ff9fd0', tr('단단한 나무 판을 채로 치는 악기입니다. 생상스는 〈동물의 사육제〉에서 화석의 뼈 소리로 썼습니다.', 'Hard wooden bars struck with mallets. Saint-Saëns used it for the bones of the fossils in “The Carnival of the Animals”.'), tr('메마르고 딱딱하게 톡톡 튀는 나무 소리', 'Dry, hard wood that pops and bounces'), { sampleNote: 1046.5 });
  add('marimba', '마림바', tr('마림바', 'Marimba'), 'Marimba', '타악기', 4, '#ff9a9a', tr('실로폰보다 크고 낮으며, 나무 판 아래 긴 공명관이 달려 있습니다.', 'Larger and lower than a xylophone, with long tubes under its wooden bars.'), tr('둥글고 따뜻하게 통통 울리는 나무 소리', 'Round, warm wood that bounces softly'), { sampleNote: 261.63 });
  add('vibraphone', '비브라폰', tr('비브라폰', 'Vibraphone'), 'Vibraphone', '타악기', 4, '#e6a8ff', tr('금속 판 아래 관 속에서 날개가 돌며 소리를 물결치게 합니다. 재즈와 현대 음악에서 특히 사랑받습니다.', 'Small discs spin in tubes under its metal bars and make the sound ripple. It is especially loved in jazz and modern music.'), tr('몽롱하게 떨리며 오래 남는 금속 울림', 'Dreamy metal that trembles and lasts'), { sampleNote: 349.23 });
  add('tubular_bells', '튜블러 벨', tr('튜블러벨', 'Tub. Bells'), 'Tubular Bells', '타악기', 4, '#d9b0ff', tr('긴 금속관을 매달아 망치로 칩니다. 교회 종을 무대 위로 옮겨 온 악기로 ‘차임’이라고도 부릅니다.', 'Long metal tubes, hung up and struck with a hammer. They bring church bells onto the stage and are also called chimes.'), tr('멀리 성당에서 들려오는 듯한 종소리', 'Bells from a church far away'), { sampleNote: 523.25 });
  add('castanets', '캐스터네츠', tr('캐스터네츠', 'Castanets'), 'Castanets', '타악기', 4, '#ffad8f', tr('조개처럼 마주 보는 나무 두 쪽을 맞부딪칩니다. 스페인풍 장면이면 거의 빠지지 않습니다.', 'Two pieces of wood that face each other like a shell and click together. Spanish scenes rarely go without them.'), tr('또르르 굴러가는 짧고 마른 나무 소리', 'Short, dry wood in a rolling patter'), { sampleNote: 987.77 });
  add('wood_block', '우드블록', tr('우드블록', 'Wood Block'), 'Wood Block', '타악기', 4, '#ffb59f', tr('속을 파낸 나무 토막을 채로 칩니다. 시계 소리나 말발굽을 흉내 낼 때도 씁니다.', 'A hollowed block of wood struck with a stick. It can imitate clocks and horses’ hooves.'), tr('또각, 하고 짧게 끊어지는 나무 소리', 'A short clop of wood'), { sampleNote: 783.99 });
  add('sleigh_bells', '썰매 방울', tr('썰매방울', 'Sleigh Bells'), 'Sleigh Bells', '타악기', 4, '#ffd0dc', tr('작은 방울 여러 개를 막대나 끈에 달아 흔듭니다. 말러 교향곡 4번은 이 소리로 시작합니다.', 'Small bells on a stick or strap that is shaken. Mahler’s Symphony No. 4 begins with this sound.'), tr('찰찰찰 가볍게 흔들리는 겨울 소리', 'A light, jingling sound of winter'), { sampleNote: 1318.5 });
  add('celesta', '첼레스타', tr('첼레스타', 'Celesta'), 'Celesta', '건반악기', 4, '#ffe08f', tr('작은 피아노처럼 생겼지만 속에서 망치가 금속 판을 칩니다. 차이콥스키 〈호두까기 인형〉의 별사탕 요정이 이 악기입니다.', 'It looks like a small piano, but hammers inside strike metal plates. It is the Sugar Plum Fairy in Tchaikovsky’s “The Nutcracker”.'), tr('오르골처럼 맑고 달콤한 높은 울림', 'High, clear and sweet, like a music box'), { sampleNote: 1046.5 });
  add('harpsichord', '하프시코드', tr('하프시코드', 'Harpsichord'), 'Harpsichord', '건반악기', 4, '#f2cf7a', tr('건반을 누르면 작은 갈고리가 줄을 뜯습니다. 피아노가 나오기 전 바로크 시대 합주의 중심이었습니다.', 'Press a key and a small hook plucks the string. It was at the center of Baroque ensembles before the piano.'), tr('찰랑찰랑 줄 뜯는 소리가 촘촘히 이어지는 건반', 'A keyboard of plucked strings, bright and closely packed'), { sampleNote: 440 });
  add('organ', '파이프 오르간', tr('오르간', 'Organ'), 'Pipe Organ', '건반악기', 4, '#eec46a', tr('수백에서 수천 개의 관에 바람을 넣어 소리 냅니다. 생상스 교향곡 3번에서는 오케스트라 전체를 감쌉니다.', 'Air blows through hundreds or thousands of pipes. In Saint-Saëns’s Symphony No. 3 it surrounds the whole orchestra.'), tr('공간 전체가 숨 쉬듯 끊기지 않고 밀려오는 울림', 'An endless wave of sound, as if the room itself were breathing'), { sampleNote: 261.63 });
  add('choir', '합창', tr('합창', 'Choir'), 'Choir', '성악', 4, '#ffd6b0', tr('오케스트라 뒤에 서서 노래하는 사람들입니다. 베토벤 교향곡 9번처럼 음악에 말이 필요할 때 등장합니다.', 'People who sing behind the orchestra. They appear when music needs words, as in Beethoven’s Symphony No. 9.'), tr('가사가 실린 두텁고 넓은 사람 목소리', 'Thick, wide human voices carrying words'), { sampleNote: 261.63 });

  // 밴드 악기 (2026-12-24, 마루: 산속 마왕 메탈 밴드). 줄은 기타·베이스가 현악 자리, 오르간·드럼이 타악 자리
  add('lead_guitar', '리드 기타', tr('리드 기타', 'Lead Guitar'), 'Lead Guitar', '밴드 악기', 1, '#ff8a7a', tr('밴드에서 바이올린 자리에 서는 전기 기타입니다. 줄의 떨림을 자석으로 받아 앰프로 키우며, 일부러 소리를 찌그러뜨려 길고 날카롭게 노래합니다.', 'The electric guitar that takes the violin’s place in a band. Magnets pick up the strings, an amplifier makes them loud, and the sound is distorted on purpose so it sings long and sharp.'), tr('지글지글 타오르며 길게 뻗는 높은 가락', 'A high melody that sizzles and stretches out'), { sampleNote: 440 });
  add('rhythm_guitar', '리듬 기타', tr('리듬 기타', 'Rhythm Gtr.'), 'Rhythm Guitar', '밴드 악기', 1, '#ffb08a', tr('낮은 줄로 같은 음형을 단단하게 되풀이해 음악의 등뼈를 만듭니다. 왼쪽과 오른쪽에서 따로 쳐 벽처럼 두껍게 들리게 하곤 합니다.', 'It repeats the same figure on low strings and makes the backbone of the music. It is often played twice, left and right, to sound as thick as a wall.'), tr('낮고 거칠게 밀어붙이는 두꺼운 소리', 'A thick, low sound that pushes hard'), { sampleNote: 110 });
  add('muted_guitar', '뮤트 기타', tr('뮤트 기타', 'Muted Gtr.'), 'Muted Guitar', '밴드 악기', 1, '#ffcf9e', tr('줄 받침 가까이를 손날로 살짝 누른 채 치는 전기 기타입니다. 울림이 바로 끊겨 발소리처럼 들립니다.', 'An electric guitar played with the edge of the hand resting on the strings. The sound stops at once, like footsteps.'), tr('툭툭 끊어지며 숨죽여 걷는 소리', 'Short, muffled steps, holding their breath'), { sampleNote: 146.83 });
  add('bass_guitar', '베이스 기타', tr('베이스 기타', 'Bass Guitar'), 'Bass Guitar', '밴드 악기', 1, '#c9a0ff', tr('콘트라베이스와 같은 음에 맞춘 굵은 네 줄을 가진 전기 악기입니다. 드럼과 함께 바닥을 깝니다.', 'An electric instrument with four thick strings tuned to the notes of the double bass. It lays the floor together with the drums.'), tr('또렷하게 튕기며 배 밑을 울리는 저음', 'A clear pluck that hums low in your belly'), { sampleNote: 55 });
  add('rock_organ', '록 오르간', tr('록 오르간', 'Rock Organ'), 'Rock Organ', '밴드 악기', 4, '#ffd36e', tr('관 대신 톱니바퀴를 돌려 전기로 소리 내는 오르간입니다. 회전하는 스피커를 지나며 물결처럼 떨립니다.', 'An organ that turns gear-like wheels to make sound with electricity. A rotating speaker makes it ripple like waves.'), tr('두텁게 깔리며 출렁이는 전기 오르간', 'A thick electric organ that sways underneath'), { sampleNote: 261.63 });
  add('drum_kit', '드럼 세트', tr('드럼', 'Drums'), 'Drum Kit', '밴드 악기', 4, '#ff7fa8', tr('큰북, 작은북, 탐, 심벌을 한 사람이 두 손과 두 발로 연주합니다. 오케스트라의 타악기 줄을 한자리에 모아 놓은 셈입니다.', 'One person plays bass drum, snare, toms and cymbals with two hands and two feet, like a whole row of orchestra percussion in one seat.'), tr('쿵 하고 받치고 짝 하고 때리는 힘찬 박자', 'A strong beat, boom below and crack on top'), { sampleNote: 110 });

  // 국악기 (2026-12-29, 마루). 가락 악기는 협주할 때 맨 앞(0줄), 타악기는 4줄에 선다. 글의 사실은 한국민족문화대백과사전에서 확인했다
  add('haegeum', '해금', tr('해금', 'Haegeum'), 'Haegeum', '국악기', 0, '#f4a259', tr('대나무 기둥에 두 줄만 걸고, 그 두 줄 사이에 활을 끼워 켭니다. 짚는 판이 없어 줄을 당기고 놓는 힘으로 음을 만들며, 소리가 길게 이어져 관악기들과 함께 앉아 왔습니다.', 'Two strings on a bamboo post, with the bow caught between them. There is no fingerboard, so the player makes each note by squeezing the strings. Its long, unbroken tone has traditionally placed it among the winds.'), tr('코끝에서 나는 듯 가늘고 높게 울다가 웃는 소리', 'A thin, high voice that seems to cry, then laugh'), { sampleNote: 554.37 });
  add('ajaeng', '아쟁', tr('아쟁', 'Ajaeng'), 'Ajaeng', '국악기', 0, '#b79bff', tr('바닥에 눕혀 놓고 굵은 줄을 활로 켜는 악기입니다. 궁중 음악에서는 개나리 나무로 만든 활을, 민속 음악에서는 첼로 활을 씁니다.', 'It lies flat, and its thick strings are bowed. Court music uses a bow made from a forsythia branch; folk music uses a cello bow.'), tr('목이 쉰 사람이 낮게 흐느끼는 듯한 거친 소리', 'A rough, low sob, like a hoarse voice'), { sampleNote: 277.18 });
  add('piri', '피리', tr('피리', 'Piri'), 'Piri', '국악기', 0, '#8fd694', tr('한 뼘 남짓한 대나무 관에 큼직한 겹서를 끼워 붑니다. 몸은 작아도 소리가 커서 합주에서 가락을 이끕니다.', 'A short bamboo pipe with a large double reed. Small as it is, its sound is strong, and it leads the melody in ensembles.'), tr('사람이 힘주어 말하는 듯 굵고 곧은 소리', 'Thick and direct, like someone speaking with force'), { sampleNote: 261.63 });
  add('taepyeongso', '태평소', tr('태평소', 'Taepyeongso'), 'Taepyeongso', '국악기', 0, '#ffcf5c', tr('나무 관 끝에 쇠 나팔을 단 겹서 악기입니다. 임금의 행차와 군대의 행진, 농악처럼 넓은 바깥에서 불었고 날라리라고도 부릅니다.', 'A wooden pipe with a double reed and a metal bell. It was played outdoors, in royal and military processions and in farmers’ bands. It is also called the nallari.'), tr('북과 징을 뚫고 나오는 쨍하고 눈부신 소리', 'A dazzling, piercing sound that cuts through drums and gongs'), { sampleNote: 659.26 });
  add('daegeum', '대금', tr('대금', 'Daegeum'), 'Daegeum', '국악기', 0, '#5fd3c4', tr('옆으로 부는 긴 대나무 피리입니다. 부는 구멍과 손가락 구멍 사이에 갈대 속껍질을 붙여, 세게 불면 이 얇은 막이 함께 떨립니다.', 'A long bamboo flute held to the side. A thin reed membrane covers a hole between the mouth and the fingers, and it trembles when the player blows hard.'), tr('대숲의 바람처럼 부드럽다가 갑자기 까슬하게 갈라지는 소리', 'Soft as wind in bamboo, then suddenly splitting into a buzz'), { sampleNote: 311.13 });
  add('sogeum', '소금', tr('소금', 'Sogeum'), 'Sogeum', '국악기', 0, '#a5dcff', tr('가로로 부는 대나무 피리 가운데 가장 작고 높습니다. 신라 때부터 이름이 전하지만 한동안 쓰이지 않다가 1950년대에 다시 만들어졌습니다.', 'The smallest and highest of the bamboo flutes. Its name goes back to the Silla kingdom, but it fell out of use and was made anew in the 1950s.'), tr('합주 맨 위에서 새소리처럼 맑게 반짝이는 소리', 'Clear and sparkling, like a bird above the ensemble'), { sampleNote: 739.99 });
  add('gayageum', '가야금', tr('가야금', 'Gayageum'), 'Gayageum', '국악기', 0, '#ff9db0', tr('오동나무 판에 열두 줄을 걸고 손가락으로 뜯고 튕깁니다. 왼손으로 줄을 누르고 흔들어 음을 구부립니다. 요즘은 줄이 스물다섯인 것도 많이 씁니다.', 'Twelve strings over a paulownia board, plucked and flicked with the fingers. The left hand presses and shakes the strings to bend the notes. A newer kind with twenty-five strings is common today.'), tr('물방울이 구르듯 맑고 끝이 살짝 흔들리는 소리', 'Clear as rolling drops of water, with a small shake at the end'), { sampleNote: 392 });
  add('geomungo', '거문고', tr('거문고', 'Geomungo'), 'Geomungo', '국악기', 0, '#d6ab7c', tr('굵은 여섯 줄을 술대라는 막대로 내리치고 뜯습니다. 나무 받침 열여섯 개 위에서 줄을 밀어 음을 만듭니다. 고구려에서 시작되었습니다.', 'Six thick strings struck and plucked with a small bamboo stick. The left hand pushes the strings across sixteen wooden frets. It began in the Goguryeo kingdom.'), tr('나무판을 ‘탁’ 치며 시작하는 굵고 묵직한 소리', 'Deep and heavy, each note starting with a knock on wood'), { sampleNote: 116.54 });
  add('janggu', '장구', tr('장구', 'Janggu'), 'Janggu', '국악기', 4, '#ff916b', tr('허리가 잘록한 통 양쪽에 두께가 다른 가죽을 씌웠습니다. 한쪽은 가는 채로, 다른 쪽은 손이나 둥근 채로 쳐서 장단을 이끕니다.', 'A drum with a narrow waist and two heads of different thickness. One side is struck with a thin stick, the other with the hand or a round mallet, and it leads the rhythm.'), tr('높은 ‘덕’과 낮은 ‘궁’이 주고받는 소리', 'A high crack and a low boom answering each other'), { sampleNote: 220 });
  add('buk', '북', tr('북', 'Buk'), 'Buk', '국악기', 4, '#f07f9c', tr('둥근 나무통 양쪽에 가죽을 팽팽하게 씌운 북입니다. 농악에서는 큰 박을 짚어 주고, 판소리에서는 소리꾼 곁에서 장단을 칩니다.', 'A round wooden barrel with skin stretched over both ends. It marks the main beats in farmers’ bands and accompanies the singer in pansori.'), tr('가슴께를 울리는 둥글고 낮은 한 소리', 'A single round, low note you feel in your chest'), { sampleNote: 98 });

  const old = {
    solo_violin: [tr('독주 바이올린', 'Solo Violin'), '#f7b955'], solo_piano: [tr('피아노', 'Piano'), '#f3cf94'], violin1: [tr('1바이올린', 'Violin 1'), '#7db4ff'], violin2: [tr('2바이올린', 'Violin 2'), '#9fc6ff'], viola: [tr('비올라', 'Viola'), '#abaeff'],
    cello: [tr('첼로', 'Cello'), '#bda6ff'], contrabass: [tr('베이스', 'Bass'), '#d0b8ff'], strings_ens: [tr('현악 합주', 'Strings'), '#8cbcff'], harp: [tr('하프', 'Harp'), '#d9a8ff'], piccolo: [tr('피콜로', 'Piccolo'), '#5fe0cf'], flute: [tr('플루트', 'Flute'), '#5ddfa6'],
    oboe: [tr('오보에', 'Oboe'), '#83dc8c'], english_horn: [tr('잉글리시', 'English Horn'), '#93d9a0'], clarinet: [tr('클라리넷', 'Clarinet'), '#a3e27c'], bassoon: [tr('바순', 'Bassoon'), '#c3dc70'], horn: [tr('호른', 'Horn'), '#ffb067'], trumpet: [tr('트럼펫', 'Trumpet'), '#ffcf5c'],
    trombone: [tr('트롬본', 'Trombone'), '#ff936f'], tuba: [tr('튜바', 'Tuba'), '#ef8f62'], timpani: [tr('팀파니', 'Timpani'), '#ffa3b5'], cymbals: [tr('심벌즈', 'Cymbals'), '#ffb0d8'], bass_drum: [tr('큰북', 'Bass Drum'), '#ff8299'], snare: [tr('작은북', 'Snare Drum'), '#ff9cc2'], percussion_other: [tr('여러 타악기', 'Percussion'), '#f7a0c4']
  };
  Object.entries(old).forEach(([id, [short, tone]]) => Object.assign(C[id], { short, tone }));
  C.percussion_other.name = '여러 타악기';

  const ORDER = ['solo_violin', 'solo_cello', 'solo_piano', 'violin1', 'violin2', 'strings_ens', 'viola', 'cello', 'contrabass', 'harp', 'lead_guitar', 'rhythm_guitar', 'muted_guitar', 'bass_guitar',
    'piccolo', 'flute', 'alto_flute', 'oboe', 'english_horn', 'clarinet', 'bass_clarinet', 'saxophone', 'bassoon', 'contrabassoon',
    'horn', 'wagner_tuba', 'cornet', 'trumpet', 'trombone', 'bass_trombone', 'euphonium', 'tuba',
    'celesta', 'harpsichord', 'glockenspiel', 'xylophone', 'marimba', 'vibraphone', 'tubular_bells', 'triangle', 'tambourine', 'castanets', 'wood_block', 'sleigh_bells',
    'snare', 'timpani', 'bass_drum', 'cymbals', 'tamtam', 'percussion_other', 'drum_kit', 'organ', 'rock_organ', 'choir',
    'haegeum', 'ajaeng', 'piri', 'taepyeongso', 'daegeum', 'sogeum', 'gayageum', 'geomungo', 'janggu', 'buk'];
  ORDER.forEach((id, i) => { C[id].ord = i; });
  window.INSTRUMENT_ORDER = ORDER;
  // 같은 악기를 다른 자리에서 연주하는 경우 사진과 소리를 함께 쓴다
  const SAME = { solo_violin: 'violin', violin1: 'violin', violin2: 'violin', solo_cello: 'cello', percussion_other: 'triangle' };
  // 소리 자료에 그 악기만의 녹음이 없어 비슷한 악기로 대신한 것 (화면에 밝힌다)
  const STAND_IN = { alto_flute: 'flute', bass_clarinet: 'clarinet', contrabassoon: 'bassoon', cornet: 'trumpet', bass_trombone: 'trombone', euphonium: 'tuba', wagner_tuba: 'horn', tamtam: 'cymbals' };
  // name 은 화면의 언어로 보이는 이름, ko 는 언제나 한국어 이름(찾기가 함께 본다). family 는 갈래를 가리는 열쇠라 바꾸지 않고, 보일 때는 fam 을 쓴다
  const FAM = { '협주 독주자': 'Soloist', '건반 · 협주': 'Keyboard · Soloist', 현악기: 'Strings', 목관악기: 'Woodwinds', 금관악기: 'Brass', 타악기: 'Percussion', 건반악기: 'Keyboards', 성악: 'Voices', '밴드 악기': 'Band', 국악기: 'Korean' };
  // 도감의 소리가 우리가 만든 것이 아니라 남의 녹음인 갈래. 소리 곁에 출처를 적는다
  window.INSTRUMENT_SOUND_FROM = { 국악기: { by: tr('국립국악원', 'National Gugak Center'), lic: tr('공공누리 제1유형', 'KOGL Type 1'), url: 'https://www.gugak.go.kr/digitaleum/front/phrase/list.do' } };
  ORDER.forEach((id) => { const c = C[id]; c.ko = c.name; c.name = tr(c.ko, c.en); c.fam = tr(c.family, FAM[c.family]); });
  Object.entries(STAND_IN).forEach(([id, like]) => { C[id].standIn = C[like].name; });
  ORDER.forEach((id) => { const p = SAME[id] || id; if (window.INSTRUMENT_PHOTOS[p]) C[id].photo = p; C[id].sound = p; });
  ['lead_guitar', 'rhythm_guitar', 'muted_guitar'].forEach((id) => { C[id].photo = 'electric_guitar'; }); // 같은 전기 기타를 다르게 친다. 소리는 따로
})();

// 트랙 이름(영·이·독·불) + GM 프로그램 번호 + 채널로 가장 알맞은 오케스트라 악기 ID를 찾아냄
window.resolveInstrumentId = function resolveInstrumentId({ trackName = '', program = 0, channel = 0, note = 60, trackIndex = 0 }) {
  const lower = String(trackName || '').toLowerCase();

  // 0. 밴드 악기: 이름에 적혀 있으면 채널보다 먼저 본다
  if (/drum\s*(kit|set)/.test(lower)) return 'drum_kit';
  if (/bass guitar|electric bass/.test(lower)) return 'bass_guitar';
  if (/rhythm guitar/.test(lower)) return 'rhythm_guitar';
  if (/(palm.?)?muted? guitar/.test(lower)) return 'muted_guitar';
  if (/(lead|electric|distortion|overdrive).*guitar/.test(lower)) return 'lead_guitar';
  if (/rock organ|hammond/.test(lower)) return 'rock_organ';
  // 국악기도 이름으로만 가린다(MIDI 번호가 없다). 짧은 이름은 낱말 전체가 맞을 때만
  const gugak = /\b(haegeum|ajaeng|piri|taepyeongso|daegeum|sogeum|gayageum|geomungo|janggu|buk)\b/.exec(lower); if (gugak) return gugak[1];

  // 1. 타악기 채널(MIDI 10번 = index 9)은 음높이로 나눈다
  if (channel === 9) {
    if (note === 35 || note === 36) return 'bass_drum';
    if (note === 38 || note === 40) return 'snare';
    if (note === 52) return 'tamtam';
    if ([49, 51, 55, 57, 59].includes(note)) return 'cymbals';
    if (note === 54) return 'tambourine';
    if (note === 76 || note === 77) return 'wood_block';
    if (note === 80 || note === 81) return 'triangle';
    if (note === 83) return 'sleigh_bells';
    if (note === 85) return 'castanets';
    return 'percussion_other';
  }

  // 2. 트랙 이름에 명시적 힌트가 있으면 우선 (긴 이름부터)
  if (/solo.*violin|violin.*solo/.test(lower)) return 'solo_violin';
  if (/solo.*cello|cello.*solo/.test(lower)) return 'solo_cello';
  if (lower.includes('violin') && trackIndex <= 1 && program === 40) return 'solo_violin';
  if (/2nd.*violin|violin\s*2|violins?\s*ii|violini\s*(ii|2)|violine\s*(ii|2)/.test(lower)) return 'violin2';
  if (/1st.*violin|violin\s*1|violins?\s*i\b|violini\s*(i\b|1)|violine\s*(i\b|1)/.test(lower)) return 'violin1';
  if (/viola|viole\b|bratsche/.test(lower)) return 'viola';
  if (/cello|violoncell/.test(lower)) return 'cello';
  if (/contra.?bassoon|double bassoon|contrafagott|kontrafagott|contrebasson/.test(lower)) return 'contrabassoon';
  if (/bass clarinet|clarinetto basso|clarone|bassklarinette|clarinette basse/.test(lower)) return 'bass_clarinet';
  if (/bass trombone|trombone basso|bassposaune/.test(lower)) return 'bass_trombone';
  if (/wagner.?tuba|wagnertuba/.test(lower)) return 'wagner_tuba';
  if (/bass drum|gran cassa|grosse caisse|gro(ss|ß)e trommel/.test(lower)) return 'bass_drum';
  if (/contrabass|contrabbass|kontrabass|contrebasse|double\s*bass|\bbass\b/.test(lower) && !lower.includes('bassoon') && !lower.includes('drum')) return 'contrabass';
  if (/harpsichord|cembalo|clavecin/.test(lower)) return 'harpsichord';
  if (/\bharp|\barpa|harfe/.test(lower)) return 'harp';
  if (/piccolo trumpet/.test(lower)) return 'trumpet';
  if (/piccolo|ottavino/.test(lower)) return 'piccolo';
  if (/alto flute|flauto contralto|altfl/.test(lower)) return 'alto_flute';
  if (/flute|flaut|fl(ö|oe)te/.test(lower)) return 'flute';
  if (/english\s*horn|cor\s*anglais|corno inglese|englischhorn/.test(lower)) return 'english_horn';
  if (/oboe|oboi|hautbois/.test(lower)) return 'oboe';
  if (/clarinet|klarinett/.test(lower)) return 'clarinet';
  if (/bassoon|fagott|basson/.test(lower)) return 'bassoon';
  if (/saxophon|\bsax\b/.test(lower)) return 'saxophone';
  if (/euphonium|tenor tuba|baritone horn/.test(lower)) return 'euphonium';
  if (/cornet/.test(lower)) return 'cornet';
  if (/horn|corni\b|corno\b/.test(lower)) return 'horn';
  if (/trombon|posaune/.test(lower)) return 'trombone';
  if (/trumpet|tromb[ae]\b|trompet/.test(lower)) return 'trumpet';
  if (/tuba/.test(lower)) return 'tuba';
  if (/timpan|pauken/.test(lower)) return 'timpani';
  if (/tam.?tam|gong/.test(lower)) return 'tamtam';
  if (/tambourin|tamburin/.test(lower)) return 'tambourine';
  if (/cymbal|piatti|becken/.test(lower)) return 'cymbals';
  if (/snare|side drum|tamburo|kleine trommel/.test(lower)) return 'snare';
  if (/glocken/.test(lower)) return 'glockenspiel';
  if (/xylo/.test(lower)) return 'xylophone';
  if (/marimba/.test(lower)) return 'marimba';
  if (/vibraphon/.test(lower)) return 'vibraphone';
  if (/tubular|chimes|campane/.test(lower)) return 'tubular_bells';
  if (/sleigh/.test(lower)) return 'sleigh_bells';
  if (/triang/.test(lower)) return 'triangle';
  if (/castanet|kastagnett/.test(lower)) return 'castanets';
  if (/wood.?block/.test(lower)) return 'wood_block';
  if (/celest/.test(lower)) return 'celesta';
  if (/\borgan|orgel|\borgue/.test(lower)) return 'organ';
  if (/choir|chorus|\bcoro\b|soprano|\btenor\b/.test(lower)) return 'choir';

  // 3. General MIDI 프로그램 번호(0~127) 매핑
  if (program === 6 || program === 7) return 'harpsichord';
  if (program >= 0 && program <= 5) return 'solo_piano';
  if (program === 8) return 'celesta';
  if (program === 9) return 'glockenspiel';
  if (program === 11) return 'vibraphone';
  if (program === 12) return 'marimba';
  if (program === 13) return 'xylophone';
  if (program === 14) return 'tubular_bells';
  if (program >= 16 && program <= 20) return 'organ';
  if (program === 40) return trackIndex <= 1 ? 'solo_violin' : 'violin1';
  if (program === 41) return 'viola';
  if (program === 42) return 'cello';
  if (program === 43) return 'contrabass';
  if (program === 46) return 'harp';
  if (program === 47) return 'timpani';
  if (program >= 44 && program <= 51) return 'strings_ens';
  if (program >= 52 && program <= 54) return 'choir';
  if (program === 56 || program === 59) return 'trumpet';
  if (program === 57) return 'trombone';
  if (program === 58) return 'tuba';
  if (program >= 60 && program <= 63) return 'horn';
  if (program >= 64 && program <= 67) return 'saxophone';
  if (program === 68) return 'oboe';
  if (program === 69) return 'english_horn';
  if (program === 70) return 'bassoon';
  if (program === 71) return 'clarinet';
  if (program === 72) return 'piccolo';
  if (program >= 73 && program <= 79) return 'flute';
  if (program >= 112 && program <= 119) return 'percussion_other';

  return 'strings_ens';
};

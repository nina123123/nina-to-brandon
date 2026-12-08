import type { Greeting, Place, PlaceCountry, PlaceCountryInfo } from './types'

/*
 * ✏️ Nina — every place on your globe (the Go page) 🗺️
 *
 * Your two homes glow as hearts ♥, every other place is a small light ✦.
 * Picking a pin, or a country's flag, turns the globe to it and shows its card.
 *
 * To add a place, copy any block below and change:
 *   id        a short unique name, lowercase with dashes ("kyoto", "new-york")
 *   name      how it's written in English
 *   local     its name in the local script ("京都"), or leave it out
 *   country / countryCodes   the country, and its two-letter code (see COUNTRIES below;
 *             add the country there too if it's a new one)
 *   kind      'home' or 'visited'
 *   lat, lon  right-click the spot in Google Maps and copy the two numbers it shows
 *             (latitude first; west and south are negative)
 *   greetings how people say hello there: one of HELLO below, or a new one
 *   note      your note! a line or two about the place, in your words (on its card)
 *   noFlag    true: no flag for it (it still counts towards its country)
 * The stats ("16 countries · 45 places") count themselves.
 *
 * The notes are empty on purpose: they're yours to write. A place may also
 * link projects (relatedProjects) and a photo, but only ones that really
 * happened there; each link below says where in your content it comes from.
 */

/** "hello" in every language on the map */
export const HELLO = {
  zh: { text: '你好', romanized: 'nǐ hǎo', language: 'Mandarin', lang: 'zh' },
  ko: { text: '안녕하세요', romanized: 'annyeonghaseyo', language: 'Korean', lang: 'ko' },
  ja: { text: 'こんにちは', romanized: 'konnichiwa', language: 'Japanese', lang: 'ja' },
  fr: { text: 'Bonjour', language: 'French', lang: 'fr' },
  de: { text: 'Hallo', language: 'German', lang: 'de' },
  en: { text: 'Hello', language: 'English', lang: 'en' },
  cy: { text: 'Shwmae', language: 'Welsh', lang: 'cy' },
  no: { text: 'Hei', language: 'Norwegian', lang: 'no' },
  ne: { text: 'नमस्ते', romanized: 'namaste', language: 'Nepali', lang: 'ne' },
  it: { text: 'Ciao', language: 'Italian', lang: 'it' },
  ban: { text: 'Om Swastiastu', language: 'Balinese', lang: 'ban' },
  // Dhivehi is written in Thaana, which many phones have no font for: the Latin spelling instead
  darija: { text: 'سلام', romanized: 'salam', language: 'Darija (Moroccan Arabic)', lang: 'ar-MA' },
  au: { text: "G'day", language: 'English', lang: 'en-AU' },
  mi: { text: 'Kia ora', language: 'Māori', lang: 'mi' },
  yue: { text: '你好', romanized: 'néih hóu', language: 'Cantonese', lang: 'yue' },
  tr: { text: 'Merhaba', language: 'Turkish', lang: 'tr' },
  hy: { text: 'Բարև', romanized: 'barev', language: 'Armenian', lang: 'hy' },
  ar: { text: 'مرحبا', romanized: 'marhaba', language: 'Arabic', lang: 'ar' },
} satisfies Record<string, Greeting>

/** Countries on the map, in the order the filter chips show them (your homes first) */
export const COUNTRIES: PlaceCountryInfo[] = [
  { code: 'CN', name: 'China', local: '中国', lang: 'zh', continent: 'Asia' },
  { code: 'KR', name: 'South Korea', local: '한국', lang: 'ko', continent: 'Asia' },
  { code: 'JP', name: 'Japan', local: '日本', lang: 'ja', continent: 'Asia' },
  { code: 'NP', name: 'Nepal', local: 'नेपाल', lang: 'ne', continent: 'Asia' },
  { code: 'ID', name: 'Indonesia', continent: 'Asia' },
  { code: 'TR', name: 'Turkey', local: 'Türkiye', lang: 'tr', continent: 'Asia' },
  { code: 'AM', name: 'Armenia', local: 'Հայաստան', lang: 'hy', continent: 'Asia' },
  { code: 'QA', name: 'Qatar', local: 'قطر', lang: 'ar', continent: 'Asia' },
  { code: 'FR', name: 'France', continent: 'Europe' },
  { code: 'GB', name: 'UK', continent: 'Europe' },
  { code: 'NO', name: 'Norway', local: 'Norge', lang: 'no', continent: 'Europe' },
  { code: 'IT', name: 'Italy', local: 'Italia', lang: 'it', continent: 'Europe' },
  { code: 'US', name: 'USA', continent: 'North America' },
  { code: 'AU', name: 'Australia', continent: 'Oceania' },
  { code: 'NZ', name: 'New Zealand', local: 'Aotearoa', lang: 'mi', continent: 'Oceania' },
  { code: 'MA', name: 'Morocco', local: 'المغرب', lang: 'ar', continent: 'Africa' },
]

export const places: Place[] = [
  // ── homes ♥ ───────────────────────────────────────────────────────
  {
    id: 'qingdao',
    name: 'Qingdao',
    local: '青岛',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'home',
    lat: 36.07,
    lon: 120.38,
    emoji: '⛵',
    greetings: [HELLO.zh],
    // projects.ts: dance (subtitle "a 9th-grade K-pop club in Qingdao", QAIS section, Qingdao flashmobs);
    // basketball (QAIS team & captain; profile.ts bio: "Qingdao Amerasia International School (QAIS)");
    // set-up-sensei ("I pitched to the Qingdao Entrepreneurship Alliance");
    // cross-generational-connection ("Design Thinking Workshop in Qingdao")
    relatedProjects: ['dance', 'basketball', 'set-up-sensei', 'cross-generational-connection'],
    // projects.ts, cross-generational-connection gallery: caption "By the sea in Qingdao"
    photo: 'media/cross-generational-connection/g7.webp',
    photoAlt: 'Students in matching light-blue polos gather around an older person in a sun hat at a seaside railing in Qingdao',
    note: '',
  },
  {
    id: 'busan',
    name: 'Busan',
    local: '부산',
    country: 'South Korea',
    countryCodes: ['KR'],
    kind: 'home',
    lat: 35.18,
    lon: 129.08,
    emoji: '🌊',
    greetings: [HELLO.ko],
    note: '',
  },

  // ── China 🇨🇳 ─────────────────────────────────────────────────────
  {
    id: 'beijing',
    name: 'Beijing',
    local: '北京',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 39.9,
    lon: 116.4,
    emoji: '🏮',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    id: 'shanghai',
    name: 'Shanghai',
    local: '上海',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 31.23,
    lon: 121.47,
    emoji: '🌃',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    id: 'suzhou',
    name: 'Suzhou',
    local: '苏州',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 31.3,
    lon: 120.59,
    emoji: '🛶',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    id: 'changshu',
    name: 'Changshu',
    local: '常熟',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 31.65,
    lon: 120.75,
    emoji: '🌾',
    greetings: [HELLO.zh],
    // UWC Changshu China: profile.ts bio ("My school journey has taken me from Qingdao Amerasia
    // International School (QAIS) to UWC Changshu China");
    // projects.ts: dance ("Repeated 10th grade · UWC Changshu China"),
    // basketball ("through frequent changes of school: QAIS, UWC CSC and UWC AC")
    relatedProjects: ['dance', 'basketball'],
    note: '',
  },
  {
    id: 'hangzhou',
    name: 'Hangzhou',
    local: '杭州',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 30.27,
    lon: 120.16,
    emoji: '🍵',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    // 台州 in Zhejiang (not 泰州 in Jiangsu); the pin is the city centre, Jiaojiang
    id: 'taizhou',
    name: 'Taizhou',
    local: '台州',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 28.66,
    lon: 121.42,
    emoji: '🌅',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    id: 'jinan',
    name: 'Jinan',
    local: '济南',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 36.65,
    lon: 117.12,
    emoji: '⛲',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    id: 'changsha',
    name: 'Changsha',
    local: '长沙',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 28.23,
    lon: 112.94,
    emoji: '🌶️',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    id: 'zhangjiajie',
    name: 'Zhangjiajie',
    local: '张家界',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 29.12,
    lon: 110.48,
    emoji: '⛰️',
    greetings: [HELLO.zh],
    note: '',
  },
  {
    // A whole province, so one pin near its middle (between Lanzhou and Wuwei)
    id: 'gansu',
    name: 'Gansu',
    local: '甘肃',
    country: 'China',
    countryCodes: ['CN'],
    kind: 'visited',
    lat: 37.5,
    lon: 103.0,
    approx: true,
    emoji: '🐫',
    greetings: [HELLO.zh],
    note: '',
  },
  // Hong Kong and Taiwan are in Nina's China list, so they count towards China here, with no
  // flag on their tooltip and postcard (noFlag)
  {
    id: 'hong-kong',
    name: 'Hong Kong',
    local: '香港',
    localLang: 'zh-HK',
    country: 'China',
    countryCodes: ['CN'],
    noFlag: true,
    kind: 'visited',
    lat: 22.29,
    lon: 114.17,
    emoji: '🥟',
    greetings: [HELLO.yue],
    note: '',
  },
  {
    // The whole island: no city given, so the pin sits on Taipei
    id: 'taiwan',
    name: 'Taiwan',
    local: '台灣',
    localLang: 'zh-TW',
    country: 'China',
    countryCodes: ['CN'],
    noFlag: true,
    kind: 'visited',
    lat: 25.03,
    lon: 121.56,
    approx: true,
    emoji: '🧋',
    greetings: [HELLO.zh],
    note: '',
  },

  // ── South Korea 🇰🇷 ───────────────────────────────────────────────
  {
    id: 'seoul',
    name: 'Seoul',
    local: '서울',
    country: 'South Korea',
    countryCodes: ['KR'],
    kind: 'visited',
    lat: 37.57,
    lon: 126.98,
    emoji: '🏙️',
    greetings: [HELLO.ko],
    note: '',
  },
  {
    // the middle of the island (Hallasan)
    id: 'jeju',
    name: 'Jeju Island',
    local: '제주도',
    country: 'South Korea',
    countryCodes: ['KR'],
    kind: 'visited',
    lat: 33.38,
    lon: 126.55,
    emoji: '🍊',
    greetings: [HELLO.ko],
    note: '',
  },
  {
    id: 'daegu',
    name: 'Daegu',
    local: '대구',
    country: 'South Korea',
    countryCodes: ['KR'],
    kind: 'visited',
    lat: 35.87,
    lon: 128.6,
    emoji: '🍎',
    greetings: [HELLO.ko],
    note: '',
  },

  // ── Japan 🇯🇵 ─────────────────────────────────────────────────────
  {
    id: 'tokyo',
    name: 'Tokyo',
    local: '東京',
    country: 'Japan',
    countryCodes: ['JP'],
    kind: 'visited',
    lat: 35.68,
    lon: 139.69,
    emoji: '🗼',
    greetings: [HELLO.ja],
    note: '',
  },
  {
    id: 'sendai',
    name: 'Sendai',
    local: '仙台',
    country: 'Japan',
    countryCodes: ['JP'],
    kind: 'visited',
    lat: 38.27,
    lon: 140.87,
    emoji: '🎋',
    greetings: [HELLO.ja],
    note: '',
  },
  {
    id: 'osaka',
    name: 'Osaka',
    local: '大阪',
    country: 'Japan',
    countryCodes: ['JP'],
    kind: 'visited',
    lat: 34.69,
    lon: 135.5,
    emoji: '🐙',
    greetings: [HELLO.ja],
    note: '',
  },
  {
    id: 'kobe',
    name: 'Kobe',
    local: '神戸',
    country: 'Japan',
    countryCodes: ['JP'],
    kind: 'visited',
    lat: 34.69,
    lon: 135.2,
    emoji: '⚓',
    greetings: [HELLO.ja],
    note: '',
  },

  // ── Nepal 🇳🇵 ─────────────────────────────────────────────────────
  {
    id: 'kathmandu',
    name: 'Kathmandu',
    local: 'काठमाडौं',
    country: 'Nepal',
    countryCodes: ['NP'],
    kind: 'visited',
    lat: 27.72,
    lon: 85.32,
    emoji: '🛕',
    greetings: [HELLO.ne],
    note: '',
  },
  {
    // A village in Bara District, Madhesh Province, near the Indian border.
    // Approximate: the best source gives it to the minute (26°53′N 85°10′E).
    id: 'kachorwa',
    name: 'Kachorwa',
    country: 'Nepal',
    countryCodes: ['NP'],
    kind: 'visited',
    lat: 26.88,
    lon: 85.17,
    approx: true,
    emoji: '💧',
    greetings: [HELLO.ne],
    // projects.ts, sikao: "giving Kachorwa … convenient water access by implementing 4 water pumps";
    // profile.ts bio: "in July 2024 I travelled to Nepal to facilitate the installation of 4 water pumps in Kachorwa"
    relatedProjects: ['sikao'],
    // projects.ts, sikao story: "a plaque on the pump names the project H2OPE for Kachorwa"
    photo: 'media/sikao/g1.webp',
    photoAlt: 'A man works a red hand pump on a new concrete platform as fresh water pours into a green bucket; a plaque on the pump names the project H2OPE for Kachorwa',
    note: '',
  },

  // ── Indonesia 🇮🇩 ─────────────────────────────────────────────────
  {
    // The whole island: no town given, so the pin sits near its middle
    id: 'bali',
    name: 'Bali',
    country: 'Indonesia',
    countryCodes: ['ID'],
    kind: 'visited',
    lat: -8.41,
    lon: 115.19,
    approx: true,
    emoji: '🌺',
    greetings: [HELLO.ban],
    note: '',
  },

  // ── Turkey 🇹🇷 ────────────────────────────────────────────────────
  {
    id: 'istanbul',
    name: 'Istanbul',
    local: 'İstanbul',
    country: 'Turkey',
    countryCodes: ['TR'],
    kind: 'visited',
    lat: 41.01,
    lon: 28.98,
    emoji: '🕌',
    greetings: [HELLO.tr],
    note: '',
  },
  {
    // the village in Cappadocia, among the fairy chimneys
    id: 'goreme',
    name: 'Göreme',
    country: 'Turkey',
    countryCodes: ['TR'],
    kind: 'visited',
    lat: 38.64,
    lon: 34.83,
    emoji: '🌄',
    greetings: [HELLO.tr],
    note: '',
  },

  // ── Armenia 🇦🇲 ───────────────────────────────────────────────────
  {
    id: 'yerevan',
    name: 'Yerevan',
    local: 'Երևան',
    country: 'Armenia',
    countryCodes: ['AM'],
    kind: 'visited',
    lat: 40.18,
    lon: 44.51,
    emoji: '🏔️',
    greetings: [HELLO.hy],
    note: '',
  },

  // ── Qatar 🇶🇦 ─────────────────────────────────────────────────────
  {
    // The whole country: no city given, so the pin sits on Doha, the capital
    id: 'qatar',
    name: 'Qatar',
    local: 'قطر',
    country: 'Qatar',
    countryCodes: ['QA'],
    kind: 'visited',
    lat: 25.29,
    lon: 51.53,
    approx: true,
    emoji: '🏜️',
    greetings: [HELLO.ar],
    note: '',
  },

  // ── France 🇫🇷 ────────────────────────────────────────────────────
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    countryCodes: ['FR'],
    kind: 'visited',
    lat: 48.86,
    lon: 2.35,
    emoji: '🥐',
    greetings: [HELLO.fr],
    note: '',
  },
  {
    id: 'strasbourg',
    name: 'Strasbourg',
    country: 'France',
    countryCodes: ['FR'],
    kind: 'visited',
    lat: 48.58,
    lon: 7.75,
    emoji: '🥨',
    greetings: [HELLO.fr],
    note: '',
  },
  {
    // On the Rhine between Strasbourg and Kehl (the Passerelle des Deux Rives footbridge),
    // standing in for the whole German–French border
    id: 'de-fr-border',
    name: 'German–French border',
    country: 'France · Germany',
    countryCodes: ['FR', 'DE'],
    kind: 'visited',
    lat: 48.57,
    lon: 7.8,
    approx: true,
    emoji: '🤝',
    greetings: [HELLO.de, HELLO.fr],
    note: '',
  },
  {
    id: 'colmar',
    name: 'Colmar',
    country: 'France',
    countryCodes: ['FR'],
    kind: 'visited',
    lat: 48.08,
    lon: 7.36,
    emoji: '🌷',
    greetings: [HELLO.fr],
    note: '',
  },
  {
    id: 'mulhouse',
    name: 'Mulhouse',
    country: 'France',
    countryCodes: ['FR'],
    kind: 'visited',
    lat: 47.75,
    lon: 7.34,
    emoji: '🚂',
    greetings: [HELLO.fr],
    note: '',
  },
  {
    id: 'nice',
    name: 'Nice',
    country: 'France',
    countryCodes: ['FR'],
    kind: 'visited',
    lat: 43.7,
    lon: 7.27,
    emoji: '🏖️',
    greetings: [HELLO.fr],
    note: '',
  },
  {
    id: 'cannes',
    name: 'Cannes',
    country: 'France',
    countryCodes: ['FR'],
    kind: 'visited',
    lat: 43.55,
    lon: 7.02,
    emoji: '🎬',
    greetings: [HELLO.fr],
    note: '',
  },

  // ── UK 🇬🇧 ────────────────────────────────────────────────────────
  {
    id: 'london',
    name: 'London',
    country: 'UK',
    countryCodes: ['GB'],
    kind: 'visited',
    lat: 51.51,
    lon: -0.13,
    emoji: '🎡',
    greetings: [HELLO.en],
    note: '',
  },
  {
    // A whole country of the UK, so the pin sits at UWC Atlantic College, St Donat's
    id: 'wales',
    name: 'Wales',
    local: 'Cymru',
    country: 'UK',
    countryCodes: ['GB'],
    kind: 'visited',
    lat: 51.4,
    lon: -3.53,
    emoji: '🐉',
    greetings: [HELLO.cy],
    // UWC Atlantic College: profile.ts bio ("then UWC Atlantic College in Wales. At Atlantic, I led ARDEI …,
    // I was one of four East Asian Regional (National) Leaders …, organized Human Libraries … and shared
    // Laozi's philosophy of water at Symposium"); projects.ts: human-libraries ("here at Atlantic College"),
    // east-asia-regional-leader ("200+ sachets … all the way from China to Wales"), anti-racism-council
    // ("UWC AC"), dance ("11th grade · UWC Atlantic: after shaving", which also places amnesty-headshave
    // there: "Chili was my first dance after the Amnesty Headshave"), set-up-sensei ("pitched our project
    // to UWC Atlantic Lighthouse", partners in Cardiff), basketball ("QAIS, UWC CSC and UWC AC")
    relatedProjects: [
      'human-libraries',
      'east-asia-regional-leader',
      'anti-racism-council',
      'symposium',
      'amnesty-headshave',
      'dance',
      'set-up-sensei',
      'basketball',
    ],
    // projects.ts, human-libraries: Nina "in front of the castle" (the castle whose library hosts them, at Atlantic College)
    photo: 'media/human-libraries/g3.webp',
    photoFocus: '50% 72%',
    photoAlt: 'Nina smiling in a purple hoodie in front of the castle at UWC Atlantic College, decorated with doodled hearts, the words "Smile, Love, Care", a sun, and the flags of China and South Korea',
    note: '',
  },

  // ── Norway 🇳🇴 ────────────────────────────────────────────────────
  {
    id: 'stavanger',
    name: 'Stavanger',
    country: 'Norway',
    countryCodes: ['NO'],
    kind: 'visited',
    lat: 58.97,
    lon: 5.73,
    emoji: '🏞️',
    greetings: [HELLO.no],
    note: '',
  },

  // ── Italy 🇮🇹 ─────────────────────────────────────────────────────
  {
    id: 'venice',
    name: 'Venice',
    local: 'Venezia',
    country: 'Italy',
    countryCodes: ['IT'],
    kind: 'visited',
    lat: 45.44,
    lon: 12.33,
    emoji: '🎭',
    greetings: [HELLO.it],
    note: '',
  },
  {
    id: 'florence',
    name: 'Florence',
    local: 'Firenze',
    country: 'Italy',
    countryCodes: ['IT'],
    kind: 'visited',
    lat: 43.77,
    lon: 11.26,
    emoji: '🎨',
    greetings: [HELLO.it],
    note: '',
  },
  {
    id: 'rome',
    name: 'Rome',
    local: 'Roma',
    country: 'Italy',
    countryCodes: ['IT'],
    kind: 'visited',
    lat: 41.9,
    lon: 12.5,
    emoji: '🏛️',
    greetings: [HELLO.it],
    note: '',
  },

  // ── USA 🇺🇸 ───────────────────────────────────────────────────────
  {
    id: 'san-francisco',
    name: 'San Francisco',
    country: 'USA',
    countryCodes: ['US'],
    kind: 'visited',
    lat: 37.77,
    lon: -122.42,
    emoji: '🌁',
    greetings: [HELLO.en],
    note: '',
  },
  {
    id: 'los-angeles',
    name: 'Los Angeles',
    country: 'USA',
    countryCodes: ['US'],
    kind: 'visited',
    lat: 34.05,
    lon: -118.24,
    emoji: '🌴',
    greetings: [HELLO.en],
    note: '',
  },
  {
    id: 'las-vegas',
    name: 'Las Vegas',
    country: 'USA',
    countryCodes: ['US'],
    kind: 'visited',
    lat: 36.17,
    lon: -115.14,
    emoji: '🌵',
    greetings: [HELLO.en],
    note: '',
  },

  // ── Australia 🇦🇺 ─────────────────────────────────────────────────
  {
    id: 'sydney',
    name: 'Sydney',
    country: 'Australia',
    countryCodes: ['AU'],
    kind: 'visited',
    lat: -33.87,
    lon: 151.21,
    emoji: '🦘',
    greetings: [HELLO.au],
    note: '',
  },

  // ── New Zealand 🇳🇿 ───────────────────────────────────────────────
  {
    // The whole country: no city given, so the pin sits on Wellington, the capital
    id: 'new-zealand',
    name: 'New Zealand',
    local: 'Aotearoa',
    country: 'New Zealand',
    countryCodes: ['NZ'],
    kind: 'visited',
    lat: -41.29,
    lon: 174.78,
    approx: true,
    emoji: '🥝',
    greetings: [HELLO.mi],
    note: '',
  },

  // ── Morocco 🇲🇦 ───────────────────────────────────────────────────
  {
    // The whole country: no city given, so the pin sits on Rabat, the capital
    id: 'morocco',
    name: 'Morocco',
    local: 'المغرب',
    country: 'Morocco',
    countryCodes: ['MA'],
    kind: 'visited',
    lat: 34.02,
    lon: -6.84,
    approx: true,
    emoji: '🕌',
    greetings: [HELLO.darija],
    note: '',
  },
]

// ── derived (no need to edit below) ──────────────────────────────────

/** 🇨🇳 from "CN" (regional-indicator letters) */
export const flagOf = (code: string) =>
  String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))

export const homes = places.filter((p) => p.kind === 'home')
export const visited = places.filter((p) => p.kind === 'visited')

export const getPlace = (id: string) => places.find((p) => p.id === id)

/** The country a place counts towards (a border pin counts for its first code) */
export const countryOf = (place: Place) => place.countryCodes[0]

/** BCP 47 tag of a place's local name */
export const localLangOf = (place: Place) => place.localLang ?? place.greetings[0].lang

/** Countries you have places in (in COUNTRIES order), with flags and places, for the filter chips */
export const placeCountries: PlaceCountry[] = [
  ...new Set([...COUNTRIES.map((c) => c.code), ...places.map(countryOf)]),
]
  .filter((code) => places.some((p) => countryOf(p) === code))
  .map((code) => ({
    // a country missing from COUNTRIES still gets a chip, named after its places
    ...(COUNTRIES.find((c) => c.code === code) ?? {
      code,
      name: places.find((p) => countryOf(p) === code)?.country ?? code,
    }),
    flag: flagOf(code),
    places: places.filter((p) => p.countryCodes.includes(code)),
  }))

/** Countries that only appear on a border pin, e.g. Germany (shown with a flag, not counted) */
export const borderCountries = [...new Set(places.flatMap((p) => p.countryCodes.slice(1)))].filter(
  (code) => !placeCountries.some((c) => c.code === code),
)

/** For the stats line: "16 countries · 45 places · 16 ways to say hi" */
export const placeStats = {
  countries: placeCountries.length,
  places: places.length,
  homes: homes.length,
  visited: visited.length,
  languages: new Set(places.flatMap((p) => p.greetings.map((g) => g.language))).size,
  continents: new Set(placeCountries.map((c) => c.continent).filter(Boolean)).size,
}

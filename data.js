// 能登ポケモン図鑑 データ（2026年12月時点の調査）
// 画像URLはポケモン公式「ポケモンずかん」の画像をブラウザが表示時に直接読み込むだけで、
// このリポジトリには画像ファイルを一切含めません（私的利用前提）。

const OFFICIAL_IMG = (hash) => `https://zukan.pokemon.co.jp/zukan-api/up/images/index/${hash}.png`;

// 能登図鑑に載るポケモン（並びは旅のルート順っぽく）。color は写真コラージュの色面に使う、そのポケモンの色
const POKEMON = [
  { id: "gyarados",   no: 130, name: "ギャラドス",   img: "c4dc157cd0cf4e2485a81dcb8df91c02", color: "#7fb3e6" },
  { id: "politoed",   no: 186, name: "ニョロトノ",   img: "d0d626a1d571730e9d42565f30592d55", color: "#9fd48a" },
  { id: "poliwag",    no: 60,  name: "ニョロモ",     img: "03e459749bf29e5e75a81e6fce0e4b67", color: "#a9c8f0" },
  { id: "psyduck",    no: 54,  name: "コダック",     img: "2d71923469a502af868dfd337853964a", color: "#ffd84d" },
  { id: "vaporeon",   no: 134, name: "シャワーズ",   img: "185e0940b953a8bbee052540ab80e229", color: "#8fd0e8" },
  { id: "quaxly",     no: 912, name: "クワッス",     img: "09077c15a7f8dfb88fd75573a92baf9a", color: "#bfe3f5" },
  { id: "kilowattrel",no: 940, name: "カイデン",     img: "f1b833bf50fe15f9ea512535ee16b37e", color: "#ffe066" },
  { id: "gorebyss",   no: 368, name: "サクラビス",   img: "5ba8bac9b9817345679b0332476ef96e", color: "#ffc2cf" },
  { id: "snorlax",    no: 143, name: "カビゴン",     img: "4f8f7ac059b4b366f8d6e2875597e277", color: "#8fb8b0" },
  { id: "plusle",     no: 311, name: "プラスル",     img: "415a6836056e86abd6b25d067b6dbf64", color: "#ff9a8a" },
  { id: "minun",      no: 312, name: "マイナン",     img: "4dbd7256575781ef5066eb63879969ca", color: "#9fc0ff" },
  { id: "pikachu",    no: 25,  name: "ピカチュウ",   img: "5bb0cfd44302cd4df0c0c88d37457931", color: "#ffd84d" },
  { id: "machamp",    no: 68,  name: "カイリキー",   img: "6ee10ea72fc862fb4ce65cba1da648cd", color: "#b9c6d8" },
  { id: "charmander", no: 4,   name: "ヒトカゲ",     img: "89953014f442146518ef45787d9bb0a4", color: "#ff9650" },
  { id: "sprigatito", no: 906, name: "ニャオハ",     img: "c772f29bf077179562720f207cffec4d", color: "#a8dba0" },
  { id: "eevee",      no: 133, name: "イーブイ",     img: "326507f5595907c72d74ac8ea686a6ce", color: "#d9a066" },
  { id: "bagon",      no: 371, name: "タツベイ",     img: "421c0fc9935bcab5f2589cd5767aee5c", color: "#a9c8e8" },
  { id: "salamence",  no: 373, name: "ボーマンダ",   img: "c05c96b3b91fd09621cf5c19de7dcef1", color: "#7fb0d8" },
  { id: "lotad",      no: 270, name: "ハスボー",     img: "192a80ea9abba60cae214a41ad85c350", color: "#b6dd8c" },
  { id: "minior",     no: 774, name: "メテノ",       img: "69fb04a46b026c988a870c143bc985bf", color: "#e0b8a0" },
  { id: "roselia",    no: 315, name: "ロゼリア",     img: "3de378e4aa35e881ae7598529acdd17a", color: "#9fd48a" },
  { id: "metapod",    no: 11,  name: "トランセル",   img: "f836c66e2fb51a54a2af3af4a7ee7583", color: "#b6dd8c" },
  { id: "feebas",     no: 349, name: "ヒンバス",     img: "36a445c8690439a6cf6cdfe1de4fb450", color: "#c9b38c" },
  { id: "sylveon",    no: 700, name: "ニンフィア",   img: "d4c0134c677c262ed8c8f8b14862891c", color: "#ffd9e5" },
  { id: "luvdisc",    no: 370, name: "ラブカス",     img: "76c6c2226bb80419f7b5816a2f6dc74e", color: "#ffb3c8" },
  { id: "greninja",   no: 658, name: "ゲッコウガ",   img: "d78376a9336877d1f850f333602e7940", color: "#7fa6d6" },
  { id: "darumaka",   no: 554, name: "ダルマッカ",   img: "d48a987d7e6e5bf588735889c9f02f2c", color: "#ff8a6a" },
  { id: "lucario",    no: 448, name: "ルカリオ",     img: "8037e4cc218b880b5552d4b91979d746", color: "#8fb3e0" },
  { id: "fuecoco",    no: 909, name: "ホゲータ",     img: "35b032c7a72b72f1024247b894201779", color: "#ff8a6a" },
  { id: "milotic",    no: 350, name: "ミロカロス",   img: "cbaa864f08993cd1db3bf0d4c8556f7f", color: "#ffe6c8", bonus: true },
];

// スポット。finds = そのスポットで見つけられるポケモン（kind は見つけ方）
const SPOTS = [
  {
    id: "wakura", short: "わくら足湯", area: "七尾市", name: "わくらポケモン足湯（湯っ足りパーク）",
    lat: 37.087801, lng: 136.923564, pokefuta: true,
    finds: [
      { p: "gyarados", g: "futa", kind: "ポケふた（足湯の入口）" }, { p: "politoed", g: "futa" }, { p: "poliwag", g: "futa" },
      { p: "gyarados", k: "zo", kind: "足湯の像（口からお湯）" }, { p: "politoed", k: "zo", kind: "足湯の像" }, { p: "poliwag", k: "zo", kind: "湯おけの中の像" },
      { p: "pikachu", kind: "入口の像（タマゴといっしょ）" }, { p: "vaporeon", kind: "足湯の像" },
      { p: "psyduck", kind: "足湯の像（タマゴといっしょ）" }, { p: "quaxly", kind: "足湯の像（コダックのとなり）" },
    ],
    shop: ["みそまんじゅう本舗 竹内 和倉店で「みそまんじゅう6個入 ポケモン」（1,300円・公式の能登半島応援商品）。"],
    note: "足湯の入口にポケふた。足湯の中に7体の像と、障子の壁にもたくさんのポケモン。7:00〜19:00・無料（像には触れない・乗らない）。ラリーのスタンプは近くの和倉温泉お祭り会館（9:00〜17:00、第2・4水曜休）。",
  },
  {
    id: "togi", area: "志賀町", name: "道の駅とぎ海街道",
    lat: 37.139152, lng: 136.724847, pokefuta: true,
    finds: [
      { p: "kilowattrel", g: "futa", kind: "ポケふた" }, { p: "gorebyss", g: "futa" },
      { p: "pikachu", g: "bench", kind: "ピカチュウがカイデンに乗ったオブジェ（世界一長いベンチ、でんきタイプの壁画の前）" },
      { p: "kilowattrel", k: "bench", g: "bench" },
    ],
    photo: "ベンチの上の展望台に「ポケモンデジタルフォトスポット」。スマホで撮ると、ピカチュウとカイデン、でんきタイプのポケモンたちがベンチに並んだ写真になるよ（図鑑には入りません）。",
    note: "ポケふたは「世界一長いベンチ」の近く。2026年6月、ベンチにピカチュウがカイデンに乗ったオブジェが登場。強風でピカチュウのしっぽが折れて修理のため一時撤去されたという報道もあるので、見当たらないときは修理中かも。カイデンのポケふたは全国でここだけ。スタンプは道の駅（9:00〜17:00、冬季は16:00まで）。",
  },
  {
    id: "anamizu", area: "穴水町", name: "穴水駅",
    lat: 37.228298, lng: 136.905007, pokefuta: true,
    finds: [ { p: "snorlax", g: "futa", kind: "ポケふた" }, { p: "plusle", g: "futa" }, { p: "minun", g: "futa" } ],
    shop: ["駅舎となりの穴水特産館「四季彩々」で、のと鉄道ポケモン駅名標アクリルキーホルダー（1,430円・公式の能登半島応援商品）や鉄道グッズ。売り切れのことも。", "能登の塩・干物などの特産品や、珠洲焼・輪島塗も。"],
    note: "駅舎にもポケモン装飾・顔出しパネルあり。スタンプは道の駅あなみず（9:00〜16:30）。駅にあるラリー対象外の記念スタンプと間違えないよう注意。",
  },
  {
    id: "airport", short: "のと里山空港", area: "輪島市", name: "のと里山ポケモン・ウィズ・ユー空港",
    lat: 37.295752, lng: 136.957244, pokefuta: true,
    finds: [
      { p: "bagon", g: "futa", kind: "ポケふた（空港前広場）" }, { p: "salamence", g: "futa" },
      { p: "pikachu", k: "lobby", g: "lobby", kind: "1F到着ロビーのオブジェ" }, { p: "plusle", g: "lobby" }, { p: "minun", g: "lobby" },
      { p: "bagon", k: "obj", g: "gate", kind: "2F保安検査場前のオブジェ（3Fから後ろ姿も見える）" },
      { p: "charmander", k: "gate", g: "gate" }, { p: "sprigatito", k: "gate", g: "gate" }, { p: "eevee", g: "gate" },
      { p: "machamp", kind: "2Fホールのオブジェ" },
      { p: "charmander", g: "kiriko", kind: "ポケモンこどもキリコの像（館内）" },
      { p: "pikachu", g: "kiriko" }, { p: "sprigatito", g: "kiriko" },
    ],
    shop: ["2F売店「セレンディピティ」（9:00〜17:00）で空港限定グッズ全15種（アクリルキーホルダー・缶バッジ・ステッカー・フライトタグ・Tシャツなど）。当面は1人1商品1点まで、品切れのことも。", "同じ売店に、ポケモンデザインの魚醤「いしり」、notonoブルーベリージャム、ポケモンごいた、ポケモンばかうけ も。"],
    note: "ポケふたは空港前広場（建物の外、バス停の近く）。館内に「ポケモンこどもキリコ」（ヒトカゲ・ピカチュウ・ニャオハの像が乗ったキリコ）も展示。キリコは能登のお祭りに出張する期間は空港にないことも（ヒトカゲとニャオハは2F保安検査場前のオブジェでも見つかる）。館内はおおむね8:30〜17:30。売店・レストランは9:00〜17:00。無料駐車場あり。",
  },
  {
    id: "yanagida", area: "能登町", name: "柳田植物公園",
    lat: 37.333975, lng: 137.138718, pokefuta: true,
    finds: [
      { p: "lotad", g: "futa", kind: "ポケふた" }, { p: "minior", g: "futa" }, { p: "roselia", g: "futa" },
      { p: "minior", k: "house", kind: "なかよしハウスの光るクッション" },
      { p: "metapod", kind: "なかよしハウスのすべり台" }, { p: "feebas", kind: "なかよしハウスのスイング" },
    ],
    note: "入園無料の公園。スタンプもここ。ふれあいハウス内の「ポケモン なかよしハウス」は9:30〜17:30（木曜休）。",
  },
  {
    id: "suzu", short: "見附島", area: "珠洲市", name: "見附島（見附公園・見附海水浴場）",
    lat: 37.39454, lng: 137.240367, pokefuta: true,
    finds: [
      { p: "sylveon", g: "futa", kind: "ポケふた（見付海水浴場そば）" },
      { p: "luvdisc", g: "futa" },
      { p: "sylveon", k: "mon", kind: "ニンフィア with LOVE モニュメント（見附島前）" },
      { p: "luvdisc", k: "bench", kind: "ラブカスベンチ（見付海水浴場そば）" },
    ],
    note: "ポケふたとラブカスベンチは見付海水浴場そば、ニンフィアのモニュメントは見附島前。モニュメントは日没から24時ごろまでライトアップ。駐車場は見付公園駐車場（仮設住宅の駐車場には停めない）。ラリーのスタンプは道の駅すずなり（10:00〜、水曜休）。",
  },
  {
    id: "wajima", short: "道の駅輪島", area: "輪島市", name: "道の駅輪島 ふらっと訪夢",
    lat: 37.388972, lng: 136.90625, pokefuta: true,
    finds: [ { p: "greninja", g: "futa", kind: "ポケふた" }, { p: "darumaka", g: "futa" } ],
    note: "ゲッコウガとダルマッカの輪島塗の蒔絵皿（35cm）も無料展示。スタンプは道の駅（9:00〜17:00）。",
  },
  {
    id: "senmaida", short: "白米千枚田", area: "輪島市", name: "白米千枚田（道の駅千枚田ポケットパーク）",
    lat: 37.42555, lng: 136.99693,
    finds: [ { p: "lucario", g: "mon", kind: "走るポーズのモニュメント" }, { p: "fuecoco", g: "mon" } ],
    photo: "「ポケモンデジタルフォトスポット」あり。本物の千枚田を背景に、復興アート「あかるいみらい」の世界のポケモンたちと撮れるよ（図鑑には入りません）。",
    note: "走るポーズのルカリオとホゲータのモニュメント。道の駅輪島から車で約20分。",
  },
  {
    id: "kanazawa", area: "金沢市（ボーナス）", name: "国立工芸館",
    lat: 36.559162, lng: 136.661926, pokefuta: true, bonus: true,
    finds: [ { p: "milotic", kind: "ポケふた" } ],
    note: "金沢を通るならぜひ。入口左の芝生、チケット売り場の手前なので無料で見られる。",
  },
];

const INFO = [
  "図鑑の対象は「ポケふた」と「立体のポケモン（像・オブジェ・ベンチ・遊具など）」だけ。壁画・パネル・イラストは数えません。",
  "ポケモンのとめぐりスタンプラリー：2027年3月7日まで開催中（ポケふた7か所＋観光スタンプ13か所）。",
  "12月はポケモンのとめぐりバスは運休、のと鉄道ポケモントレインも運休中。移動は車が確実。",
  "道の駅すずなりは水曜休、和倉温泉お祭り会館は第2・4水曜休（土日はOK）。",
  "デジタルフォトスポット（スマホでポケモンと記念撮影）は、とぎ（世界一長いベンチ）・白米千枚田・道の駅 織姫の里なかのと の3か所。なかのとには進化したポケモンのぬいぐるみの壁もあるよ。のとじま水族館にはピカチュウのフォトパネル。どれも図鑑には入りません。",
  "ポケモンのお土産（公式の能登半島応援商品）：輪島プリン（わいちストアNAKAURAYA・のと復興支援ステーションなど）、しおサイダー・notonoブルーベリージャム（県内の土産物店や道の駅など）、能登志賀ころ柿（道の駅 ころ柿の里しか、11月下旬〜）。在庫しだいで品切れも。",
  "冬の能登は日没が早い（16:40ごろ）ので、ポケふた巡りは明るいうちに。",
];


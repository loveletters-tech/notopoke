// 能登ポケモン図鑑 データ（2026年12月時点の調査）
// 画像URLはポケモン公式「ポケモンずかん」の画像をブラウザが表示時に直接読み込むだけで、
// このリポジトリには画像ファイルを一切含めません（私的利用前提）。

const OFFICIAL_IMG = (hash) => `https://zukan.pokemon.co.jp/zukan-api/up/images/index/${hash}.png`;

// 能登図鑑に載るポケモン（並びは旅のルート順っぽく）
const POKEMON = [
  { id: "gyarados",   no: 130, name: "ギャラドス",   img: "c4dc157cd0cf4e2485a81dcb8df91c02" },
  { id: "politoed",   no: 186, name: "ニョロトノ",   img: "d0d626a1d571730e9d42565f30592d55" },
  { id: "poliwag",    no: 60,  name: "ニョロモ",     img: "03e459749bf29e5e75a81e6fce0e4b67" },
  { id: "kilowattrel",no: 940, name: "カイデン",     img: "f1b833bf50fe15f9ea512535ee16b37e" },
  { id: "gorebyss",   no: 368, name: "サクラビス",   img: "5ba8bac9b9817345679b0332476ef96e" },
  { id: "snorlax",    no: 143, name: "カビゴン",     img: "4f8f7ac059b4b366f8d6e2875597e277" },
  { id: "plusle",     no: 311, name: "プラスル",     img: "415a6836056e86abd6b25d067b6dbf64" },
  { id: "minun",      no: 312, name: "マイナン",     img: "4dbd7256575781ef5066eb63879969ca" },
  { id: "pikachu",    no: 25,  name: "ピカチュウ",   img: "5bb0cfd44302cd4df0c0c88d37457931" },
  { id: "machamp",    no: 68,  name: "カイリキー",   img: "6ee10ea72fc862fb4ce65cba1da648cd" },
  { id: "bagon",      no: 371, name: "タツベイ",     img: "421c0fc9935bcab5f2589cd5767aee5c" },
  { id: "salamence",  no: 373, name: "ボーマンダ",   img: "c05c96b3b91fd09621cf5c19de7dcef1" },
  { id: "lotad",      no: 270, name: "ハスボー",     img: "192a80ea9abba60cae214a41ad85c350" },
  { id: "minior",     no: 774, name: "メテノ",       img: "69fb04a46b026c988a870c143bc985bf" },
  { id: "roselia",    no: 315, name: "ロゼリア",     img: "3de378e4aa35e881ae7598529acdd17a" },
  { id: "sylveon",    no: 700, name: "ニンフィア",   img: "d4c0134c677c262ed8c8f8b14862891c" },
  { id: "luvdisc",    no: 370, name: "ラブカス",     img: "76c6c2226bb80419f7b5816a2f6dc74e" },
  { id: "greninja",   no: 658, name: "ゲッコウガ",   img: "d78376a9336877d1f850f333602e7940" },
  { id: "darumaka",   no: 554, name: "ダルマッカ",   img: "d48a987d7e6e5bf588735889c9f02f2c" },
  { id: "milotic",    no: 350, name: "ミロカロス",   img: "cbaa864f08993cd1db3bf0d4c8556f7f", bonus: true },
  { id: "charmander", no: 4,   name: "ヒトカゲ",     img: "89953014f442146518ef45787d9bb0a4", bonus: true },
  { id: "sprigatito", no: 906, name: "ニャオハ",     img: "c772f29bf077179562720f207cffec4d", bonus: true },
];

// スポット。finds = そのスポットで見つけられるポケモン（kind は見つけ方）
const SPOTS = [
  {
    id: "wakura", area: "七尾市", name: "わくらポケモン足湯（湯っ足りパーク）",
    lat: 37.087801, lng: 136.923564, pokefuta: true,
    finds: [
      { p: "gyarados", kind: "ポケふた・像" }, { p: "politoed", kind: "ポケふた・像" }, { p: "poliwag", kind: "ポケふた・像" },
    ],
    note: "足湯の入口にポケふた。足湯は7:00〜19:00（像には触れない・乗らない）。ラリーのスタンプは近くの和倉温泉お祭り会館（9:00〜17:00、第2・4水曜休）。",
  },
  {
    id: "togi", area: "志賀町", name: "道の駅とぎ海街道",
    lat: 37.139152, lng: 136.724847, pokefuta: true,
    finds: [ { p: "kilowattrel", kind: "ポケふた" }, { p: "gorebyss", kind: "ポケふた" } ],
    note: "「世界一長いベンチ」の近く。カイデンのポケふたは全国でここだけ。スタンプは道の駅（9:00〜17:00、冬季は16:00まで）。",
  },
  {
    id: "anamizu", area: "穴水町", name: "穴水駅",
    lat: 37.228298, lng: 136.905007, pokefuta: true,
    finds: [ { p: "snorlax", kind: "ポケふた" }, { p: "plusle", kind: "ポケふた" }, { p: "minun", kind: "ポケふた" } ],
    note: "駅舎にもポケモン装飾・顔出しパネルあり。スタンプは道の駅あなみず（9:00〜16:30）。駅にあるラリー対象外の記念スタンプと間違えないよう注意。※ポケふたは道の駅あなみず付近とする情報もあり。",
  },
  {
    id: "airport", area: "輪島市", name: "のと里山ポケモン・ウィズ・ユー空港",
    lat: 37.295752, lng: 136.957244, pokefuta: true,
    finds: [
      { p: "bagon", kind: "ポケふた" }, { p: "salamence", kind: "ポケふた" },
      { p: "pikachu", kind: "館内（ピカチュウバルーン／あかるいみらい）" },
      { p: "plusle", kind: "館内モニュメント（1F到着ロビー）" }, { p: "minun", kind: "館内モニュメント（1F到着ロビー）" },
      { p: "machamp", kind: "3Fデッキ 等身大像" },
    ],
    note: "ポケふたは空港前広場（建物の外、バス停の近く）。館内はおおむね8:30〜17:30。売店・レストランは9:00〜17:00。無料駐車場あり。",
  },
  {
    id: "yanagida", area: "能登町", name: "柳田植物公園",
    lat: 37.333975, lng: 137.138718, pokefuta: true,
    finds: [ { p: "lotad", kind: "ポケふた" }, { p: "minior", kind: "ポケふた" }, { p: "roselia", kind: "ポケふた" } ],
    note: "入園無料の公園。スタンプもここ。",
  },
  {
    id: "suzu", area: "珠洲市", name: "見附島（見附公園・見附海水浴場）",
    lat: 37.39454, lng: 137.240367, pokefuta: true,
    finds: [
      { p: "sylveon", kind: "ポケふた／ニンフィア with LOVE モニュメント" },
      { p: "luvdisc", kind: "ポケふた／ラブカスベンチ" },
    ],
    note: "ニンフィアのモニュメントは24時間ライトアップ。ラリーのスタンプは道の駅すずなり（10:00〜、水曜休）。",
  },
  {
    id: "wajima", area: "輪島市", name: "道の駅輪島 ふらっと訪夢",
    lat: 37.388972, lng: 136.90625, pokefuta: true,
    finds: [ { p: "greninja", kind: "ポケふた" }, { p: "darumaka", kind: "ポケふた・蒔絵皿" } ],
    note: "ゲッコウガとダルマッカの輪島塗の蒔絵皿（35cm）も無料展示。スタンプは道の駅（9:00〜17:00）。※ポケふた公式サイトでは「輪島市文化会館」表記（すぐ近く）。",
  },
  {
    id: "kanazawa", area: "金沢市（ボーナス）", name: "国立工芸館",
    lat: 36.559162, lng: 136.661926, pokefuta: true, bonus: true,
    finds: [ { p: "milotic", kind: "ポケふた" } ],
    note: "金沢を通るならぜひ。入口左の芝生、チケット売り場の手前なので無料で見られる。",
  },
  {
    id: "kiriko", area: "能登6市町を巡回（ボーナス）", name: "ポケモンこどもキリコ",
    lat: null, lng: null, bonus: true,
    finds: [ { p: "pikachu", kind: "キリコ" }, { p: "charmander", kind: "キリコ" }, { p: "sprigatito", kind: "キリコ" } ],
    note: "場所が決まっていないレアスポット。どこかで出会えたらラッキー！",
  },
];

const INFO = [
  "ポケモンのとめぐりスタンプラリー：2027年3月7日まで開催中（ポケふた7か所＋観光スタンプ13か所）。",
  "12月はポケモンのとめぐりバスは運休、のと鉄道ポケモントレインも運休中。移動は車が確実。",
  "道の駅すずなりは水曜休、和倉温泉お祭り会館は第2・4水曜休（土日はOK）。",
  "冬の能登は日没が早い（16:40ごろ）ので、ポケふた巡りは明るいうちに。",
];

// Googleマイマップを作ったら埋め込みURL（https://www.google.com/maps/d/embed?mid=...）をここに入れる
const DEFAULT_MYMAPS = "";

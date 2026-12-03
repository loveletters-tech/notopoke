// 「じぶんの予定をつくる」：友だちが今の図鑑のスポットを使って自分の予定を作る機能
// 予定はこのスマホのブラウザに保存し、QRコード（予定のデータを圧縮して入れたリンク）で「つづきから」復元できる。
// サーバーには何も送らない（天気・ルート・位置検索の問い合わせだけ外部の無料APIを使う）。
window.PlanMaker = (() => {
  const PLANS_KEY = "notoDex.plans", DRAFT_KEY = "notoDex.draft";
  const COLORS = ["#2fa84f", "#2f6fd8", "#e0731e", "#9b4fd8"];
  const RALLY_END = "2027-03-07";
  const QR_LIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
  const QR_READ_LIB = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
  // 外部ライブラリは中身のハッシュを確かめてから実行する（CDNが書きかえられても動かない）
  const SRI = {
    [QR_LIB]: "sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k",
    [QR_READ_LIB]: "sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx",
  };

  // スタンプラリーの押印場所（ポケふた＝A賞、観光地＝B賞）。時間は「時」の数字（16.5 = 16:30）
  const RALLY = {
    anamizu: { type: "futa", label: "道の駅 あなみず / 穴水駅", where: "道の駅 あなみず", q: "道の駅 あなみず", addr: "鳳珠郡穴水町大町チ-16-1", tel: "0768-52-3333", hours: "9:00〜17:30", open: 9, close: 17.5 },
    wajima: { type: "futa", label: "道の駅 輪島（ふらっと訪夢）", where: "道の駅 輪島", q: "道の駅 輪島 ふらっと訪夢", addr: "輪島市河井町20-1-131", tel: "0768-22-1503", hours: "8:30〜17:00", open: 8.5, close: 17 },
    senmaida: { type: "kanko", label: "白米千枚田（千枚田ポケットパーク）", where: "千枚田ポケットパークの売店・案内所", q: "白米千枚田", addr: "輪島市白米町ハ99-5", tel: "0768-34-1004", hours: "11:00〜14:00（冬期）", open: 11, close: 14 },
    suzu: { type: "futa", label: "見附島 ＋ 道の駅 すずなり", where: "道の駅 すずなり（見附島から車で約5分）", q: "見附島", addr: "珠洲市宝立町鵜飼（見附島）", tel: "0768-82-4688", hours: "10:00〜17:00（すずなり・水曜休）", open: 10, close: 17, closedWd: [3] },
    yanagida: { type: "futa", label: "やなぎだ植物公園", where: "園内施設", q: "やなぎだ植物公園", addr: "鳳珠郡能登町上町ロ1-1", tel: "0768-76-1680", hours: "園内施設は17:00頃まで（なかよしハウスは木曜休）", open: 9, close: 17 },
    airport: { type: "kanko", label: "のと里山空港（ポケモン・ウィズ・ユー空港）", where: "空港ターミナル", q: "のと里山空港", addr: "輪島市三井町洲衛10-11-1", tel: "0768-26-2000", hours: "8:00〜18:00頃", open: 8, close: 18 },
    wakura: { type: "futa", label: "わくらポケモン足湯（湯っ足りパーク）", where: "和倉温泉お祭り会館（第2・4水曜休）", q: "わくらポケモン足湯", addr: "七尾市和倉町ひばり1-1", tel: "0767-53-8424", hours: "足湯 7:00〜19:00／押印 9:00〜17:00", open: 9, close: 17, closed24: true },
    togi: { type: "futa", label: "道の駅 とぎ海街道（富来）", where: "道の駅 とぎ海街道", q: "道の駅 とぎ海街道", addr: "羽咋郡志賀町富来領家町甲3-5", tel: "0767-42-0975", hours: "9:00〜17:00（冬期は16:00まで）", open: 9, close: 17, winterClose: 16 },
    nakanoto: { type: "kanko", label: "道の駅 織姫の里なかのと", where: "道の駅 織姫の里なかのと", q: "道の駅 織姫の里なかのと", addr: "鹿島郡中能登町井田ぬ部10-1", tel: "0767-76-8000", hours: "8:45〜18:30", open: 8.75, close: 18.5 },
    kanazawa: { type: "", label: "国立工芸館（金沢・ボーナス）", q: "国立工芸館" },
  };
  // ポケモンはいないけれどスタンプが押せる場所
  const EXTRA = [{ id: "nakanoto", area: "中能登町", name: "道の駅 織姫の里なかのと", lat: 36.96982, lng: 136.90227, finds: [] }];
  const allSpots = () => [...SPOTS, ...EXTRA];
  const spotOf = (id) => allSpots().find((s) => s.id === id);
  const spotLabel = (id) => (RALLY[id] && RALLY[id].label) || (spotOf(id) || {}).name || id;
  const TYPE_LABEL = { futa: "ポケふた", kanko: "観光地スタンプ" };

  // 持ち物のテンプレート（だれでも使えるもの）と、子ども連れのときに足すもの
  const DEFAULT_CK = [
    "着替え・パジャマ（季節に合わせて）",
    "タオル（足湯に入るなら必須）",
    "雨具（折りたたみ傘・レインコート）",
    "スマホの充電器・モバイルバッテリー",
    "運転免許証・現金（道の駅は現金のみの店も）",
    "常備薬・保険証",
    "エコバッグ・ゴミ袋・ウェットティッシュ",
  ];
  const KIDS_CK = ["おむつ・おしりふき", "子どもの着替え（多めに）", "おやつ・飲み物", "子ども用の食器・マグ"];
  // テンプレート：ポケモンのスポットだけを回る1泊2日のルート（お店や宿は自分で追加）
  const nextSat = () => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return iso(d); };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const emptyStay = () => ({ name: "", lat: null, lng: null, tel: "", in: "", out: "" });
  const template = () => ({
    id: newId(), title: "能登ポケモンの旅", date: nextSat(), members: "", memo: "",
    start: { name: "", lat: null, lng: null, t: "08:00", back: true },
    stays: [{ ...emptyStay(), in: "16:00", out: "10:00" }], ds: false, nt: false,
    T: ["", ""],
    D: [
      [{ s: "anamizu", a: "09:45", b: "10:30" }, { s: "wajima", a: "11:10", b: "11:40" }, { s: "senmaida", a: "13:10", b: "13:40" },
       { s: "suzu", a: "14:55", b: "15:40" }, { s: "yanagida", a: "16:15", b: "16:45" }],
      [{ s: "airport", a: "10:30", b: "11:30" }, { s: "wakura", a: "13:00", b: "13:40" }, { s: "nakanoto", a: "14:30", b: "15:00" },
       { s: "togi", a: "15:30", b: "16:00" }],
    ],
    ck: null,
  });
  const newId = () => Math.random().toString(36).slice(2, 8);
  const A = () => window.NotoApp;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const WD = "日月火水木金土";
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8, 10)}（${WD[new Date(s + "T00:00:00").getDay()]}）`;
  const jdate = (s) => `${+s.slice(5, 7)}月${+s.slice(8, 10)}日（${WD[new Date(s + "T00:00:00").getDay()]}）`;
  const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const fromMin = (m) => { m = Math.max(0, Math.min(m, 23 * 60 + 59)); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const getPath = (o, path) => path.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
  const setPath = (o, path, v) => { const k = path.split("."); while (k.length > 1) o = o[k.shift()]; o[k[0]] = v; };
  const nights = (p) => Math.max(0, p.D.length - 1);
  const stayOf = (p, n) => (p.ds ? p.stays[n] : p.stays[0]) || emptyStay();

  // ---------- 保存（このスマホ） ----------
  const loadPlans = () => { try { return JSON.parse(localStorage.getItem(PLANS_KEY)) || {}; } catch { return {}; } };
  const savePlans = (p) => { try { localStorage.setItem(PLANS_KEY, JSON.stringify(p)); return true; } catch { return false; } };
  const getPlan = (id) => (loadPlans()[id] || {}).p;
  function storePlan(plan) { const all = loadPlans(); all[plan.id] = { p: plan, at: Date.now() }; return savePlans(all); }
  const loadDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { return null; } };
  const saveDraft = () => { try { ed ? localStorage.setItem(DRAFT_KEY, JSON.stringify({ plan: ed.plan, step: ed.step, isNew: ed.isNew })) : localStorage.removeItem(DRAFT_KEY); } catch {} };

  // ---------- つづきコード（予定 → 圧縮 → 文字列） ----------
  // 空の項目は入れずに小さくする。先頭1文字はコードの版（1 = deflate-raw、0 = 圧縮なし）
  function slim(plan) {
    const p = clone(plan);
    const empty = (v) => v === "" || v == null || v === false || (Array.isArray(v) && !v.some((x) => x));
    const drop = (o) => { Object.keys(o).forEach((k) => { if (empty(o[k])) delete o[k]; }); return o; };
    p.D = p.D.map((day) => day.map(drop));
    p.stays = (p.ds ? p.stays.slice(0, nights(p)) : p.stays.slice(0, 1)).map(drop);
    if (!p.stays.some((s) => Object.keys(s).length)) delete p.stays;
    if (p.start) { drop(p.start); if (p.start.back === true) delete p.start.back; else p.start.back = 0; if (!Object.keys(p.start).length) delete p.start; }
    drop(p);
    return p;
  }
  const b64u = (bytes) => { let s = ""; bytes.forEach((b) => (s += String.fromCharCode(b))); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const unb64u = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  async function pack(plan) {
    const json = new TextEncoder().encode(JSON.stringify(slim(plan)));
    if (typeof CompressionStream === "undefined") return "0" + b64u(json);
    const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
    return "1" + b64u(new Uint8Array(buf));
  }
  async function unpack(code) {
    code = code.trim();
    const m = /[#&?]c=([0-9A-Za-z_-]+)/.exec(code); if (m) code = m[1];
    if (!/^[01][0-9A-Za-z_-]+$/.test(code)) throw new Error("bad");
    let bytes = unb64u(code.slice(1));
    if (code[0] === "1") bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    return normalize(JSON.parse(new TextDecoder().decode(bytes)));
  }
  // QR・リンクから来たデータは信用しない：型と長さをそろえ、決まった形以外は捨てる
  const str = (v, max) => (v == null || v === false ? "" : String(v)).slice(0, max);
  const num = (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : +v);
  const hhmm = (v) => (/^\d{1,2}:\d{2}$/.test(v || "") ? v : "");
  const fixPlace = (o, keys) => {
    if (o.name != null) o.name = str(o.name, 80);
    if (o.tel != null) o.tel = str(o.tel, 20);
    ["lat", "lng"].forEach((k) => { if (k in o) o[k] = num(o[k]); });
    keys.forEach((k) => { if (o[k] != null) o[k] = hhmm(o[k]); });
    return o;
  };
  const fixStop = (st) => {
    if (!st || typeof st !== "object" || Array.isArray(st)) return null;
    const o = {};
    if (st.s != null) { if (!Object.prototype.hasOwnProperty.call(RALLY, st.s) && !spotOf(st.s)) return null; o.s = String(st.s); }
    if (st.n != null) o.n = str(st.n, 80);
    if (st.p != null) o.p = str(st.p, 80);
    if (st.k != null) o.k = ["food", "stay", "other"].includes(st.k) ? st.k : "other";
    if (st.la != null) o.la = num(st.la);
    if (st.lo != null) o.lo = num(st.lo);
    if (st.tel != null) o.tel = str(st.tel, 20);
    if (st.h != null) o.h = str(st.h, 60);
    if (st.a != null) o.a = hhmm(st.a);
    if (st.b != null) o.b = hhmm(st.b);
    if (st.x != null) o.x = str(st.x, 300);
    return o.s || o.p != null ? o : null;
  };
  function normalize(p) {
    if (!p || typeof p !== "object" || !Array.isArray(p.D) || !p.D.length) throw new Error("bad");
    p.D = p.D.slice(0, 14).map((day) => (Array.isArray(day) ? day.slice(0, 40).map(fixStop).filter(Boolean) : []));
    p.id = /^[0-9a-z]{1,16}$/.test(p.id || "") ? p.id : newId();
    p.title = str(p.title, 80) || "能登ポケモンの旅";
    p.date = /^\d{4}-\d{2}-\d{2}$/.test(p.date || "") && !isNaN(new Date(p.date + "T00:00:00")) ? p.date : nextSat();
    if (p.members != null) p.members = str(p.members, 200);
    if (p.memo != null) p.memo = str(p.memo, 500);
    if (p.stays != null && !Array.isArray(p.stays)) p.stays = null;
    if (p.stays) p.stays = p.stays.slice(0, 14).map((s) => (s && typeof s === "object" ? fixPlace(s, ["in", "out"]) : {}));
    if (p.stay && typeof p.stay === "object") fixPlace(p.stay, ["in", "out"]); else delete p.stay;
    if (p.start != null) p.start = p.start && typeof p.start === "object" ? fixPlace(p.start, ["t"]) : null;
    p.T = Array.isArray(p.T) ? p.T.slice(0, 14).map((t) => str(t, 40)) : [];
    p.ck = Array.isArray(p.ck) ? p.ck.slice(0, 100).map((t) => str(t, 200)) : null;
    if (!p.stays) p.stays = [p.stay || {}];
    delete p.stay;
    p.stays = p.stays.map((s) => Object.assign(emptyStay(), s || {}));
    p.ds = !!p.ds; p.nt = !!p.nt;
    p.start = Object.assign({ name: "", lat: null, lng: null, t: "", back: true }, p.start || {});
    p.start.back = p.start.back !== 0 && p.start.back !== false;
    p.T = p.T || []; p.members = p.members || ""; p.memo = p.memo || ""; p.ck = p.ck || null;
    delete p.days;
    return p;
  }
  const baseURL = () => location.origin + location.pathname;
  const linkOf = (code) => `${baseURL()}#c=${code}`;

  // ---------- 予定 → しおりの形（自分たちのしおりと同じ見た目で表示する） ----------
  function stampLines(plan) {
    const seen = {}, futa = [], kanko = []; let first = null; const warn = [];
    plan.D.forEach((day, di) => day.forEach((st) => {
      const r = st.s && RALLY[st.s]; if (!r || !r.type || seen[st.s]) return;
      seen[st.s] = 1; if (!first) first = st.s;
      (r.type === "futa" ? futa : kanko).push(st.s);
      const date = addDays(plan.date, di), wd = new Date(date + "T00:00:00").getDay(), dom = +date.slice(8, 10);
      if (r.closedWd && r.closedWd.includes(wd)) warn.push(`【注意】${r.where}は${WD[wd]}曜休みです`);
      if (r.closed24 && wd === 3 && [2, 4].includes(Math.ceil(dom / 7))) warn.push(`【注意】${r.where}はこの日お休みです`);
      const a = toMin(st.a), close = r.winterClose && [11, 12, 1, 2, 3].includes(+date.slice(5, 7)) ? r.winterClose : r.close;
      if (!plan.nt && a != null && r.open != null && (a < r.open * 60 || a >= close * 60)) warn.push(`【注意】${spotLabel(st.s)}の押印は${r.hours}です`);
    }));
    if (!first) return [];
    const area = (ids) => ids.map((id) => (spotOf(id) || {}).area || "").filter(Boolean).join("・");
    const out = [
      `【ポケふた】スタンプ${futa.length}個${futa.length ? `（${area(futa)}）` : ""}${futa.length >= 5 ? " → A賞（先着ステッカー）達成！" : ` → A賞まであと${5 - futa.length}個`}`,
      `【観光地】スタンプ${kanko.length}個${kanko.length ? `（${area(kanko)}）` : ""}${kanko.length >= 3 ? " → B賞（抽選応募券）達成！" : ` → B賞まであと${3 - kanko.length}個`}`,
      `最初の「${spotLabel(first)}」でスタンプ帳をもらう`,
    ];
    const last = addDays(plan.date, plan.D.length - 1);
    if (last > RALLY_END) out.unshift("【注意】スタンプラリーは2027年3月7日までです。この日程ではスタンプを押せません");
    return out.concat(warn);
  }
  const MONTH_TIPS = {
    winter: ["服装：冬の海風は冷たいので、フード付き防水アウター＋重ね着。手袋・帽子も", "車：スタッドレスタイヤ必須。雪の予報ならチェーンも積む", "日没が早い（16時半ごろ）ので、屋外のスポットは明るいうちに"],
    3: ["服装：まだ冬の寒さ。防水アウターと重ね着を", "車：3月上旬は雪が残ることもあるのでスタッドレス推奨"],
    spring: ["服装：朝晩は冷えるので羽織るものを。海辺は風が強め", "車：道の駅でこまめに休憩を"],
    6: ["服装：梅雨で雨が多め。雨具と着替えを", "車：雨の日はスリップに注意"],
    summer: ["服装：日差しが強いので帽子・日焼け止め・水分補給を", "車：車内が高温になるので、子どもやペットを車に残さない"],
    9: ["服装：残暑と台風に注意。雨具を", "車：台風の予報が出たら予定を見直す"],
    autumn: ["服装：朝晩は冷える。11月は防寒具を", "車：11月後半からは雪に備えてスタッドレスを検討"],
  };
  const monthTips = (m) => MONTH_TIPS[[12, 1, 2].includes(m) ? "winter" : [4, 5].includes(m) ? "spring" : [7, 8].includes(m) ? "summer" : [10, 11].includes(m) ? "autumn" : m];
  // 輪島の平年値（最高・最低気温のおおよそ）
  const NORMALS = { 1: [7, 1], 2: [7, 1], 3: [11, 3], 4: [17, 7], 5: [22, 12], 6: [25, 17], 7: [29, 21], 8: [31, 23], 9: [27, 19], 10: [21, 13], 11: [15, 7], 12: [10, 3] };
  // 日没（NOAAの近似式、日本時間）
  function sunset(date, lat, lng) {
    const d = new Date(date + "T00:00:00Z"), n = Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, g = 2 * Math.PI / 365 * (n - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const de = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const r = Math.PI / 180, ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(de)) - Math.tan(lat * r) * Math.tan(de)) / r;
    const m = Math.round(720 - 4 * (lng - ha) - eq + 540);
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  }
  const stopName = (st) => st.s ? (st.n || spotLabel(st.s)) : st.p;
  const stopLL = (st) => st.s ? (spotOf(st.s) ? [spotOf(st.s).lat, spotOf(st.s).lng] : null) : st.la ? [st.la, st.lo] : null;
  const dayLL = (plan, day) => {
    for (const st of day) { const ll = stopLL(st); if (ll) return ll; }
    const s = stayOf(plan, 0); return s.lat ? [s.lat, s.lng] : [37.3, 136.9];
  };
  function toTripData(plan) {
    const days = plan.D.length, end = addDays(plan.date, days - 1), N = nights(plan);
    const rows = [["日程", days > 1 ? `${jdate(plan.date)}〜${jdate(end)}` : jdate(plan.date)]];
    if (plan.members) rows.push(["メンバー", plan.members]);
    if (plan.start.name) rows.push(["出発地", plan.start.name + (plan.start.back ? "（最後にもどる）" : "")]);
    let tel = "";
    if (N && !plan.ds) {
      const s = stayOf(plan, 0);
      if (s.name) rows.push(["宿泊", s.name]);
      if (s.tel) { rows.push(["TEL", s.tel]); tel = s.tel; }
      if (s.in || s.out) rows.push(["時間", [s.in && `チェックイン ${s.in}`, s.out && `チェックアウト ${s.out}`].filter(Boolean).join(" ／ ")]);
    } else if (N) {
      for (let n = 0; n < N; n++) {
        const s = stayOf(plan, n); if (!s.name) continue;
        rows.push([`${n + 1}泊目`, [`${md(addDays(plan.date, n))} ${s.name}`, s.tel && `TEL ${s.tel}`, (s.in || s.out) && [s.in && `IN ${s.in}`, s.out && `OUT ${s.out}`].filter(Boolean).join(" ／ ")].filter(Boolean).join("\n")]);
      }
    }
    if (plan.memo) rows.push(["メモ", plan.memo]);
    const stamp = stampLines(plan);
    const tips = monthTips(+plan.date.slice(5, 7)).concat("スマホの充電・モバイルバッテリーを持っていく");
    const SECTIONS = [];
    if (stamp.length) SECTIONS.push({ title: "スタンプラリー攻略メモ", sub: "おいでよ！ポケモンのとめぐり（自動）", items: stamp });
    SECTIONS.push({ title: "気象・服装・ドライブのポイント", sub: `${+plan.date.slice(5, 7)}月の目安（自動）`, items: tips,
      html: `<div class="mk-wx" data-wxsum></div><ul class="mk-tips">${tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` });
    const st0 = plan.start, startStop = (label, t) => st0.name ? { time: plan.nt ? label : (t || ""), name: `${st0.name} ${label}`, q: st0.name, lat: st0.lat || undefined, lng: st0.lng || undefined } : null;
    const TRIP = plan.D.map((day, di) => {
      const date = addDays(plan.date, di);
      const stops = day.map((st, k) => {
        const time = plan.nt ? `${k + 1}番目` : st.a ? `${st.a}${st.b ? `〜${st.b}` : "〜"}` : "";
        if (st.s) {
          const r = RALLY[st.s] || {}, sp = spotOf(st.s), real = SPOTS.some((x) => x.id === st.s);
          const items = [];
          if (r.type) items.push(`【${TYPE_LABEL[r.type]}（${sp.area}）】${r.where}で押印`);
          if (st.x) items.push(st.x);
          return { time, name: stopName(st), spot: real ? st.s : undefined, lat: real ? undefined : sp.lat, lng: real ? undefined : sp.lng,
            q: r.q || sp.name, addr: r.addr, tel: r.tel, hours: r.hours, items };
        }
        return { time, name: st.p, q: st.p, lat: st.la || undefined, lng: st.lo || undefined, tel: st.tel, hours: st.h, items: st.x ? [st.x] : undefined };
      });
      if (di === 0) { const s = startStop("出発", st0.t); if (s) stops.unshift(s); }
      if (di === days - 1 && st0.back) { const s = startStop("到着"); if (s) stops.push(s); }
      return { id: "d" + (di + 1), iso: date, date: jdate(date), color: COLORS[di % COLORS.length], title: plan.T[di] || `${di + 1}日目`, lead: "", stops };
    });
    const used = new Set(plan.D.flat().map((st) => st.s).filter(Boolean));
    return {
      OVERVIEW: { title: plan.title, rows, tel: tel.replace(/[^0-9]/g, "") },
      SECTIONS, TRIP,
      CHECKLIST: { title: "持ち物チェックリスト", items: plan.ck || DEFAULT_CK },
      OFF_SPOTS: SPOTS.filter((s) => !used.has(s.id)).map((s) => s.id),
      _plan: plan,
    };
  }
  // 予定を表示する。スポットを外した予定なら、図鑑の対象もそれに合わせる
  function showPlan(plan) {
    const d = toTripData(normalize(clone(plan)));
    A().setActive("c:" + plan.id);
    A().showData(d, { kind: "custom", id: plan.id }, "c:" + plan.id + ":" + d.OFF_SPOTS.join(","));
  }
  function openPlan(id) {
    const plan = getPlan(id); if (!plan) return false;
    showPlan(plan); window.scrollTo(0, 0);
    return true;
  }
  // 表示のあと：日ごとの天気（16日先まで予報、それより先は例年の目安）と日没
  async function afterRender(D) {
    const box = $("[data-wxsum]"); if (!box || !D._plan) return;
    const plan = D._plan, today = iso(new Date());
    const cards = D.TRIP.map((day, di) => {
      const [lat, lng] = dayLL(plan, plan.D[di]);
      const m = +day.iso.slice(5, 7), [hi, lo] = NORMALS[m];
      return { day, lat, lng, sun: sunset(day.iso, lat, lng), normal: `例年 ${lo}〜${hi}℃`, fc: null };
    });
    const paint = () => {
      box.innerHTML = cards.map((c) => {
        const f = c.fc, w = f && A().WX(f.code);
        return `<div class="mk-wxday${f && (f.prob >= 50) ? " wet" : ""}">
          <b>${esc(md(c.day.iso))}</b>
          ${f ? `<span class="ms">${w[0]}</span><span>${w[1]} ${f.prob}%</span><span>${f.lo}〜${f.hi}℃</span>` : `<span class="ms">calendar_month</span><span>${c.normal}</span><small>予報は16日前から</small>`}
          <small>日没 ${c.sun}</small>
        </div>`;
      }).join("");
    };
    paint();
    const days = (new Date(D.TRIP[0].iso) - new Date(today)) / 864e5;
    if (days > 15 || D.TRIP[D.TRIP.length - 1].iso < today) return;
    const ck = "notoDex.wxd." + D.TRIP.map((d) => d.iso).join(",") + cards.map((c) => c.lat.toFixed(2) + c.lng.toFixed(2)).join("");
    let data = null;
    try { const c = JSON.parse(localStorage.getItem(ck) || "null"); if (c && Date.now() - c.at < 3600e3) data = c.data; } catch {}
    if (!data) {
      try {
        const u = `https://api.open-meteo.com/v1/forecast?latitude=${cards.map((c) => c.lat.toFixed(3)).join(",")}&longitude=${cards.map((c) => c.lng.toFixed(3)).join(",")}` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&start_date=${D.TRIP[0].iso}&end_date=${D.TRIP[D.TRIP.length - 1].iso}`;
        const j = await (await fetch(u)).json(); const arr = Array.isArray(j) ? j : [j];
        data = cards.map((c, i) => { const dd = (arr[i] || arr[0]).daily; const k = dd.time.indexOf(c.day.iso); return k < 0 ? null :
          { code: dd.weather_code[k], hi: Math.round(dd.temperature_2m_max[k]), lo: Math.round(dd.temperature_2m_min[k]), prob: dd.precipitation_probability_max[k] || 0 }; });
        try { localStorage.setItem(ck, JSON.stringify({ at: Date.now(), data })); } catch {}
      } catch { return; }
    }
    cards.forEach((c, i) => (c.fc = data[i]));
    if (!document.contains(box)) return;
    paint();
    const ul = box.parentElement.querySelector(".mk-tips");
    const snow = data.some((f) => f && f.code >= 71 && f.code <= 86 && !(f.code >= 80 && f.code <= 82));
    const rain = data.some((f) => f && f.prob >= 50);
    const add = (t) => ul && ul.insertAdjacentHTML("beforeend", `<li class="mk-auto">${esc(t)}</li>`);
    if (snow) add("予報は雪：路面の凍結に注意。移動は明るいうちに、時間に余裕を");
    else if (rain) add("予報は雨：屋外のスポットは雨の弱い時間に。タオルと着替えを多めに");
  }

  // ---------- 時間のチェック（まちがいがあると次へ進めない） ----------
  function validate(plan) {
    const errs = {};
    if (plan.nt) return errs;
    plan.D.forEach((day, di) => {
      let prev = null;
      if (di === 0 && toMin(plan.start.t) != null && plan.start.name) prev = { t: toMin(plan.start.t), b: false };
      day.forEach((st, i) => {
        const a = toMin(st.a), b = toMin(st.b), k = `${di}:${i}`;
        if (a == null) errs[k] = "開始の時間を入れてください";
        else if (b != null && b <= a) errs[k] = "終わりの時間を、開始より後にしてください";
        else if (prev && a < prev.t) errs[k] = `前の予定（${prev.b ? "〜" : ""}${fromMin(prev.t)}）より後の時間にしてください`;
        if (a != null) prev = { t: b != null && b > a ? b : a, b: b != null && b > a };
      });
    });
    return errs;
  }
  // 並び替えたあと、前の予定と重なる予定を後ろへずらす（長さはそのまま。移動時間はわかれば使い、わからなければ20分）
  const legMin = (x, y) => {
    const a = x && stopLL(x), b = y && stopLL(y); if (!a || !b) return 20;
    let sec = null; try { sec = JSON.parse(localStorage.getItem(`notoDex.leg.${a.join(",")}.${b.join(",")}`)); } catch {}
    return sec == null ? 20 : Math.max(5, Math.round(sec / 60 / 5) * 5);
  };
  function retime(plan, di) {
    if (plan.nt) return;
    const day = plan.D[di]; let prevEnd = null, prev = null;
    if (di === 0 && plan.start.name && toMin(plan.start.t) != null) prevEnd = toMin(plan.start.t);
    day.forEach((st) => {
      const a = toMin(st.a), b = toMin(st.b);
      if (a == null) { prev = st; return; }
      const dur = b != null && b > a ? b - a : null;
      if (prevEnd != null && a < prevEnd) {
        const na = prevEnd + (prev ? legMin(prev, st) : 0);
        st.a = fromMin(na); if (dur != null) st.b = fromMin(na + dur);
      }
      prevEnd = toMin(st.b) != null && toMin(st.b) > toMin(st.a) ? toMin(st.b) : toMin(st.a); prev = st;
    });
  }

  // ---------- Googleマップの URL から名前と位置を読む ----------
  function parseMap(text) {
    text = (text || "").trim(); if (!text) return null;
    const um = /https?:\/\/\S+/.exec(text);
    const before = text.slice(0, um ? um.index : text.length).split(/\n/).map((s) => s.trim()).filter(Boolean)[0] || "";
    if (!um) return { name: before };
    let u = um[0]; try { u = decodeURIComponent(u); } catch {}
    const out = { name: "", lat: null, lng: null, short: /(goo\.gl|g\.co)\//.test(u) };
    const pm = /\/place\/([^/@?]+)/.exec(u); if (pm) out.name = pm[1].replace(/\+/g, " ").trim();
    if (!out.name) { const q = /[?&](?:q|query)=([^&]+)/.exec(u); if (q && !/^-?\d+\.\d+,/.test(q[1])) out.name = q[1].replace(/\+/g, " ").trim(); }
    if (!out.name) out.name = before;
    const c = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(u) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(u) || /[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/.exec(u);
    if (c) { out.lat = +(+c[1]).toFixed(5); out.lng = +(+c[2]).toFixed(5); }
    return out;
  }
  // 住所や名前から位置をさがす／位置から町名をさがす（国土地理院・キー不要）
  async function geocode(q) {
    const r = await fetch(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`);
    const j = await r.json(); if (!j.length) return null;
    const [lng, lat] = j[0].geometry.coordinates; return { lat: +lat.toFixed(5), lng: +lng.toFixed(5), title: j[0].properties.title };
  }
  async function placeName(lat, lng) {
    try {
      const j = await (await fetch(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${lat}&lon=${lng}`)).json();
      const n = j && j.results && j.results.lv01Nm;
      return n && n !== "－" ? `${n}付近` : "";
    } catch { return ""; }
  }
  const here = () => new Promise((ok, ng) => {
    if (!navigator.geolocation) return ng(new Error("none"));
    navigator.geolocation.getCurrentPosition((p) => ok([+p.coords.latitude.toFixed(5), +p.coords.longitude.toFixed(5)]), ng, { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
  });
  const okBox = (t) => `<div class="mk-parsed ok"><span class="ms">check_circle</span><div>${t}</div></div>`;
  const parsedHTML = (r, hasLL) => !r ? "" : hasLL ? okBox(`<b>${esc(r.name || "（名前なし）")}</b><br>位置を読み取りました。名前は下で変えられます`) :
    `<div class="mk-parsed"><span class="ms">info</span><div>${r.short ? "短いURL（共有リンク）からは位置を読み取れません。" : "位置を読み取れませんでした。"}名前や住所を入れて「位置をさがす」を押すか、パソコンなどで開いた長いURLを貼ってください。</div></div>`;

  // ---------- 予定をつくる画面 ----------
  let ed = null;            // { plan, step, isNew }
  const STEPS = ["概要", "スケジュール", "持ち物", "保存"];
  const body = () => $("#planBody");
  function startEdit(plan, isNew, step = 0) {
    ed = { plan: normalize(clone(plan)), step, isNew };
    saveDraft(); render(); window.scrollTo(0, 0);
  }
  function endEdit() { ed = null; saveDraft(); }
  function setDays(n) {
    const p = ed.plan;
    if (n < p.D.length && p.D.slice(n).some((d) => d.length) && !confirm(`${n + 1}日目より後の予定が消えます。いいですか？`)) return false;
    while (p.D.length < n) p.D.push([]);
    p.D.length = n; p.T.length = Math.min(p.T.length, n);
    fitStays(p);
    return true;
  }
  function fitStays(p) { if (p.ds) { while (p.stays.length < nights(p)) p.stays.push(emptyStay()); } }
  // 出発地・宿の入力欄（Googleマップの URL、名前、位置さがし）。key は plan の中の場所（"start" / "stays.0"）
  function placeFields(key, o, extra) {
    return `
      <label class="mk-f">GoogleマップのURL（任意）<input data-purl="${key}" placeholder="https://www.google.com/maps/place/..." inputmode="url"></label>
      <div data-parsed="${key}">${o.lat ? okBox("位置が入っています") : ""}</div>
      <label class="mk-f">名前<input data-f="${key}.name" value="${esc(o.name)}" placeholder="${key === "start" ? "例：金沢駅・自宅" : "宿の名前"}" maxlength="40"></label>
      <div class="mk-geos">
        ${key === "start" ? `<button class="btn small ghost" data-mk="here" data-for="${key}"><span class="ms sm">my_location</span>現在地を使う</button>` : ""}
        <button class="btn small ghost" data-mk="geo" data-for="${key}"><span class="ms sm">search</span>名前・住所から位置をさがす</button>
      </div>
      ${extra || ""}`;
  }
  const stayExtra = (key, s) => `
      <div class="mk-row3">
        <label class="mk-f">電話<input data-f="${key}.tel" value="${esc(s.tel)}" inputmode="tel" maxlength="20"></label>
        <label class="mk-f">チェックイン<input type="time" data-f="${key}.in" value="${esc(s.in)}"></label>
        <label class="mk-f">チェックアウト<input type="time" data-f="${key}.out" value="${esc(s.out)}"></label>
      </div>`;
  function render() {
    if (!ed) return;
    const p = ed.plan, errs = validate(p), bad = Object.keys(errs).length > 0, N = nights(p);
    const head = `
      <div class="mk-head">
        <button class="btn small ghost" data-mk="cancel"><span class="ms sm">close</span>やめる</button>
        <h2>${ed.isNew ? "予定をつくる" : "予定をへんしゅう"}</h2>
      </div>
      <div class="mk-steps">${STEPS.map((s, i) => `<button data-mk="step" data-i="${i}" class="${i === ed.step ? "on" : i < ed.step ? "done" : ""}">${s}</button>`).join("")}</div>`;
    let h = "";
    if (ed.step === 0) h = `
      <label class="mk-f">タイトル<input data-f="title" value="${esc(p.title)}" maxlength="40"></label>
      <div class="mk-row2">
        <label class="mk-f">出発日<input type="date" data-f="date" value="${esc(p.date)}"></label>
        <label class="mk-f">日数<select data-f="days">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${p.D.length === n ? "selected" : ""}>${n === 1 ? "日帰り" : `${n - 1}泊${n}日`}</option>`).join("")}</select></label>
      </div>
      <label class="mk-f">メンバー<input data-f="members" value="${esc(p.members)}" placeholder="例：大人2名・子ども2名／車1台" maxlength="60"></label>
      <div class="mk-card">
        <h3><span class="ms">home_pin</span>出発地（任意）</h3>
        ${placeFields("start", p.start, `
        <div class="mk-row2">
          <label class="mk-f">出発の時間<input type="time" data-f="start.t" value="${esc(p.start.t)}"></label>
          <label class="mk-check"><input type="checkbox" data-chk="back" ${p.start.back ? "checked" : ""}><span>最後に出発地へもどる</span></label>
        </div>`)}
      </div>
      ${N ? `<div class="mk-card">
        <h3><span class="ms">hotel</span>宿泊</h3>
        ${N > 1 ? `<label class="mk-check"><input type="checkbox" data-chk="same" ${p.ds ? "" : "checked"}><span>毎晩おなじ宿にとまる</span></label>` : ""}
        ${p.ds && N > 1 ? p.stays.slice(0, N).map((s, n) => `
          <div class="mk-night"><p class="mk-nightlabel">${n + 1}泊目　${esc(md(addDays(p.date, n)))}</p>${placeFields(`stays.${n}`, s, stayExtra(`stays.${n}`, s))}</div>`).join("") :
          placeFields("stays.0", p.stays[0], stayExtra("stays.0", p.stays[0]))}
        <p class="hint">電話・営業時間はURLからは取れないので手入力です。</p>
      </div>` : ""}
      <label class="mk-f">旅のメモ（任意）<textarea data-f="memo" rows="2" maxlength="200">${esc(p.memo)}</textarea></label>
      <button class="btn mk-next" data-mk="next">次へ：スケジュール</button>`;
    if (ed.step === 1) h = `
      <label class="mk-check mk-nt"><input type="checkbox" data-chk="nt" ${p.nt ? "checked" : ""}><span>時間を決めない（行く順番だけ）</span></label>
      <p class="hint mk-carhint"><span class="ms sm">directions_car</span>車での移動を前提にしています。移動時間は車の目安です。${p.nt ? "" : "並び替えると、重なった時間は自動で後ろにずれます。"}</p>` +
      p.D.map((day, di) => `
      <section class="mk-day" style="--day:${COLORS[di % COLORS.length]}">
        <div class="day-head"><span class="day-date">${di + 1}日目 ${esc(md(addDays(p.date, di)))}</span></div>
        <input class="mk-daytitle" data-dt="${di}" value="${esc(p.T[di] || "")}" placeholder="この日のテーマ（任意）" maxlength="40">
        ${di === 0 && p.start.name ? `<div class="mk-fixed"><span class="ms sm">home_pin</span>${p.nt ? "" : esc(p.start.t || "") + " "}${esc(p.start.name)} 出発</div>` : ""}
        <div class="mk-list" data-d="${di}">
          ${day.map((st, i) => stopHTML(st, di, i, errs[`${di}:${i}`])).join("")}
          ${day.length ? "" : `<p class="hint mk-empty">まだ予定がありません。</p>`}
        </div>
        ${di === p.D.length - 1 && p.start.name && p.start.back ? `<div class="mk-fixed"><span class="ms sm">home_pin</span>${esc(p.start.name)} 到着</div>` : ""}
        <div class="mk-add">
          <button class="btn small" data-mk="addspot" data-d="${di}"><span class="ms sm">add_location_alt</span>スポットを追加</button>
          <button class="btn small ghost" data-mk="addplace" data-d="${di}"><span class="ms sm">restaurant</span>お店・場所を追加</button>
        </div>
      </section>`).join("") + (bad ?
      `<button class="btn mk-next" disabled><span class="ms sm">error</span>時間を直すと次へ進めます</button>` :
      `<button class="btn mk-next" data-mk="next">次へ：持ち物</button>`);
    if (ed.step === 2) { const ck = p.ck || DEFAULT_CK, kidsLeft = KIDS_CK.filter((k) => !ck.includes(k)); h = `
      <p class="hint">旅行の日に、よていの画面でチェックできます。</p>
      ${ck.map((t, i) => `<div class="mk-ck"><span>${esc(t)}</span><button class="mk-icon" data-mk="ckdel" data-i="${i}" aria-label="けす"><span class="ms">close</span></button></div>`).join("")}
      <div class="mk-ckadd"><input id="mkCkNew" placeholder="持ち物を追加" maxlength="60"><button class="btn small" data-mk="ckadd"><span class="ms sm">add</span>追加</button></div>
      <div class="mk-ckbtns">
        ${kidsLeft.length ? `<button class="btn small ghost" data-mk="ckkids"><span class="ms sm">child_care</span>子ども連れの持ち物を追加</button>` : ""}
        ${p.ck ? `<button class="btn small ghost" data-mk="ckreset"><span class="ms sm">restart_alt</span>テンプレートにもどす</button>` : ""}
      </div>
      <button class="btn mk-next" data-mk="next">次へ：保存</button>`; }
    if (ed.step === 3) h = `
      <div class="mk-qr" id="mkQr"><p class="hint">QRコードをつくっています…</p></div>
      <div class="mk-btncol">
        <button class="btn" data-mk="finish"><span class="ms sm">event_note</span>この予定をひらく</button>
      </div>`;
    body().innerHTML = head + h;
    bindEditor();
    if (ed.step === 1) driveTimes();
    if (ed.step === 3) saveAndShow();
  }
  function stopHTML(st, di, i, err) {
    const p = ed.plan, r = st.s && RALLY[st.s];
    const tag = st.s ? (r && r.type ? `<span class="mk-tag ${r.type}">${TYPE_LABEL[r.type]}</span>` : `<span class="mk-tag">スポット</span>`) :
      `<span class="mk-tag place">${{ food: "ごはん", stay: "宿", other: "場所" }[st.k] || "場所"}</span>`;
    const meta = st.s ? (r && r.hours) || "" : [st.h, st.la ? "" : "位置なし（マップに線が引かれません）"].filter(Boolean).join("・");
    const first = di === 0 && i === 0, last = di === p.D.length - 1 && i === p.D[di].length - 1;
    return `
      <div class="mk-item" data-k="${di}:${i}">
        ${i ? `<div class="mk-drive" data-drive="${di}:${i}"></div>` : ""}
        <div class="mk-stop${err ? " err" : ""}">
          ${p.nt ? `<div class="mk-num">${i + 1}</div>` : `
          <div class="mk-times">
            <input type="time" data-t="${di}:${i}:a" value="${esc(st.a || "")}" aria-label="開始">
            <span>〜</span>
            <input type="time" data-t="${di}:${i}:b" value="${esc(st.b || "")}" aria-label="終わり">
          </div>`}
          <div class="mk-body">
            <div class="mk-tagrow">${tag}${st.s ? "" : `<button class="mk-edit" data-mk="editplace" data-d="${di}" data-i="${i}"><span class="ms sm">edit</span>へんしゅう</button>`}</div>
            <b>${esc(stopName(st))}</b>
            ${meta ? `<div class="mk-meta">${esc(meta)}</div>` : ""}
            <input class="mk-memo" data-t="${di}:${i}:x" value="${esc(st.x || "")}" placeholder="メモ（任意）" maxlength="80">
            ${err ? `<div class="mk-err"><span class="ms sm">error</span><span>${esc(err)}</span></div>` : ""}
          </div>
          <div class="mk-ops">
            <button class="mk-icon mk-grip" data-grip aria-label="つまんで並び替え"><span class="ms">drag_indicator</span></button>
            <button class="mk-icon" data-mk="up" data-d="${di}" data-i="${i}" aria-label="上へ" ${first ? "disabled" : ""}><span class="ms">expand_less</span></button>
            <button class="mk-icon" data-mk="down" data-d="${di}" data-i="${i}" aria-label="下へ" ${last ? "disabled" : ""}><span class="ms">expand_more</span></button>
            <button class="mk-icon" data-mk="del" data-d="${di}" data-i="${i}" aria-label="けす"><span class="ms">delete</span></button>
          </div>
        </div>
      </div>`;
  }
  function bindEditor() {
    const p = ed.plan;
    const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); saveDraft(); };
    body().querySelectorAll("[data-f]").forEach((el) => {
      const ev = el.tagName === "SELECT" || el.type === "date" || el.type === "time" ? "change" : "input";
      el.addEventListener(ev, () => {
        const f = el.dataset.f;
        if (f === "days") { if (!setDays(+el.value)) el.value = p.D.length; return rerender(); }
        if (f === "date" && !el.value) { el.value = p.date; return; }
        setPath(p, f, el.value);
        saveDraft();
      });
    });
    body().querySelectorAll("[data-purl]").forEach((inp) => inp.addEventListener("input", () => {
      const key = inp.dataset.purl, o = getPath(p, key), r = parseMap(inp.value);
      if (r) { if (r.name) o.name = r.name; o.lat = r.lat; o.lng = r.lng; body().querySelector(`[data-f="${key}.name"]`).value = o.name; }
      body().querySelector(`[data-parsed="${key}"]`).innerHTML = parsedHTML(r, r && r.lat);
      saveDraft();
    }));
    body().querySelectorAll("[data-chk]").forEach((c) => c.addEventListener("change", () => {
      const k = c.dataset.chk;
      if (k === "back") { p.start.back = c.checked; return saveDraft(); }
      if (k === "same") { p.ds = !c.checked; if (p.ds) { const s0 = p.stays[0]; p.stays = [s0, ...Array.from({ length: nights(p) - 1 }, () => ({ ...s0 }))]; } return rerender(); }
      if (k === "nt") { p.nt = c.checked; return rerender(); }
    }));
    body().querySelectorAll("[data-t]").forEach((el) => {
      const [di, i, k] = el.dataset.t.split(":");
      el.addEventListener(k === "x" ? "input" : "change", () => {
        p.D[di][i][k] = el.value; saveDraft();
        if (k !== "x") rerender();
      });
    });
    body().querySelectorAll("[data-dt]").forEach((el) => el.addEventListener("input", () => { p.T[+el.dataset.dt] = el.value; saveDraft(); }));
    body().querySelectorAll("[data-grip]").forEach((g) => g.addEventListener("pointerdown", startDrag));
    const ni = $("#mkCkNew"); if (ni) ni.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); mkAction("ckadd"); } });
  }
  // つまんで並び替え（スマホの指・パソコンのマウスどちらでも）。日をまたいで動かせる
  function startDrag(e) {
    e.preventDefault();
    const item = e.currentTarget.closest(".mk-item");
    item.classList.add("dragging"); document.body.classList.add("mk-dragging");
    let scrollTimer = null, lastY = e.clientY;
    const place = (y) => {
      const lists = [...body().querySelectorAll(".mk-list")];
      let list = lists.find((l) => { const r = l.getBoundingClientRect(); return y >= r.top - 20 && y <= r.bottom + 20; });
      if (!list) list = lists.reduce((b, l) => { const r = l.getBoundingClientRect(), d = Math.min(Math.abs(y - r.top), Math.abs(y - r.bottom)); return !b || d < b.d ? { l, d } : b; }, null).l;
      const others = [...list.querySelectorAll(".mk-item")].filter((x) => x !== item);
      const before = others.find((x) => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; });
      if (before) { if (item.nextElementSibling !== before) list.insertBefore(item, before); }
      else if (list.lastElementChild !== item) list.appendChild(item);
      const empty = list.querySelector(".mk-empty"); if (empty) empty.remove();
    };
    const move = (ev) => { lastY = ev.clientY; place(lastY); };
    const tick = () => {
      const edge = 70, h = window.innerHeight;
      if (lastY < edge) window.scrollBy(0, -12); else if (lastY > h - edge - 80) window.scrollBy(0, 12);
      place(lastY); scrollTimer = requestAnimationFrame(tick);
    };
    scrollTimer = requestAnimationFrame(tick);
    const up = () => {
      cancelAnimationFrame(scrollTimer);
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      document.body.classList.remove("mk-dragging");
      const p = ed.plan, old = p.D.map((d) => d.slice()), touched = new Set();
      p.D = [...body().querySelectorAll(".mk-list")].map((l, di) => {
        const keys = [...l.querySelectorAll(".mk-item")].map((x) => x.dataset.k);
        if (keys.join() !== old[di].map((_, i) => `${di}:${i}`).join()) touched.add(di);
        return keys.map((k) => { const [od, oi] = k.split(":").map(Number); return old[od][oi]; });
      });
      touched.forEach((di) => retime(p, di));
      const y = window.scrollY; render(); window.scrollTo(0, y); saveDraft();
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  function moveStop(d, i, dir) {
    const p = ed.plan, D = p.D[d];
    if (dir < 0) {
      if (i > 0) [D[i - 1], D[i]] = [D[i], D[i - 1]];
      else if (d > 0) p.D[d - 1].push(D.shift());
      retime(p, d); if (i === 0 && d > 0) retime(p, d - 1);
    } else {
      if (i < D.length - 1) [D[i + 1], D[i]] = [D[i], D[i + 1]];
      else if (d < p.D.length - 1) p.D[d + 1].unshift(D.pop());
      retime(p, d); if (i === D.length && d < p.D.length - 1) retime(p, d + 1);
    }
  }
  function mkAction(a, t) {
    const p = ed.plan, d = t && +t.dataset.d, i = t && +t.dataset.i;
    const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); saveDraft(); };
    if (a === "cancel") {
      if (!confirm(ed.isNew ? "つくりかけの予定をすてますか？" : "へんしゅうをやめますか？（変えたところは保存されません）")) return;
      const id = ed.plan.id, isNew = ed.isNew; endEdit();
      return !isNew && getPlan(id) ? openPlan(id) : A().goHome();
    }
    if (a === "step") { const n = i; ed.step = n > 1 && Object.keys(validate(p)).length ? 1 : n; render(); return window.scrollTo(0, 0); }
    if (a === "next") { ed.step++; render(); saveDraft(); return window.scrollTo(0, 0); }
    if (a === "up") { moveStop(d, i, -1); return rerender(); }
    if (a === "down") { moveStop(d, i, 1); return rerender(); }
    if (a === "del") { if (!confirm(`「${stopName(p.D[d][i])}」を予定からけしますか？`)) return; p.D[d].splice(i, 1); return rerender(); }
    if (a === "addspot") return spotSheet(d);
    if (a === "addplace") return placeSheet(d);
    if (a === "editplace") return placeSheet(d, i);
    if (a === "ckdel") { const ck = (p.ck || DEFAULT_CK).slice(); ck.splice(i, 1); p.ck = ck; return rerender(); }
    if (a === "ckadd") { const v = ($("#mkCkNew").value || "").trim(); if (!v) return; p.ck = (p.ck || DEFAULT_CK).concat(v); return rerender(); }
    if (a === "ckkids") { const ck = p.ck || DEFAULT_CK; p.ck = ck.concat(KIDS_CK.filter((k) => !ck.includes(k))); return rerender(); }
    if (a === "ckreset") { p.ck = null; return rerender(); }
    if (a === "geo") return geoFor(t);
    if (a === "here") return hereFor(t);
    if (a === "finish") { const id = p.id; endEdit(); return openPlan(id); }
  }
  async function geoFor(t) {
    const key = t.dataset.for, o = getPath(ed.plan, key), q = (o.name || "").trim();
    if (!q) return alert("名前か住所を入れてください");
    const label = t.lastChild, old = label.textContent;
    t.disabled = true; label.textContent = "さがしています…";
    let r = null; try { r = await geocode(q); } catch {}
    t.disabled = false;
    if (!r) { label.textContent = "見つかりません（住所で試してね）"; setTimeout(() => (label.textContent = old), 2500); return; }
    o.lat = r.lat; o.lng = r.lng; saveDraft(); label.textContent = old;
    body().querySelector(`[data-parsed="${key}"]`).innerHTML = okBox(`「${esc(r.title)}」の位置を入れました`);
  }
  async function hereFor(t) {
    const key = t.dataset.for, o = getPath(ed.plan, key), label = t.lastChild, old = label.textContent;
    t.disabled = true; label.textContent = "位置を取得しています…";
    let ll = null; try { ll = await here(); } catch {}
    t.disabled = false; label.textContent = old;
    if (!ll) return alert("現在地を取得できませんでした。位置情報の利用を許可してください。");
    o.lat = ll[0]; o.lng = ll[1];
    const n = await placeName(ll[0], ll[1]);
    o.name = n || "現在地";
    const nameEl = body().querySelector(`[data-f="${key}.name"]`); if (nameEl) nameEl.value = o.name;
    body().querySelector(`[data-parsed="${key}"]`).innerHTML = okBox(`現在地を入れました（${esc(o.name)}）。名前は変えられます`);
    saveDraft();
  }
  const nextTime = (day) => {
    const last = day[day.length - 1]; const t = last ? (toMin(last.b) ?? toMin(last.a)) : null;
    const a = t != null ? Math.min(t + 30, 23 * 60) : 9 * 60;
    return { a: fromMin(a), b: fromMin(a + 30) };
  };
  // シート（アプリのシートを使う）
  function openSheet(html) { $("#sheetContent").innerHTML = html; $("#sheet").hidden = false; }
  const closeSheet = () => { $("#sheet").hidden = true; };
  function spotSheet(di) {
    const used = new Set(ed.plan.D.flat().map((s) => s.s));
    const list = allSpots().filter((s) => RALLY[s.id]);
    openSheet(`<div class="mk-sheet"><h2>スポットを選ぶ</h2><p class="hint">${di + 1}日目の最後に追加します。順番はあとで入れかえられます。</p>
      ${list.map((s) => { const r = RALLY[s.id]; return `<button class="mk-pick" data-pick="${s.id}">
        <span class="ms">${used.has(s.id) ? "check_circle" : "add_circle"}</span>
        <span><b>${esc(r.label)}</b><small>${esc(s.area)}${r.type ? "・" + TYPE_LABEL[r.type] : ""}${used.has(s.id) ? "・追加ずみ" : ""}</small></span></button>`; }).join("")}</div>`);
    $("#sheetContent").querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => {
      const day = ed.plan.D[di]; day.push({ s: b.dataset.pick, ...(ed.plan.nt ? {} : nextTime(day)) });
      closeSheet(); render(); saveDraft();
      const items = body().querySelectorAll(".mk-list")[di].querySelectorAll(".mk-item"); items[items.length - 1].scrollIntoView({ block: "center" });
    }));
  }
  // お店・場所の追加と、追加したものの編集（スポットは公式データなので編集しない）
  function placeSheet(di, idx) {
    const p = ed.plan, editing = idx != null, cur = editing ? p.D[di][idx] : null;
    const draft = { k: cur ? cur.k || "other" : "food", la: cur ? cur.la : null, lo: cur ? cur.lo : null };
    const stays = [...new Map(p.stays.slice(0, p.ds ? nights(p) : 1).filter((s) => s.name).map((s) => [s.name, s])).values()];
    openSheet(`<div class="mk-sheet"><h2>${editing ? "お店・場所をへんしゅう" : "お店・場所を追加"}</h2>
      ${editing ? "" : stays.map((s, n) => `<button class="btn small ghost mk-staybtn" data-stay="${n}"><span class="ms sm">hotel</span>宿（${esc(s.name)}）を追加</button>`).join("")}
      <div class="mk-kinds">${[["food", "ごはん"], ["stay", "宿"], ["other", "そのほか"]].map(([k, l]) => `<label><input type="radio" name="mkKind" value="${k}" ${k === draft.k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
      <label class="mk-f">GoogleマップのURL<input id="mkUrl" placeholder="https://www.google.com/maps/place/..." inputmode="url"></label>
      <div id="mkParsed">${draft.la ? okBox("位置が入っています") : ""}</div>
      <label class="mk-f">名前<input id="mkName" maxlength="40" value="${esc(cur ? cur.p : "")}"></label>
      <button class="btn small ghost" id="mkGeo"><span class="ms sm">search</span>名前・住所から位置をさがす</button>
      <div class="mk-row2"><label class="mk-f">電話（任意）<input id="mkTel" inputmode="tel" maxlength="20" value="${esc(cur ? cur.tel || "" : "")}"></label><label class="mk-f">営業時間（任意）<input id="mkHours" maxlength="30" placeholder="11:00〜21:00" value="${esc(cur ? cur.h || "" : "")}"></label></div>
      <button class="btn mk-next" id="mkAddPlace"><span class="ms sm">${editing ? "check" : "add"}</span>${editing ? "へんしゅうを保存" : `${di + 1}日目に追加`}</button></div>`);
    const S = (id) => $("#sheetContent").querySelector(id);
    S("#mkUrl").oninput = () => {
      const r = parseMap(S("#mkUrl").value);
      if (r && r.name) S("#mkName").value = r.name;
      draft.la = r && r.lat; draft.lo = r && r.lng;
      S("#mkParsed").innerHTML = parsedHTML(r, r && r.lat);
    };
    S("#mkGeo").onclick = async () => {
      const q = S("#mkName").value.trim(); if (!q) return alert("名前か住所を入れてください");
      const label = S("#mkGeo").lastChild, old = label.textContent; label.textContent = "さがしています…";
      let r = null; try { r = await geocode(q); } catch {}
      if (!r) { label.textContent = "見つかりません（住所で試してね）"; setTimeout(() => (label.textContent = old), 2500); return; }
      label.textContent = old; draft.la = r.lat; draft.lo = r.lng;
      S("#mkParsed").innerHTML = okBox(`「${esc(r.title)}」の位置を入れました`);
    };
    const done = (st) => {
      if (editing) Object.assign(p.D[di][idx], st);
      else { const day = p.D[di]; day.push({ ...st, ...(p.nt ? {} : nextTime(day)) }); }
      closeSheet(); render(); saveDraft();
    };
    $("#sheetContent").querySelectorAll("[data-stay]").forEach((b) => (b.onclick = () => { const s = stays[+b.dataset.stay]; done({ p: s.name, k: "stay", la: s.lat, lo: s.lng, tel: s.tel }); }));
    S("#mkAddPlace").onclick = () => {
      const name = S("#mkName").value.trim(); if (!name) return alert("名前を入れてください");
      done({ p: name, k: (S('input[name="mkKind"]:checked') || {}).value || "other", la: draft.la || null, lo: draft.lo || null, tel: S("#mkTel").value.trim(), h: S("#mkHours").value.trim() });
    };
  }
  // 移動時間（OSRM・キー不要）。取れなければ何も出さない
  async function driveTimes() {
    const p = ed.plan;
    for (let di = 0; di < p.D.length; di++) {
      const ll = p.D[di].map(stopLL);
      for (let i = 1; i < ll.length; i++) {
        const a = ll[i - 1], b = ll[i]; if (!a || !b) continue;
        const key = `notoDex.leg.${a.join(",")}.${b.join(",")}`;
        let sec = null; try { sec = JSON.parse(localStorage.getItem(key)); } catch {}
        if (sec == null) {
          if (a[0] === b[0] && a[1] === b[1]) sec = 0;
          else try {
            const j = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=false`)).json();
            if (j.code === "Ok") { sec = j.routes[0].duration; try { localStorage.setItem(key, JSON.stringify(sec)); } catch {} }
          } catch {}
        }
        const el = ed && body().querySelector(`[data-drive="${di}:${i}"]`);
        if (!ed || ed.step !== 1 || !el || sec == null) continue;
        el.innerHTML = sec < 60 ? "" : `<span class="ms sm">directions_car</span>車で約${Math.max(5, Math.round(sec / 60 / 5) * 5)}分`;
      }
    }
  }
  // 保存して QR を出す。図鑑の対象スポットもこの予定に合わせる
  async function saveAndShow() {
    const p = ed.plan;
    if (Object.keys(validate(p)).length) { ed.step = 1; return render(); }
    const box = $("#mkQr");
    const ok = storePlan(p);
    showPlan(p);
    try { await qrBlock(box, p, ok); } catch (e) { box.innerHTML = qrErr(e); }
    if (!ok) box.insertAdjacentHTML("afterbegin", `<p class="mk-err">このスマホに保存できませんでした（プライベートブラウズでは保存できないことがあります）。QRコードは使えます。</p>`);
  }

  // ---------- QR コード ----------
  const libs = {};
  const loadLib = (src) => libs[src] || (libs[src] = new Promise((ok, ng) => { const s = document.createElement("script"); if (SRI[src]) { s.integrity = SRI[src]; s.crossOrigin = "anonymous"; } s.src = src; s.onload = ok; s.onerror = () => { delete libs[src]; ng(); }; document.head.appendChild(s); }));
  async function qrCanvas(text, title) {
    await loadLib(QR_LIB);
    const q = qrcode(0, "L"); q.addData(text, "Byte");
    try { q.make(); } catch { throw new Error("toolarge"); }
    const n = q.getModuleCount(), cell = Math.max(4, Math.floor(720 / (n + 8))), size = cell * (n + 8), foot = title ? 96 : 0;
    const c = document.createElement("canvas"); c.width = size; c.height = size + foot;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#111";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 4) * cell, (y + 4) * cell, cell, cell);
    if (title) {
      g.textAlign = "center"; g.fillStyle = "#222"; g.font = `700 ${Math.round(size / 22)}px "Noto Sans JP", sans-serif`;
      g.fillText(title.slice(0, 22), size / 2, size + foot * 0.35);
      g.fillStyle = "#777"; g.font = `500 ${Math.round(size / 40)}px "Noto Sans JP", sans-serif`;
      g.fillText("能登ポケモン図鑑 よてい ・ カメラで読むと予定がひらきます", size / 2, size + foot * 0.75);
    }
    return { canvas: c, modules: n };
  }
  async function qrBlock(box, plan, afterSave) {
    const code = await pack(plan), link = linkOf(code);
    const { canvas, modules } = await qrCanvas(link, plan.title);
    const url = canvas.toDataURL("image/png");
    box.innerHTML = `
      ${afterSave ? `<p class="mk-saved"><span class="ms sm">check_circle</span>このスマホに保存しました</p>` : ""}
      <h2>つづきから よみこむQR</h2>
      <img src="${url}" alt="この予定のQRコード" class="mk-qrimg">
      <p class="hint">スマホのカメラで読むと、この予定がひらきます。画像で保存しておけば、消してしまっても「つづきから」で読みこめます。</p>
      ${modules > 105 ? `<p class="hint">QRコードが細かめです。読みにくいときは、メモを短くすると粗くなります。</p>` : ""}
      <div class="mk-btncol">
        <button class="btn" data-qr="save"><span class="ms sm">download</span>QRを画像で保存</button>
        <button class="btn ghost" data-qr="share"><span class="ms sm">share</span>LINEなどで送る</button>
      </div>
      <p class="mk-codelabel">つづきコード（予備）</p>
      <div class="mk-code">${esc(code)}</div>
      <button class="btn small ghost" data-qr="copy"><span class="ms sm">content_copy</span>リンクをコピー</button>`;
    box.querySelector('[data-qr="save"]').onclick = () => canvas.toBlob(async (blob) => {
      const file = new File([blob], `noto-yotei-${plan.id}.png`, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: plan.title }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    }, "image/png");
    box.querySelector('[data-qr="share"]').onclick = async () => {
      if (navigator.share) { try { await navigator.share({ title: plan.title, text: `「${plan.title}」の予定`, url: link }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      copy(link, box.querySelector('[data-qr="share"]'));
    };
    box.querySelector('[data-qr="copy"]').onclick = (e) => copy(link, e.currentTarget);
  }
  const qrErr = (e) => `<p class="mk-err">${e && e.message === "toolarge" ? "予定の文字が多すぎてQRコードに入りません。メモを短くしてください。" : "QRコードを作れませんでした。通信できる場所でもう一度ためしてください。"}</p>`;
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch {} t.remove(); }
    const old = btn.innerHTML; btn.innerHTML = `<span class="ms sm">check</span>コピーしました`; setTimeout(() => (btn.innerHTML = old), 1600);
  }

  // ---------- つづきから（QR画像・リンク・コードから読みこむ） ----------
  function restoreSheet() {
    openSheet(`<div class="mk-sheet"><h2>つづきから</h2>
      <p class="hint">保存したQRコードをスマホのカメラで読むと、この画面を開かなくても予定がひらきます。</p>
      <button class="btn" id="mkQrFile"><span class="ms sm">image</span>QRの画像から読みこむ</button>
      <p class="mk-codelabel">またはリンク・つづきコードを貼りつけ</p>
      <textarea id="mkCodeIn" rows="3" placeholder="https://...#c=... または つづきコード"></textarea>
      <p class="mk-err" id="mkRestoreErr" hidden></p>
      <button class="btn ghost" id="mkCodeGo"><span class="ms sm">download</span>読みこむ</button></div>`);
    const err = (t) => { const e = $("#mkRestoreErr"); e.textContent = t; e.hidden = false; };
    const done = async (text) => {
      let plan; try { plan = await unpack(text); } catch { return err("読みこめませんでした。QRコードかリンクをもう一度たしかめてください。"); }
      closeSheet(); importPlan(plan);
    };
    $("#mkCodeGo").onclick = () => done($("#mkCodeIn").value);
    $("#mkQrFile").onclick = () => {
      const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
      inp.onchange = async () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        try {
          await loadLib(QR_READ_LIB);
          const img = await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = URL.createObjectURL(f); });
          const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          const g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height);
          const r = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
          if (!r) return err("画像の中にQRコードが見つかりませんでした。");
          done(r.data);
        } catch { err("画像を読みこめませんでした。"); }
      };
      inp.click();
    };
  }
  function importPlan(plan) {
    const had = !!getPlan(plan.id);
    if (!storePlan(plan)) alert("このスマホに保存できませんでした。表示だけします。");
    if (!openPlan(plan.id)) showPlan(plan);
    const tab = document.querySelector('.tabs [data-tab="plan"]'); if (tab && !tab.classList.contains("on")) tab.click();
    toast(had ? "予定を新しい内容にしました" : "予定を読みこみました");
  }
  function toast(t) {
    const el = document.createElement("div"); el.className = "mk-toast glass"; el.textContent = t; document.body.appendChild(el);
    setTimeout(() => el.classList.add("hide"), 2200); setTimeout(() => el.remove(), 2700);
  }

  // ---------- 自分たちのしおりからコピー ----------
  function fromOwn(D) {
    const ov = D.OVERVIEW || {}, row = (k) => ((ov.rows || []).find((r) => r[0] === k) || [])[1] || "";
    const tm = (t) => { const m = /(\d{1,2}):(\d{2})(?:\s*〜\s*(\d{1,2}):(\d{2}))?/.exec(t || ""); return m ? { a: `${m[1].padStart(2, "0")}:${m[2]}`, b: m[3] ? `${m[3].padStart(2, "0")}:${m[4]}` : "" } : { a: "", b: "" }; };
    const stayRow = row("宿泊").split("\n")[0], times = row("時間");
    const days = D.TRIP.map((d) => d.stops.slice());
    let start = { name: "", lat: null, lng: null, t: "", back: false };
    const s0 = days[0][0];
    if (s0 && s0.origin && !s0.spot) {
      start = { name: s0.name.replace(/\s*出発$/, ""), lat: s0.lat || null, lng: s0.lng || null, t: tm(s0.time).a, back: false };
      days[0].shift();
      const ld = days[days.length - 1], last = ld[ld.length - 1];
      if (last && start.name && last.name.startsWith(start.name)) { ld.pop(); start.back = true; }
    }
    const p = {
      id: newId(), title: (ov.title || "能登ポケモンの旅") + "（コピー）", date: D.TRIP[0].iso, members: row("メンバー"), memo: "", start,
      stays: [{ name: stayRow, lat: null, lng: null, tel: row("TEL"), in: (/チェックイン\s*(\d{1,2}:\d{2})/.exec(times) || [])[1] || "", out: (/チェックアウト\s*(\d{1,2}:\d{2})/.exec(times) || [])[1] || "" }],
      ds: false, nt: false, T: D.TRIP.map((d) => d.title || ""), ck: null,
      D: days.map((day) => day.map((st) => {
        const t = tm(st.time), x = ((st.items || []).filter((s) => !/^【/.test(s))[0] || "").slice(0, 30);
        const extra = EXTRA.find((e) => (st.name || "").includes(e.name.replace("道の駅 ", "")));
        const sid = st.spot || (extra && extra.id);
        if (sid && RALLY[sid]) return { s: sid, n: st.name !== spotLabel(sid) ? st.name : "", ...t, x };
        const sp = st.spot && spotOf(st.spot);
        return { p: st.name, k: /夕食|昼食|らーめん|寿し|ごはん/.test(st.name) ? "food" : "other", la: st.lat || (sp && sp.lat) || null, lo: st.lng || (sp && sp.lng) || null, tel: st.tel || "", h: st.hours || "", ...t, x };
      })),
    };
    const ys = spotOf("yanagida"); if (/やなぎだ|柳田/.test(stayRow) && ys) { p.stays[0].lat = ys.lat; p.stays[0].lng = ys.lng; }
    return p;
  }

  // ---------- よていの入口（パスワード入力の下） ----------
  function homeHTML() {
    const all = loadPlans(), list = Object.values(all).sort((a, b) => b.at - a.at), draft = loadDraft();
    return `
      <div class="mk-or">または</div>
      <div class="mk-card">
        <h3><span class="ms">edit_calendar</span>じぶんの予定をつくる</h3>
        <p class="hint">ポケモンのスポットを選ぶだけで予定が作れます。作った予定はこのスマホに保存され、QRコードでいつでも「つづきから」ひらけます。</p>
        <div class="mk-btncol">
          ${draft && draft.plan ? `<button class="btn" data-plan="draft"><span class="ms sm">edit_note</span>つくりかけをつづける</button>` : ""}
          <button class="btn${draft && draft.plan ? " ghost" : ""}" data-plan="new"><span class="ms sm">add</span>あたらしくつくる</button>
          ${A().own() ? `<button class="btn ghost" data-plan="copyown"><span class="ms sm">content_copy</span>自分たちのしおりからつくる</button>` : ""}
          <button class="btn ghost" data-plan="restore"><span class="ms sm">qr_code_2</span>つづきから</button>
        </div>
      </div>
      ${list.length ? `<div class="mk-card">
        <h3><span class="ms">bookmark</span>保存中の予定</h3>
        ${list.map(({ p }) => `<div class="mk-saved-row">
          <button class="mk-open" data-plan="open" data-id="${esc(p.id)}"><span><b>${esc(p.title)}</b><small>${esc(md(p.date))}から${p.D.length > 1 ? `${p.D.length - 1}泊${p.D.length}日` : "日帰り"}・スポット${new Set(p.D.flat().map((s) => s.s).filter(Boolean)).size}か所</small></span><span class="ms">chevron_right</span></button>
          <button class="mk-icon" data-plan="del" data-id="${esc(p.id)}" aria-label="けす"><span class="ms">delete</span></button>
        </div>`).join("")}
      </div>` : ""}`;
  }
  function action(a, t, cur) {
    if (a === "new") return startEdit(template(), true);
    if (a === "draft") { const d = loadDraft(); if (d) { try { ed = { plan: normalize(d.plan), step: d.step || 0, isNew: d.isNew }; render(); window.scrollTo(0, 0); } catch { saveDraft(); } } return; }
    if (a === "copyown") return A().own() && startEdit(fromOwn(A().own()), true);
    if (a === "restore") return restoreSheet();
    if (a === "open") return openPlan(t.dataset.id);
    if (a === "del") {
      const all = loadPlans(), p = (all[t.dataset.id] || {}).p; if (!p) return;
      if (!confirm(`「${p.title}」をこのスマホから消しますか？（QRコードがあれば、あとで「つづきから」もどせます）`)) return;
      delete all[t.dataset.id]; savePlans(all); return A().renderPlan();
    }
    if (a === "edit" && cur && cur.kind === "custom") { const p = getPlan(cur.id); if (p) startEdit(p, false); return; }
    if (a === "qr" && cur && cur.kind === "custom") {
      const p = getPlan(cur.id); if (!p) return;
      openSheet(`<div class="mk-sheet"><div class="mk-qr" id="mkQrSheet"><p class="hint">QRコードをつくっています…</p></div></div>`);
      qrBlock($("#mkQrSheet"), normalize(p), false).catch((e) => ($("#mkQrSheet").innerHTML = qrErr(e)));
    }
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-mk]"); if (!t || !ed) return;
    e.preventDefault(); mkAction(t.dataset.mk, t);
  });
  // 起動時：QRのリンク（#c=...）から開いたら読みこむ。前回作った予定を見ていたらそれを開く
  async function boot() {
    const m = /[#&]c=([0-9A-Za-z_-]+)/.exec(location.hash);
    if (m) {
      history.replaceState(null, "", location.pathname + location.search);
      try { importPlan(await unpack(m[1])); return true; } catch { toast("リンクの予定を読みこめませんでした"); }
    }
    let act = null; try { act = localStorage.getItem("notoDex.active"); } catch {}
    if (act && act.startsWith("c:") && openPlan(act.slice(2))) return true;
    return false;
  }
  window.addEventListener("hashchange", async () => {
    const m = /[#&]c=([0-9A-Za-z_-]+)/.exec(location.hash); if (!m) return;
    history.replaceState(null, "", location.pathname + location.search);
    if (ed) endEdit();
    try { importPlan(await unpack(m[1])); } catch { toast("リンクの予定を読みこめませんでした"); }
  });
  return { homeHTML, bindHome: () => {}, action, boot, afterRender, editing: () => !!ed,
    _test: { pack, unpack, validate, parseMap, toTripData, template, fromOwn, sunset, retime, normalize } };
})();

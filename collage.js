// 写真コラージュ（雑誌ふう）。端末内の canvas だけで合成する。サーバーは使わない。
// 色面を細い黒線で区切り、写真は四角か楕円で切り抜く。スポットごとにレイアウト（recipe）を変える。
// NotoCollage.spot({...}) / NotoCollage.trip({...}) が canvas を返す。
(function () {
  const W = 1080, H = 1440;
  const THEMES = {
    paper: { ink: "#1a1a1a", paper: "#f7efe2", tagBg: "#ffffff", line: 1.25,
      sans: '"Noto Sans JP",sans-serif', pixel: false },
    gb: { ink: "#1f2a12", paper: "#c4cfa1", tagBg: "#e8efc8", line: 2,
      serif: '"DotGothic16",monospace', sans: '"DotGothic16",monospace', pixel: true },
  };
  const GB4 = [[31, 42, 18], [77, 90, 50], [139, 155, 96], [196, 207, 161]];
  const GBC = ["#8b9b60", "#c4cfa1", "#e8efc8", "#4d5a32"];
  // 色面に使う、ポケモンの色と合わせやすい明るいおまけ色
  const SOFT = ["#f7efe2", "#ffd9d5", "#d5e3e0", "#ffe9a8", "#e6d6f0"];

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (h) => { const [r, g, b] = hex(h); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };

  function cover(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const s = Math.max(w / iw, h / ih); const sw = w / s, sh = h / s;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }
  function contain(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const s = Math.min(w / iw, h / ih); const dw = iw * s, dh = ih * s;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  function gbify(ctx, x, y, w, h) {
    x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); w = Math.min(W - x, Math.floor(w)); h = Math.min(H - y, Math.floor(h));
    if (w <= 0 || h <= 0) return;
    const d = ctx.getImageData(x, y, w, h); const a = d.data;
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let i = 0; i < a.length; i += 4) {
      const p = i / 4; const px = p % w, py = (p / w) | 0;
      const l = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255;
      const t = (B[(py % 4) * 4 + (px % 4)] / 16 - 0.5) * 0.3;
      const c = GB4[Math.max(0, Math.min(3, Math.round((l + t) * 3)))];
      a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2];
    }
    ctx.putImageData(d, x, y);
  }
  function fitFont(ctx, text, font, size, maxW, min = 10) {
    let s = Math.floor(size); ctx.font = font(s);
    while (s > min && ctx.measureText(text).width > maxW) { s -= 1; ctx.font = font(s); }
    return s;
  }
  const ellipse = (ctx, x, y, w, h) => { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); };
  // 正多角形（5〜12角形）。頂点を上にして、楕円と同じく枠の上下左右にぴったり接するように縦横にのばす
  function polygon(ctx, x, y, w, h, n) {
    const pts = Array.from({ length: n }, (_, k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / n; return [Math.cos(a), Math.sin(a)]; });
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    ctx.beginPath();
    pts.forEach(([px, py], k) => { const X = x + ((px - x0) / (x1 - x0)) * w, Y = y + ((py - y0) / (y1 - y0)) * h; k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
    ctx.closePath();
  }
  const shapePath = (ctx, c) => (c.sides ? polygon(ctx, c.x, c.y, c.w, c.h, c.sides) : ellipse(ctx, c.x, c.y, c.w, c.h));

  // キャプション：写真の枠の下辺にくっつける（左下・右下・下中央）
  // noPhoto のときは先頭にカメラオフのアイコン（写真がなくポケモンの絵で代わりにしている印）
  // キャプションの文字はどの枠でも同じ大きさ。枠に入らないときは「・」で2行にし、それでも入らなければ「ほかN」で省く
  const CAP = 17;
  function captionLines(ctx, text, maxW) {
    const fits = (ls) => ls.every((l) => ctx.measureText(l).width <= maxW);
    if (fits([text])) return [text];
    const m = text.match(/^(.*?[｜|])?(.*)$/); const head = m[1] || ""; const names = m[2].split("・");
    if (names.length > 1) {
      for (let k = Math.ceil(names.length / 2); k < names.length; k++) {
        const ls = [head + names.slice(0, k).join("・") + "・", names.slice(k).join("・")];
        if (fits(ls)) return ls;
      }
      for (let k = names.length - 1; k >= 1; k--) {
        const one = `${head}${names.slice(0, k).join("・")} ほか${names.length - k}`;
        if (fits([one])) return [one];
        const two = [head + names.slice(0, Math.ceil(k / 2)).join("・") + "・", `${names.slice(Math.ceil(k / 2), k).join("・")} ほか${names.length - k}`];
        if (k > 1 && fits(two)) return two;
      }
    }
    let t = text; while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    return [t + "…"];
  }
  // noPhoto のときは先頭にカメラオフのアイコン（写真がなくポケモンの絵で代わりにしている印）
  function caption(ctx, th, text, c, align, noPhoto) {
    const s = CAP; const pad = s * 0.55; const iconW = noPhoto ? s * 1.45 : 0;
    ctx.font = `700 ${s}px ${th.sans}`;
    const lines = captionLines(ctx, text, c.w - pad * 2 - iconW - 4);
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const lh = s * 1.4; const w = Math.ceil(Math.min(c.w, tw + pad * 2 + iconW)), h = Math.ceil(lh * lines.length + s * 0.6);
    const x = align === "left" ? c.x : align === "right" ? c.x + c.w - w : c.x + (c.w - w) / 2, y = c.y + c.h - h;
    ctx.fillStyle = th.tagBg; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = th.ink; ctx.lineWidth = th.line; ctx.strokeRect(x, y, w, h);
    if (noPhoto) cameraOff(ctx, th, x + pad, y + s * 0.3 + lh / 2, s);
    ctx.fillStyle = th.ink; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.font = `700 ${s}px ${th.sans}`;
    lines.forEach((l, i) => ctx.fillText(l, x + pad + iconW, y + s * 0.3 + lh * (i + 0.5) + 1));
  }
  // カメラに斜線のアイコン（線画）
  function cameraOff(ctx, th, x, cy, s) {
    const w = s * 1.1, h = s * 0.78, y = cy - h / 2 + s * 0.06;
    ctx.save(); ctx.strokeStyle = th.ink; ctx.fillStyle = th.ink; ctx.lineWidth = Math.max(1.5, s * 0.1); ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + w * 0.32, y); ctx.lineTo(x + w * 0.4, y - h * 0.18); ctx.lineTo(x + w * 0.6, y - h * 0.18); ctx.lineTo(x + w * 0.68, y);
    ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.28, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = th.tagBg; ctx.lineWidth = Math.max(1.5, s * 0.1) * 3;
    ctx.beginPath(); ctx.moveTo(x - s * 0.05, y - h * 0.35); ctx.lineTo(x + w + s * 0.05, y + h * 1.12); ctx.stroke();
    ctx.strokeStyle = th.ink; ctx.lineWidth = Math.max(1.5, s * 0.1);
    ctx.beginPath(); ctx.moveTo(x - s * 0.05, y - h * 0.35); ctx.lineTo(x + w + s * 0.05, y + h * 1.12); ctx.stroke();
    ctx.restore();
  }
  // 写真がないときのポケモン：公式の絵（読めたとき）か、モンスターボールの線画＋名前
  function monArt(ctx, th, mon, x, y, w, h) {
    const pad = Math.min(w, h) * 0.14;
    if (mon.img) { ctx.imageSmoothingEnabled = !th.pixel; contain(ctx, mon.img, x + pad, y + pad, w - pad * 2, h - pad * 2.3); ctx.imageSmoothingEnabled = true; return; }
    const r = Math.min(w, h) * 0.24, cx = x + w / 2, cy = y + h * 0.42;
    ctx.save(); ctx.strokeStyle = th.ink; ctx.lineWidth = Math.max(3, r * 0.06);
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx - r * 0.3, cy); ctx.moveTo(cx + r * 0.3, cy); ctx.lineTo(cx + r, cy); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // 長い名前を1〜3行に分ける。文字の種類（漢字・ひらがな・カタカナ）の切れ目か「・」空白でだけ切る
  const cls = (ch) => /[\u4e00-\u9fff々]/.test(ch) ? "k" : /[\u3040-\u309f]/.test(ch) ? "h" : /[\u30a0-\u30ffー]/.test(ch) ? "t" : "o";
  function titleSplits(t) {
    const cuts = [];
    for (let i = 1; i < t.length; i++) {
      if ("・ 　".includes(t[i - 1])) cuts.push(i);
      else if (cls(t[i]) !== cls(t[i - 1]) && !"・ 　".includes(t[i]) && t[i] !== "の" && t[i - 1] !== "の") cuts.push(i);
    }
    const clean = (x) => x.replace(/^[・\s]+|[\s]+$/g, "");
    const out = [[t]];
    for (const a of cuts) {
      out.push([clean(t.slice(0, a)), clean(t.slice(a))]);
      for (const b of cuts) if (b > a) out.push([clean(t.slice(0, a)), clean(t.slice(a, b)), clean(t.slice(b))]);
    }
    return out.filter((ls) => ls.every((l) => l.length > 1 || ls.length === 1));
  }

  // ---------- セル（色面）を描く ----------
  function drawCell(ctx, th, c) {
    const { x, y, w, h } = c;
    ctx.fillStyle = c.bg || th.paper; ctx.fillRect(x, y, w, h);
    if (c.role === "item") {
      // 楕円は枠の上下左右にぴったり接する。写真がないポケモンは、いつも楕円の中に置く（中はまわりの色をうすくした色）
      const it = c.item; const oval = c.oval || !it.img;
      ctx.save();
      if (oval) { shapePath(ctx, c); ctx.clip(); }
      else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
      if (it.img) cover(ctx, it.img, x, y, w, h);
      else { ctx.fillStyle = th.pixel ? GBC[2] : mix(c.bg || th.paper, "#ffffff", 0.55); ctx.fillRect(x, y, w, h); monArt(ctx, th, it.mon, x, y, w, h); }
      ctx.restore();
      if (th.pixel) gbify(ctx, x, y, w, h);
      if (oval) { ctx.strokeStyle = th.ink; ctx.lineWidth = th.line; ctx.lineJoin = "round"; shapePath(ctx, c); ctx.stroke(); }
      if (it.tag) caption(ctx, th, it.tag, c, c.align || ["left", "right", "center"][(c.i || 0) % 3], !it.img);
    }
    if (c.role === "title") drawTitle(ctx, th, c);
  }
  // スポット名の字詰め（デザイナーの詰めに近い形）：1文字ずつインクの左右の端を測り、
  // となりの文字とのインクのすき間が同じになるように置く。「ッ」「ャ」「・」「ー」のまわりが空きすぎない。
  // すき間は 0.2em（ゆったりめ）。「・」はまわりを少しだけ多めにあけて区切りに見えるように。
  const KERN_GAP = 0.2, KERN_DOT = 0.2;
  // ひらがなは字面が小さく形がまるいので、インクだけで詰めると漢字・カタカナより詰まって見える。片側ずつ足して密度をそろえる。
  // 「く」「し」「ら」のように片側がひらいた字は、ひらいた側をさらに足す（インクの外側にもう空きがあるように見えるため）。
  const HIRA = /[\u3041-\u309f]/;
  const OPEN = { R: "くしいりつへレノクイソ", L: "うつりしノ" };
  function kernSide(ch, side) {
    if (!ch) return 0;
    return (HIRA.test(ch) ? 0.05 : 0) + (OPEN[side].includes(ch) ? 0.06 : 0);
  }
  function kernLayout(ctx, text, size) {
    const font = ctx.font; ctx.font = font.replace(/\d+(\.\d+)?px/, `${size}px`);
    const xs = []; let pen = 0; let prevRight = null;
    for (const ch of text) {
      if (ch === " " || ch === "　") { pen += size * (ch === " " ? 0.3 : 0.6); prevRight = null; continue; }
      const m = ctx.measureText(ch);
      const left = -m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight; // 描く位置からのインクの左端・右端
      const prev = xs.length ? xs[xs.length - 1][0] : "";
      let gap = size * (KERN_GAP + kernSide(prev, "R") + kernSide(ch, "L"));
      if (ch === "・" || prev === "・") gap += size * KERN_DOT;
      const dx = prevRight !== null ? prevRight + gap - left : pen - left; // 行頭・空白のあとはペン位置から
      xs.push([ch, dx]); prevRight = dx + right; pen = prevRight;
    }
    ctx.font = font;
    return { xs, width: pen };
  }
  // 文字の面：左上から、小さなラベル・スポット名・日付とポケモン（雑誌の本文くらいの控えめな大きさ）
  function drawTitle(ctx, th, c) {
    const o = c.page; const pad = Math.max(32, Math.min(56, c.w * 0.06));
    const x = c.x + pad, w = c.w - pad * 2; let y = c.y + pad * 0.9; const hMax = c.h - pad * 1.8;
    const lines = o.credits || [];
    const ls = Math.round(Math.min(20, Math.max(14, w / 26)));
    // スポット名が小さくなりすぎないよう、せまいときは下の文字から小さくする
    const cs = Math.round(Math.max(13, Math.min(24, Math.max(15, w / 22), (hMax - ls * 2.2 - 40 * 1.3 - 10) / (lines.length * 1.55 || 1))));
    const titleRoom = Math.max(40 * 1.3, hMax - ls * 2.2 - lines.length * cs * 1.55 - 24);
    let best = null;
    for (const tl of titleSplits(o.title)) {
      if (tl.length > 2) continue;
      ctx.font = `700 100px ${th.sans}`;
      const longest = Math.max(...tl.map((l) => kernLayout(ctx, l, 100).width / 100));
      const size = Math.min(64, w / longest, titleRoom / (tl.length * 1.3));
      const score = size - (tl.length - 1) * 4;
      if (!best || score > best.score) best = { tl, size, score };
    }
    ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = th.ink;
    ctx.font = `700 ${ls}px ${th.sans}`; try { ctx.letterSpacing = "0.12em"; } catch {}
    ctx.fillText(o.label, x, y); try { ctx.letterSpacing = "0px"; } catch {}
    y += ls * 2.2;
    const size = Math.floor(best.size);
    ctx.font = `700 ${size}px ${th.sans}`;
    best.tl.forEach((l) => { kernLayout(ctx, l, size).xs.forEach(([ch, dx]) => ctx.fillText(ch, x + dx, y)); y += size * 1.3; });
    y += Math.max(18, size * 0.45);
    for (const [k, v] of lines) {
      const kf = (z) => `400 ${z}px ${th.sans}`, vf = (z) => `500 ${z}px ${th.sans}`;
      ctx.font = kf(cs); const kw = k ? ctx.measureText(k + "　").width : 0;
      if (k) ctx.fillText(k + "　", x, y);
      fitFont(ctx, v, vf, cs, w - kw); ctx.fillText(v, x + kw, y);
      y += cs * 1.55;
    }
  }
  function strokeGrid(ctx, th, cells) {
    ctx.strokeStyle = th.ink; ctx.lineWidth = th.line;
    for (const c of cells) ctx.strokeRect(c.x, c.y, c.w, c.h);
    ctx.lineWidth = th.line * 2; ctx.strokeRect(0, 0, W, H);
  }
  const row = (x, y, w, h, n) => Array.from({ length: n }, (_, i) => ({ x: x + (w / n) * i, y, w: w / n, h }));
  const grid = (x, y, w, h, n, cols) => { const rows = Math.ceil(n / cols); const out = [];
    for (let r = 0; r < rows; r++) { const k = Math.min(cols, n - r * cols); out.push(...row(x, y + (h / rows) * r, w, h / rows, k)); }
    return out; };

  // ---------- スポットのレイアウト 4種（枚数に合わせて自動で割る）----------
  // C = [主役の色, 相方の色, 明るい色]。返すのはセルの配列（role: item / title / color）
  const RECIPES = [
    // 0: 表紙ふう。上に大きな楕円のタイトル、下に写真
    (n, C) => {
      const th = 0.27 * H; const out = [{ x: 0, y: 0, w: W, h: th, role: "title", bg: C[0] }];
      const cells = n <= 3 ? row(0, th, W, H - th, n) : grid(0, th, W, H - th, n, n === 4 ? 2 : n <= 9 ? 3 : 4);
      cells.forEach((c, i) => out.push({ ...c, role: "item", i, oval: n > 1 && i % 2 === 1, bg: C[i % 2 ? 1 : 2] }));
      return out;
    },
    // 1: 左に縦長の1枚（両わきに色の帯）、右上に楕円、右下に文字
    (n, C) => {
      const sw = 50, lw = n === 1 ? 520 : 560; const rx = lw + sw * 2, rw = W - rx;
      const out = [{ x: 0, y: 0, w: sw, h: H, role: "color", bg: C[1] }, { x: lw + sw, y: 0, w: sw, h: H, role: "color", bg: C[1] },
        { x: sw, y: 0, w: lw, h: H, role: "item", i: 0 }];
      let y = 0; const ovH = n > 6 ? 360 : 500; // 枚数が多いときは楕円を小さくして、右の列に全部入れる
      if (n >= 2) { out.push({ x: rx, y: 0, w: rw, h: ovH, role: "item", i: 1, oval: true, bg: C[2] }); y = ovH; }
      if (n >= 3) { const k = n - 2; const rows = Math.ceil(k / 2); const hh = Math.min(280 * rows, H - ovH - 330);
        grid(rx, y, rw, hh, k, 2).forEach((c, j) => out.push({ ...c, role: "item", i: 2 + j, bg: C[1] })); y += hh; }
      out.push({ x: rx, y, w: rw, h: H - y, role: "title", bg: C[0], oval: false });
      return out;
    },
    // 2: 市松。2列のマス目に写真と文字、ひとつおきに楕円
    (n, C) => {
      const total = n + 1; const rows = Math.ceil(total / 2); const out = [];
      const tall = rows === 1 ? [H] : [H * (rows > 2 ? 0.4 : 0.55), ...Array(rows - 1).fill((H * (rows > 2 ? 0.6 : 0.45)) / (rows - 1))];
      let k = 0, y = 0;
      for (let r = 0; r < rows; r++) {
        const cols = Math.min(2, total - r * 2);
        for (let cc = 0; cc < cols; cc++) {
          const cell = { x: (W / cols) * cc, y, w: W / cols, h: tall[r] };
          if (r === 0 && cc === cols - 1) out.push({ ...cell, role: "title", bg: C[0] });
          else { out.push({ ...cell, role: "item", i: k, oval: cols === 2 && (r + cc) % 2 === 1, bg: (r + cc) % 2 ? C[1] : C[0] }); k++; }
        }
        y += tall[r];
      }
      return out;
    },
    // 3: 上に大きな楕円の1枚、まんなかに横長のタイトル帯、下に残りを並べる
    (n, C) => {
      const many = n > 5; // 下に2段以上並ぶときは上の1枚と帯を少し低く
      const hh = n === 1 ? 0.72 * H : many ? 0.4 * H : 0.5 * H; const bandH = n === 1 ? H - hh : many ? 0.21 * H : 0.24 * H;
      const out = [{ x: 0, y: 0, w: W, h: hh, role: "item", i: 0, oval: true, bg: C[0] },
        { x: 0, y: hh, w: W, h: bandH, role: "title", bg: C[1] }];
      if (n > 1) grid(0, hh + bandH, W, H - hh - bandH, n - 1, 4).forEach((c, j) => out.push({ ...c, role: "item", i: 1 + j, oval: j % 2 === 1, bg: C[j % 2 ? 0 : 2] }));
      return out;
    },
  ];
  const MAX_ITEMS = 16; // 見つけたものは全部入れる（写真なしの絵も）。念のための上限だけ

  // ---------- 配色 ----------
  // ルール：OKLCH（Björn Ottosson の Oklab を円筒座標にしたもの。CSS Color 4 の oklch()）で、明るさ L と鮮やかさ C をそろえ、
  // 色相だけを「黄金角」137.5° ずつ回す。明るさがそろうので並べてもうるさくならず、黄金角は何色増えても前の色と離れた色相になる。
  // 最初の色相は、そのスポットの主役のポケモンの色からとる。
  const GOLDEN = 137.50776;
  const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toSrgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  function hexToOklch(h) {
    const [r, g, b] = hex(h).map((v) => toLin(v / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  }
  function oklchToHex(L, C, H) {
    // 色域からはみ出すときは鮮やかさを少しずつ下げる
    for (let c = C; c >= 0; c -= 0.005) {
      const a = c * Math.cos(H * Math.PI / 180), b = c * Math.sin(H * Math.PI / 180);
      const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(toSrgb);
      if (rgb.every((v) => v >= -0.001 && v <= 1.001)) return "#" + rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("");
    }
    return "#cccccc";
  }
  // n 色をかぶりなく作る。0番目は主役のポケモンの色そのまま、あとは同じ明るさの淡い色
  // seed が 0 以外（「色を変える」）のときは、同じルールのまま最初の色相をランダムにずらす（文字の面も同じ明るさの濃いめの色に）
  function palette(th, colors, n = 12, seed = 0) {
    if (th.pixel) return Array.from({ length: n }, (_, i) => GBC[[0, 1, 3][(i + seed) % 3]]);
    const h0 = hexToOklch(colors[0] || "#ffd84d")[2] + (seed ? (seed * GOLDEN * 0.37 + seed * 53) % 360 : 0);
    return Array.from({ length: n }, (_, i) => (i === 0 ? (seed ? oklchToHex(0.85, 0.11, h0) : (colors[0] || "#ffd84d")) : oklchToHex(0.9, 0.065, h0 + i * GOLDEN)));
  }
  // 見える色面（文字の面・色の帯・楕円や絵のまわり）にだけ、順番に別の色を配る。四角い写真で隠れる面には配らない
  function paint(cells, P) {
    let k = 1; let strip = null;
    for (const c of cells) {
      if (c.role === "title") c.bg = P[0];
      else if (c.role === "color") c.bg = strip || (strip = P[k++]);
      else if (c.role === "item" && (c.oval || !(c.item && c.item.img))) c.bg = P[k++];
    }
    return P[k]; // まだ使っていない次の色（ストーリーの帯に使う）
  }
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };

  // 「写真の枠」：shuffle が 0 以外なら、レイアウトはそのままで、どの写真をどの枠に入れるかと、四角・楕円・多角形のどれにするかを入れかえる。
  // 文字の面はさわらない（小さい枠に入ると読みにくいので）。同じ数なら同じ並びになる
  const rng = (seed) => { let v = (seed * 7919) % 2147483647 || 1; return () => (v = (v * 16807) % 2147483647) / 2147483647; };
  // 写真ありも写真なしの絵もまぜて並べかえる（一番大きい枠は bigPhoto であとから写真ありにする）
  function shuffled(list, seed) {
    if (!seed) return list;
    const r = rng(seed); const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // 一番大きい枠に写真なしの絵が来たら、写真ありの枠と入れかえる
  function bigPhoto(cells) {
    const items = cells.filter((c) => c.role === "item");
    const big = items.reduce((m, c) => (c.w * c.h > m.w * m.h ? c : m), items[0]);
    if (!big || big.item.img) return;
    const other = items.find((c) => c.item.img);
    if (other) [big.item, other.item] = [other.item, big.item];
  }
  function shuffleOvals(cells, seed) {
    if (!seed) return;
    const r = rng(seed + 101); const items = cells.filter((c) => c.role === "item");
    // 形は 四角(-1)・楕円(0)・5〜12角形 の10種。1枚の中でかぶらないように、並べかえた順に1つずつ配る（10枚をこえたら次の一巡）。
    // 写真なしの絵は四角にしない（いつも楕円か多角形の中）ので、先に四角以外から配る
    const KINDS = [-1, 0, 5, 6, 7, 8, 9, 10, 11, 12];
    let pool = [];
    const take = (ok) => {
      for (let round = 0; round < 2; round++) {
        if (!pool.length || (round && !pool.some(ok))) { pool = KINDS.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } }
        const k = pool.findIndex(ok); if (k >= 0) return pool.splice(k, 1)[0];
      }
      return 0;
    };
    const set = (c, k) => { c.oval = k !== -1; c.sides = k > 0 ? k : 0; };
    items.filter((c) => !c.item.img).forEach((c) => set(c, take((k) => k !== -1)));
    items.filter((c) => c.item.img).forEach((c) => set(c, take(() => true)));
  }
  // o: { theme, recipe, title, label, credits:[[k,v]], colors:[hex], items:[{img?, mon:{name,img?}, tag}], colorSeed, shuffle }
  function spot(o) {
    const th = THEMES[o.theme || "paper"]; const c = mk(); const ctx = c.getContext("2d", { willReadFrequently: th.pixel });
    const ri = (o.recipe || 0) % RECIPES.length; const C = palette(th, o.colors || [], 12, o.colorSeed || 0);
    const items = shuffled(o.items.slice(0, MAX_ITEMS), o.shuffle || 0);
    const cells = RECIPES[ri](Math.max(1, items.length), C);
    ctx.fillStyle = th.paper; ctx.fillRect(0, 0, W, H);
    for (const cell of cells) {
      if (cell.role === "item") cell.item = items[cell.i] || { mon: { name: "" } };
      if (cell.role === "title") cell.page = o;
    }
    if (o.shuffle) bigPhoto(cells);
    shuffleOvals(cells, o.shuffle || 0);
    c.bandColor = paint(cells, C);
    cells.forEach((cell) => drawCell(ctx, th, cell));
    strokeGrid(ctx, th, cells);
    return c;
  }
  // 旅ぜんぶ：上に表紙、下にスポットごとの代表1枚。spots: [{ item, color }]
  // 旅ぜんぶのレイアウト 4種（「レイアウト」で切り替え）。返すのは [文字の面, スポットの枠の配列]
  const TRIP = [
    // 0: 上に文字、下にマス目
    (n) => { const head = 330; const cols = n <= 4 ? 2 : 3; return [{ x: 0, y: 0, w: W, h: head }, grid(0, head, W, H - head, n, cols)]; },
    // 1: 上にマス目、下に文字
    (n) => { const head = 300; const cols = n <= 4 ? 2 : 3; return [{ x: 0, y: H - head, w: W, h: head }, grid(0, 0, W, H - head, n, cols)]; },
    // 2: 最初のスポットを大きく、右に文字、下にマス目
    (n) => { const top = 560; const bigW = 620; const rest = n - 1; const cols = rest <= 4 ? 2 : rest <= 6 ? 3 : 4;
      return [{ x: bigW, y: 0, w: W - bigW, h: top }, [{ x: 0, y: 0, w: bigW, h: top }, ...grid(0, top, W, H - top, rest, cols)]]; },
    // 3: 左に縦長の文字の帯、右にマス目
    (n) => { const side = 330; const cols = n <= 4 ? 1 : 2; return [{ x: 0, y: 0, w: side, h: H }, grid(side, 0, W - side, H, n, cols)]; },
  ];
  // 旅ぜんぶ：スポットごとの代表1枚を並べる。spots: [{ item, color }]
  function trip(o) {
    const th = THEMES[o.theme || "paper"]; const c = mk(); const ctx = c.getContext("2d", { willReadFrequently: th.pixel });
    const C = palette(th, o.colors || [], o.spots.length + 3, o.colorSeed || 0);
    ctx.fillStyle = th.paper; ctx.fillRect(0, 0, W, H);
    const spots = shuffled(o.spots, o.shuffle || 0);
    const n = spots.length; const [head, boxes] = TRIP[(o.layout || 0) % TRIP.length](n);
    const cells = [{ ...head, role: "title", page: o }];
    boxes.forEach((g, i) => {
      const s = spots[i];
      cells.push({ ...g, role: "item", i, item: s.item, oval: i % 2 === 1, bg: th.pixel ? GBC[i % 3] : s.color });
    });
    if (o.shuffle) bigPhoto(cells);
    shuffleOvals(cells, o.shuffle || 0);
    c.bandColor = paint(cells, C);
    cells.forEach((cell) => drawCell(ctx, th, cell));
    strokeGrid(ctx, th, cells);
    return c;
  }
  // インスタのストーリー用（9:16）：今の1枚を真ん中に置き、上下を色で埋める
  function story(src, color, theme) {
    const th = THEMES[theme || "paper"]; const c = document.createElement("canvas"); c.width = W; c.height = Math.round(W * 16 / 9);
    const ctx = c.getContext("2d"); const top = Math.round((c.height - H) / 2);
    ctx.fillStyle = th.pixel ? GBC[1] : (color || th.paper); ctx.fillRect(0, 0, W, c.height);
    ctx.drawImage(src, 0, top);
    ctx.strokeStyle = th.ink; ctx.lineWidth = th.line; ctx.strokeRect(0, top, W, H);
    return c;
  }
  // 公式の絵を canvas に描いても保存できるよう CORS つきで読む（だめなら null → 線画で代わり）
  function loadImg(src, cors) {
    return new Promise((res) => {
      const im = new Image(); if (cors) im.crossOrigin = "anonymous";
      im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
    });
  }
  window.NotoCollage = { spot, trip, story, loadImg, W, H, RECIPES: RECIPES.length };
})();

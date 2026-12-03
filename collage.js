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

  // キャプション：写真の枠の下辺にくっつける（左下・右下・下中央）
  function caption(ctx, th, text, c, align) {
    const size = Math.round(Math.min(22, Math.max(15, c.w / 24)));
    const s = fitFont(ctx, text, (z) => `700 ${z}px ${th.sans}`, size, c.w - 40);
    const w = Math.ceil(ctx.measureText(text).width + s * 1.1), h = Math.ceil(s * 1.9);
    const x = align === "left" ? c.x : align === "right" ? c.x + c.w - w : c.x + (c.w - w) / 2, y = c.y + c.h - h;
    ctx.fillStyle = th.tagBg; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = th.ink; ctx.lineWidth = th.line; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = th.ink; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(text, x + s * 0.55, y + h / 2 + 1);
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
      const it = c.item; const inset = c.oval ? Math.min(w, h) * 0.03 : 0;
      const ox = x + inset, oy = y + inset, ow = w - inset * 2, oh = h - inset * 2;
      ctx.save();
      if (c.oval) { ellipse(ctx, ox, oy, ow, oh); ctx.clip(); }
      else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
      if (it.img) cover(ctx, it.img, ox, oy, ow, oh);
      else { ctx.fillStyle = it.bg || (c.oval ? "#ffffff66" : c.bg); ctx.fillRect(ox, oy, ow, oh); monArt(ctx, th, it.mon, ox, oy, ow, oh); }
      ctx.restore();
      if (th.pixel) gbify(ctx, x, y, w, h);
      if (c.oval) { ctx.strokeStyle = th.ink; ctx.lineWidth = th.line; ellipse(ctx, ox, oy, ow, oh); ctx.stroke(); }
      if (it.tag) caption(ctx, th, it.tag, c, c.align || ["left", "right", "center"][(c.i || 0) % 3]);
    }
    if (c.role === "title") drawTitle(ctx, th, c);
  }
  // 文字の面：左上から、小さなラベル・スポット名・日付とポケモン（雑誌の本文くらいの控えめな大きさ）
  function drawTitle(ctx, th, c) {
    const o = c.page; const pad = Math.max(32, Math.min(56, c.w * 0.06));
    const x = c.x + pad, w = c.w - pad * 2; let y = c.y + pad * 0.9; const hMax = c.h - pad * 1.8;
    const lines = o.credits || [];
    const ls = Math.round(Math.min(20, Math.max(14, w / 26)));
    // スポット名が小さくなりすぎないよう、せまいときは下の文字から小さくする
    const cs = Math.round(Math.max(13, Math.min(24, Math.max(15, w / 22), (hMax - ls * 2.2 - 40 * 1.3 - 10) / (lines.length * 1.55 || 1))));
    const titleRoom = Math.max(40 * 1.3, hMax - ls * 2.2 - lines.length * cs * 1.55 - 10);
    let best = null;
    for (const tl of titleSplits(o.title)) {
      if (tl.length > 2) continue;
      ctx.font = `700 100px ${th.sans}`;
      const longest = Math.max(...tl.map((l) => ctx.measureText(l).width / 100));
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
    best.tl.forEach((l) => { ctx.fillText(l, x, y); y += size * 1.3; });
    y += 10;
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
      const cells = n <= 3 ? row(0, th, W, H - th, n) : grid(0, th, W, H - th, n, n === 4 ? 2 : 3);
      cells.forEach((c, i) => out.push({ ...c, role: "item", i, oval: n > 1 && i % 2 === 1, bg: C[i % 2 ? 1 : 2] }));
      return out;
    },
    // 1: 左に縦長の1枚（両わきに色の帯）、右上に楕円、右下に文字
    (n, C) => {
      const sw = 50, lw = n === 1 ? 520 : 560; const rx = lw + sw * 2, rw = W - rx;
      const out = [{ x: 0, y: 0, w: sw, h: H, role: "color", bg: C[1] }, { x: lw + sw, y: 0, w: sw, h: H, role: "color", bg: C[1] },
        { x: sw, y: 0, w: lw, h: H, role: "item", i: 0 }];
      let y = 0;
      if (n >= 2) { out.push({ x: rx, y: 0, w: rw, h: 500, role: "item", i: 1, oval: true, bg: C[2] }); y = 500; }
      if (n >= 3) { const k = n - 2; const rows = Math.ceil(k / 2); const hh = 280 * rows;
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
      const hh = n === 1 ? 0.72 * H : 0.5 * H; const bandH = n === 1 ? H - hh : 0.24 * H;
      const out = [{ x: 0, y: 0, w: W, h: hh, role: "item", i: 0, oval: true, bg: C[0] },
        { x: 0, y: hh, w: W, h: bandH, role: "title", bg: C[1] }];
      if (n > 1) row(0, hh + bandH, W, H - hh - bandH, Math.min(n - 1, 4)).forEach((c, j) => out.push({ ...c, role: "item", i: 1 + j, oval: j % 2 === 1, bg: C[j % 2 ? 0 : 2] }));
      return out;
    },
  ];
  const MAX_ITEMS = [6, 6, 5, 5];

  function palette(th, colors) {
    if (th.pixel) return GBC;
    const a = colors[0] || "#ffd84d"; let b = colors.find((x) => x && x !== a);
    if (!b) b = lum(a) > 0.72 ? "#ffd9d5" : "#ffe9a8";
    return [a, b, mix(a, "#ffffff", 0.7)]; // 主役・相方・楕円の中の明るい色
  }
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };

  // o: { theme, recipe, title, label, credits:[[k,v]], colors:[hex], items:[{img?, mon:{name,img?}, tag}] }
  function spot(o) {
    const th = THEMES[o.theme || "paper"]; const c = mk(); const ctx = c.getContext("2d", { willReadFrequently: th.pixel });
    const ri = (o.recipe || 0) % RECIPES.length; const C = palette(th, o.colors || []);
    const items = o.items.slice(0, MAX_ITEMS[ri]);
    const cells = RECIPES[ri](Math.max(1, items.length), C);
    ctx.fillStyle = th.paper; ctx.fillRect(0, 0, W, H);
    for (const cell of cells) {
      if (cell.role === "item") cell.item = items[cell.i] || { mon: { name: "" } };
      if (cell.role === "title") cell.page = o;
      drawCell(ctx, th, cell);
    }
    strokeGrid(ctx, th, cells);
    c.mainColor = C[0]; return c;
  }
  // 旅ぜんぶ：上に表紙、下にスポットごとの代表1枚。spots: [{ item, color }]
  function trip(o) {
    const th = THEMES[o.theme || "paper"]; const c = mk(); const ctx = c.getContext("2d", { willReadFrequently: th.pixel });
    const C = palette(th, o.colors || []);
    ctx.fillStyle = th.paper; ctx.fillRect(0, 0, W, H);
    const n = o.spots.length; const cols = n <= 4 ? 2 : 3; const head = 330;
    const cells = [{ x: 0, y: 0, w: W, h: head, role: "title", bg: C[0], page: o }];
    grid(0, head, W, H - head, n, cols).forEach((g, i) => {
      const s = o.spots[i]; const col = th.pixel ? GBC[i % 3] : s.color;
      cells.push({ ...g, role: "item", i, item: s.item, oval: i % 2 === 1, bg: th.pixel ? col : (i % 2 ? mix(col, "#ffffff", 0.55) : col) });
    });
    cells.forEach((cell) => drawCell(ctx, th, cell));
    strokeGrid(ctx, th, cells);
    c.mainColor = C[0]; return c;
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

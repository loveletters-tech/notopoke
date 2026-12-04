(() => {
  const KEY = "notoDex.v1";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const state = Object.assign({ trainer: "", found: {}, flying: {}, imgMode: "official" }, load());
  if (state.imgMode !== "none") state.imgMode = "official";
  delete state.myMaps;
  if (!state.flying) state.flying = {};
  // 対象外の設定（見つけた記録は消さずに残す）。初回は今回のルートで通らないスポットを対象外に
  // パスワードを入れるまでは全スポット対象。よていを開いた最初の1回だけ、今回のルートで行かないスポットを対象外にする
  if (!state.off || !state.offVer) { state.off = { spots: {}, mons: (state.off && state.off.mons) || {} }; state.offVer = 2; }
  const FLY = (typeof FLYING !== "undefined" ? FLYING : []).map((f) => ({ ...f, id: "f" + f.no, dex: f.no }));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

  const $ = (s) => document.querySelector(s);
  const byId = Object.fromEntries(POKEMON.map((p, i) => [p.id, { ...p, dex: i + 1 }]));
  const pad = (n) => String(n).padStart(3, "0");
  // いっしょにいるポケモンは、グループ先頭の kind を共有する
  for (const s of SPOTS) for (const f of s.finds) if (f.g && !f.kind) f.kind = (s.finds.find((y) => y.g === f.g && y.kind) || {}).kind || "";
  const fkey = (spot, p) => `${spot}:${p}`;
  // 記録のキー用トークン。同じスポットで同じポケモンが別の物（ポケふたと像など）にいるときは k で区別（"pid@k"）
  const tok = (f) => f.p + (f.k ? "@" + f.k : "");
  const pidOf = (t) => String(t).split("@")[0];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const isFound = (pid) => SPOTS.some((s) => s.finds.some((f) => f.p === pid && state.found[fkey(s.id, tok(f))]));
  const firstFound = (pid) => {
    let best = null;
    for (const s of SPOTS) for (const f of s.finds) {
      const t = f.p === pid && state.found[fkey(s.id, tok(f))];
      if (t && (!best || t < best.t)) best = { t, spot: s };
    }
    return best;
  };
  // 同じポケふた・同じ像に一緒にいるポケモン（finds の g が同じ）はまとめて記録する
  const groupPids = (sid, pid) => {
    const s = SPOTS.find((x) => x.id === sid); const f = s && s.finds.find((y) => tok(y) === pid);
    return f && f.g ? s.finds.filter((y) => y.g === f.g).map(tok) : [pid];
  };
  const spotGroups = (s) => {
    const out = []; const seen = {};
    for (const f of s.finds) {
      if (!f.g) { out.push([f]); continue; }
      if (seen[f.g]) { seen[f.g].push(f); continue; }
      seen[f.g] = [f]; out.push(seen[f.g]);
    }
    return out;
  };
  const groupPhoto = (sid, pids) => pids.map((pid) => photoURL[fkey(sid, pid)]).find(Boolean);
  const spotOff = (s) => !!state.off.spots[s.id];
  const findRepair = (s, f) => f.repair || s.repair || "";
  const findActive = (s, f) => !spotOff(s) && !findRepair(s, f);
  // ポケモンの状態: "" (対象) / "off" (自分で対象外) / "spot" (いる場所がぜんぶ対象外) / "repair" (修理中で見られない)
  const monStatus = (pid) => {
    if (state.off.mons[pid]) return "off";
    const rows = SPOTS.flatMap((s) => s.finds.filter((f) => f.p === pid).map((f) => [s, f]));
    if (rows.some(([s, f]) => findActive(s, f))) return "";
    if (rows.some(([s, f]) => !spotOff(s) && findRepair(s, f))) return "repair";
    return "spot";
  };
  const monOn = (pid) => !monStatus(pid);
  const STATUS_LABEL = { off: "対象外", spot: "対象外", repair: "修理中" };
  const spotDone = (s) => s.finds.every((f) => state.found[fkey(s.id, tok(f))]);
  const spotAny = (s) => s.finds.some((f) => state.found[fkey(s.id, tok(f))]);
  const spotMons = (s) => [...new Set(s.finds.map((f) => f.p))];

  // 初代ふうテーマではドット絵（PokeAPI/sprites をGitHubから表示時に読み込むだけ。リポジトリには含めない）
  // 151番まではゲームボーイ版（赤・緑）、649番まではブラック・ホワイト版、それ以降は同じ大きさのドット絵
  const SPR = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
  const spriteSrc = (p) => p.no <= 151 ? `${SPR}versions/generation-i/red-blue/transparent/gray/${p.no}.png` :
    p.no <= 649 ? `${SPR}versions/generation-v/black-white/${p.no}.png` : `${SPR}${p.no}.png`;
  function imgSrc(p) {
    if (state.imgMode === "official" && state.theme === "gb" && p.no) return spriteSrc(p);
    if (state.imgMode === "official") return p.img ? OFFICIAL_IMG(p.img) : null;
    return null;
  }
  function picHTML(p, found) {
    const src = imgSrc(p);
    if (!src) return `<div class="ball ${found ? "" : "sil"}"></div>`;
    return `<img src="${src}" alt="" loading="lazy" referrerpolicy="no-referrer" class="${found ? "" : "sil"} ${state.theme === "gb" ? (p.no <= 151 ? "spr gb1" : "spr") : ""}" onerror="this.outerHTML='<div class=&quot;ball ${found ? "" : "sil"}&quot;></div>'">`;
  }
  const gmapsLink = (s) => `https://www.google.com/maps/search/?api=1&query=${s.query ? encodeURIComponent(s.query) : `${s.lat},${s.lng}`}`;
  const fmt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };

  // ---------- 証拠写真（この端末の IndexedDB に保存） ----------
  const photoURL = {};            // "spot:pokemon" -> objectURL
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((ok, ng) => {
      try {
        const r = indexedDB.open("notoDexPhotos", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("photos");
        r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error);
      } catch (e) { ng(e); }
    });
    return dbp;
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((ok, ng) => {
      const tx = d.transaction("photos", mode); const st = tx.objectStore("photos");
      const req = fn(st); tx.oncomplete = () => ok(req && req.result); tx.onerror = () => ng(tx.error);
    });
  }
  async function loadPhotos() {
    try {
      const d = await db();
      await new Promise((ok) => {
        const tx = d.transaction("photos", "readonly");
        tx.objectStore("photos").openCursor().onsuccess = (e) => {
          const c = e.target.result; if (!c) return ok();
          photoURL[c.key] = URL.createObjectURL(c.value.blob); c.continue();
        };
        tx.onerror = () => ok();
      });
    } catch {}
  }
  async function savePhoto(key, blob) {
    await idb("readwrite", (st) => st.put({ blob, at: Date.now() }, key));
    if (photoURL[key]) URL.revokeObjectURL(photoURL[key]);
    photoURL[key] = URL.createObjectURL(blob);
  }
  async function deletePhoto(key) {
    try { await idb("readwrite", (st) => st.delete(key)); } catch {}
    if (photoURL[key]) { URL.revokeObjectURL(photoURL[key]); delete photoURL[key]; }
  }
  // 長辺1280pxのJPEGに縮めて保存容量を節約
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = url; });
      const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok) => c.toBlob((b) => ok(b || file), "image/jpeg", 0.82));
    } catch { return file; } finally { URL.revokeObjectURL(url); }
  }
  const photoInput = document.createElement("input");
  photoInput.type = "file"; photoInput.accept = "image/*"; photoInput.hidden = true;
  document.body.appendChild(photoInput);
  let pending = null;
  function askPhoto(sid, pid) { pending = { sid, pid }; photoInput.value = ""; photoInput.click(); }
  photoInput.addEventListener("change", async () => {
    const f = photoInput.files && photoInput.files[0]; const job = pending; pending = null;
    if (!f || !job) return;
    const blob = await shrink(f);
    const pids = groupPids(job.sid, job.pid);
    try { for (const pid of pids) await savePhoto(fkey(job.sid, pid), blob); } catch { alert("写真を保存できませんでした（プライベートブラウズでは保存できないことがあります）"); }
    if (pids.every((pid) => state.found[fkey(job.sid, pid)])) { refreshAll(); reopen(); }
    else markFound(job.sid, job.pid);
  });
  // ---------- フォトスポット写真（スポットごとに1枚。slot は "d:spot"=デジタルフォトスポット / "p:spot"=ふつうのフォトスポット）
  // 端末内 IndexedDB に "photospot:spot"（デジタル）/ "freephoto:spot"（ふつう）で保存。記録リセットでは消さない ----------
  const slotSid = (slot) => slot.slice(2);
  const psKey = (slot) => (slot[0] === "d" ? "photospot:" : "freephoto:") + slotSid(slot);
  const psInput = document.createElement("input");
  psInput.type = "file"; psInput.accept = "image/*"; psInput.hidden = true;
  document.body.appendChild(psInput);
  let psSlot = null;
  function askPs(slot) { psSlot = slot; psInput.value = ""; psInput.click(); }
  psInput.addEventListener("change", async () => {
    const f = psInput.files && psInput.files[0]; const slot = psSlot; psSlot = null;
    if (!f || !slot) return;
    try { await savePhoto(psKey(slot), await shrink(f)); }
    catch { alert("写真を保存できませんでした（プライベートブラウズでは保存できないことがあります）"); }
    refreshAll(); reopen();
  });
  async function exportPs(slot) {
    const u = photoURL[psKey(slot)]; if (!u) return;
    const blob = await fetch(u).then((r) => r.blob());
    const sid = slotSid(slot); const spot = SPOTS.find((x) => x.id === sid);
    const file = new File([blob], `noto-${slot[0] === "d" ? "digital" : "photo"}-${sid}.jpg`, { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: spot ? spot.name : "" }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  }
  const photoSlotHTML = (s, digital) => {
    const slot = (digital ? "d:" : "p:") + s.id; const u = photoURL[psKey(slot)];
    const title = digital ? "デジタルフォトスポット" : "フォトスポット";
    const desc = digital ? s.photo : "ポケふたや像といっしょに撮った、お気に入りの1枚をのせよう。";
    return `<div class="${digital ? "photo-spot" : "photo-free"}"><div class="ps-head"><span class="ms sm">${digital ? "smartphone" : "photo_camera"}</span><b>${title}</b></div>
      <div>${esc(desc)}</div>
      ${u ? `<figure class="proof"><img src="${u}" alt="${title}の写真"><button class="proof-del" data-psdel="${slot}" aria-label="写真を削除"><span class="ms">close</span></button><figcaption><span class="ms sm">${digital ? "smartphone" : "photo_camera"}</span>${title}</figcaption></figure>` : ""}
      <div class="acts" style="margin-top:8px">
        <button class="btn small ${u ? "ghost" : "ok"}" data-psadd="${slot}"><span class="ms sm">add_a_photo</span>${u ? "写真を変える" : "撮った写真をのせる"}</button>
        ${u ? `<button class="btn small ghost" data-pssave="${slot}"><span class="ms sm">download</span>写真に保存</button>` : ""}
      </div></div>`;
  };
  const proofHTML = (sid, pid) => {
    const u = groupPhoto(sid, groupPids(sid, pid));
    return u ? `<figure class="proof"><img src="${u}" alt="証拠写真"><button class="proof-del" data-delphoto="${sid}" data-p="${pid}" aria-label="写真を削除"><span class="ms">close</span></button><figcaption><span class="ms sm">photo_camera</span>証拠写真</figcaption></figure>
      <button class="btn small ghost savephoto" data-save="${sid}" data-p="${pid}"><span class="ms sm">download</span>写真に保存</button>` : "";
  };
  // 端末の「写真」へ保存：共有シート（画像を保存）→ 使えなければダウンロード
  async function exportPhoto(sid, pid) {
    const pids = groupPids(sid, pid);
    const u = groupPhoto(sid, pids); if (!u) return;
    const blob = await fetch(u).then((r) => r.blob());
    const spot = SPOTS.find((x) => x.id === sid); const name = pids.map((x) => byId[pidOf(x)].name).join("・");
    const file = new File([blob], `noto-pokedex-${byId[pidOf(pid)].no}-${sid}.jpg`, { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `${name}（${spot.name}）` }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  }
  const findButtons = (sid, pid, label) => `
    <button class="btn small ok" data-find="${sid}" data-p="${pid}"><span class="ms sm">photo_camera</span>${label}</button>
    <button class="btn small ghost" data-findnophoto="${sid}" data-p="${pid}">写真なしで</button>`;
  const doneButtons = (sid, pid) => `
    <button class="btn small ghost" data-rephoto="${sid}" data-p="${pid}"><span class="ms sm">add_a_photo</span>${groupPhoto(sid, groupPids(sid, pid)) ? "写真を変える" : "写真を追加"}</button>
    <button class="btn small ghost" data-undo="${sid}" data-p="${pid}">取り消す</button>`;

  // ---------- 図鑑 ----------
  let filter = "all";
  let dexMode = "noto";
  function renderDex() {
    const grid = $("#dexGrid");
    $("#flyingHead").hidden = dexMode !== "flying";
    if (dexMode === "flying") return renderFlying(grid);
    grid.innerHTML = POKEMON.map((p0) => {
      const p = byId[p0.id]; const f = isFound(p.id); const st = monStatus(p.id);
      if (filter === "found" && !f) return "";
      if (filter === "notfound" && (f || st)) return "";
      return `<div class="card ${f ? "found" : ""} ${p.bonus ? "bonus" : ""} ${st ? "off" : ""}" data-p="${p.id}">
        ${p.bonus ? `<span class="num">ボーナス</span>` : ""}
        ${st ? `<span class="off-tag ${st}">${STATUS_LABEL[st]}</span>` : ""}
        <div class="pic">${picHTML(p, f)}</div>
        <div class="nm">${f ? esc(p.name) : "？？？"}</div>
      </div>`;
    }).join("") || `<p class="hint">まだいないよ</p>`;
  }

  function renderFlying(grid) {
    const n = FLY.filter((f) => state.flying[f.no]).length;
    $("#flyingHead").innerHTML = `のと里山ポケモン・ウィズ・ユー空港には、ひこうタイプのポケモンが全111種（メガシンカ・リージョンフォーム等を除く）かくれています。壁・柱・アート・オブジェからさがそう！<br><b>${n} / ${FLY.length}</b> 種 みつけた `;
    grid.innerHTML = FLY.map((f) => {
      const ok = !!state.flying[f.no];
      if (filter === "found" && !ok) return "";
      if (filter === "notfound" && ok) return "";
      return `<div class="card ${ok ? "found" : ""}" data-fly="${f.no}">
        <span class="num">No.${String(f.no).padStart(4, "0")}</span>
        <div class="pic">${picHTML(f, ok)}</div>
        <div class="nm">${ok ? esc(f.name) : "？？？"}</div>
      </div>`;
    }).join("") || `<p class="hint">まだいないよ</p>`;
  }
  function openFlying(no) {
    const f = FLY.find((x) => x.no === no); const t = state.flying[no];
    $("#sheetContent").innerHTML = `
      <div class="detail-head">
        <div class="pic">${picHTML(f, !!t)}</div>
        <div>
          <div class="no">全国 No.${String(f.no).padStart(4, "0")} ／ 空港ひこう図鑑</div>
          <h2>${t ? esc(f.name) : "？？？"}</h2>
          ${t ? `<div class="when"><span class="ms sm">check_circle</span>${fmt(t)} に とうろく</div>` : `<div class="hint">空港のどこかに いるはず…（シルエットがヒント）</div>`}
        </div>
      </div>
      <div class="acts" style="margin-top:14px;display:flex;gap:8px">
        ${t ? `<button class="btn ghost" data-flyundo="${no}">取り消す</button>` : `<button class="btn ok" data-flyfind="${no}">空港で みつけた！</button>`}
      </div>`;
    $("#sheet").hidden = false;
    $("#sheetContent").scrollTop = 0;
    currentSheet = { type: "fly", id: no };
  }

  // ---------- しょうじょう ----------
  const activeMain = () => POKEMON.filter((p) => !p.bonus && monOn(p.id));
  const mainDone = () => { const a = activeMain(); return a.length > 0 && a.every((p) => isFound(p.id)); };
  let typingTimer = null;
  function typeText(el, text, speed, done) {
    let i = 0; el.textContent = ""; el.classList.add("typing");
    const tick = () => {
      el.textContent = text.slice(0, ++i);
      if (i < text.length) typingTimer = setTimeout(tick, text[i - 1] === "\n" ? speed * 6 : speed);
      else { el.classList.remove("typing"); done && done(); }
    };
    tick();
  }
  const zen = (t) => t.replace(/[0-9]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xFEE0));
  function showCert() {
    clearTimeout(typingTimer);
    const d = new Date(state.completedAt || Date.now());
    $("#certName").textContent = `${state.trainer || "？？？"}　さま`;
    $("#certSign").textContent = "";
    $("#cert").hidden = false;
    const body = "あなたは　のと　ポケモンずかんを\nみごと　かんせい　させました！\nその　いだいな　こうせきを\nしょうめい　します";
    typeText($("#certBody"), body, 55, () =>
      typeText($("#certSign"), zen(`${d.getFullYear()}ねん　${d.getMonth() + 1}がつ　${d.getDate()}にち`) + "\nのと　ポケモンずかん", 40));
  }

  function renderProgress() {
    const main = activeMain();
    const bonus = POKEMON.filter((p) => p.bonus && monOn(p.id));
    const seen = main.concat(bonus).filter((p) => isFound(p.id)).length;
    const seenMain = main.filter((p) => isFound(p.id)).length;
    const futa = SPOTS.filter((s) => s.pokefuta && !s.bonus && !spotOff(s));
    const futaDone = futa.filter((s) => s.finds.some((f) => /^ポケふた/.test(f.kind || "") && state.found[fkey(s.id, tok(f))])).length;
    $("#seenCount").textContent = seen;
    $("#totalCount").textContent = `${main.length}+${bonus.length}`;
    $("#stampCount").textContent = `${futaDone}/${futa.length}`;
    const r = main.length ? seenMain / main.length : 0;
    $("#bar").style.width = `${Math.round(r * 100)}%`;
    $("#rank").textContent =
      r === 1 ? "のと図鑑 完成！ あなたは のとマスター！" :
      r >= 0.75 ? "あと少し！ 能登のポケモン博士まで もうひといき" :
      r >= 0.5 ? "いい調子！ 半分以上 みつけたよ" :
      r > 0 ? "冒険スタート！ どんどん さがそう" :
      "能登のどこかに ポケモンが かくれているよ";
    $("#certBtn").hidden = !mainDone();
    $("#trainerLine").textContent = `トレーナー：${state.trainer || "？？？"}`;
  }

  // ---------- 詳細シート ----------
  function openPokemon(pid) {
    const p = byId[pid]; const f = isFound(pid); const ff = firstFound(pid); const st = monStatus(pid);
    const rows = SPOTS.flatMap((s) => s.finds.filter((x) => x.p === pid).map((x) => [s, x]));
    $("#sheetContent").innerHTML = `
      <div class="detail-head">
        <div class="pic">${picHTML(p, f)}</div>
        <div>
          <div class="no">全国図鑑 No.${String(p.no).padStart(4, "0")}${p.bonus ? " ／ ボーナス" : ""}</div>
          <h2>${f ? esc(p.name) : "？？？"}</h2>
          ${ff ? `<div class="when">はじめて みつけた：${fmt(ff.t)} ${esc(ff.spot.name)}</div>` : `<div class="hint">まだ みつけていない…</div>`}
          ${st ? `<div class="off-note ${st}">${st === "repair" ? "修理中で いまは見られないみたい" : st === "spot" ? "いる場所が ぜんぶ今回の対象外" : "今回は対象外にしています"}（記録は残ります）</div>` : ""}
          ${f ? `<a class="btn small ghost zukan-link" target="_blank" rel="noopener" href="https://zukan.pokemon.co.jp/detail/${String(p.no).padStart(4, "0")}"><span class="ms sm">menu_book</span>公式ずかんを見る</a>` : ""}
        </div>
      </div>
      <div class="where"><h3>${f ? "いる ばしょ" : "ヒント：このへんに いるらしい"}</h3>
      ${rows.map(([s, x]) => {
        const tk = tok(x); const t = state.found[fkey(s.id, tk)];
        const rp = findRepair(s, x);
        return `<div class="spot-row ${t ? "done" : ""} ${spotOff(s) || rp ? "off" : ""}">
          <div class="sn">${esc(s.name)}${rp ? ` <span class="off-tag repair">修理中</span>` : spotOff(s) ? ` <span class="off-tag off">対象外</span>` : ""}</div>
          <div class="sk">${esc(s.area)} ・ ${esc(x.kind)}${x.g ? `（${groupPids(s.id, tk).length}体いっしょ）` : ""}</div>
          ${rp ? `<div class="sk">${esc(rp)}</div>` : ""}
          <div class="acts">
            ${t ? doneButtons(s.id, tk) : rp ? "" : findButtons(s.id, tk, "ここで みつけた！")}
            ${s.lat || s.query ? `<a class="btn small ghost" target="_blank" rel="noopener" href="${gmapsLink(s)}"><span class="ms sm">near_me</span>Googleマップ</a>` : ""}
          </div>
          ${t ? `<div class="when"><span class="ms sm">check_circle</span>${fmt(t)} に とうろく</div>` : ""}
          ${t ? proofHTML(s.id, tk) : ""}
        </div>`;
      }).join("")}</div>
      ${offToggle("mon", pid, !!state.off.mons[pid], "このポケモン")}`;
    $("#sheet").hidden = false;
    $("#sheetContent").scrollTop = 0;
    currentSheet = { type: "mon", id: pid };
  }
  const offToggle = (kind, id, off, what) => `
    <button class="btn ghost off-toggle" data-off="${kind}" data-id="${id}">
      <span class="ms sm">${off ? "add_circle" : "do_not_disturb_on"}</span>${off ? `${what}を 対象にもどす` : `${what}を 今回は対象外にする`}</button>
    <p class="hint" style="text-align:center">対象外にしても 見つけた記録と写真は残ります。対象外をのぞいて ぜんぶ見つけたら 図鑑完成です。</p>`;
  function toggleOff(kind, id) {
    const box = kind === "spot" ? state.off.spots : state.off.mons;
    if (box[id]) delete box[id]; else box[id] = true;
    const done = mainDone();
    if (!done) delete state.completedAt;
    save(); refreshAll(); if (!$("#sheet").hidden) reopen();
    if (done && !state.completedAt) { state.completedAt = Date.now(); save(); showCert(); }
  }

  function openSpot(sid) {
    const s = SPOTS.find((x) => x.id === sid);
    $("#sheetContent").innerHTML = `
      <h2 style="margin:0 0 4px">${esc(s.name)}</h2>
      <div class="hint">${esc(s.area)}${spotOff(s) ? ` <span class="off-tag off">今回は対象外</span>` : ""}</div>
      <p style="font-size:13px;line-height:1.6">${esc(s.note)}</p>
      ${s.shop ? `<div class="shop-box"><div class="ps-head"><span class="ms sm">shopping_bag</span><b>おみやげ</b></div>${s.shop.map((x) => `<div>・${esc(x)}</div>`).join("")}</div>` : ""}
      ${s.photo ? photoSlotHTML(s, true) : ""}
      <div class="where">
      ${spotGroups(s).map((fs) => {
        const f = fs[0]; const p = byId[f.p]; const t = fs.every((x) => state.found[fkey(s.id, tok(x))]); const rp = findRepair(s, f);
        const off = fs.every((x) => state.off.mons[x.p]);
        const pics = fs.map((x) => `<div class="pic" style="width:52px;height:52px;flex:none">${picHTML(byId[x.p], isFound(x.p))}</div>`).join("");
        const head = `<div class="sn">${fs.map((x) => isFound(x.p) ? esc(byId[x.p].name) : "？？？").join("・")}</div>
            <div class="sk" style="margin-bottom:6px">${esc(f.kind)}${fs.length > 1 ? `（${fs.length}体いっしょ）` : ""}${rp ? ` <span class="off-tag repair">修理中</span>` : off ? ` <span class="off-tag off">対象外</span>` : ""}</div>
            ${rp ? `<div class="sk" style="margin-bottom:6px">${esc(rp)}</div>` : ""}`;
        const tail = `<div class="acts">${t ? doneButtons(s.id, tok(f)) : rp ? "" : findButtons(s.id, tok(f), "みつけた！")}</div>
            ${t ? proofHTML(s.id, tok(f)) : ""}`;
        const cls = `spot-row ${t ? "done" : ""} ${rp || off ? "off" : ""}`;
        // 複数体: タイトル→サブテキスト→シルエット横並び→ボタンを全幅で縦に積む
        if (fs.length > 1) return `<div class="${cls}">
          ${head}
          <div class="spot-pics" style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px">${pics}</div>
          ${tail}</div>`;
        return `<div class="${cls}" style="display:flex;gap:10px;align-items:flex-start">
          <div class="spot-pics" style="flex:none">${pics}</div>
          <div style="flex:1;min-width:0">
            ${head}
            ${tail}
          </div></div>`;
      }).join("")}
      </div>
      ${photoSlotHTML(s, false)}
      ${collageReady(s) ? `<button class="btn" style="display:flex;width:100%;margin-top:8px" data-collage="${s.id}"><span class="ms">auto_awesome_mosaic</span>写真を1枚にまとめる</button>` : ""}
      ${s.lat || s.query ? `<a class="btn" style="display:flex;width:100%;margin-top:8px" target="_blank" rel="noopener" href="${gmapsLink(s)}"><span class="ms">near_me</span>Googleマップで開く</a>` : ""}
      ${offToggle("spot", s.id, spotOff(s), "このスポット")}`;
    $("#sheet").hidden = false;
    $("#sheetContent").scrollTop = 0;
    currentSheet = { type: "spot", id: sid };
  }
  let currentSheet = null;

  function markFound(sid, pid) {
    const pids = groupPids(sid, pid);
    const news = [...new Set(pids.map(pidOf))].filter((x) => !isFound(x)); const wasNew = news.length > 0;
    const now = Date.now();
    for (const x of pids) if (!state.found[fkey(sid, x)]) state.found[fkey(sid, x)] = now;
    save();
    refreshAll();
    reopen();
    if (wasNew) celebrate(news.map((x) => byId[x]), groupPhoto(sid, pids));
    if (wasNew && mainDone() && !state.completedAt) { state.completedAt = Date.now(); save(); pendingCert = true; }
  }
  async function undo(sid, pid) {
    const ks = groupPids(sid, pid).map((x) => fkey(sid, x));
    if (ks.some((k) => photoURL[k]) && !confirm(ks.length > 1 ? "いっしょにいるポケモンの記録と証拠写真も消えます。取り消しますか？" : "証拠写真も消えます。取り消しますか？")) return;
    for (const k of ks) delete state.found[k];
    if (!mainDone()) delete state.completedAt; save();
    for (const k of ks) await deletePhoto(k);
    refreshAll(); reopen();
  }
  function reopen() {
    if (!currentSheet) return;
    const y = $("#sheetContent").scrollTop;
    requestAnimationFrame(() => { $("#sheetContent").scrollTop = y; });
    if (currentSheet.type === "fly") return openFlying(currentSheet.id);
    currentSheet.type === "spot" ? openSpot(currentSheet.id) : openPokemon(currentSheet.id);
  }

  function celebrate(ps, photo) {
    if (!Array.isArray(ps)) ps = [ps];
    const p = ps[0]; const w = 100 / ps.length;
    $("#celPhoto").innerHTML = photo ? `<img src="${photo}" alt="">` : "";
    $("#celImg").innerHTML = ps.map((q) => { const src = imgSrc(q); const st = ps.length > 1 ? ` style="width:${w}%;display:inline-block;vertical-align:middle"` : ""; return src ? `<img src="${src}" alt="" referrerpolicy="no-referrer"${st} onerror="this.outerHTML='<div class=&quot;ball&quot; style=&quot;width:${w}%;display:inline-block&quot;></div>'">` : `<div class="ball" style="width:${w}%;display:inline-block"></div>`; }).join("");
    $("#celText").innerHTML = `やったー！<br>${ps.map((q) => esc(q.name)).join("・")} を<br>${p.id && p.id[0] === "f" && /^f\d+$/.test(p.id) ? "空港ひこう図鑑" : "のと図鑑"}に とうろくした！`;
    $("#celebrate").hidden = false;
    if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
  }

  // ---------- スポット ----------
  function renderSpots() {
    $("#infoList").innerHTML = INFO.map((t) => `<li>${esc(t)}</li>`).join("");
    $("#spotList").innerHTML = SPOTS.map((s) => {
      const done = spotDone(s); const off = spotOff(s);
      return `<div class="spot-card ${done ? "done" : ""} ${off ? "off" : ""}" data-spot="${s.id}">
        <h3><span>${esc(s.name)}<div class="area">${esc(s.area)}${s.pokefuta ? " ・ ポケふた" : ""}</div></span>
          <span class="stamp ${spotAny(s) ? "on" : ""} ${off ? "off" : ""}">${off ? "対象外" : done ? "コンプ" : spotAny(s) ? "はっけん" : "みはっけん"}</span></h3>
        <div class="mons">${spotMons(s).map((pid) => `<div class="pic">${picHTML(byId[pid], s.finds.some((f) => f.p === pid && state.found[fkey(s.id, tok(f))]))}</div>`).join("")}</div>
        <p>${esc(s.note)}</p>
        ${s.photo ? `<p class="photo-spot"><span class="ms sm">${photoURL[psKey("d:" + s.id)] ? "check_circle" : "smartphone"}</span>デジタルフォトスポットあり${photoURL[psKey("d:" + s.id)] ? "（写真のせた）" : ""}</p>` : ""}
        ${photoURL[psKey("p:" + s.id)] ? `<p class="photo-free"><span class="ms sm">check_circle</span>フォトスポットの写真のせた</p>` : ""}
        ${s.lat || s.query ? `<a class="btn small ghost" target="_blank" rel="noopener" href="${gmapsLink(s)}" onclick="event.stopPropagation()"><span class="ms sm">near_me</span>Googleマップで開く</a>` : ""}
      </div>`;
    }).join("");
  }

  // ---------- マップ ----------
  let map, markers = {};
  function initMap() {
    if (map) return;
    if (typeof L === "undefined") { $("#map").innerHTML = '<p class="hint" style="padding:12px">地図を読み込めませんでした。電波の良いところで開き直すか、下のボタンからGoogleマップを使ってください。</p>'; return; }
    map = L.map("map", { zoomControl: true }).setView([37.25, 136.95], 9);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    SPOTS.filter((s) => s.lat).forEach((s) => {
      const m = L.marker([s.lat, s.lng], { icon: pinIcon(s) }).addTo(map);
      m.bindPopup(() => popupHTML(s));
      markers[s.id] = m;
    });
    // ポップアップ内のボタン（Leafletはポップアップのクリックを外に伝えないので、ここで直接受ける）
    map.on("popupopen", (e) => {
      e.popup.getElement().onclick = (ev) => {
        const t = ev.target.closest("[data-off],[data-openspot]");
        if (!t) return;
        ev.preventDefault(); ev.stopPropagation();
        if (t.dataset.off) {
          toggleOff("spot", t.dataset.id);
          e.popup.setContent(popupHTML(SPOTS.find((x) => x.id === t.dataset.id)));
        } else openSpot(t.dataset.openspot);
      };
    });
    addRoutes();
    const b = L.latLngBounds(SPOTS.filter((s) => s.lat && !s.bonus).map((s) => [s.lat, s.lng]));
    map.fitBounds(b, { padding: [20, 20] });
  }
  const pinIcon = (s) => L.divIcon({ className: "", html: `<div class="pin ${spotAny(s) ? "done" : ""} ${spotOff(s) ? "off" : ""}"></div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
  function popupHTML(s) {
    const names = spotMons(s).map((pid) => (isFound(pid) ? byId[pid].name : "？？？")).join("・");
    const off = spotOff(s);
    return `<b>${esc(s.name)}</b>${off ? ` <span class="off-tag off">対象外</span>` : ""}<br><small>${esc(s.area)}</small><br>${esc(names)}<br>
      <button class="pop-off ${off ? "" : "on"}" data-off="spot" data-id="${s.id}"><span class="ms sm">${off ? "radio_button_unchecked" : "check_circle"}</span>${off ? "今回は対象外（タップで対象に）" : "今回の対象（タップで外す）"}</button><br>
      <a href="${gmapsLink(s)}" target="_blank" rel="noopener">Googleマップで開く</a> ／
      <a href="#" data-openspot="${s.id}">みつけた登録</a>`;
  }
  function refreshMap() {
    if (!map) return;
    SPOTS.forEach((s) => markers[s.id] && markers[s.id].setIcon(pinIcon(s)));
  }
  // ---------- よてい（暗号化・パスワードで復号） ----------
  let TRIP = null, TRIP_TIPS = [], TRIP_DATA = {};
  // OWN = パスワードで開いた自分たちのしおり、CUR = いま表示中の予定（{kind:"own"} か {kind:"custom", id}）
  let OWN = null, CUR = null;
  const ACT_KEY = "notoDex.active";
  const setActive = (v) => { try { localStorage.setItem(ACT_KEY, v); } catch {} };
  const getActive = () => { try { return localStorage.getItem(ACT_KEY); } catch { return null; } };
  const clearRoutes = () => { routeLayers.forEach((l) => l.remove()); routeLayers = []; };
  // 予定を表示する（自分たちのしおり・作った予定のどちらも同じ形のデータ）
  function showData(d, cur, offKey) {
    clearRoutes(); wxData = null;
    TRIP = d.TRIP; TRIP_TIPS = d.TRIP_TIPS || []; TRIP_DATA = d; CUR = cur;
    // 予定が変わったときだけ、今回の対象スポットを予定に合わせて入れ直す
    if (d.OFF_SPOTS && state.tripOffVer !== offKey) {
      state.off.spots = {}; d.OFF_SPOTS.forEach((id) => (state.off.spots[id] = true));
      state.tripOffVer = offKey; save(); refreshAll();
    }
    renderPlan(); addRoutes(); setRouteButtons();
  }
  function goHome() {
    clearRoutes(); TRIP = null; TRIP_TIPS = []; TRIP_DATA = {}; CUR = null;
    setActive("home"); setRouteButtons(); renderPlan(); window.scrollTo(0, 0);
  }
  const openOwn = () => { if (OWN) { setActive("own"); showData(OWN, { kind: "own" }, OWN.OFF_VER || 1); window.scrollTo(0, 0); } };
  const PASS_KEY = "notoDex.pass";
  const b64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  async function decryptTrip(pass) {
    if (typeof TRIP_ENC === "undefined" || !crypto.subtle) throw new Error("unsupported");
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(TRIP_ENC.salt), iterations: TRIP_ENC.iter, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(TRIP_ENC.iv) }, key, b64(TRIP_ENC.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function unlock(pass, remember) {
    const d = await decryptTrip(pass);
    OWN = d;
    if (remember) { try { localStorage.setItem(PASS_KEY, pass); } catch {} }
    openOwn();
  }
  // 起動時：保存したパスワードで自分たちのしおりを用意してから、前回見ていた予定を開く
  async function boot() {
    let p = null; try { p = localStorage.getItem(PASS_KEY); } catch {}
    if (p) { try { OWN = await decryptTrip(p); } catch { try { localStorage.removeItem(PASS_KEY); } catch {} } }
    const PM = window.PlanMaker;
    if (PM && await PM.boot()) return;                     // QRのリンクから開いた・作った予定を見ていた
    if (OWN && getActive() !== "home") return openOwn();
    renderPlan(); setRouteButtons();
  }
  function lockAgain() {
    try { localStorage.removeItem(PASS_KEY); } catch {}
    OWN = null;
    if (CUR && CUR.kind === "own") goHome(); else { setRouteButtons(); renderPlan(); }
  }
  function renderLock() {
    const PM = window.PlanMaker;
    $("#planBody").innerHTML = (OWN ? `
      <div class="lock">
        <span class="ms lock-icon">lock_open</span>
        <h2>自分たちのしおり</h2>
        <button class="btn" data-plan="own"><span class="ms sm">event_note</span>ひらく</button>
      </div>` : `
      <form class="lock" id="lockForm">
        <span class="ms lock-icon">lock</span>
        <h2>よていは パスワードで まもられています</h2>
        <p class="hint">旅行メンバーだけが見られます。一度ひらくと、このスマホでは次から入力なしで見られます。</p>
        <input id="lockPass" type="password" autocomplete="current-password" placeholder="パスワード" required>
        <p class="lock-err" id="lockErr" hidden>パスワードがちがうようです</p>
        <button class="btn" type="submit"><span class="ms sm">lock_open</span>ひらく</button>
      </form>`) + (PM ? PM.homeHTML() : "");
    if (PM) PM.bindHome();
    if (!$("#lockForm")) return;
    $("#lockForm").onsubmit = async (e) => {
      e.preventDefault();
      try { await unlock($("#lockPass").value, true); }
      catch { $("#lockErr").hidden = false; $("#lockPass").select(); }
    };
  }
  let routeLayers = [];
  const routeColor = (day) => state.theme === "gb" ? (day.id === "d2" || day.id === "d4" ? "#6c6c54" : "#3c3c30") : day.color;
  function addRoutes() {
    if (!map || !TRIP || routeLayers.length) return;
    TRIP.forEach((day) => {
      const pts = day.stops.map(stopLL).filter(Boolean);
      const line = L.polyline(pts, { color: routeColor(day), weight: 5, opacity: .85, dashArray: day.id === "d2" || day.id === "d4" ? "8 8" : null })
        .bindPopup(`<b>${esc(day.date)}</b><br>${esc(day.title)}<br><a href="${dayRouteLink(day)}" target="_blank" rel="noopener">Googleマップでルートを開く</a>`);
      line.dayId = day.id; line.day = day;
      if (!(state.routeHide || {})[day.id]) line.addTo(map);
      routeLayers.push(line);
      roadRoute(pts).then((road) => { if (road && routeLayers.includes(line)) line.setLatLngs(road); });
    });
  }
  // 道路に沿ったルート（OSRM）。取れなければ直線のまま。結果はこの端末に保存して次回は通信しない
  async function roadRoute(pts) {
    if (pts.length < 2) return null;
    const coords = pts.map(([a, b]) => `${b.toFixed(5)},${a.toFixed(5)}`).join(";");
    const ck = "notoDex.road." + coords;
    try { const c = localStorage.getItem(ck); if (c) return JSON.parse(c); } catch {}
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`);
      const j = await r.json();
      if (j.code !== "Ok") return null;
      const ll = j.routes[0].geometry.coordinates.map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]);
      try { localStorage.setItem(ck, JSON.stringify(ll)); } catch {}
      return ll;
    } catch { return null; }
  }
  function toggleRoute(id) {
    state.routeHide = state.routeHide || {};
    if (state.routeHide[id]) delete state.routeHide[id]; else state.routeHide[id] = true;
    save(); paintLegend();
    routeLayers.forEach((l) => { if (l.dayId !== id) return; state.routeHide[id] ? l.remove() : map && l.addTo(map); });
  }
  function paintLegend() {
    document.querySelectorAll("[data-route]").forEach((b) => {
      const off = !!(state.routeHide || {})[b.dataset.route];
      b.classList.toggle("off", off);
      b.querySelector(".ms").textContent = off ? "visibility_off" : "visibility";
    });
  }
  // 日数ぶんの「表示切り替え」と「Googleマップでルート」ボタンを作る
  const shortDate = (day) => day.iso ? `${+day.iso.slice(5, 7)}/${+day.iso.slice(8, 10)}（${"日月火水木金土"[new Date(day.iso + "T00:00:00").getDay()]}）` : day.date;
  function setRouteButtons() {
    const box = $(".map-actions");
    box.innerHTML = TRIP ? `
      <div class="legend">${TRIP.map((d) => `<button data-route="${d.id}"><span class="ms sm">visibility</span><i style="background:${esc(d.color)}"></i>${esc(shortDate(d))}</button>`).join("")}</div>
      ${TRIP.map((d) => `<a class="btn day-route" style="--day:${esc(d.color)}" target="_blank" rel="noopener" href="${dayRouteLink(d)}"><span class="ms">directions_car</span>${esc(shortDate(d).replace(/（.*/, ""))}のルートをGoogleマップで開く</a>`).join("")}` : "";
    paintLegend();
    $("#relockBtn").hidden = !OWN;
  }

  const stopLL = (st) => {
    if (st.lat) return [st.lat, st.lng];
    const sp = st.spot && SPOTS.find((x) => x.id === st.spot);
    return sp && sp.lat ? [sp.lat, sp.lng] : null;
  };
  const stopQuery = (st) => st.q || (stopLL(st) || []).join(",");
  const stopMapLink = (st) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stopQuery(st))}`;
  function dayRouteLink(day) {
    const q = day.stops.map(stopQuery);
    return `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${encodeURIComponent(q[0])}&destination=${encodeURIComponent(q[q.length - 1])}&waypoints=${encodeURIComponent(q.slice(1, -1).join("|"))}`;
  }
  const li = (t) => {
    const m = /^【([^】]+)】(.*)$/.exec(t);
    return m ? `<li class="stamp-line"><b>${esc(m[1])}</b>${esc(m[2])}</li>` : `<li>${esc(t)}</li>`;
  };
  const mapQ = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  // ---------- 天気（Open-Meteo、予報は約16日先まで。1時間キャッシュ） ----------
  const WX = (c) =>
    c === 0 ? ["sunny", "晴れ"] : c <= 2 ? ["partly_cloudy_day", "晴れ時々くもり"] : c === 3 ? ["cloud", "くもり"] :
    c <= 48 ? ["foggy", "霧"] : c <= 57 ? ["rainy", "霧雨"] : c <= 67 ? ["rainy", "雨"] : c <= 77 ? ["weather_snowy", "雪"] :
    c <= 82 ? ["rainy", "にわか雨"] : c <= 86 ? ["weather_snowy", "にわか雪"] : ["thunderstorm", "雷雨"];
  const SEV = (c) => (c >= 95 ? 9 : c >= 71 && c <= 77 ? 8 : c >= 85 ? 8 : c >= 61 ? 7 : c >= 51 ? 6 : c >= 45 ? 4 : c);
  let wxData = null, wxLoading = false;
  function stopPlaces() {
    const out = [];
    TRIP.forEach((day) => {
      let last = null;
      day.stops.forEach((st, i) => {
        const ll = stopLL(st) || last; last = ll;
        const m = /(\d{1,2}):(\d{2})(?:\s*〜\s*(\d{1,2}):(\d{2}))?/.exec(st.time);
        if (!ll || !m || !day.iso) return;
        const h1 = +m[1], h2 = m[3] ? +m[3] - (+m[4] === 0 ? 1 : 0) : h1;
        out.push({ key: `${day.id}:${i}`, ll, date: day.iso, h1, h2: Math.max(h1, h2) });
      });
    });
    return out;
  }
  const wxKey = () => { const t = JSON.stringify(TRIP.map((d) => [d.iso, d.stops.map((st) => [st.time, stopLL(st)])])); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return "notoDex.wx." + h; };
  async function loadWeather() {
    if (!TRIP) return;
    if (wxData) return paintWeather();
    try { const c = JSON.parse(localStorage.getItem(wxKey()) || "null"); if (c && Date.now() - c.at < 3600e3) { wxData = c.data; return paintWeather(); } } catch {}
    if (wxLoading) return; wxLoading = true;
    const places = stopPlaces();
    const uniq = [...new Set(places.map((p) => p.ll.map((v) => v.toFixed(2)).join(",")))];
    const dates = places.map((p) => p.date).sort();
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${uniq.map((x) => x.split(",")[0]).join(",")}&longitude=${uniq.map((x) => x.split(",")[1]).join(",")}` +
        `&hourly=weather_code,temperature_2m,precipitation,precipitation_probability&timezone=Asia%2FTokyo&start_date=${dates[0]}&end_date=${dates[dates.length - 1]}`;
      const r = await fetch(u); const j = await r.json(); const arr = Array.isArray(j) ? j : [j];
      if (!arr[0] || !arr[0].hourly) throw 0;
      wxData = {};
      places.forEach((p) => {
        const H = arr[uniq.indexOf(p.ll.map((v) => v.toFixed(2)).join(","))].hourly;
        let code = -1, rain = 0, prob = 0, tmin = 99, tmax = -99, n = 0;
        H.time.forEach((t, k) => {
          const [d, hh] = t.split("T"); const h = +hh.slice(0, 2);
          if (d !== p.date || h < p.h1 || h > p.h2) return;
          n++; const c = H.weather_code[k];
          if (code < 0 || SEV(c) > SEV(code)) code = c;
          rain += H.precipitation[k] || 0; prob = Math.max(prob, H.precipitation_probability[k] || 0);
          tmin = Math.min(tmin, H.temperature_2m[k]); tmax = Math.max(tmax, H.temperature_2m[k]);
        });
        if (n && code >= 0) wxData[p.key] = { code, rain: Math.round(rain * 10) / 10, prob, tmin: Math.round(tmin), tmax: Math.round(tmax) };
      });
      try { localStorage.setItem(wxKey(), JSON.stringify({ at: Date.now(), data: wxData })); } catch {}
    } catch { wxData = null; }
    wxLoading = false; paintWeather();
  }
  function paintWeather() {
    document.querySelectorAll("[data-wx]").forEach((el) => {
      const w = wxData && wxData[el.dataset.wx];
      if (!w) { el.innerHTML = ""; el.hidden = true; return; }
      const [ic, label] = WX(w.code); el.hidden = false;
      el.className = `wx ${w.prob >= 50 || w.rain >= 1 ? "wet" : ""}`;
      el.innerHTML = `<span class="ms sm">${ic}</span><b>${label}</b><span>${w.tmin === w.tmax ? w.tmin : `${w.tmin}〜${w.tmax}`}℃</span>` +
        `<span><span class="ms sm">water_drop</span>${w.rain}mm</span><span>降水確率 ${w.prob}%</span>`;
    });
  }
  function renderPlan() {
    const PM = window.PlanMaker;
    if (PM && PM.editing()) return;                     // 予定をつくっている途中は画面を上書きしない
    if (!TRIP) return renderLock();
    const D = TRIP_DATA, ov = D.OVERVIEW, ck = D.CHECKLIST;
    if (!state.packed) state.packed = {};
    const pk = (i) => (CUR && CUR.kind === "custom" ? `${CUR.id}:${i}` : i);
    const bar = CUR && CUR.kind === "custom" ? `
      <div class="plan-bar">
        <button class="btn small ghost" data-plan="home"><span class="ms sm">arrow_back</span>いちらん</button>
        <button class="btn small ghost" data-plan="edit"><span class="ms sm">edit</span>へんしゅう</button>
        <button class="btn small" data-plan="qr"><span class="ms sm">qr_code_2</span>QRコード</button>
      </div>` : `
      <div class="plan-bar">
        <button class="btn small ghost" data-plan="home"><span class="ms sm">arrow_back</span>予定のいちらん</button>
      </div>`;
    $("#planBody").innerHTML = bar + (ov ? `
      <section class="plan-ov">
        <h2>${esc(ov.title)}</h2>
        <dl>${ov.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${k === "TEL" && ov.tel ? `<a href="tel:${esc(ov.tel)}">${esc(v)}</a>` : esc(v).replace(/\n/g, "<br>")}</dd>`).join("")}</dl>
      </section>` : "") +
      (D.SECTIONS || []).map((sec) => `
      <section class="plan-sec">
        <h2 class="day-head">${esc(sec.title)}${sec.sub ? `<small>${esc(sec.sub)}</small>` : ""}</h2>
        ${sec.html || `<ul>${sec.items.map(li).join("")}</ul>`}
      </section>`).join("") +
      `<p class="wx-note"><span class="ms sm">partly_cloudy_day</span>各スポットの天気は、滞在する時間帯の予報です（Open-Meteo、1時間ごとに更新）。</p>` +
      TRIP.map((day) => `
      <section class="day" style="--day:${day.color}">
        <h2 class="day-head"><span class="day-date">${esc(day.date)}</span>${esc(day.title)}</h2>
        <p class="hint">${esc(day.lead)}</p>
        <ol class="timeline">
          ${day.stops.map((st, i) => {
            const sp = !st.nopoke && st.spot && SPOTS.find((x) => x.id === st.spot);
            const n = sp ? sp.finds.filter((f) => state.found[fkey(sp.id, tok(f))]).length : 0;
            return `<li>
              <div class="tl-time">${esc(st.time)}${st.star ? `<span class="tl-star">${esc(st.star)}</span>` : ""}</div>
              <div class="tl-card">
                <div class="tl-name">${esc(st.name)}</div>
                <div class="wx" data-wx="${day.id}:${i}"></div>
                ${st.items ? `<ul class="tl-items">${st.items.map(li).join("")}</ul>` : ""}
                ${st.note ? `<p>${esc(st.note)}</p>` : ""}
                ${st.addr ? `<div class="tl-addr"><span class="ms sm">location_on</span>${esc(st.addr)}</div>` : ""}
                ${st.tel || st.hours ? `<div class="tl-addr">${st.tel ? `<span class="ms sm">call</span><a href="tel:${esc(st.tel.replace(/-/g, ""))}">${st.telLabel ? esc(st.telLabel) + " " : ""}${esc(st.tel)}</a>` : ""}${st.hours ? `<span class="ms sm" style="margin-left:${st.tel ? 10 : 0}px">schedule</span>${esc(st.hours)}` : ""}</div>` : ""}
                <div class="acts">
                  <a class="btn small ghost" target="_blank" rel="noopener" href="${stopMapLink(st)}"><span class="ms sm">near_me</span>Googleマップ</a>
                  ${(st.links || []).map(([label, q]) => `<a class="btn small ghost" target="_blank" rel="noopener" href="${mapQ(q)}"><span class="ms sm">near_me</span>${esc(label)}</a>`).join("")}
                  ${sp ? `<button class="btn small ghost" data-openspot="${sp.id}"><i class="mini-ball"></i>ポケモン ${n}/${sp.finds.length}</button>` : ""}
                </div>
              </div>
            </li>`;
          }).join("")}
        </ol>
        <a class="btn day-route" target="_blank" rel="noopener" href="${dayRouteLink(day)}"><span class="ms">directions_car</span>この日のルートをGoogleマップで開く</a>
      </section>`).join("") +
      (ck ? `
      <section class="plan-sec plan-check">
        <h2 class="day-head">${esc(ck.title)}</h2>
        ${ck.note ? `<p class="hint">${esc(ck.note)}</p>` : ""}
        ${ck.items.map((t, i) => `<label class="ck"><input type="checkbox" data-pack="${esc(pk(i))}" ${state.packed[pk(i)] ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}
      </section>` : "") +
      (TRIP_TIPS.length ? `
      <section class="tips">
        <h2 class="day-head">メモ</h2>
        ${TRIP_TIPS.map((t) => `<div class="tip"><b>${esc(t.title)}</b><p>${esc(t.text)}</p></div>`).join("")}
      </section>` : "");
    loadWeather();
    if (PM) PM.afterRender(TRIP_DATA);
    document.querySelectorAll("[data-pack]").forEach((c) => (c.onchange = () => {
      if (c.checked) state.packed[c.dataset.pack] = true; else delete state.packed[c.dataset.pack];
      save();
    }));
  }





  let currentTab = "dex";
  const scrollMemo = {};

  // ---------- 選択インジケーター ----------
  function moveIndicator(container, animate = true) {
    const ind = container.querySelector(".indicator");
    const on = container.querySelector("button.on");
    if (!ind || !on || !on.offsetWidth) return;
    if (!animate) ind.style.transition = "none";
    ind.style.width = on.offsetWidth + "px";
    ind.style.height = on.offsetHeight + "px";
    ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
    if (animate) { ind.classList.remove("squish"); void ind.offsetWidth; ind.classList.add("squish"); }
    else { void ind.offsetWidth; ind.style.transition = ""; }
  }
  const placeAll = (animate) => document.querySelectorAll(".tabs,.filter").forEach((c) => moveIndicator(c, animate));
  window.addEventListener("resize", () => placeAll(false));
  if (document.fonts) document.fonts.ready.then(() => placeAll(false));

  // ---------- 共通 ----------
  function renderOffList() {
    $("#offSpots").innerHTML = SPOTS.map((s) => `<button class="off-chip ${spotOff(s) ? "" : "on"}" data-off="spot" data-id="${s.id}">
      <span class="ms sm">${spotOff(s) ? "radio_button_unchecked" : "check_circle"}</span>${esc(s.name.replace(/（.*）/, ""))}</button>`).join("");
    const offMons = POKEMON.filter((p) => state.off.mons[p.id]);
    $("#offMons").innerHTML = offMons.length ? offMons.map((p) => `<button class="off-chip" data-off="mon" data-id="${p.id}">
      <span class="ms sm">radio_button_unchecked</span>${isFound(p.id) ? esc(p.name) : "？？？"}</button>`).join("") : `<span class="hint">なし（ポケモンの画面から対象外にできます）</span>`;
  }
  function refreshAll() { refreshSaveAll(); renderOffList(); renderProgress(); renderDex(); renderSpots(); renderPlan(); refreshMap(); }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-psadd],[data-psdel],[data-pssave],[data-save],[data-find],[data-findnophoto],[data-rephoto],[data-undo],[data-p].card,[data-fly],[data-flyfind],[data-flyundo],[data-dex],[data-spot],[data-openspot],[data-tab],[data-filter],[data-off],[data-delphoto],[data-route]");
    if (!t) return;
    if (t.dataset.flyfind) {
      const no = +t.dataset.flyfind; state.flying[no] = Date.now(); save(); renderDex(); reopen();
      return celebrate(FLY.find((x) => x.no === no));
    }
    if (t.dataset.flyundo) { delete state.flying[+t.dataset.flyundo]; save(); renderDex(); return reopen(); }
    if (t.dataset.fly) return openFlying(+t.dataset.fly);
    if (t.dataset.dex) {
      dexMode = t.dataset.dex;
      document.querySelectorAll("[data-dex]").forEach((b) => b.classList.toggle("on", b === t));
      return renderDex();
    }
    if (t.dataset.route) return toggleRoute(t.dataset.route);
    if (t.dataset.delphoto) {
      if (!confirm("写真だけ削除しますか？（見つけた記録は残ります）")) return;
      return Promise.all(groupPids(t.dataset.delphoto, t.dataset.p).map((x) => deletePhoto(fkey(t.dataset.delphoto, x)))).then(() => { refreshAll(); reopen(); });
    }
    if (t.dataset.psadd) return askPs(t.dataset.psadd);
    if (t.dataset.pssave) return exportPs(t.dataset.pssave);
    if (t.dataset.psdel) {
      if (!confirm("フォトスポットの写真を削除しますか？")) return;
      return deletePhoto(psKey(t.dataset.psdel)).then(() => { refreshAll(); reopen(); });
    }
    if (t.dataset.off) return toggleOff(t.dataset.off, t.dataset.id);
    if (t.dataset.save) return exportPhoto(t.dataset.save, t.dataset.p);
    if (t.dataset.find) return askPhoto(t.dataset.find, t.dataset.p);
    if (t.dataset.rephoto) return askPhoto(t.dataset.rephoto, t.dataset.p);
    if (t.dataset.findnophoto) return markFound(t.dataset.findnophoto, t.dataset.p);
    if (t.dataset.undo) return undo(t.dataset.undo, t.dataset.p);
    if (t.dataset.openspot) { e.preventDefault(); return openSpot(t.dataset.openspot); }
    if (t.classList.contains("card")) { currentSheet = { type: "p", id: t.dataset.p }; return openPokemon(t.dataset.p); }
    if (t.dataset.spot) return openSpot(t.dataset.spot);
    if (t.dataset.filter) {
      filter = t.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("on", b === t));
      moveIndicator(t.parentElement);
      return renderDex();
    }
    if (t.dataset.tab) {
      const next = t.dataset.tab;
      if (next === currentTab) {                           // 同じタブをもう一度 → 最上部へ
        window.scrollTo({ top: 0, behavior: state.theme === "gb" ? "instant" : "smooth" });
        if (next === "map" && map) map.flyToBounds(L.latLngBounds(SPOTS.filter((x) => x.lat && !x.bonus).map((x) => [x.lat, x.lng])), { padding: [20, 20], duration: 0.6, animate: state.theme !== "gb" });
        return;
      }
      scrollMemo[currentTab] = window.scrollY;           // 今のタブの位置を覚える
      currentTab = next;
      document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b === t));
      moveIndicator(t.parentElement);
      document.querySelectorAll(".tab").forEach((s) => s.classList.toggle("active", s.id === "tab-" + next));
      document.querySelectorAll(".filter").forEach((c) => moveIndicator(c, false));
      if (next === "map") { initMap(); setTimeout(() => map && map.invalidateSize(), 50); }
      window.scrollTo(0, scrollMemo[next] || 0);          // 戻ってきたら続きの位置へ
    }
  });
  $("#sheetClose").onclick = () => { $("#sheet").hidden = true; currentSheet = null; };
  $("#sheet").addEventListener("click", (e) => { if (e.target.id === "sheet") { $("#sheet").hidden = true; currentSheet = null; } });
  let pendingCert = false;
  $("#celOk").onclick = () => {
    $("#celebrate").hidden = true;
    if (pendingCert) { pendingCert = false; $("#sheet").hidden = true; currentSheet = null; setTimeout(showCert, 250); }
  };
  $("#certBtn").onclick = showCert;
  $("#relockBtn").onclick = () => { lockAgain(); alert("よていにロックをかけました"); };
  $("#certClose").onclick = () => { clearTimeout(typingTimer); $("#cert").hidden = true; };

  const ti = $("#trainerInput"); ti.value = state.trainer;
  ti.oninput = () => { state.trainer = ti.value.trim(); save(); renderProgress(); };
  // 初代テーマ用：Materialアイコンをドット絵アイコン（pixelarticons, MIT）に置き換える。CSSは html.gb のときだけ効く
  const PX = { menu_book: "book-open", map: "map", location_on: "map-pin", event_note: "calendar-text", settings: "settings-gear", call: "phone",
    photo_camera: "camera", smartphone: "phone", add_a_photo: "image-2-plus", close: "close", check_circle: "check", radio_button_unchecked: "circle",
    delete: "trash", download: "download", directions_car: "car", near_me: "send", lock: "lock", lock_open: "unlock", schedule: "clock",
    sunny: "sun", partly_cloudy_day: "cloud-sun", cloud: "cloud", foggy: "cloud", rainy: "cloud", weather_snowy: "snowflake",
    thunderstorm: "zap", visibility: "eye", visibility_off: "eye-off", add_circle: "plus-box", do_not_disturb_on: "minus-box",
    workspace_premium: "trophy", auto_awesome_mosaic: "image-2-plus" };
  function pixIcon(el) {
    const n = PX[el.textContent.trim()];
    if (!n) { el.classList.remove("px"); return; }
    el.style.setProperty("--px", `url("px/${n}.svg?v=60")`);
    el.classList.add("px");
  }
  const pixAll = (root) => root.querySelectorAll && root.querySelectorAll(".ms").forEach(pixIcon);
  pixAll(document);
  new MutationObserver((ms) => ms.forEach((m) => {
    const t = m.target.nodeType === 3 ? m.target.parentElement : m.target;
    if (t && t.classList && t.classList.contains("ms")) pixIcon(t);
    m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.classList.contains("ms")) pixIcon(n); pixAll(n); } });
  })).observe(document.body, { childList: true, subtree: true, characterData: true });
  const applyTheme = () => {
    document.documentElement.classList.toggle("gb", state.theme === "gb");
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = state.theme === "gb" ? "#d0d0ae" : "#d62f2f";
    requestAnimationFrame(() => placeAll(false));
    routeLayers.forEach((l) => l.setStyle({ color: routeColor(l.day) }));
  };
  const radios = (name, get, set) => document.querySelectorAll(`input[name="${name}"]`).forEach((r) => {
    r.checked = r.value === get(); r.onchange = () => r.checked && set(r.value);
  });
  radios("theme", () => state.theme || "", (v) => { state.theme = v; save(); applyTheme(); refreshAll(); });
  applyTheme();
  radios("imgMode", () => state.imgMode, (v) => { state.imgMode = v; save(); refreshAll(); });
  // ---------- 写真をまとめて保存（共有シート → 無理ならZIP。サーバーは使わない）----------
  function allPhotos() {
    const out = [];
    const safe = (t) => String(t).replace(/[\\/:*?"<>|\s]+/g, "_");
    SPOTS.forEach((s, i) => {
      const n = String(i + 1).padStart(2, "0");
      for (const fs of spotGroups(s)) {
        const u = groupPhoto(s.id, fs.map(tok));
        if (u) out.push({ u, name: `${n}_${safe(s.name)}_${safe(fs.map((f) => byId[f.p].name).join("・"))}` });
      }
      const d = photoURL[psKey("d:" + s.id)]; if (d) out.push({ u: d, name: `${n}_${safe(s.name)}_デジタルフォトスポット` });
      const f = photoURL[psKey("p:" + s.id)]; if (f) out.push({ u: f, name: `${n}_${safe(s.name)}_フォトスポット` });
    });
    const seen = {};
    return out.map((x) => { let nm = x.name; let k = 2; while (seen[nm]) nm = `${x.name}_${k++}`; seen[nm] = 1; return { ...x, name: nm + ".jpg" }; });
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function makeZip(files) { // [{name, data:Uint8Array}] を無圧縮ZIPに
    const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
    const d = new Date(); const dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
    const dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
    for (const f of files) {
      const nm = enc.encode(f.name); const crc = crc32(f.data); const sz = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true);
      h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, nm, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true);
      c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      central.push(c.buffer, nm);
      off += 30 + nm.length + sz;
    }
    const csize = central.reduce((a, b) => a + (b.byteLength || b.length), 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, e.buffer], { type: "application/zip" });
  }
  // ---------- 写真コラージュ（雑誌ふうの1枚。端末内の canvas で合成し、共有シートで保存）----------
  // ポケモンの絵は表示時に読み込むだけ（リポジトリには入れない）。canvas に描いて保存できるのは CORS を許している画像だけなので、
  // 公式ずかん → PokeAPI の公式アートワーク の順に試して、だめならモンスターボールの線画にする
  const OA = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/";
  const artCache = {};
  const canDraw = (im) => { try { const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d"); x.drawImage(im, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); return true; } catch { return false; } };
  async function monImg(p) {
    if (state.imgMode !== "official") return null;
    const key = p.id + (state.theme === "gb" ? ":gb" : "");
    if (key in artCache) return artCache[key];
    const tries = [];
    if (state.theme === "gb" && p.no) tries.push(spriteSrc(p));
    if (p.img) tries.push(OFFICIAL_IMG(p.img));
    if (p.no) tries.push(`${OA}${p.no}.png`);
    let im = null;
    for (const u of tries) { im = await NotoCollage.loadImg(u, true); if (im && canDraw(im)) break; im = null; }
    return (artCache[key] = im);
  }
  const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };
  const foundDays = () => [...new Set(Object.values(state.found).filter((v) => typeof v === "number").map(ymd))].sort();
  const uniq = (a) => [...new Set(a)];
  const namesShort = (ns, max = 3) => (ns = uniq(ns), ns.length > max ? `${ns.slice(0, max).join("・")} ほか${ns.length - max}` : ns.join("・"));
  const plainName = (s) => s.name.replace(/[（(].*$/, "").trim();
  const shortName = (s) => s.short || plainName(s);
  const isFutaKind = (k) => /ポケふた/.test(k || "");
  const collageReady = (s) => spotAny(s) || !!photoURL[psKey("p:" + s.id)] || !!photoURL[psKey("d:" + s.id)];
  // スポットの中身：見つけたもの（写真があれば写真、なければポケモンの絵）＋フォトスポットの写真
  function spotParts(s) {
    const groups = []; let first = null;
    for (const fs of spotGroups(s)) {
      const ts = fs.map((f) => state.found[fkey(s.id, tok(f))]);
      if (!ts.every(Boolean)) continue;
      const t = Math.min(...ts.filter((v) => typeof v === "number")); if (isFinite(t) && (!first || t < first)) first = t;
      groups.push({ fs, mons: fs.map((f) => byId[f.p]), futa: isFutaKind(fs[0].kind), photo: groupPhoto(s.id, fs.map(tok)) });
    }
    return { groups, first, free: photoURL[psKey("p:" + s.id)], digital: photoURL[psKey("d:" + s.id)] };
  }
  const objImg = (u) => NotoCollage.loadImg(u, false);
  async function spotCollage(s, shift, colorSeed, shuffle) {
    const { groups, first, free, digital } = spotParts(s);
    const photos = [], subs = [];
    if (free) photos.push({ img: await objImg(free), tag: "フォトスポット" });
    for (const g of groups) {
      const nm = namesShort(g.mons.map((m) => m.name), 4); const tag = g.futa ? `ポケふた｜${nm}` : nm;
      if (g.photo) photos.push({ img: await objImg(g.photo), tag });
      else subs.push({ mon: { name: g.mons[0].name, img: await monImg(g.mons[0]) }, tag });
    }
    if (digital) photos.push({ img: await objImg(digital), tag: "デジタルフォトスポット" });
    const items = [...photos.filter((x) => x.img), ...subs];
    const days = foundDays(); const d = first ? ymd(first) : ymd(Date.now());
    const credits = [[first && days.includes(d) ? `Day ${days.indexOf(d) + 1}` : "", d]];
    const futa = groups.filter((g) => g.futa).flatMap((g) => g.mons.map((m) => m.name));
    const zo = groups.filter((g) => !g.futa).flatMap((g) => g.mons.map((m) => m.name));
    if (futa.length) credits.push(["ポケふた", namesShort(futa)]);
    if (zo.length) credits.push(["", namesShort(zo, 4)]);
    const colors = uniq([...groups.flatMap((g) => g.mons), ...s.finds.map((f) => byId[f.p])].map((m) => m.color).filter(Boolean));
    const i = SPOTS.indexOf(s);
    return NotoCollage.spot({ theme: state.theme === "gb" ? "gb" : "paper", recipe: i + shift, title: plainName(s),
      label: `NOTO POKEDEX  No.${String(i + 1).padStart(2, "0")}`, credits, colors, items, colorSeed, shuffle });
  }
  async function tripCollage(shift, colorSeed, shuffle) {
    const spots = []; let futa = 0, zo = 0;
    for (const s of SPOTS) {
      const { groups, free, digital } = spotParts(s);
      futa += groups.filter((g) => g.futa).length; zo += groups.filter((g) => !g.futa).length;
      const withPhoto = groups.find((g) => g.photo);
      const u = free || digital || (withPhoto && withPhoto.photo);
      const g0 = groups[0]; if (!u && !g0) continue;
      const m0 = (g0 ? g0.mons[0] : byId[s.finds[0].p]);
      const item = u ? { img: await objImg(u), tag: shortName(s) } : { mon: { name: m0.name, img: await monImg(m0) }, tag: shortName(s) };
      if (!item.img && !item.mon) continue;
      spots.push({ item, color: m0.color || "#ffd84d" });
    }
    if (!spots.length) return null;
    const days = foundDays();
    const range = days.length > 1 ? `${days[0]}–${days[days.length - 1].slice(days[0].slice(0, 8) === days[days.length - 1].slice(0, 8) ? 8 : 5)}` : days[0] || ymd(Date.now());
    const main = activeMain(); const got = main.filter((p) => isFound(p.id)).length;
    const pal = ["#ffd84d", "#ff8a6a", "#7fb3e6", "#9fd48a"];
    return NotoCollage.trip({ theme: state.theme === "gb" ? "gb" : "paper", title: "能登ポケモン旅", label: `NOTO POKEDEX  ${range}`,
      colors: [pal[0]], spots, colorSeed, shuffle, layout: shift,
      credits: [["みつけた", `${got} / ${main.length}ひき`], ["", `ポケふた ${futa}・オブジェ ${zo}・写真 ${allPhotos().length}`]] });
  }
  const COLLAGE_FONTS = ['700 20px "Noto Sans JP"', '400 20px "Noto Sans JP"', '20px "DotGothic16"'];
  const fontsReady = () => Promise.race([Promise.all(COLLAGE_FONTS.map((f) => document.fonts.load(f, "能登ポケモン旅の駅あア"))).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  let collageJob = null; let collageBlob = null; let collageStory = false;
  async function showCollage(job) {
    collageJob = job; collageBlob = null;
    const img = $("#collageImg"); img.removeAttribute("src"); $("#collageMsg").textContent = "1枚にまとめています…";
    $("#collageShare").disabled = true;
    $("#collage").hidden = false;
    try {
      await fontsReady();
      const c = job.kind === "trip" ? await tripCollage(job.shift, job.colorSeed || 0, job.shuffle || 0) : await spotCollage(SPOTS.find((x) => x.id === job.sid), job.shift, job.colorSeed || 0, job.shuffle || 0);
      if (!c) { $("#collageMsg").textContent = "まだ見つけたポケモンも写真もありません"; return; }
      job.canvas = c; await renderCollageOut(job);
    } catch (e) { $("#collageMsg").textContent = "うまく作れませんでした"; }
  }
  // ふつう（3:4）か、インスタのストーリー用（9:16、上下を色で埋める）で書き出す
  async function renderCollageOut(job) {
    const img = $("#collageImg"); const c0 = job.canvas;
    $("#collageStoryLabel").textContent = collageStory ? "ふつうの形" : "ストーリー用";
    $("#collageShare").disabled = true;
    try {
      const c = collageStory ? NotoCollage.story(c0, c0.bandColor, state.theme === "gb" ? "gb" : "paper") : c0;
      collageBlob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92));
      if (collageJob !== job) return;
      if (img.src) URL.revokeObjectURL(img.src);
      img.src = URL.createObjectURL(collageBlob); $("#collageMsg").textContent = ""; $("#collageShare").disabled = false;
    } catch (e) { $("#collageMsg").textContent = "うまく作れませんでした"; }
  }
  document.addEventListener("click", (e) => { const t = e.target.closest("[data-collage]"); if (t) showCollage({ kind: "spot", sid: t.dataset.collage, shift: 0 }); });
  $("#tripCollageBtn").onclick = () => showCollage({ kind: "trip", shift: 0 });
  $("#collageNext").onclick = () => collageJob && showCollage({ ...collageJob, shift: collageJob.shift + 1, canvas: null });
  // 背景の色だけを変える（レイアウトと写真はそのまま。配色ルールは同じ）
  $("#collageShuffle").onclick = () => collageJob && showCollage({ ...collageJob, shuffle: 1 + Math.floor(Math.random() * 99991), canvas: null });
  $("#collageColor").onclick = () => collageJob && showCollage({ ...collageJob, colorSeed: 1 + Math.floor(Math.random() * 997), canvas: null });
  $("#collageStory").onclick = () => { collageStory = !collageStory; if (collageJob && collageJob.canvas) renderCollageOut(collageJob); };
  $("#collageClose").onclick = () => { $("#collage").hidden = true; collageJob = null; };
  $("#collageShare").onclick = async () => {
    if (!collageBlob || !collageJob) return;
    const name = (collageJob.kind === "trip" ? "noto-trip" : `noto-${collageJob.sid}`) + (collageStory ? "-story" : "") + ".jpg";
    const file = new File([collageBlob], name, { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "能登ポケモン旅" }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(collageBlob); const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  function refreshSaveAll() { const n = allPhotos().length; $("#saveAllLabel").textContent = n ? `写真をまとめて保存（${n}枚）` : "写真をまとめて保存"; }
  $("#saveAllBtn").onclick = async () => {
    const list = allPhotos();
    if (!list.length) return alert("まだ写真がありません");
    const files = await Promise.all(list.map(async (x) => new File([await fetch(x.u).then((r) => r.blob())], x.name, { type: "image/jpeg" })));
    if (navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, title: "能登ポケモン図鑑の写真" }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const zip = makeZip(await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) }))));
    const url = URL.createObjectURL(zip); const a = document.createElement("a");
    a.href = url; a.download = `noto-pokedex-photos-${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  $("#resetBtn").onclick = () => {
    if (confirm("みつけた記録を ぜんぶ消します。いいですか？")) { state.found = {}; state.flying = {}; delete state.completedAt; save(); Object.keys(photoURL).filter((k) => !/^(photospot|freephoto):/.test(k)).forEach(deletePhoto); refreshAll(); }
  };
  window.NotoApp = { showData, goHome, openOwn, own: () => OWN, cur: () => CUR, esc, renderPlan, setActive,
    stopLL, dayRouteLink, WX, sunsetOf: null };
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-plan]"); if (!t) return;
    const a = t.dataset.plan;
    if (a === "home") return goHome();
    if (a === "own") return openOwn();
    if (window.PlanMaker) window.PlanMaker.action(a, t, CUR);
  });
  setRouteButtons();
  boot();

  refreshAll();
  placeAll(false);
  loadPhotos().then(() => { if (Object.keys(photoURL).length) refreshAll(); });
})();

// 初代ふうテーマの文字入力：入力した文字数ぶんの下線を濃くする（CSSの --len）
(() => {
  const setLen = (el) => el.style.setProperty("--len", [...el.value].length);
  document.addEventListener("input", (e) => { if (e.target.matches && e.target.matches("#trainerInput,#lockPass")) setLen(e.target); });
  new MutationObserver(() => document.querySelectorAll("#trainerInput,#lockPass").forEach((el) => { if (!el.dataset.len) { el.dataset.len = 1; setLen(el); } }))
    .observe(document.body, { childList: true, subtree: true });
  document.querySelectorAll("#trainerInput,#lockPass").forEach(setLen);
})();

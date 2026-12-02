(() => {
  const KEY = "notoDex.v1";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const state = Object.assign({ trainer: "", found: {}, flying: {}, imgMode: "official", myMaps: "" }, load());
  if (!state.flying) state.flying = {};
  const FLY = (typeof FLYING !== "undefined" ? FLYING : []).map((f) => ({ ...f, id: "f" + f.no, dex: f.no }));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

  const $ = (s) => document.querySelector(s);
  const byId = Object.fromEntries(POKEMON.map((p, i) => [p.id, { ...p, dex: i + 1 }]));
  const pad = (n) => String(n).padStart(3, "0");
  const fkey = (spot, p) => `${spot}:${p}`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const isFound = (pid) => SPOTS.some((s) => s.finds.some((f) => f.p === pid && state.found[fkey(s.id, pid)]));
  const firstFound = (pid) => {
    let best = null;
    for (const s of SPOTS) for (const f of s.finds) {
      const t = f.p === pid && state.found[fkey(s.id, pid)];
      if (t && (!best || t < best.t)) best = { t, spot: s };
    }
    return best;
  };
  const spotDone = (s) => s.finds.every((f) => state.found[fkey(s.id, f.p)]);
  const spotAny = (s) => s.finds.some((f) => state.found[fkey(s.id, f.p)]);

  function imgSrc(p) {
    if (state.imgMode === "official") return p.img ? OFFICIAL_IMG(p.img) : null;
    if (state.imgMode === "local") return `img/${String(p.no).padStart(4, "0")}.png`;
    return null;
  }
  function picHTML(p, found) {
    const src = imgSrc(p);
    if (!src) return `<div class="ball ${found ? "" : "sil"}"></div>`;
    return `<img src="${src}" alt="" loading="lazy" referrerpolicy="no-referrer" class="${found ? "" : "sil"}" onerror="this.outerHTML='<div class=&quot;ball ${found ? "" : "sil"}&quot;></div>'">`;
  }
  const gmapsLink = (s) => `https://www.google.com/maps/search/?api=1&query=${s.query ? encodeURIComponent(s.query) : `${s.lat},${s.lng}`}`;
  const fmt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };

  // ---------- 図鑑 ----------
  let filter = "all";
  let dexMode = "noto";
  function renderDex() {
    const grid = $("#dexGrid");
    $("#flyingHead").hidden = dexMode !== "flying";
    if (dexMode === "flying") return renderFlying(grid);
    grid.innerHTML = POKEMON.map((p0) => {
      const p = byId[p0.id]; const f = isFound(p.id);
      if (filter === "found" && !f) return "";
      if (filter === "notfound" && f) return "";
      return `<div class="card ${f ? "found" : ""} ${p.bonus ? "bonus" : ""}" data-p="${p.id}">
        <span class="num">No.${pad(p.dex)}</span>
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

  function renderProgress() {
    const main = POKEMON.filter((p) => !p.bonus);
    const seen = POKEMON.filter((p) => isFound(p.id)).length;
    const seenMain = main.filter((p) => isFound(p.id)).length;
    const futa = SPOTS.filter((s) => s.pokefuta && !s.bonus);
    const futaDone = futa.filter(spotAny).length;
    $("#seenCount").textContent = seen;
    $("#totalCount").textContent = `${main.length}+${POKEMON.length - main.length}`;
    $("#stampCount").textContent = `${futaDone}/${futa.length}`;
    $("#bar").style.width = `${Math.round((seenMain / main.length) * 100)}%`;
    const r = seenMain / main.length;
    $("#rank").textContent =
      r === 1 ? "のと図鑑 完成！ あなたは のとマスター！" :
      r >= 0.75 ? "あと少し！ 能登のポケモン博士まで もうひといき" :
      r >= 0.5 ? "いい調子！ 半分以上 みつけたよ" :
      r > 0 ? "冒険スタート！ どんどん さがそう" :
      "能登のどこかに ポケモンが かくれているよ";
    $("#trainerLine").textContent = `トレーナー：${state.trainer || "？？？"}`;
  }

  // ---------- 詳細シート ----------
  function openPokemon(pid) {
    const p = byId[pid]; const f = isFound(pid); const ff = firstFound(pid);
    const spots = SPOTS.filter((s) => s.finds.some((x) => x.p === pid));
    $("#sheetContent").innerHTML = `
      <div class="detail-head">
        <div class="pic">${picHTML(p, f)}</div>
        <div>
          <div class="no">のと No.${pad(p.dex)} ／ 全国 No.${pad(p.no)}${p.bonus ? " ／ ボーナス" : ""}</div>
          <h2>${f ? esc(p.name) : "？？？"}</h2>
          ${ff ? `<div class="when">はじめて みつけた：${fmt(ff.t)} ${esc(ff.spot.name)}</div>` : `<div class="hint">まだ みつけていない…</div>`}
        </div>
      </div>
      <div class="where"><h3>${f ? "いる ばしょ" : "ヒント：このへんに いるらしい"}</h3>
      ${spots.map((s) => {
        const x = s.finds.find((y) => y.p === pid); const t = state.found[fkey(s.id, pid)];
        return `<div class="spot-row ${t ? "done" : ""}">
          <div class="sn">${esc(s.name)}</div>
          <div class="sk">${esc(s.area)} ・ ${esc(x.kind)}</div>
          <div class="acts">
            ${t ? `<button class="btn small ghost" data-undo="${s.id}" data-p="${pid}">取り消す</button>`
                : `<button class="btn small ok" data-find="${s.id}" data-p="${pid}">ここで みつけた！</button>`}
            ${s.lat || s.query ? `<a class="btn small ghost" target="_blank" rel="noopener" href="${gmapsLink(s)}"><span class="ms sm">near_me</span>Googleマップ</a>` : ""}
          </div>
          ${t ? `<div class="when"><span class="ms sm">check_circle</span>${fmt(t)} に とうろく</div>` : ""}
        </div>`;
      }).join("")}</div>`;
    $("#sheet").hidden = false;
    $("#sheetContent").scrollTop = 0;
  }

  function openSpot(sid) {
    const s = SPOTS.find((x) => x.id === sid);
    $("#sheetContent").innerHTML = `
      <h2 style="margin:0 0 4px">${esc(s.name)}</h2>
      <div class="hint">${esc(s.area)}</div>
      <p style="font-size:13px;line-height:1.6">${esc(s.note)}</p>
      <div class="where">
      ${s.finds.map((f) => {
        const p = byId[f.p]; const t = state.found[fkey(s.id, f.p)];
        return `<div class="spot-row ${t ? "done" : ""}" style="display:flex;gap:10px;align-items:center">
          <div class="pic" style="width:56px;height:56px;flex:none">${picHTML(p, isFound(p.id))}</div>
          <div style="flex:1">
            <div class="sn">${isFound(p.id) ? esc(p.name) : "？？？"}</div>
            <div class="sk" style="margin-bottom:6px">${esc(f.kind)}</div>
            ${t ? `<button class="btn small ghost" data-undo="${s.id}" data-p="${p.id}">取り消す</button>`
                : `<button class="btn small ok" data-find="${s.id}" data-p="${p.id}">みつけた！</button>`}
          </div></div>`;
      }).join("")}
      </div>
      ${s.lat || s.query ? `<a class="btn" style="display:block;margin-top:8px" target="_blank" rel="noopener" href="${gmapsLink(s)}"><span class="ms">near_me</span>Googleマップで開く</a>` : ""}`;
    $("#sheet").hidden = false;
    $("#sheetContent").scrollTop = 0;
    currentSheet = { type: "spot", id: sid };
  }
  let currentSheet = null;

  function markFound(sid, pid) {
    const wasNew = !isFound(pid);
    state.found[fkey(sid, pid)] = Date.now(); save();
    refreshAll();
    reopen();
    if (wasNew) celebrate(byId[pid]);
  }
  function undo(sid, pid) {
    delete state.found[fkey(sid, pid)]; save(); refreshAll(); reopen();
  }
  function reopen() {
    if (!currentSheet) return;
    const y = $("#sheetContent").scrollTop;
    requestAnimationFrame(() => { $("#sheetContent").scrollTop = y; });
    if (currentSheet.type === "fly") return openFlying(currentSheet.id);
    currentSheet.type === "spot" ? openSpot(currentSheet.id) : openPokemon(currentSheet.id);
  }

  function celebrate(p) {
    const src = imgSrc(p);
    $("#celImg").innerHTML = src ? `<img src="${src}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=&quot;ball&quot; style=&quot;width:100%&quot;></div>'">` : `<div class="ball" style="width:100%"></div>`;
    $("#celText").innerHTML = `やったー！<br>${esc(p.name)} を<br>${p.id && p.id[0] === "f" && /^f\d+$/.test(p.id) ? "空港ひこう図鑑" : "のと図鑑"}に とうろくした！`;
    $("#celebrate").hidden = false;
    if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
  }

  // ---------- スポット ----------
  function renderSpots() {
    $("#infoList").innerHTML = INFO.map((t) => `<li>${esc(t)}</li>`).join("");
    $("#spotList").innerHTML = SPOTS.map((s) => {
      const done = spotDone(s);
      return `<div class="spot-card ${done ? "done" : ""}" data-spot="${s.id}">
        <h3><span>${esc(s.name)}<div class="area">${esc(s.area)}${s.pokefuta ? " ・ ポケふた" : ""}</div></span>
          <span class="stamp ${spotAny(s) ? "on" : ""}">${done ? "コンプ" : spotAny(s) ? "はっけん" : "みはっけん"}</span></h3>
        <div class="mons">${s.finds.map((f) => `<div class="pic">${picHTML(byId[f.p], !!state.found[fkey(s.id, f.p)])}</div>`).join("")}</div>
        <p>${esc(s.note)}</p>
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
    const b = L.latLngBounds(SPOTS.filter((s) => s.lat && !s.bonus).map((s) => [s.lat, s.lng]));
    map.fitBounds(b, { padding: [20, 20] });
  }
  const pinIcon = (s) => L.divIcon({ className: "", html: `<div class="pin ${spotAny(s) ? "done" : ""}"></div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
  function popupHTML(s) {
    const names = s.finds.map((f) => (isFound(f.p) ? byId[f.p].name : "？？？")).join("・");
    return `<b>${esc(s.name)}</b><br><small>${esc(s.area)}</small><br>${esc(names)}<br>
      <a href="${gmapsLink(s)}" target="_blank" rel="noopener">Googleマップで開く</a> ／
      <a href="#" data-openspot="${s.id}">みつけた登録</a>`;
  }
  function refreshMap() {
    if (!map) return;
    SPOTS.forEach((s) => markers[s.id] && markers[s.id].setIcon(pinIcon(s)));
  }
  function routeLink() {
    // 和倉 → 志賀 → 穴水 → 空港 → 柳田 → 珠洲 → 輪島 の順（Googleマップの経由地は最大9件）
    const r = ["wakura", "togi", "anamizu", "airport", "yanagida", "suzu", "wajima"].map((id) => SPOTS.find((s) => s.id === id));
    const ll = (s) => `${s.lat},${s.lng}`;
    return `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${ll(r[0])}&destination=${ll(r[r.length - 1])}&waypoints=${encodeURIComponent(r.slice(1, -1).map(ll).join("|"))}`;
  }
  function renderMyMaps() {
    const u = (state.myMaps || "").trim();
    const ok = /^https:\/\/www\.google\.com\/maps\/d\/(u\/\d+\/)?(embed|viewer|edit)\?mid=/.test(u);
    $("#myMapsWrap").hidden = !ok;
    if (ok) $("#myMapsFrame").src = u.replace(/\/(viewer|edit)\?/, "/embed?");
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
  function refreshAll() { renderProgress(); renderDex(); renderSpots(); refreshMap(); }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-find],[data-undo],[data-p].card,[data-fly],[data-flyfind],[data-flyundo],[data-dex],[data-spot],[data-openspot],[data-tab],[data-filter]");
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
    if (t.dataset.find) return markFound(t.dataset.find, t.dataset.p);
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
        window.scrollTo({ top: 0, behavior: "smooth" });
        if (next === "map" && map) map.flyToBounds(L.latLngBounds(SPOTS.filter((x) => x.lat && !x.bonus).map((x) => [x.lat, x.lng])), { padding: [20, 20], duration: 0.6 });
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
  $("#celOk").onclick = () => ($("#celebrate").hidden = true);

  const ti = $("#trainerInput"); ti.value = state.trainer;
  ti.oninput = () => { state.trainer = ti.value.trim(); save(); renderProgress(); };
  const im = $("#imgMode"); im.value = state.imgMode;
  im.onchange = () => { state.imgMode = im.value; save(); refreshAll(); };
  const mm = $("#myMapsInput"); mm.value = state.myMaps;
  mm.onchange = () => { state.myMaps = mm.value; save(); renderMyMaps(); };
  $("#resetBtn").onclick = () => {
    if (confirm("みつけた記録を ぜんぶ消します。いいですか？")) { state.found = {}; state.flying = {}; save(); refreshAll(); }
  };
  $("#routeLink").href = routeLink();

  // data.js の DEFAULT_MYMAPS にマイマップURLを入れておくと全員の既定になる
  if (!state.myMaps && DEFAULT_MYMAPS) state.myMaps = DEFAULT_MYMAPS;
  renderMyMaps();
  refreshAll();
  placeAll(false);
})();

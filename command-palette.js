/*
 * 企業道OS コマンドパレット（command-palette.js）
 * -----------------------------------------------------------
 * 使い方：どのページでも <script src="command-palette.js"></script> を1行入れるだけ。
 *   ・Ctrl+K（Mac: Cmd+K）でモーダルを開く
 *   ・自前のトリガーボタン（画面右下に自動生成）でも開ける
 *   ・nav.js が検索ボタンを持つ場合、window.OSCommandPalette.open() を呼び出す想定
 *
 * 公開契約（他ページ・他スクリプトから参照可能）：
 *   window.OSCommandPalette = {
 *     open(),          // モーダルを開く
 *     close(),         // モーダルを閉じる
 *     refresh(),       // データ（ライブ状態・プロンプト索引）を再取得する
 *   }
 *   window.OSRecommendedPrompts = {
 *     get(),           // Promise<Array<{id, label, reason, exec|null, inIndex}>> を返す
 *                       // （企業道ライブ状態.json のルールに基づく“おすすめプロンプト”一覧）
 *     render(target),  // 指定したDOM要素（またはid文字列）に推薦パネルを描画する
 *   }
 *
 * 検索対象データソース（すべて実データ、fetch失敗時は該当カテゴリを黙ってスキップ）：
 *   ・企業道ライブ状態.json … 部署名（#dept-XX アンカー付きで index.html に遷移）
 *   ・プロンプト索引.json   … プロンプトID・名前・カテゴリ（prompts.html/<id> に遷移）
 *   ・静的ページ一覧         … ハードコードされた画面名（Mission Control等）
 *
 * おすすめプロンプトのルール（企業道ライブ状態.json の実データのみを条件に使用）：
 *   1. systemHealth.lastDiscordNotify が null/非常に古い(120分超)  -> P-065
 *   2. systemHealth.eventLogActive が false                        -> P-074
 *   3. lastUpdated が120分超前                                      -> P-066
 *   4. departments[].needsPresident の合計 >= 4                     -> P-075
 *   5. プロンプト索引.json のプロンプト件数 > 90                     -> P-054
 *   条件を満たさないルールは表示しない（常時全表示はしない）。
 */
(function () {
  "use strict";

  const LIVE_STATUS_URL = "企業道ライブ状態.json";
  const PROMPT_INDEX_URL = "プロンプト索引.json";

  const STATIC_PAGES = [
    { id: "mission-control", label: "Mission Control", href: "index.html", keywords: "mission control 司令室 ホーム トップ" },
    { id: "prompts", label: "Prompt Library（プロンプト管理室）", href: "prompts.html", keywords: "prompt library プロンプト 一覧 台帳" },
    { id: "president-tasks", label: "President Tasks（社長タスク）", href: "president-tasks.html", keywords: "president tasks 社長タスク 社長がやること" },
    { id: "approvals", label: "Approvals（承認待ち）", href: "approvals.html", keywords: "approvals 承認 承認待ち 決裁" },
    { id: "timeline", label: "Timeline（タイムライン）", href: "timeline.html", keywords: "timeline タイムライン 履歴 ログ" },
    { id: "health", label: "Health（システム稼働状態）", href: "health.html", keywords: "health システム 稼働状態 ヘルス" },
  ];

  // ---- 共通ユーティリティ -------------------------------------------------

  function esc(s) {
    return String(s || "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
  }

  function parseLocalDate(s) {
    const m = s && s.match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/);
    if (!m) return NaN;
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
  }

  async function fetchJsonSafe(url) {
    try {
      const res = await fetch(url + "?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  let liveDataCache = null;
  let promptIndexCache = null;
  let cacheLoadedAt = 0;
  const CACHE_TTL_MS = 20000;

  async function loadData(force) {
    const fresh = !force && liveDataCache !== null && Date.now() - cacheLoadedAt < CACHE_TTL_MS;
    if (fresh) return { live: liveDataCache, prompts: promptIndexCache };
    const [live, prompts] = await Promise.all([
      fetchJsonSafe(LIVE_STATUS_URL),
      fetchJsonSafe(PROMPT_INDEX_URL),
    ]);
    liveDataCache = live;
    promptIndexCache = prompts;
    cacheLoadedAt = Date.now();
    return { live, prompts };
  }

  // ---- おすすめプロンプト ロジック ----------------------------------------

  function findPromptInIndex(prompts, id) {
    if (!Array.isArray(prompts)) return null;
    return prompts.find((p) => p && p.id === id) || null;
  }

  async function getRecommendedPrompts() {
    const { live, prompts } = await loadData(false);
    const recs = [];
    if (!live) return recs; // ライブデータが無ければ判定不能 → 何も推薦しない（フェイク表示しない）

    const sh = live.systemHealth || {};
    const nowMs = Date.now();

    // 1. Discord通知が止まっている可能性
    const discordAgeMin = sh.lastDiscordNotify ? (nowMs - parseLocalDate(sh.lastDiscordNotify)) / 60000 : Infinity;
    if (!sh.lastDiscordNotify || !isFinite(discordAgeMin) || discordAgeMin > 120) {
      recs.push({ id: "P-065", reason: "Discord通知が止まっている可能性" });
    }

    // 2. イベントログ基盤が検出できない
    if (sh.eventLogActive === false) {
      recs.push({ id: "P-074", reason: "イベントログ基盤が検出できない" });
    }

    // 3. ライブマップのデータが古い（120分超）
    const dataAgeMin = (nowMs - parseLocalDate(live.lastUpdated)) / 60000;
    if (isFinite(dataAgeMin) && dataAgeMin > 120) {
      recs.push({ id: "P-066", reason: "ライブマップのデータが古い" });
    }

    // 4. 社長確認待ちが多い（全部署合計 >= 4）
    const pendingSum = (live.departments || []).reduce((s, d) => s + (d.needsPresident || 0), 0);
    if (pendingSum >= 4) {
      recs.push({ id: "P-075", reason: "社長確認待ちが多い（合計" + pendingSum + "件）" });
    }

    // 5. プロンプトが増えすぎている可能性（90件超）
    if (Array.isArray(prompts) && prompts.length > 90) {
      recs.push({ id: "P-054", reason: "プロンプトが増えすぎている可能性、整理を検討（現在" + prompts.length + "件）" });
    }

    return recs.map((r) => {
      const found = findPromptInIndex(prompts, r.id);
      return {
        id: r.id,
        reason: r.reason,
        label: found ? found.name : null,
        exec: found ? found.exec : null,
        inIndex: !!found,
      };
    });
  }

  function renderRecommendedPrompts(target) {
    const el = typeof target === "string" ? document.getElementById(target) : target;
    if (!el) return;
    el.innerHTML = `<div style="font-size:11px; color:var(--muted,#9c937f);">おすすめプロンプトを確認中…</div>`;
    getRecommendedPrompts().then((recs) => {
      if (!recs.length) {
        el.innerHTML = `<div style="font-size:11px; color:var(--muted,#9c937f); opacity:.6;">現在、状況に応じたおすすめプロンプトはありません</div>`;
        return;
      }
      el.innerHTML = "";
      recs.forEach((r) => {
        const row = document.createElement("div");
        row.style.cssText = "border-left:3px solid var(--purple,#ac91cc); background:rgba(172,145,204,.07); border-radius:0 8px 8px 0; padding:7px 10px; margin-bottom:6px; font-size:12px;";
        row.innerHTML = `
          <strong>${esc(r.id)}</strong> ${r.label ? "・" + esc(r.label) : '<span style="color:var(--dim,#726b59)">（台帳に未登録）</span>'}
          <div style="color:var(--muted,#9c937f); font-size:11px; margin:2px 0 6px;">${esc(r.reason)}</div>
          <div style="display:flex; gap:8px;">
            ${r.exec ? `<button type="button" class="os-rec-copy-btn" data-exec="${esc(r.exec)}" style="font-size:10px; padding:3px 8px; border-radius:6px; border:1px solid var(--border,rgba(240,234,220,.16)); background:rgba(240,234,220,.05); color:var(--text,#f0eadc); cursor:pointer;">コピー</button>` : ""}
            <a href="prompts.html" style="font-size:10px; color:var(--cyan,#8fb0a0); text-decoration:none;">詳細を見る →</a>
          </div>
        `;
        el.appendChild(row);
      });
      el.querySelectorAll(".os-rec-copy-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const text = btn.getAttribute("data-exec") || "";
          navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {});
          const orig = btn.textContent;
          btn.textContent = "コピーしました";
          setTimeout(() => { btn.textContent = orig; }, 1500);
          // マスコット：コピーに反応（猫がP番号へ）。装飾のみ・データ非変更。
          try { if (window.OSMascot) { var idEl = btn.closest("div") && btn.closest("div").querySelector('[data-mascot-type="prompt-id"]'); window.OSMascot.emit("prompt_copied", { el: idEl || btn }); } } catch (e) {}
        });
      });
    });
  }

  window.OSRecommendedPrompts = {
    get: getRecommendedPrompts,
    render: renderRecommendedPrompts,
  };

  // ---- コマンドパレット本体 ------------------------------------------------

  let modalEl = null;
  let inputEl = null;
  let resultsEl = null;
  let allResults = [];
  let selectedIndex = 0;

  function injectStyle() {
    if (document.getElementById("os-cmdk-style")) return;
    const style = document.createElement("style");
    style.id = "os-cmdk-style";
    style.textContent = `
      #os-cmdk-overlay {
        position: fixed; inset: 0; z-index: 999;
        background: rgba(5,7,16,.7);
        display: none; align-items: flex-start; justify-content: center;
        padding-top: 12vh;
        font-family: "Hiragino Kaku Gothic ProN","Yu Gothic UI",Meiryo,system-ui,-apple-system,sans-serif;
      }
      #os-cmdk-overlay.open { display: flex; }
      #os-cmdk-box {
        width: min(560px, 92vw);
        background: var(--glass2, rgba(24,34,58,.92));
        -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px);
        border: 1px solid var(--border-strong, rgba(240,234,220,.35));
        border-radius: 14px;
        box-shadow: 0 20px 60px rgba(0,0,0,.6);
        overflow: hidden;
      }
      #os-cmdk-input {
        width: 100%; box-sizing: border-box; padding: 14px 16px;
        background: transparent; border: none; border-bottom: 1px solid var(--border, rgba(240,234,220,.16));
        color: var(--text, #f0eadc); font-size: 14px; outline: none;
      }
      #os-cmdk-results { max-height: 50vh; overflow-y: auto; padding: 6px; }
      .os-cmdk-item {
        display: flex; align-items: center; gap: 10px;
        padding: 9px 10px; border-radius: 8px; cursor: pointer;
        color: var(--text, #f0eadc); font-size: 12.5px;
      }
      .os-cmdk-item.active { background: rgba(143,176,160,.14); }
      .os-cmdk-item .os-cmdk-tag {
        font-size: 9px; padding: 1px 6px; border-radius: 999px;
        background: rgba(240,234,220,.08); color: var(--muted, #9c937f); flex-shrink: 0;
      }
      .os-cmdk-item .os-cmdk-sub { color: var(--muted, #9c937f); font-size: 10.5px; }
      #os-cmdk-empty { padding: 16px; text-align: center; color: var(--dim, #726b59); font-size: 12px; }
      #os-cmdk-fab {
        position: fixed; right: 20px; bottom: 20px; z-index: 90;
        width: 44px; height: 44px; border-radius: 50%;
        background: var(--glass, rgba(18,26,48,.75));
        border: 1px solid var(--border-strong, rgba(240,234,220,.35));
        color: var(--cyan, #8fb0a0); font-size: 17px;
        display: flex; align-items: center; justify-content: center; cursor: pointer;
        box-shadow: 0 10px 24px rgba(0,0,0,.5);
      }
      #os-cmdk-hint { padding: 8px 14px; font-size: 10px; color: var(--dim, #726b59); border-top: 1px solid var(--border, rgba(240,234,220,.16)); }
    `;
    document.head.appendChild(style);
  }

  function buildModal() {
    const overlay = document.createElement("div");
    overlay.id = "os-cmdk-overlay";
    overlay.innerHTML = `
      <div id="os-cmdk-box">
        <input id="os-cmdk-input" type="text" placeholder="部署名・プロンプトID・画面名で検索…（Esc で閉じる）" autocomplete="off" />
        <div id="os-cmdk-results"></div>
        <div id="os-cmdk-hint">Enter で移動 ／ ↑↓ で選択 ／ Ctrl+K でいつでも呼び出せます</div>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closePalette();
    });

    const fab = document.createElement("button");
    fab.id = "os-cmdk-fab";
    fab.type = "button";
    fab.title = "コマンドパレットを開く（Ctrl+K）";
    fab.textContent = "🔍";
    fab.addEventListener("click", openPalette);
    document.body.appendChild(fab);

    modalEl = overlay;
    inputEl = overlay.querySelector("#os-cmdk-input");
    resultsEl = overlay.querySelector("#os-cmdk-results");

    inputEl.addEventListener("input", () => runSearch(inputEl.value));
    inputEl.addEventListener("keydown", onKeydownInInput);
  }

  function onKeydownInInput(e) {
    if (e.key === "Escape") { closePalette(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); moveSelection(1); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); moveSelection(-1); return; }
    if (e.key === "Enter") {
      e.preventDefault();
      const item = allResults[selectedIndex];
      if (item) navigateTo(item);
    }
  }

  function moveSelection(delta) {
    if (!allResults.length) return;
    selectedIndex = (selectedIndex + delta + allResults.length) % allResults.length;
    renderResultsDom();
  }

  function navigateTo(item) {
    closePalette();
    window.location.href = item.href;
  }

  async function buildSearchIndex() {
    const { live, prompts } = await loadData(false);
    const items = [];

    STATIC_PAGES.forEach((p) => {
      items.push({ type: "page", icon: "🧭", label: p.label, sub: p.href, href: p.href, keywords: (p.label + " " + p.keywords).toLowerCase() });
    });

    if (live && Array.isArray(live.departments)) {
      live.departments.forEach((d) => {
        items.push({
          type: "dept", icon: "🏢",
          label: `${d.id} ${d.name || ""}`,
          sub: d.status || "",
          href: `index.html#dept-${d.id}`,
          keywords: `${d.id} ${d.name || ""} ${d.ai || ""} ${d.status || ""}`.toLowerCase(),
        });
      });
    }

    if (Array.isArray(prompts)) {
      prompts.forEach((p) => {
        items.push({
          type: "prompt", icon: "📄",
          label: `${p.id} ${p.name || ""}`,
          sub: p.category || p.dept || "",
          href: `prompts.html`,
          keywords: `${p.id} ${p.name || ""} ${p.category || ""} ${p.purpose || ""} ${p.dept || ""}`.toLowerCase(),
        });
      });
    }

    return items;
  }

  let searchIndexCache = null;
  let searchIndexLoadedAt = 0;

  async function getSearchIndex() {
    if (searchIndexCache && Date.now() - searchIndexLoadedAt < CACHE_TTL_MS) return searchIndexCache;
    searchIndexCache = await buildSearchIndex();
    searchIndexLoadedAt = Date.now();
    return searchIndexCache;
  }

  async function runSearch(query) {
    const index = await getSearchIndex();
    const q = query.trim().toLowerCase();
    let matched;
    if (!q) {
      // 空欄時は静的ページ一覧をデフォルト表示（何もヒットしない空状態を避ける）
      matched = index.filter((i) => i.type === "page");
    } else {
      matched = index.filter((i) => i.keywords.includes(q));
    }
    allResults = matched.slice(0, 30);
    selectedIndex = 0;
    renderResultsDom();
  }

  function typeTag(type) {
    return { page: "画面", dept: "部署", prompt: "プロンプト" }[type] || type;
  }

  function renderResultsDom() {
    resultsEl.innerHTML = "";
    if (!allResults.length) {
      resultsEl.innerHTML = `<div id="os-cmdk-empty">一致する結果がありません</div>`;
      return;
    }
    allResults.forEach((item, i) => {
      const row = document.createElement("div");
      row.className = "os-cmdk-item" + (i === selectedIndex ? " active" : "");
      row.innerHTML = `
        <span>${item.icon}</span>
        <span class="os-cmdk-tag">${esc(typeTag(item.type))}</span>
        <span style="flex:1;">${esc(item.label)}</span>
        <span class="os-cmdk-sub">${esc(item.sub)}</span>
      `;
      row.addEventListener("mouseenter", () => { selectedIndex = i; renderResultsDom(); });
      row.addEventListener("click", () => navigateTo(item));
      resultsEl.appendChild(row);
    });
  }

  function openPalette() {
    if (!modalEl) buildModal();
    modalEl.classList.add("open");
    inputEl.value = "";
    inputEl.focus();
    runSearch("");
  }

  function closePalette() {
    if (modalEl) modalEl.classList.remove("open");
  }

  window.OSCommandPalette = {
    open: openPalette,
    close: closePalette,
    refresh: () => loadData(true),
  };

  function onGlobalKeydown(e) {
    const isK = e.key === "k" || e.key === "K";
    if ((e.ctrlKey || e.metaKey) && isK) {
      e.preventDefault();
      openPalette();
    }
  }

  function init() {
    injectStyle();
    if (!modalEl) buildModal();
    document.addEventListener("keydown", onGlobalKeydown);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

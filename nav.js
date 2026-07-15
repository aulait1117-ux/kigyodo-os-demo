/*
 * 企業道OS 共有ナビゲーション（nav.js）
 * -----------------------------------------------------------
 * 使い方：
 *   <script src="nav.js" data-active="mission-control"></script>
 *   を各ページの <head> または <body> 内どこに置いてもよい（DOMContentLoaded後に自動注入）。
 *
 * data-active に指定できる値（= 現在ページの識別子）：
 *   mission-control | prompts | president-tasks | approvals | instructions | timeline | health | usage-load | sessions | showcase | reports
 *
 * 注入先：
 *   1. id="os-nav" の要素がページ内に存在すればそこに注入する
 *   2. 存在しなければ <body> の先頭に新規要素を自動生成して注入する
 *   （どちらの場合も生成するDOM構造・クラス名は同一）
 *
 * このファイルはどのページからも <script src="nav.js"> 一行で読み込むだけで動作する。
 * 外部ライブラリ・ビルド不要（vanilla JS のみ）。
 */
(function () {
  "use strict";

  const NAV_ITEMS = [
    { id: "mission-control", label: "ミッションコントロール", icon: "\uD83D\uDEF0", href: "index.html" },
    { id: "office-map", label: "オフィスマップ", icon: "\uD83D\uDCE1", href: "office-map.html" },
    { id: "prompts", label: "プロンプト一覧", icon: "\uD83D\uDCDA", href: "prompts.html" },
    { id: "president-tasks", label: "社長タスク", icon: "\u26A1", href: "president-tasks.html" },
    { id: "approvals", label: "承認待ち", icon: "\uD83D\uDCE1", href: "approvals.html" },
    { id: "timeline", label: "タイムライン", icon: "\uD83D\uDD52", href: "timeline.html" },
    { id: "health", label: "ヘルスチェック", icon: "\u2699", href: "health.html" },
    { id: "usage-load", label: "使用状況", icon: "\uD83C\uDF9B", href: "使用負荷.html" },
    { id: "sessions", label: "セッション履歴", icon: "\uD83D\uDD70", href: "sessions.html" },
    { id: "showcase", label: "制作物URL", icon: "\uD83C\uDF10", href: "showcase.html" },
  ];

  function esc(s) {
    return String(s || "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
  }

  function injectStyle() {
    if (document.getElementById("os-nav-style")) return;
    const style = document.createElement("style");
    style.id = "os-nav-style";
    style.textContent = `
      #os-nav.os-nav {
        position: sticky; top: 0; z-index: 100;
        display: flex; align-items: center; gap: 4px;
        padding: 8px 14px;
        margin: 10px 10px 0;
        background: var(--glass, rgba(255,255,255,.028));
        -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
        border: 1px solid var(--border, rgba(255,255,255,.16));
        border-radius: 14px;
        box-shadow: 0 10px 30px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.03);
        font-family: "Hiragino Kaku Gothic ProN","Yu Gothic UI",Meiryo,system-ui,-apple-system,sans-serif;
        flex-wrap: wrap;
      }
      #os-nav.os-nav .os-nav-brand {
        font-family: var(--serif-jp, "Yu Mincho","Hiragino Mincho ProN",serif);
        font-size: 16px; font-weight: 600; color: var(--text, #f0eadc);
        letter-spacing: .10em; margin-right: 12px; white-space: nowrap;
        text-decoration: none;
      }
      #os-nav.os-nav .os-nav-links {
        display: flex; gap: 2px; flex-wrap: wrap; flex: 1;
      }
      #os-nav.os-nav a.os-nav-item {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 6px 10px; border-radius: 8px;
        color: var(--muted, #8b909d); text-decoration: none;
        font-size: 12px; white-space: nowrap;
        transition: background .15s ease, color .15s ease;
      }
      #os-nav.os-nav a.os-nav-item:hover {
        background: rgba(255,255,255,.06); color: var(--text, #f2f3f6);
      }
      #os-nav.os-nav a.os-nav-item.active {
        background: rgba(143,176,160,.16); color: var(--accent, #8fb0a0);
        border: 1px solid rgba(143,176,160,.34);
      }
      #os-nav.os-nav .os-nav-actions {
        display: flex; align-items: center; gap: 6px;
      }
      #os-nav.os-nav button.os-nav-btn {
        display: inline-flex; align-items: center; gap: 5px;
        background: rgba(255,255,255,.05); border: 1px solid var(--border, rgba(255,255,255,.16));
        color: var(--muted, #8b909d); border-radius: 8px; padding: 6px 10px;
        font-size: 12px; cursor: pointer; font-family: inherit;
      }
      #os-nav.os-nav button.os-nav-btn:hover { color: var(--text, #f2f3f6); border-color: var(--border-strong, rgba(255,255,255,.35)); }
      #os-nav.os-nav .os-nav-kbd {
        font-size: 10px; padding: 1px 5px; border-radius: 4px;
        background: rgba(255,255,255,.08); color: var(--dim, #5b6070);
      }
      #os-nav.os-nav .os-nav-toggle { display: none; }
      @media (max-width: 900px) {
        /* 注意：ここは以前 flex-wrap:nowrap だったため、下の .os-nav-links の
           flex-basis:100%/order:3（新しい行へ折り返す仕組み）が機能せず、
           ハンバーガーを開いても一覧が右端の狭い列に押し込まれて崩れるバグがあった。
           wrap に変えることで、収まらない要素は自然に次の行へ折り返す。 */
        #os-nav.os-nav { flex-wrap: wrap; row-gap: 8px; }
        #os-nav.os-nav .os-nav-brand { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
        /* Ctrl+K表示・「検索」文字ラベルはタッチ操作では意味が薄く横幅も食うため、
           モバイルではアイコンのみにする（検索/?/☰が1行に収まりきらず
           右端が見切れる不具合の実測確認により追加）*/
        #os-nav.os-nav .os-nav-kbd,
        #os-nav.os-nav .os-nav-btn-label { display: none; }
        /* タップ領域を44px目安に近づける（元は padding:6px 10px で実測26〜28px程度しかなかった） */
        #os-nav.os-nav button.os-nav-btn,
        #os-nav.os-nav .os-nav-toggle {
          padding: 10px 12px; min-height: 40px;
        }
        #os-nav.os-nav .os-nav-links {
          display: none; flex-basis: 100%; order: 3;
          flex-direction: column; gap: 4px; margin-top: 4px;
        }
        #os-nav.os-nav.open .os-nav-links { display: flex; }
        #os-nav.os-nav a.os-nav-item {
          padding: 11px 14px; font-size: 13px; min-height: 40px;
        }
        #os-nav.os-nav .os-nav-toggle {
          display: inline-flex; margin-left: auto;
        }
      }
      /* カフェ・エディトリアル 共有タイポグラフィ。nav.js の <style> はページ内 <style> より後に
         <head> へ追加されるため、和文見出しをしっぽり明朝へ揃える（font-familyのみ指定し、
         各ページ固有のサイズ・字間・太さは上書きしない）。 */
      header h1, .page-head h1 {
        font-family: var(--serif-jp, "Yu Mincho","Hiragino Mincho ProN",serif);
      }
      header h1 small, .page-head h1 small {
        font-family: var(--serif, "Times New Roman",Georgia,serif);
        color: var(--accent, #8fb0a0);
      }
    `;
    document.head.appendChild(style);
  }

  function buildNav(activeId) {
    const nav = document.createElement("nav");
    nav.className = "os-nav";
    nav.id = "os-nav-rendered";

    const links = NAV_ITEMS.map((item) => {
      const isActive = item.id === activeId;
      return `<a class="os-nav-item${isActive ? " active" : ""}" data-nav-id="${esc(item.id)}" href="${esc(item.href)}"${isActive ? ' aria-current="page"' : ""}>${item.icon} ${esc(item.label)}</a>`;
    }).join("");

    nav.innerHTML = `
      <a class="os-nav-brand" href="index.html">🏢 企業道OS</a>
      <button type="button" class="os-nav-btn os-nav-toggle" aria-label="メニュー開閉">☰</button>
      <div class="os-nav-links">${links}</div>
      <div class="os-nav-actions">
        <button type="button" class="os-nav-btn" id="os-nav-search-btn" title="コマンドパレットを開く（Ctrl+K）">
          🔍 <span class="os-nav-btn-label">検索</span> <span class="os-nav-kbd">Ctrl+K</span>
        </button>
        <button type="button" class="os-nav-btn" id="os-nav-help-btn" title="企業道OSの使い方">?</button>
        <button type="button" class="os-nav-btn" id="os-nav-logout-btn" title="ログアウト" style="display:none">⎋</button>
      </div>
    `;
    return nav;
  }

  async function initLogoutButton(nav) {
    const logoutBtn = nav.querySelector("#os-nav-logout-btn");
    if (!logoutBtn) return;
    try {
      const res = await fetch("/api/whoami");
      const data = await res.json();
      if (data.role) {
        logoutBtn.style.display = "";
        logoutBtn.title = "ログアウト（現在：" + data.role + "）";
      }
    } catch (e) {
      // whoami取得失敗時はボタンを出さない（認証未設定の環境でも壊れないように）
    }
    logoutBtn.addEventListener("click", async () => {
      await fetch("/api/logout", { method: "POST" }).catch(() => {});
      location.href = "/login";
    });
  }

  function showHelp() {
    alert(
      "企業道OS ナビゲーション\n\n" +
      "・上部メニューから各画面（Mission Control / Prompt Library / President Tasks / Approvals / Timeline / Health）に移動できます\n" +
      "・Ctrl+K（または検索ボタン）でコマンドパレットを開き、部署名・プロンプトID・画面名で検索できます\n" +
      "・データは 企業道ライブ状態.json / プロンプト索引.json から自動読込されます（30秒間隔更新のページもあります）"
    );
  }

  function mount() {
    injectStyle();
    const scriptTag = document.currentScript || document.querySelector('script[src*="nav.js"]');
    const activeId = (scriptTag && scriptTag.getAttribute("data-active")) || "";

    const nav = buildNav(activeId);

    const mountPoint = document.getElementById("os-nav");
    if (mountPoint) {
      mountPoint.replaceWith(nav);
      nav.id = "os-nav";
    } else {
      nav.id = "os-nav";
      document.body.insertBefore(nav, document.body.firstChild);
    }

    const toggleBtn = nav.querySelector(".os-nav-toggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => nav.classList.toggle("open"));
    }
    const helpBtn = nav.querySelector("#os-nav-help-btn");
    if (helpBtn) helpBtn.addEventListener("click", showHelp);

    const searchBtn = nav.querySelector("#os-nav-search-btn");
    if (searchBtn) {
      searchBtn.addEventListener("click", () => {
        // command-palette.js が読み込まれていれば公開関数を呼ぶ（未読込でも例外にしない）
        if (window.OSCommandPalette && typeof window.OSCommandPalette.open === "function") {
          window.OSCommandPalette.open();
        }
      });
    }

    initLogoutButton(nav);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();

/* 企業道OS 公開デモ — 全ページ共通の「ダミーデータ」告知バナー */
(function () {
  "use strict";
  function mount() {
    if (document.getElementById("demo-ribbon")) return;
    var css = document.createElement("style");
    css.textContent =
      "#demo-ribbon{position:fixed;top:0;left:0;right:0;z-index:9999;" +
      "background:linear-gradient(90deg,#3a2f1a,#4a3c22);" +
      "border-bottom:1px solid rgba(240,208,137,.45);" +
      "color:#f0e6cc;font-family:'Hiragino Kaku Gothic ProN','Yu Gothic UI',Meiryo,system-ui,sans-serif;" +
      "font-size:12.5px;line-height:1.5;padding:7px 14px;text-align:center;" +
      "box-shadow:0 2px 12px rgba(0,0,0,.4);letter-spacing:.02em;}" +
      "#demo-ribbon b{color:#f0d089;font-weight:700;}" +
      "#demo-ribbon .demo-chip{display:inline-block;background:rgba(240,208,137,.16);" +
      "border:1px solid rgba(240,208,137,.5);border-radius:5px;padding:1px 7px;margin-right:8px;" +
      "font-size:11px;color:#f0d089;font-weight:700;letter-spacing:.08em;}" +
      "body{padding-top:38px !important;}" +
      "@media(max-width:600px){#demo-ribbon{font-size:11px;padding:6px 10px;}body{padding-top:46px !important;}}";
    document.head.appendChild(css);
    var bar = document.createElement("div");
    bar.id = "demo-ribbon";
    bar.innerHTML =
      '<span class="demo-chip">DEMO</span>' +
      'これは <b>企業道OS</b> の公開デモです。表示中の会社名・数値・タスク・履歴は' +
      '<b>すべて架空のダミーデータ</b>で、実際の情報ではありません。';
    document.body.insertBefore(bar, document.body.firstChild);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else { mount(); }
})();

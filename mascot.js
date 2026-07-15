/* ============================================================
 * 企業道OS 常駐マスコット＋遊び心UX（黒猫＝ミステリアス相棒／黒犬＝元気で忠実な相棒）
 * 2026-07-07 社長要望。バニラJS・自己完結・安全最優先。
 * 提供API： window.OSMascot.emit(event, opts) / .paw(x,y,who) / .celebrate() / .updateStats(o) / .openSettings() / .test()
 * 安全ルール：重要ボタン/入力/危険操作を邪魔しない・実データ非変更・秘密情報を吹き出しに出さない・reduced-motion対応。
 * ============================================================ */
(function () {
  "use strict";
  // ---- 表示しない場面（ログイン等）＆多重起動防止 ----
  if (window.__osMascotLoaded) return; window.__osMascotLoaded = true;
  if (/\/login\b/.test(location.pathname) || document.body.getAttribute("data-no-mascot") === "1") return;

  var CFG_KEY = "osMascotConfig_v1", STAT_KEY = "osMascotStats_v1";
  var DEFAULT = { enabled:true, chars:"both", pos:"br", size:"m", bubbles:true, motion:"normal",
                  paw:true, celebrate:true, seasonal:true, hidden:true, level:true, textPlay:true, wiggle:true, walk:true, mobileQuiet:true };
  function load(k, d){ try{ return Object.assign({}, d, JSON.parse(localStorage.getItem(k)||"{}")); }catch(e){ return Object.assign({}, d); } }
  function save(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  var cfg = load(CFG_KEY, DEFAULT);
  var stats = load(STAT_KEY, { actions:0, tasks:0, prompts:0, approvals:0, errorsSolved:0, reviews:0, streak:1, lastDay:"", hiddenTitle:"" });

  var prefersReduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion:reduce)").matches;

  // ---- 称号（社長レベル） ----
  var TITLES = [
    {lv:1,name:"AI社長見習い"},{lv:5,name:"仕組み化の新人"},{lv:10,name:"自動化社長"},
    {lv:20,name:"AI会社の司令官"},{lv:30,name:"企業道マスター"},{lv:50,name:"未来の経営者"} ];
  function level(){ return Math.max(1, Math.floor(Math.sqrt(stats.actions) )+1); } // ダミー式（実データ接続可）
  function title(){ var lv=level(),t=TITLES[0]; for(var i=0;i<TITLES.length;i++){ if(lv>=TITLES[i].lv) t=TITLES[i]; } return t.name; }

  // ---- 吹き出し文（状況別／深夜考慮） ----
  var LINES = {
    system_healthy:{cat:["静かに順調。","いい流れ。"],dog:["今日もいい感じ！","絶好調だワン！"]},
    approval_pending:{cat:["ここ、見ておいた方がいいかも。","承認、あるよ。"],dog:["承認待ってるよ！","確認おねがい！"]},
    tasks_many:{cat:["ちょっと多いね。","ひと息どうぞ。"],dog:["ひとつずつ片付けよ！","いっしょにやろ！"]},
    system_error:{cat:["異変あり。","確認した方がいいかも。"],dog:["警戒中！","異常みつけた！"]},
    task_completed:{cat:["ふぅん、やるね。","完了。"],dog:["タスク完了！","やったー！"]},
    idle_task:{cat:["これ、まだ残ってるよ。"],dog:["これ、やっちゃお！"]},
    night:{cat:["そろそろ寝る？","無理は禁物。"],dog:["無理しすぎ注意！","休むのも仕事！"]},
    idle:{cat:["…","そこにいるよ。"],dog:["見守ってるよ！"]}
  };
  function isNight(){ var h=new Date().getHours(); return h>=23||h<5; }
  function pick(a){ return a[Math.floor(Math.random()*a.length)]; }

  // ---- SVG（黒シルエット＋淡い縁＋光る目）。base は右向き。 ----
  function catSVG(){ return '<svg viewBox="0 0 150 120" aria-hidden="true"><g class="flip">'+
    '<path class="sil tail" d="M34,66 C29,48 27,28 34,16 C37,10 43,11 43,18 C41,30 41,48 44,60 C42,64 37,66 34,66 Z"/>'+
    '<rect class="sil" x="44" y="66" width="6.5" height="44" rx="3"/><rect class="sil" x="56" y="68" width="6.5" height="42" rx="3"/>'+
    '<rect class="sil paw" x="94" y="64" width="6.5" height="46" rx="3"/><rect class="sil paw" x="106" y="66" width="6.5" height="44" rx="3"/>'+
    '<path class="sil" d="M34,68 C29,55 38,46 53,45 C72,44 90,44 102,48 C108,50 111,44 113,37 C119,50 119,64 115,73 C108,75 96,73 84,73 L45,73 C40,73 37,71 34,68 Z"/>'+
    '<path class="sil" d="M100,54 C98,43 104,34 115,33 C126,32 133,40 133,51 C133,62 125,68 115,68 C106,68 100,62 100,54 Z"/>'+
    '<path class="sil ear" d="M104,38 L100,22 L113,34 Z"/><path class="sil ear" d="M119,34 L129,20 L129,39 Z"/>'+
    '<g class="eyes"><ellipse class="eye" cx="118" cy="48" rx="2.6" ry="3.3"/><ellipse class="eye" cx="127" cy="47" rx="2.6" ry="3.3"/></g>'+
    '<text class="z" x="130" y="18" font-size="12">z</text></g></svg>'; }
  function dogSVG(){ return '<svg viewBox="0 0 156 128" aria-hidden="true"><g class="flip">'+
    '<path class="sil tail" d="M40,78 C27,74 23,57 31,46 C36,39 46,40 49,48 C44,46 39,50 40,58 C42,67 49,69 47,74 C46,76 43,78 40,78 Z"/>'+
    '<rect class="sil" x="46" y="74" width="9" height="46" rx="4"/><rect class="sil" x="61" y="74" width="9" height="46" rx="4"/>'+
    '<rect class="sil paw" x="99" y="72" width="9" height="48" rx="4"/><rect class="sil paw" x="113" y="72" width="9" height="48" rx="4"/>'+
    '<path class="sil" d="M40,80 C36,65 45,55 61,53 C82,51 100,51 112,56 C118,58 123,64 121,72 C119,78 111,80 103,79 L48,80 Z"/>'+
    '<path class="sil" d="M106,62 C104,49 111,39 123,38 C133,37 141,42 143,50 L149,55 C147,59 142,61 138,60 C137,66 132,72 124,72 C114,72 106,69 106,62 Z"/>'+
    '<path class="sil ear" d="M114,44 C107,41 104,50 108,57 C112,62 118,60 118,53 Z"/>'+
    '<g class="eyes"><ellipse class="eye" cx="130" cy="52" rx="3" ry="3.6"/></g></g></svg>'; }

  // ---- レイヤー構築 ----
  var layer, panel, gear, _justOpened=false;
  function build(){
    layer = document.createElement("div"); layer.id="os-mascots"; applyLayerClasses();
    var html="";
    var chars = cfg.chars;
    if(chars==="random") chars = Math.random()<0.5 ? "cat" : "dog";
    var showCat = chars==="cat"||chars==="both", showDog = chars==="dog"||chars==="both";
    if(showDog) html += '<div class="m dog" data-who="dog" role="img" aria-label="黒犬マスコット（装飾）"><div class="bubble"></div>'+dogSVG()+'</div>';
    if(showCat) html += '<div class="m cat" data-who="cat" role="img" aria-label="黒猫マスコット（装飾）"><div class="bubble"></div>'+catSVG()+'</div>';
    layer.innerHTML = html;
    document.body.appendChild(layer);
    // クリックで反応（じゃれ）
    Array.prototype.forEach.call(layer.querySelectorAll(".m"), function(m){
      m.addEventListener("click", function(){ react(m, m.classList.contains("dog")?"react-wagbig":"react-happy"); bubble(m.dataset.who, pick(LINES.idle[m.dataset.who])); });
    });
    buildGear();
    updateMobile();
  }
  function applyLayerClasses(){
    if(!layer) return;
    layer.className = "pos-"+cfg.pos+" size-"+cfg.size;
    var m = (prefersReduce||cfg.motion==="off") ? "off" : cfg.motion;
    layer.setAttribute("data-motion", m);
    layer.style.display = cfg.enabled ? "flex" : "none";
  }

  // ---- 反応（finiteクラス→自動解除） ----
  function react(m, cls){ if(!m) return; m.classList.remove(cls); void m.offsetWidth; m.classList.add(cls);
    setTimeout(function(){ m.classList.remove(cls); }, 3600); }
  function reactWho(who, cls){ var m=layer && layer.querySelector(".m."+who); react(m, cls); }

  // ---- 吹き出し ----
  var bubbleBusy={};
  function bubble(who, text){
    if(!cfg.bubbles || !text) return;
    // 入力中は出さない（集中を邪魔しない）
    var ae=document.activeElement; if(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if(document.querySelector(".modal-overlay")) return;
    var m=layer && layer.querySelector(".m."+who); if(!m) return;
    var b=m.querySelector(".bubble"); if(!b || bubbleBusy[who]) return;
    bubbleBusy[who]=true; b.textContent=text; b.classList.add("show");
    setTimeout(function(){ b.classList.remove("show"); setTimeout(function(){ bubbleBusy[who]=false; }, 300); }, 2600);
  }

  // ---- 肉球スタンプ ----
  function paw(x, y, who){
    if(!cfg.paw || !cfg.enabled) return;
    var p=document.createElement("div"); p.className="os-paw-stamp"; p.setAttribute("aria-hidden","true");
    p.innerHTML='<svg viewBox="0 0 40 40" width="26" height="26"><g fill="'+(who==="dog"?"var(--m-dog-eye,#d6ab57)":"var(--m-cat-eye,#8fb0a0)")+'">'+
      '<ellipse cx="20" cy="26" rx="9" ry="7"/><circle cx="9" cy="16" r="3.4"/><circle cx="16" cy="10" r="3.4"/><circle cx="24" cy="10" r="3.4"/><circle cx="31" cy="16" r="3.4"/></g></svg>';
    p.style.left=(x-13)+"px"; p.style.top=(y-13)+"px"; document.body.appendChild(p);
    setTimeout(function(){ if(p.parentNode) p.remove(); }, 2200);
  }
  // 要素の近くにポンっと押す（重要文字を隠さないよう右上寄り）
  function pawAt(el, who){
    if(!el) return; var r=el.getBoundingClientRect();
    paw(r.right-14, r.top+16, who);
  }

  // ---- ミニ祝福（紙吹雪・控えめ・短時間） ----
  function celebrate(){
    if(!cfg.celebrate || !cfg.enabled || prefersReduce || cfg.motion==="off") { reactWho("dog","react-happy"); reactWho("cat","react-wagbig"); return; }
    var c=document.createElement("div"); c.className="os-confetti"; c.setAttribute("aria-hidden","true");
    var cols=["#8fb0a0","#d6ab57","#e0705a","#7ea9c4","#f0eadc"];
    for(var i=0;i<14;i++){ var s=document.createElement("i"); s.style.left=(15+Math.random()*70)+"vw";
      s.style.background=cols[i%cols.length]; s.style.animationDelay=(Math.random()*.3)+"s";
      s.style.setProperty("--x",(Math.random()*40-20)+"px"); c.appendChild(s); }
    document.body.appendChild(c);
    reactWho("dog","react-happy"); reactWho("cat","react-wagbig");
    setTimeout(function(){ if(c.parentNode) c.remove(); }, 2600);
  }

  // ---- 実績カウント（ダミーだが実データ接続可） ----
  function bump(field, n){ stats[field]=(stats[field]||0)+(n||1); stats.actions=(stats.actions||0)+(n||1); save(STAT_KEY, stats); refreshPanel(); }
  function markStreak(){ var d=new Date().toISOString().slice(0,10);
    if(stats.lastDay!==d){ if(stats.lastDay){ var prev=new Date(stats.lastDay), diff=(new Date(d)-prev)/86400000; stats.streak = diff<=1.5 ? (stats.streak||1)+1 : 1; } stats.lastDay=d; save(STAT_KEY, stats); } }
  markStreak();

  // ---- イベント → 反応マップ ----
  var firstFlags = load("osMascotFirst_v1", {});
  function firstTime(k){ if(firstFlags[k]) return false; firstFlags[k]=1; save("osMascotFirst_v1", firstFlags); return true; }
  function emit(ev, opts){
    opts=opts||{};
    switch(ev){
      case "task_completed": reactWho("dog","react-happy"); reactWho("cat","react-wagbig"); bump("tasks"); if(opts.el) pawAt(opts.el,"cat"); bubble("dog", pick(LINES.task_completed.dog)); playAt("dog", opts.el||pickTarget("task-title"), "react-wagbig"); break;
      case "all_tasks_completed": celebrate(); bump("tasks"); if(firstTime("all_tasks")) badge("本日コンプリート！"); bubble("dog","今日のタスク完了！"); break;
      case "approval_pending": reactWho("dog","react-look"); reactWho("cat","react-tap"); if(!opts.quiet){ bubble("dog", pick(LINES.approval_pending.dog)); } playAt("dog", pickTarget("approval"), "react-look"); break;
      case "approval_completed": reactWho("dog","react-happy"); bump("approvals"); if(opts.el) pawAt(opts.el,"dog"); break;
      case "prompt_copied": reactWho("cat","react-tap"); bump("prompts"); if(opts.el) pawAt(opts.el,"cat"); bubble("cat","コピーしたよ。"); if(firstTime("prompt")) badge("はじめてのコピー"); playAt("cat", opts.el||pickTarget("prompt-id"), "react-tap"); break;
      case "system_error": reactWho("dog","react-alert"); reactWho("cat","react-startle"); bubble("cat", pick(LINES.system_error.cat)); playAt("dog", pickTarget("error"), "react-alert"); break;
      case "system_healthy": reactWho("cat","react-sleep"); if(!opts.quiet) bubble("dog", pick(LINES.system_healthy.dog)); break;
      case "tasks_many": bubble("cat", pick(LINES.tasks_many.cat)); break;
      case "discord_connected": reactWho("dog","react-walk"); if(firstTime("discord")) badge("Discord初成功"); break;
      case "discord_failed": reactWho("dog","react-alert"); bubble("dog","返信、届いてないかも。"); break;
      case "daily_review_completed": celebrate(); bump("reviews"); pawAt(opts.el,"cat"); break;
      case "weekly_review_completed": celebrate(); bump("reviews"); break;
      case "new_instruction_received": reactWho("dog","react-look"); bubble("dog","新しい指示、きたよ！"); break;
      case "idle_task": reactWho("cat","react-tap"); reactWho("dog","react-look"); bubble("cat", pick(LINES.idle_task.cat)); playAt("dog", opts.el||pickTarget("approval"), "react-look"); break;
      case "idle": if(isNight()) bubble("cat", pick(LINES.night.cat)); break;
      default: break;
    }
  }

  // ---- 称号バッジ（右上に短時間） ----
  function badge(text){
    if(!cfg.level && !cfg.celebrate) return;
    var b=document.createElement("div"); b.className="os-badge"; b.setAttribute("aria-hidden","true");
    b.innerHTML='🏅 <b>'+text+'</b>'; document.body.appendChild(b);
    setTimeout(function(){ b.classList.add("show"); }, 30);
    setTimeout(function(){ b.classList.remove("show"); setTimeout(function(){ if(b.parentNode) b.remove(); }, 400); }, 3200);
  }

  // ---- 季節レイヤー（控えめ・月で自動／設定でON/OFF） ----
  function seasonKey(){ var m=new Date().getMonth()+1, d=new Date().getDate();
    if(m===10 && d>=20) return "halloween"; if(m===12 && d>=18) return "xmas";
    if(m>=3&&m<=5) return "spring"; if(m>=6&&m<=8) return "summer"; if(m>=9&&m<=11) return "autumn"; return "winter"; }
  function seasonal(){
    if(!cfg.seasonal || !cfg.enabled || prefersReduce || cfg.motion==="off") return;
    var k=seasonKey(); var glyph={spring:"🌸",summer:"✦",autumn:"🍂",winter:"❄",halloween:"🎃",xmas:"❄"}[k]||"✦";
    var wrap=document.createElement("div"); wrap.className="os-season"; wrap.setAttribute("aria-hidden","true"); wrap.dataset.season=k;
    for(var i=0;i<8;i++){ var s=document.createElement("i"); s.textContent=glyph; s.style.left=(Math.random()*98)+"vw";
      s.style.animationDuration=(9+Math.random()*8)+"s"; s.style.animationDelay=(-Math.random()*10)+"s"; s.style.fontSize=(9+Math.random()*7)+"px"; wrap.appendChild(s); }
    document.body.appendChild(wrap);
  }

  // ---- 隠しコマンド（キー入力 "/cat" 等＋ロゴ5回） ----
  var buf="";
  function onKey(e){
    if(!cfg.hidden) return;
    var ae=document.activeElement; if(ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return; // 入力中は無効
    if(e.key && e.key.length===1) buf=(buf+e.key).slice(-8); else if(e.key==="Backspace") buf=buf.slice(0,-1);
    var cmds={ "/cat":function(){ reactWho("cat","react-walk"); bubble("cat","にゃ。"); },
               "/dog":function(){ reactWho("dog","react-wagbig"); bubble("dog","ワン！"); },
               "/party":function(){ celebrate(); },
               "/sleep":function(){ reactWho("cat","react-sleep"); reactWho("dog","react-sleep"); },
               "/boss":function(){ badge("Lv."+level()+" "+title()); } };
    Object.keys(cmds).forEach(function(c){ if(buf.slice(-c.length)===c){ cmds[c](); buf=""; } });
  }
  function wireLogoEgg(){
    var brand=document.querySelector(".os-nav-brand"); if(!brand) return; var n=0, t;
    brand.addEventListener("click", function(){ n++; clearTimeout(t); t=setTimeout(function(){ n=0; }, 900);
      if(n>=5){ n=0; stats.hiddenTitle="隠し称号：企業道の守り神"; save(STAT_KEY,stats); badge(stats.hiddenTitle); }});
  }

  // ---- 設定パネル（＝設定ページの代替。/settings/fun 相当） ----
  function buildGear(){
    if(gear) return;
    gear=document.createElement("button"); gear.id="os-mascot-gear"; gear.type="button"; gear.title="マスコット・遊び心の設定"; gear.textContent="⚙";
    gear.style[cfg.pos==="br"?"right":"left"]=(cfg.pos==="br"?"82px":"22px"); gear.style.bottom="86px";
    gear.addEventListener("click", openSettings); document.body.appendChild(gear);
    panel=document.createElement("div"); panel.id="os-mascot-panel"; panel.setAttribute("role","dialog"); panel.setAttribute("aria-label","マスコット設定");
    panel.style[cfg.pos==="br"?"right":"left"]="18px"; panel.style.bottom="120px";
    renderPanel(); document.body.appendChild(panel);
    document.addEventListener("click", function(e){ if(_justOpened) return; if(panel.classList.contains("open") && !panel.contains(e.target) && e.target!==gear) panel.classList.remove("open"); });
  }
  function seg(field, opts){ return opts.map(function(o){ return '<button data-f="'+field+'" data-v="'+o.v+'" class="'+(cfg[field]===o.v?"on":"")+'">'+o.t+'</button>'; }).join(""); }
  function toggleRow(field,label){ return '<div class="row"><label>'+label+'</label><div class="seg">'+
    '<button data-f="'+field+'" data-v="true" class="'+(cfg[field]?"on":"")+'">ON</button>'+
    '<button data-f="'+field+'" data-v="false" class="'+(!cfg[field]?"on":"")+'">OFF</button></div></div>'; }
  function renderPanel(){
    panel.innerHTML='<h4>🐾 マスコット・遊び心</h4>'+
      toggleRow("enabled","マスコット表示")+
      '<div class="row"><label>キャラ</label><div class="seg">'+seg("chars",[{v:"cat",t:"猫"},{v:"dog",t:"犬"},{v:"both",t:"両方"},{v:"random",t:"ﾗﾝﾀﾞﾑ"}])+'</div></div>'+
      '<div class="row"><label>位置</label><div class="seg">'+seg("pos",[{v:"br",t:"右下"},{v:"bl",t:"左下"}])+'</div></div>'+
      '<div class="row"><label>サイズ</label><div class="seg">'+seg("size",[{v:"s",t:"小"},{v:"m",t:"中"},{v:"l",t:"大"}])+'</div></div>'+
      '<div class="row"><label>動きの量</label><div class="seg">'+seg("motion",[{v:"low",t:"控え"},{v:"normal",t:"普通"},{v:"high",t:"多め"},{v:"off",t:"停止"}])+'</div></div>'+
      toggleRow("bubbles","吹き出し")+toggleRow("paw","肉球スタンプ")+toggleRow("celebrate","ミニ祝福")+
      toggleRow("textPlay","文字じゃれ")+toggleRow("wiggle","文字ゆれ")+toggleRow("walk","歩き回り")+toggleRow("seasonal","季節イベント")+toggleRow("hidden","隠しコマンド")+toggleRow("level","社長レベル表示")+toggleRow("mobileQuiet","スマホは控えめ")+
      '<div class="row" style="margin-top:8px"><label>社長Lv</label><b id="os-mascot-lv">Lv.'+level()+' '+title()+'</b></div>'+
      '<div class="tests"><button data-test="task_completed">完了</button><button data-test="approval_pending">承認待ち</button>'+
      '<button data-test="system_error">エラー</button><button data-test="celebrate">祝福</button><button data-test="room">社長ルーム</button></div>';
    panel.querySelectorAll(".seg button,[data-f]").forEach(function(btn){ btn.addEventListener("click", function(){
      var f=btn.getAttribute("data-f"); if(!f) return; var v=btn.getAttribute("data-v"); if(v==="true")v=true; else if(v==="false")v=false;
      cfg[f]=v; save(CFG_KEY,cfg); apply(); }); });
    panel.querySelectorAll("[data-test]").forEach(function(btn){ btn.addEventListener("click", function(){
      var t=btn.getAttribute("data-test"); if(t==="celebrate") celebrate(); else if(t==="room") location.href="president-room.html"; else emit(t); }); });
  }
  function refreshPanel(){ var el=panel&&panel.querySelector("#os-mascot-lv"); if(el) el.textContent="Lv."+level()+" "+title(); }
  function openSettings(){ if(panel){ renderPanel(); var willOpen=!panel.classList.contains("open"); panel.classList.toggle("open"); if(willOpen){ _justOpened=true; setTimeout(function(){ _justOpened=false; }, 0); } } }

  // ---- 反映（設定変更時にレイヤー作り直し） ----
  function apply(){
    if(layer){ layer.remove(); layer=null; }
    if(gear){ gear.style.right=""; gear.style.left=""; gear.style[cfg.pos==="br"?"right":"left"]=(cfg.pos==="br"?"82px":"22px"); gear.style.bottom="86px"; }
    if(panel){ panel.style.right=""; panel.style.left=""; panel.style[cfg.pos==="br"?"right":"left"]="18px"; }
    build(); refreshPanel();
  }
  function updateMobile(){
    if(!layer) return;
    if(window.innerWidth<=640){
      if(cfg.mobileQuiet){ // スマホは1匹＆小さめ
        var ms=layer.querySelectorAll(".m"); if(ms.length>1){ ms[1].style.display="none"; }
        layer.classList.remove("size-l"); layer.classList.add("size-s");
      }
    }
  }
  window.addEventListener("resize", function(){ updateMobile(); });

  // ---- 危険/確認モーダル・入力集中時は控えめに（監視） ----
  var obs=new MutationObserver(function(){
    var danger=document.querySelector(".modal-overlay, [data-danger], #confirmModal");
    if(layer) layer.style.opacity = danger ? "0" : "";
    if(layer) layer.style.pointerEvents = danger ? "none" : "";
  });
  try{ obs.observe(document.body,{childList:true,subtree:true}); }catch(e){}

  // ---- 起動 ----
  function start(){
    if(!cfg.enabled){ buildGear(); return; } // 非表示でも設定は開ける
    build(); seasonal(); wireLogoEgg(); refreshPanel(); markPlayables();
    setInterval(markPlayables, 8000);
    setInterval(function(){ var r=Math.random(); if(r<0.4) roam(); else if(r<0.64) comboScene(); }, 30000);
    // アイドル：一定時間操作がなければ夜コメント等
    var idleT; function resetIdle(){ clearTimeout(idleT); idleT=setTimeout(function(){ emit("idle"); }, 90000); }
    ["click","keydown","mousemove"].forEach(function(ev){ document.addEventListener(ev, resetIdle, {passive:true}); });
    resetIdle();
  }
  document.addEventListener("keydown", onKey);

  // ============ 文字・カードにじゃれる（見た目だけ・実データ/DOMテキストは非変更） ============
  var _lastPlay=0;
  function markPlayables(){
    function tag(sel,type){ try{ document.querySelectorAll(sel).forEach(function(e){ if(!e.getAttribute("data-mascot-playable")){ e.setAttribute("data-mascot-playable","true"); e.setAttribute("data-mascot-type",type); } }); }catch(e){} }
    tag(".dept-card h3","task-title"); tag(".cockpit-hero .title","today-move"); tag(".radar-row","approval");
    tag(".metric-pill.hot","approval"); tag(".danger-item","error"); tag(".error-box","error"); tag(".tl-item","timeline");
    tag(".panel h2","heading");
    try{ document.querySelectorAll("#recommendedPrompts *").forEach(function(e){ if(e.children.length===0 && /P-\d{2,}/.test(e.textContent||"") && !e.getAttribute("data-mascot-playable")){ e.setAttribute("data-mascot-playable","true"); e.setAttribute("data-mascot-type","prompt-id"); } }); }catch(e){}
  }
  function visible(e){ var r=e.getBoundingClientRect(); return r.width>2 && r.height>2 && r.top>64 && r.bottom<window.innerHeight-24 && r.left>2 && r.right<window.innerWidth-2; }
  function nearDanger(el){ var card=el.closest && (el.closest(".dept-card,.panel,.modal-box,.radar-row,.danger-item,.cockpit-hero")||el.parentElement); if(!card) return false; var b=card.querySelectorAll("button,a"); for(var i=0;i<b.length;i++){ if(/承認|削除|送信|公開|デプロイ|支払|APIキー|Webhook|Token|ログアウト/.test(b[i].textContent||"")) return true; } return false; }
  function pickTarget(type){ markPlayables(); var sel=type?'[data-mascot-playable][data-mascot-type="'+type+'"]':'[data-mascot-playable]';
    var els=Array.prototype.filter.call(document.querySelectorAll(sel), function(e){ return visible(e) && !nearDanger(e); });
    return els.length? els[Math.floor(Math.random()*els.length)] : null; }
  function wiggleEl(el){ if(!el||!cfg.wiggle||prefersReduce) return; el.classList.remove("mascot-wiggle"); void el.offsetWidth; el.classList.add("mascot-wiggle"); setTimeout(function(){ el.classList.remove("mascot-wiggle"); }, 620); }
  function sparkle(el){ try{ var r=el.getBoundingClientRect(); for(var i=0;i<3;i++){ (function(i){ var sp=document.createElement("div"); sp.className="os-jare"; sp.setAttribute("aria-hidden","true"); sp.style.left=(r.right-4+Math.random()*14)+"px"; sp.style.top=(r.top-2+Math.random()*10)+"px"; sp.style.animationDelay=(i*.09)+"s"; document.body.appendChild(sp); setTimeout(function(){ if(sp.parentNode) sp.remove(); }, 740); })(i); } }catch(e){} }
  function bubbleForTarget(who, el){ var t=el&&el.getAttribute("data-mascot-type");
    var map={ "prompt-id":{cat:"これ、なぁに？"}, "approval":{cat:"ここ、見ておく？",dog:"承認、あるよ！"}, "error":{cat:"確認した方がいいかも。",dog:"警戒中！"}, "today-move":{dog:"今日の一手だね！"}, "task-title":{cat:"ふむ。",dog:"いっしょにやろ！"}, "heading":{cat:"…"} };
    var line=map[t]&&map[t][who]; if(line) bubble(who, line); }
  function playAt(who, el, behavior){
    if(!cfg.enabled||!cfg.textPlay||!cfg.walk) return false;
    if(prefersReduce||cfg.motion==="off") return false;
    if(document.querySelector(".modal-overlay,[data-danger]")) return false;
    var ae=document.activeElement; if(ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return false;
    if(window.innerWidth<=640 && cfg.mobileQuiet){ if(el&&cfg.paw) pawAt(el,who); return false; } // スマホは肉球だけ
    if(Date.now()-_lastPlay < 7000) return false;
    var m=layer && layer.querySelector(".m."+who); if(!m) return false;
    el = el || pickTarget(); if(!el || !visible(el) || nearDanger(el)) return false;
    _lastPlay=Date.now();
    var r=el.getBoundingClientRect(), mw=68, mh=64;
    var x=Math.max(8, Math.min(r.left - mw*0.55, window.innerWidth-mw-8));
    var y=Math.max(70, Math.min(r.bottom - mh*0.35, window.innerHeight-mh-8));
    var mr=m.getBoundingClientRect(), dx=x-mr.left, dy=y-mr.top;
    m.style.transition="transform 1.1s cubic-bezier(.5,.1,.3,1)"; m.style.zIndex="121";
    m.style.transform="translate("+dx+"px,"+dy+"px)";
    setTimeout(function(){ react(m, behavior||"react-look"); wiggleEl(el); if(who==="cat" && /P-\d/.test(el.textContent||"")) sparkle(el); if(cfg.paw) pawAt(el,who); bubbleForTarget(who, el); }, 1150);
    setTimeout(function(){ m.style.transform=""; setTimeout(function(){ m.style.zIndex=""; m.style.transition=""; }, 1200); }, 4400);
    return true;
  }
  function roam(){ if(!cfg.textPlay||!cfg.enabled||prefersReduce||cfg.motion==="off"||document.hidden) return;
    var who=Math.random()<0.5?"cat":"dog"; playAt(who, pickTarget(), who==="cat"?"react-tap":"react-look"); }
  function comboScene(){ if(!cfg.enabled||prefersReduce||cfg.motion==="off"||document.hidden) return;
    var scenes=[
      function(){ reactWho("cat","react-sleep"); setTimeout(function(){ reactWho("dog","react-look"); bubble("dog","すやすや…"); }, 700); },   // 猫が寝て犬が見守る
      function(){ reactWho("dog","react-wagbig"); bubble("dog","かまって！"); setTimeout(function(){ /* 猫は無視 */ }, 500); },                 // 犬しっぽ→猫は無視
      function(){ reactWho("dog","react-happy"); setTimeout(function(){ reactWho("cat","react-tap"); }, 400); },                                 // 犬喜ぶ→猫つられる
      function(){ reactWho("cat","react-startle"); setTimeout(function(){ reactWho("dog","react-alert"); }, 300); }                              // 何かにびっくり→犬警戒
    ];
    scenes[Math.floor(Math.random()*scenes.length)](); }

  // ---- 公開API ----
  window.OSMascot = {
    emit:emit, paw:paw, pawAt:pawAt, celebrate:celebrate, badge:badge,
    updateStats:function(o){ Object.assign(stats,o||{}); save(STAT_KEY,stats); refreshPanel(); },
    getStats:function(){ return Object.assign({level:level(),title:title()}, stats); },
    getConfig:function(){ return Object.assign({},cfg); },
    setConfig:function(o){ Object.assign(cfg,o||{}); save(CFG_KEY,cfg); apply(); },
    openSettings:openSettings,
    test:function(){ ["task_completed","approval_pending","system_error"].forEach(function(e,i){ setTimeout(function(){ emit(e); },i*1200); }); setTimeout(celebrate,4000); }
  };

  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

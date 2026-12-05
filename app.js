(function () {
  var STUDY = "https://elearning.samsungenglish.com/elearning/main/login";
  var EXEC = "https://script.google.com/macros/s/AKfycbwPLa2EWYStLN01mljUDwj8jUUSTUFtvwpiYW_OeP1ipQ6cTGHUBj2cIp2w_6bjF47Xyg/exec";
  var B = window.BRAND || { key: "app", academy: "학습 리포트", short: "학습 리포트", color: "#1f4fa3" };
  var KEY = "kids_" + B.key, LAST = "last_" + B.key;
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var inApp = /KAKAOTALK|BAND\/|NAVER\(|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|; wv\)/i.test(ua);
  var isKakao = /KAKAOTALK/i.test(ua);
  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  var deferred = null;

  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function withApp(u) { return u + (u.indexOf("?") < 0 ? "?" : "&") + "app=1"; }
  function $(id) { return document.getElementById(id); }
  function keyOf(u) { var m = String(u || "").match(/[?&]k=([\w-]+)/); return m ? m[1] : ""; }
  // 구글 계정이 여러 개인 휴대폰에서도 열리게: 리포트를 쿠키 없이 받아 이 앱 안에서 그림
  var SHIM = '<script>(function(){var EX="' + EXEC + '";function mk(s,f){return new Proxy({},{get:function(_,n){' +
    'if(n==="withSuccessHandler")return function(h){return mk(h,f)};if(n==="withFailureHandler")return function(h){return mk(s,h)};' +
    'if(n==="withUserObject")return function(){return mk(s,f)};return function(){var a=[].slice.call(arguments);' +
    'fetch(EX+"?api="+encodeURIComponent(n)+"&args="+encodeURIComponent(JSON.stringify(a))).then(function(r){return r.json()})' +
    '.then(function(j){if(j&&j.ok){s&&s(j.v)}else{f&&f(new Error(j&&j.err||"error"))}}).catch(function(e){f&&f(e)})}}})}' +
    'window.google={script:{run:mk(null,null),host:{close:function(){}}}};})();<\/script>';
  function inject(h) { var i = h.search(/<head[^>]*>/i); if (i < 0) return SHIM + h; var j = h.indexOf(">", i) + 1; return h.slice(0, j) + SHIM + h.slice(j); }

  document.body.insertAdjacentHTML("beforeend",
    '<header id="bar"><div class="brand">' + esc(B.short) + '</div><div id="kids"></div>' +
    '<a id="studyBtn" href="' + STUDY + '" target="_blank" rel="noopener">가정학습</a><button id="menuBtn" aria-label="메뉴">⋯</button></header>' +
    '<main id="stage"><iframe id="frame" title="학습 리포트" allow="clipboard-write"></iframe>' +
    '<div id="loading"><div class="spin"></div><p>리포트를 불러오는 중이에요</p></div>' +
    '<div id="offline" hidden><p><b>인터넷 연결이 없어요</b><br>와이파이나 데이터를 켠 뒤 다시 열어 주세요.</p><button class="pri" onclick="location.reload()">다시 열기</button></div></main>' +
    '<div id="sheet" hidden><div class="panel"><h2>메뉴</h2><div id="sheetKids"></div>' +
    '<a class="pri study" href="' + STUDY + '" target="_blank" rel="noopener">가정학습 하러 가기<small>셀레나 · 링고핏 · 보카핏</small></a>' +
    '<button class="sec" id="addKid">다른 아이 추가하기</button>' +
    '<button class="sec" id="howInstall">홈 화면에 설치하는 방법</button>' +
    '<button class="sec" id="reloadBtn">새로고침</button>' +
    '<button class="txt" id="closeSheet">닫기</button></div></div>' +
    '<div id="install" hidden><div class="ibox"><div id="installBody"></div><button class="txt" id="installClose">나중에</button></div></div>');

  var frame = $("frame"), loading = $("loading");
  frame.addEventListener("load", function () { loading.hidden = true; });

  var seq = 0;
  function open(url) {
    if (!navigator.onLine) { $("offline").hidden = false; loading.hidden = true; return; }
    $("offline").hidden = true; loading.hidden = false;
    var my = ++seq;
    var api = EXEC + "?api=page&args=" + encodeURIComponent(JSON.stringify([keyOf(url), ""]));
    fetch(api, { credentials: "omit" }).then(function (r) { return r.json(); }).then(function (j) {
      if (my !== seq) return;
      if (!j || !j.ok || !j.v || !j.v.html) throw new Error("no page");
      frame.removeAttribute("src"); frame.srcdoc = inject(j.v.html);
    }).catch(function () {
      if (my !== seq) return;
      frame.removeAttribute("srcdoc"); frame.src = withApp(url);
    });
    setTimeout(function () { if (my === seq) loading.hidden = true; }, 25000);
  }
  function kids() { return get(KEY, []); }
  function render() {
    var a = kids(), cur = get(LAST, ""), h = "";
    if (a.length > 1) a.forEach(function (k, i) {
      h += '<button class="chip' + (k.url === cur ? " on" : "") + '" data-i="' + i + '">' + esc(k.name) + "</button>";
    });
    else if (a.length === 1) h = '<span class="one">' + esc(a[0].name) + "</span>";
    $("kids").innerHTML = h;
    var s = "";
    a.forEach(function (k, i) {
      s += '<div class="row"><button class="kid" data-i="' + i + '">' + esc(k.name) + ' 리포트</button><button class="del" data-d="' + i + '">지우기</button></div>';
    });
    $("sheetKids").innerHTML = s ? s : '<p class="muted">아직 저장된 아이가 없어요.</p>';
  }
  function choose(i) { var k = kids()[i]; if (!k) return; set(LAST, k.url); render(); open(k.url); }

  $("kids").addEventListener("click", function (e) { var i = e.target.getAttribute("data-i"); if (i !== null) choose(+i); });
  $("sheetKids").addEventListener("click", function (e) {
    var i = e.target.getAttribute("data-i"), d = e.target.getAttribute("data-d");
    if (i !== null) { $("sheet").hidden = true; choose(+i); }
    if (d !== null) {
      var a = kids(), gone = a.splice(+d, 1)[0]; set(KEY, a);
      if (gone && gone.url === get(LAST, "")) { set(LAST, a[0] ? a[0].url : ""); a[0] ? open(a[0].url) : open(EXEC); }
      render();
    }
  });
  $("menuBtn").onclick = function () { render(); $("sheet").hidden = false; };
  $("closeSheet").onclick = function () { $("sheet").hidden = true; };
  $("sheet").onclick = function (e) { if (e.target === this) this.hidden = true; };
  $("addKid").onclick = function () { $("sheet").hidden = true; open(EXEC); };
  $("reloadBtn").onclick = function () { location.reload(); };
  $("howInstall").onclick = function () { $("sheet").hidden = true; showInstall(true); };

  window.addEventListener("message", function (e) {
    var o = String(e.origin || "");
    var mine = o === location.origin && e.source === frame.contentWindow;
    if (!mine && !/\.googleusercontent\.com$|^https:\/\/script\.google\.com$/.test(o)) return;
    var d = e.data || {};
    if (d.type !== "parentReport" || !d.url || !d.name) return;
    if (!/^https:\/\/script\.google\.com\//.test(d.url)) return;
    var a = kids().filter(function (k) { return k.name !== d.name; });
    a.unshift({ name: String(d.name).slice(0, 30), url: d.url });
    set(KEY, a); set(LAST, d.url); render(); open(d.url);
  });
  window.addEventListener("online", function () { if ($("offline").hidden === false) location.reload(); });

  // 설치 안내
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; if (!standalone) showInstall(false); });
  window.addEventListener("appinstalled", function () { $("install").hidden = true; set("installed_" + B.key, 1); });

  function showInstall(force) {
    if (standalone && !force) return;
    if (!force && get("skip_" + B.key, 0) > Date.now()) return;
    var h = "";
    if (standalone) {
      h = "<h3>이미 홈 화면 앱으로 열려 있어요</h3><p>다음부터는 홈 화면의 <b>" + esc(B.short) + "</b> 아이콘을 누르시면 돼요.</p>";
    } else if (inApp) {
      if (isKakao) {
        h = "<h3>앱으로 설치하려면</h3><p>카카오톡 안에서는 설치가 안 돼요. 아래 버튼으로 " + (isIOS ? "사파리" : "크롬") + "에서 열어 주세요.</p>" +
          '<a class="pri" href="kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href) + '">' + (isIOS ? "사파리" : "크롬") + "로 열기</a>";
      } else if (isAndroid) {
        h = "<h3>앱으로 설치하려면</h3><p>밴드·카톡 안에서는 설치가 안 돼요. 아래 버튼을 눌러 <b>크롬</b>에서 열어 주세요.</p>" +
          '<a class="pri" href="intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;end">크롬으로 열기</a>' +
          '<p class="muted">안 되면 오른쪽 위 <b>⋮</b> → <b>다른 브라우저로 열기</b>를 눌러 주세요.</p>';
      } else {
        h = "<h3>앱으로 설치하려면</h3><p>밴드 안에서는 설치가 안 돼요.<br>오른쪽 아래(또는 위) <b>⋯</b> 버튼 → <b>Safari로 열기</b>(또는 기본 브라우저로 열기)를 눌러 주세요.</p>";
      }
    } else if (deferred) {
      h = "<h3>휴대폰 홈 화면에 앱으로 설치</h3><p>설치하면 아이콘 한 번으로 우리 아이 리포트가 바로 열려요.</p>" +
        '<button class="pri" id="doInstall">설치하기</button>';
    } else if (isIOS) {
      h = "<h3>아이폰 홈 화면에 추가하기</h3><ol><li>화면 아래(또는 위)의 <b>공유 버튼</b> <span class=\"ic\">⬆︎</span> 을 누르세요.</li>" +
        "<li>목록을 내려 <b>홈 화면에 추가</b>를 누르세요.</li><li>오른쪽 위 <b>추가</b>를 누르면 끝!</li></ol>" +
        '<p class="muted">사파리에서 열어야 해요. 다른 앱 안이라면 먼저 사파리로 열어 주세요.</p>';
    } else if (isAndroid) {
      h = "<h3>홈 화면에 추가하기</h3><ol><li>크롬 오른쪽 위 <b>⋮</b> 를 누르세요.</li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 누르세요.</li><li><b>설치</b>(추가)를 누르면 끝!</li></ol>";
    } else {
      if (!force) return;
      h = "<h3>휴대폰에서 열어 주세요</h3><p>이 주소를 휴대폰에서 열면 홈 화면에 앱처럼 설치할 수 있어요.</p>";
    }
    $("installBody").innerHTML = h;
    $("install").hidden = false;
    var di = $("doInstall");
    if (di) di.onclick = function () { if (!deferred) return; deferred.prompt(); deferred.userChoice.then(function () { deferred = null; $("install").hidden = true; }); };
  }
  $("installClose").onclick = function () { $("install").hidden = true; set("skip_" + B.key, Date.now() + 3 * 864e5); };
  $("install").onclick = function (e) { if (e.target === this) $("installClose").onclick(); };

  // 시작
  render();
  var a = kids(), last = get(LAST, ""), pick = null;
  a.forEach(function (k) { if (k.url === last) pick = k; });
  if (!pick && a[0]) { pick = a[0]; set(LAST, pick.url); }
  open(pick ? pick.url : EXEC);
  if (!standalone) setTimeout(function () { if (!deferred) showInstall(false); }, 2500);

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(function () {});
})();

/* 셀레나·코어 가정학습 (학생 앱)
 * 기록은 학습기록 시트의 Apps Script(EXEC)로 보내고, 학부모 리포트 '평가·사진' 탭에 함께 보여요.
 * 한 폰에 여러 학생을 저장해 두고 위쪽 이름을 눌러 바꿀 수 있어요(학부모 폰으로 형제가 같이 쓰기).
 * 학원 노트북·탭: study.html?academy 로 한 번 열면 '학원 공용 기기'가 돼요. 한 명씩 로그인하고,
 * 다 하면 로그아웃(10분 동안 안 쓰면 자동 로그아웃). 기록에는 '학원에서'가 붙어요. 끄려면 study.html?home
 */
(function () {
  var EXEC = "https://script.google.com/macros/s/AKfycbwPLa2EWYStLN01mljUDwj8jUUSTUFtvwpiYW_OeP1ipQ6cTGHUBj2cIp2w_6bjF47Xyg/exec";
  var STUDY = "https://elearning.samsungenglish.com/elearning/main/login";
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var inApp = /KAKAOTALK|BAND\/|NAVER\(|Instagram|FBAN|FBAV|Line\/|DaumApps|; wv\)/i.test(ua);
  var standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var deferred = null;

  var $ = function (id) { return document.getElementById(id); };
  var view = $("view");
  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var tt; function toast(m) { var t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2600); }

  /* ---------- 학원 공용 기기 ---------- */
  if (/[?&]academy\b/.test(location.search)) { set("stu_shared", 1); set("stu_accounts", []); }
  if (/[?&]home\b/.test(location.search)) set("stu_shared", 0);
  var shared = get("stu_shared", 0) === 1;
  var idle = null;
  function logout(msg) { set("stu_accounts", []); set("stu_cur", ""); H = null; tab = "home"; stack = []; start(); if (msg) toast(msg); }
  function poke() {
    if (!shared) return; clearTimeout(idle);
    idle = setTimeout(function () { if (cur()) logout("10분 동안 안 써서 로그아웃했어요."); }, 10 * 60 * 1000);
  }
  if (shared) ["pointerdown", "keydown", "scroll"].forEach(function (ev) { window.addEventListener(ev, poke, { passive: true }); });

  /* ---------- 계정 (한 폰에 여러 학생) ---------- */
  function accounts() { return get("stu_accounts", []); }
  function cur() { var a = accounts(), k = get("stu_cur", ""); return a.filter(function (x) { return x.k === k; })[0] || a[0] || null; }
  function saveAccount(acc) {
    var a = shared ? [] : accounts().filter(function (x) { return x.k !== acc.k && x.name !== acc.name; });
    a.unshift(acc); set("stu_accounts", a); set("stu_cur", acc.k);
  }
  function removeAccount(k) { set("stu_accounts", accounts().filter(function (x) { return x.k !== k; })); if (get("stu_cur", "") === k) set("stu_cur", ""); }

  function api(action, data) {
    var me = cur();
    var body = Object.assign({ action: action, k: me ? me.k : "" }, data || {});
    if (shared && action === "submit") body.text = [body.text, "학원에서"].filter(Boolean).join(" · ");
    if (!navigator.onLine) return Promise.reject({ msg: "인터넷 연결이 없어요. 와이파이나 데이터를 켜 주세요." });
    return fetch(EXEC, { method: "POST", body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.relogin && me) { removeAccount(me.k); toast("다시 로그인해 주세요."); start(); throw { msg: j.msg, quiet: true }; }
        if (!j || !j.ok) throw { msg: (j && j.msg) || "잠시 후 다시 해 주세요." };
        return j;
      }, function (e) { if (e && e.msg) throw e; throw { msg: "학원 서버에 연결하지 못했어요. 잠시 후 다시 해 주세요." }; });
  }

  /* ---------- 사진·녹음 준비 ---------- */
  function shrink(file) {
    return new Promise(function (res) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res({ mime: "image/jpeg", b64: c.toDataURL("image/jpeg", 0.85).split(",")[1] });
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });
  }
  function blobB64(blob) {
    return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res({ mime: (blob.type || "audio/webm").split(";")[0], b64: String(r.result).split(",")[1] }); }; r.readAsDataURL(blob); });
  }

  /* ---------- 화면 틀 ---------- */
  var ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    lec: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="13" rx="2"/><path d="M10 9l5 2.5-5 2.5z" fill="currentColor"/></svg>',
    cert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 12l2 2 4-4"/></svg>',
    test: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M8 8h6M8 12h4"/></svg>',
    rec: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>'
  };
  var TABS = [["home", "홈"], ["lec", "강의"], ["cert", "숙제·인증"], ["test", "단어·시험"], ["rec", "내 기록"]];
  var tab = "home", H = null, stack = [];

  function header() {
    var a = accounts(), me = cur();
    document.body.className = me && me.brand ? me.brand : "";
    $("who").innerHTML = !me ? '<span class="title">' + (shared ? "학원 공용 기기 · 학생 앱" : "셀레나·코어 가정학습") + "</span>" :
      shared ? '<button class="chip on">' + esc(me.name) + '</button><button class="chip" data-out="1">다 했어요 · 로그아웃</button>' :
      a.map(function (x) { return '<button class="chip' + (x.k === me.k ? " on" : "") + '" data-k="' + esc(x.k) + '">' + esc(x.name) + "</button>"; }).join("") +
      '<button class="chip" data-add="1" aria-label="다른 학생 추가">+</button>';
    $("tabs").hidden = !me;
    $("tabs").innerHTML = TABS.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? "on" : "") + '">' + ICON[t[0]] + t[1] + "</button>"; }).join("");
  }
  $("who").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.out) { logout("로그아웃했어요. 수고했어요!"); return; }
    if (b.dataset.add) { showLogin(true); return; }
    if (b.dataset.k && b.dataset.k !== (cur() || {}).k) { set("stu_cur", b.dataset.k); H = null; tab = "home"; start(); }
  });
  $("tabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { tab = b.dataset.tab; stack = []; render(); } });
  function go(fn) { stack.push(fn); fn(); window.scrollTo(0, 0); }
  function back() { stack.pop(); var f = stack[stack.length - 1]; if (f) f(); else render(); window.scrollTo(0, 0); }
  function backBtn() { return '<button class="btn ghost small" data-back="1" style="margin-bottom:12px">‹ 뒤로</button>'; }
  view.addEventListener("click", function (e) { if (e.target.closest("[data-back]")) back(); });
  function loading(msg) { view.innerHTML = '<div class="spin"></div><p class="empty">' + esc(msg || "불러오는 중이에요") + "</p>"; }

  /* ---------- 로그인 ---------- */
  function showLogin(adding) {
    header();
    view.innerHTML =
      (adding && cur() ? backBtn() : "") +
      '<h2>' + (adding && cur() ? "다른 학생 추가하기" : "학생 로그인") + '</h2>' +
      '<div class="card stack"><div class="field"><label for="ln">이름</label><input id="ln" type="text" autocomplete="name" placeholder="예: 김민준"></div>' +
      '<div class="field"><label for="lc">접속 코드</label><input id="lc" type="text" autocapitalize="characters" autocomplete="off" placeholder="학원에서 받은 6자리 코드"></div>' +
      '<button class="btn" id="lgo">들어가기</button><p class="muted" id="lmsg" style="margin:0">접속 코드는 학부모님 리포트 코드와 같아요. 모르면 선생님께 물어보세요.</p></div>' +
      (shared ? '<p class="muted" style="margin-top:14px">학원 공용 기기예요. 공부를 다 하면 위쪽 <b>로그아웃</b>을 꼭 눌러 주세요. 10분 동안 안 쓰면 저절로 로그아웃돼요.</p>' :
      '<p class="muted" style="margin-top:14px">형제가 한 폰을 같이 쓰면, 위쪽 <b>+</b> 를 눌러 한 명씩 추가하고 이름을 눌러 바꾸면 돼요.</p>') +
      '<a class="big" style="margin-top:16px" href="' + STUDY + '" target="_blank" rel="noopener">삼성영어 가정학습 바로가기<small>셀레나 · 링고핏 · 보카핏</small></a>';
    $("lgo").onclick = function () {
      var n = $("ln").value.trim(), c = $("lc").value.trim(), b = this;
      if (!n || !c) { $("lmsg").textContent = "이름과 접속 코드를 모두 넣어 주세요."; return; }
      b.disabled = true; $("lmsg").textContent = "확인하는 중이에요…";
      api("login", { name: n, code: c }).then(function (j) {
        saveAccount({ k: j.k, name: j.name, brand: j.brand }); H = null; tab = "home"; poke(); start();
      }).catch(function (e) { b.disabled = false; $("lmsg").textContent = e.msg; });
    };
  }

  /* ---------- 시작 ---------- */
  function start() {
    header();
    if (!cur()) { showLogin(false); return; }
    loading();
    api("home").then(function (j) { H = j; var me = cur(); if (me && me.brand !== j.brand) { saveAccount(Object.assign(me, { brand: j.brand })); } header(); render(); })
      .catch(function (e) { if (e.quiet) return; view.innerHTML = '<p class="empty">' + esc(e.msg) + '</p><button class="btn" id="retry">다시 열기</button>'; $("retry").onclick = start; });
  }
  function refresh() { return api("home").then(function (j) { H = j; }).catch(function () {}); }
  function render() { header(); if (!H) { start(); return; } (SCREENS[tab] || SCREENS.home)(); }

  var KINDS = [["숙제", "오늘 숙제 사진 인증", "hw"], ["단어 테스트", "단어 테스트", "word"], ["강의", "원장쌤 강의 보기", "lec"],
    ["라이팅", "라이팅 사진 → 선생님 첨삭", "W"], ["스피킹", "스피킹 녹음", "S"], ["리딩", "리딩 소리 내어 읽기", "R"], ["리스닝", "리스닝 인증", "L"]];
  var SK = { S: ["스피킹", "var(--s)"], R: ["리딩", "var(--r)"], L: ["리스닝", "var(--l)"], W: ["라이팅", "var(--wr)"] };

  var SCREENS = {
    home: function () {
      var d = H.done || {}, n = KINDS.filter(function (k) { return d[k[0]]; }).length;
      view.innerHTML =
        '<div class="card hello"><b>' + esc(H.name) + '</b> <span class="muted">' + esc(H.grade) + " · " + esc(H.academy) + '</span>' +
        '<div class="muted">오늘 ' + n + "/" + KINDS.length + ' 완료</div><div class="bar" style="margin-top:8px"><i style="width:' + Math.round(n / KINDS.length * 100) + '%"></i></div></div>' +
        '<a class="big" style="margin-top:12px" href="' + STUDY + '" target="_blank" rel="noopener">삼성영어 가정학습 하러 가기<small>셀레나 · 링고핏 · 보카핏</small></a>' +
        "<h2>오늘 할 일</h2><div class=\"card\" style=\"padding-block:4px\">" +
        KINDS.map(function (k) { return '<button class="task" data-do="' + k[2] + '"><span class="check' + (d[k[0]] ? " on" : "") + '">' + (d[k[0]] ? "✓" : "") + '</span><span class="grow">' + k[1] + '</span><span class="pill ' + (d[k[0]] ? "ok" : "todo") + '">' + (d[k[0]] ? "완료" : "하기") + "</span></button>"; }).join("") +
        "</div><h2>단어 누적 점수</h2>" +
        '<button class="list-btn" data-do="word"><span class="grow"><span class="score"><mark>' + Number(H.wordTotal || 0).toLocaleString() + '</mark>점</span><div class="muted">맞힌 단어 1개 = 10점, 계속 쌓여요</div></span><span class="btn small">테스트</span></button>';
      view.querySelectorAll("[data-do]").forEach(function (b) { b.onclick = function () { doTask(b.dataset.do); }; });
    },
    lec: function () {
      var L = H.lectures || [];
      view.innerHTML = '<h2>원장쌤 강의</h2>' + (L.length ? '<div class="stack">' + L.map(function (l, i) {
        var id = ytId(l.url);
        return '<button class="list-btn" data-i="' + i + '">' + (id ? '<img class="thumb" alt="" src="https://i.ytimg.com/vi/' + id + '/mqdefault.jpg">' : '<span class="tile">▶</span>') +
          '<span class="grow"><b>' + esc(l.title) + '</b><div class="muted">' + esc(l.date) + (l.watched ? " · 시청 완료" : "") + "</div></span>" +
          '<span class="pill ' + (l.watched ? "ok" : "todo") + '">' + (l.watched ? "완료" : "보기") + "</span></button>";
      }).join("") + "</div>" : '<p class="empty">아직 올라온 강의가 없어요.</p>');
      view.querySelectorAll("[data-i]").forEach(function (b) { b.onclick = function () { var l = L[+b.dataset.i]; go(function () { player(l); }); }; });
    },
    cert: function () {
      var d = H.done || {}, t = H.tasks || {};
      view.innerHTML = "<h2>오늘 숙제</h2>" +
        '<button class="list-btn" data-do="hw"><span class="tile">📷</span><span class="grow"><b>' + esc(t["숙제"] ? t["숙제"].text : "숙제한 페이지 사진 올리기") + '</b><div class="muted">사진으로 인증해요</div></span><span class="pill ' + (d["숙제"] ? "ok" : "todo") + '">' + (d["숙제"] ? "완료" : "하기") + "</span></button>" +
        "<h2>4영역 인증</h2><div class=\"stack\">" + ["S", "R", "L", "W"].map(function (k) {
          var nm = SK[k][0], sub = { S: "주제에 대해 말하고 녹음", R: "지문을 소리 내어 읽고 녹음", L: "듣기 공부 후 화면 사진", W: "손으로 쓴 글 사진 → 선생님 첨삭" }[k];
          return '<button class="list-btn" data-do="' + k + '"><span class="tile" style="color:' + SK[k][1] + '">' + k + '</span><span class="grow"><b>' + nm + '</b><div class="muted">' + sub + '</div></span><span class="pill ' + (d[nm] ? "ok" : "todo") + '">' + (d[nm] ? "완료" : "하기") + "</span></button>";
        }).join("") + "</div>";
      view.querySelectorAll("[data-do]").forEach(function (b) { b.onclick = function () { doTask(b.dataset.do); }; });
    },
    test: function () {
      view.innerHTML = '<h2>단어·시험</h2><div class="stack">' +
        '<button class="list-btn" data-do="word"><span class="tile" style="background:var(--hi)">10</span><span class="grow"><b>단어 실력 테스트</b><div class="muted">누적 ' + Number(H.wordTotal || 0).toLocaleString() + '점</div></span>›</button>' +
        '<button class="list-btn" data-do="level"><span class="tile" style="background:var(--c-soft);color:var(--c)">Lv</span><span class="grow"><b>레벨업 테스트</b><div class="muted">80% 이상 맞히면 통과</div></span>›</button></div>';
      view.querySelectorAll("[data-do]").forEach(function (b) { b.onclick = function () { doTask(b.dataset.do); }; });
    },
    rec: function () {
      var D = H.days || [], max = Math.max(3, Math.max.apply(null, D.map(function (x) { return x.n; }).concat([0])));
      var bw = 30, gap = 14, Hh = 110, dow = ["일", "월", "화", "수", "목", "금", "토"];
      var bars = D.map(function (x, i) {
        var h = Math.round(x.n / max * Hh), X = 10 + i * (bw + gap), dt = new Date(x.d + "T00:00:00");
        return '<rect x="' + X + '" y="' + (Hh - h + 14) + '" width="' + bw + '" height="' + Math.max(h, 1) + '" rx="5" fill="' + (i === D.length - 1 ? "var(--c)" : "var(--c-soft)") + '"/>' +
          '<text x="' + (X + bw / 2) + '" y="' + (Hh + 32) + '" text-anchor="middle" font-size="11" fill="#5E6B82">' + (i === D.length - 1 ? "오늘" : dow[dt.getDay()]) + "</text>" +
          (x.n ? '<text x="' + (X + bw / 2) + '" y="' + (Hh - h + 9) + '" text-anchor="middle" font-size="10" fill="#5E6B82">' + x.n + "</text>" : "");
      }).join("");
      var R = H.recent || [];
      view.innerHTML = '<h2>최근 7일 인증 횟수</h2><div class="card"><svg class="chart" viewBox="0 0 320 150" role="img" aria-label="최근 7일 인증 횟수">' + bars + "</svg></div>" +
        '<h2>최근 기록</h2><div class="card" style="padding-block:4px">' + (R.length ? R.map(function (r) {
          return '<div class="log"><time>' + esc(r.at) + '</time><span class="grow"><b>' + esc(r.kind) + "</b> · " + esc(r.text) + (r.score !== "" ? " (" + esc(r.score) + (r.max ? "/" + esc(r.max) : "") + ")" : "") +
            (r.tc ? '<div class="tc">선생님: ' + esc(r.tc) + "</div>" : "") +
            (r.fb || r.mine ? '<div class="pics">' + (r.fb ? '<button class="pic fb" data-id="' + esc(r.fb) + '">선생님 첨삭 보기</button>' : "") +
              (r.mine ? '<button class="pic" data-id="' + esc(r.mine) + '">내 사진</button>' : "") + "</div>" : "") + "</span></div>";
        }).join("") : '<p class="empty">아직 기록이 없어요.</p>') + "</div>" +
        '<p class="muted" style="margin-top:12px">이 기록은 학부모님 리포트의 \'평가·사진\'에도 보여요.</p>';
      view.querySelectorAll(".pic").forEach(function (b) { b.onclick = function () { showPhoto(b.dataset.id, b.textContent); }; });
    }
  };

  function doTask(key) {
    if (key === "hw") go(function () { photoCert("숙제", H.tasks && H.tasks["숙제"] ? H.tasks["숙제"].text : "", "숙제한 페이지를 찍어 올려요"); });
    else if (key === "lec") { tab = "lec"; stack = []; render(); }
    else if (key === "word") go(wordPick);
    else if (key === "level") go(levelPick);
    else if (key === "W") go(writing);
    else if (key === "L") go(function () { photoCert("리스닝", "", "삼성영어 리스닝을 마친 화면이나 받아쓰기 공책을 찍어 올려요"); });
    else if (key === "S" || key === "R") go(function () { voiceCert(key); });
  }

  function done(kind, msg) { toast(msg || kind + " 인증 완료!"); return refresh().then(function () { stack = []; render(); }); }

  /* ---------- 사진 인증 (숙제·리스닝) ---------- */
  function photoCert(kind, taskText, hint) {
    view.innerHTML = backBtn() + "<h2>" + esc(kind) + " 인증</h2><div class=\"card stack\">" +
      (taskText ? "<div><b>오늘 " + esc(kind) + "</b><div>" + esc(taskText) + "</div></div>" : "") +
      '<label class="drop" for="pf"><b>사진 찍어 올리기</b><span>' + esc(hint) + '</span><input id="pf" type="file" accept="image/*" capture="environment"></label>' +
      '<img id="pv" class="preview" hidden alt="올릴 사진 미리보기">' +
      '<div class="field"><label for="pt">한 줄 메모 (선택)</label><input id="pt" type="text" placeholder="예: p.34~37 다 했어요"></div>' +
      '<button class="btn" id="ps" disabled>인증하기</button><p class="muted" id="pm" style="margin:0"></p></div>';
    var f = $("pf"), pv = $("pv"), ps = $("ps");
    f.onchange = function () { if (f.files[0]) { pv.src = URL.createObjectURL(f.files[0]); pv.hidden = false; ps.disabled = false; } };
    ps.onclick = function () {
      ps.disabled = true; $("pm").textContent = "올리는 중이에요…";
      shrink(f.files[0]).then(function (img) {
        if (!img) throw { msg: "사진을 읽지 못했어요. 다른 사진으로 해 주세요." };
        return api("submit", { kind: kind, text: [taskText, $("pt").value.trim()].filter(Boolean).join(" · "), file: img });
      }).then(function () { return done(kind); }).catch(function (e) { ps.disabled = false; $("pm").textContent = e.msg; });
    };
  }

  /* ---------- 녹음 인증 (스피킹·리딩) ---------- */
  function voiceCert(k) {
    var kind = SK[k][0], t = H.tasks && H.tasks[kind] ? H.tasks[kind].text : "";
    var guide = k === "S" ? (t || "오늘 배운 표현으로 30초 이상 영어로 말해 보세요.") : (t || "오늘 읽은 지문의 첫 문단을 소리 내어 읽어 보세요.");
    var canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    view.innerHTML = backBtn() + "<h2>" + kind + " 인증</h2><div class=\"card stack\"><div><b>오늘의 " + (k === "S" ? "주제" : "지문") + "</b><div>" + esc(guide) + "</div></div>" +
      (canRec ? '<button class="btn" id="rb">● 녹음 시작</button><div class="rec" id="rs" hidden><span class="recdot"></span><b id="rt">0:00</b><span class="muted">녹음 중… 다 하면 정지를 눌러요</span></div>' : "") +
      '<label class="drop" for="af"' + (canRec ? ' style="padding:12px"' : "") + '><b>' + (canRec ? "녹음 파일로 올리기" : "녹음해서 올리기") + '</b><span>휴대폰 녹음 앱 파일도 돼요</span><input id="af" type="file" accept="audio/*" capture></label>' +
      '<audio id="ap" controls hidden style="width:100%"></audio><button class="btn" id="as" disabled>인증하기</button><p class="muted" id="am" style="margin:0"></p></div>';
    var blob = null, rec = null, chunks = [], timer = null, t0 = 0;
    function ready(b) { blob = b; $("ap").src = URL.createObjectURL(b); $("ap").hidden = false; $("as").disabled = false; }
    $("af").onchange = function () { if (this.files[0]) ready(this.files[0]); };
    if (canRec) $("rb").onclick = function () {
      var b = this;
      if (rec && rec.state === "recording") { rec.stop(); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        var type = ["audio/webm", "audio/mp4", "audio/aac"].filter(function (x) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x); })[0];
        rec = type ? new MediaRecorder(s, { mimeType: type }) : new MediaRecorder(s); chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () { s.getTracks().forEach(function (x) { x.stop(); }); clearInterval(timer); $("rs").hidden = true; b.textContent = "● 다시 녹음"; ready(new Blob(chunks, { type: rec.mimeType || type || "audio/webm" })); };
        rec.start(); t0 = Date.now(); $("rs").hidden = false; b.textContent = "■ 정지";
        timer = setInterval(function () { var s2 = Math.floor((Date.now() - t0) / 1000); $("rt").textContent = Math.floor(s2 / 60) + ":" + ("0" + s2 % 60).slice(-2); if (s2 >= 180) rec.stop(); }, 500);
      }).catch(function () { $("am").textContent = "마이크를 쓸 수 없어요. 아래 '녹음 파일로 올리기'를 써 주세요."; });
    };
    $("as").onclick = function () {
      var b = this; if (!blob) return;
      if (blob.size > 15 * 1024 * 1024) { $("am").textContent = "녹음이 너무 길어요. 3분 안으로 다시 녹음해 주세요."; return; }
      b.disabled = true; $("am").textContent = "올리는 중이에요…";
      blobB64(blob).then(function (f) { return api("submit", { kind: kind, text: guide.slice(0, 120), file: f }); })
        .then(function () { return done(kind); }).catch(function (e) { b.disabled = false; $("am").textContent = e.msg; });
    };
  }

  /* ---------- 라이팅 (손글씨 사진 → 선생님 첨삭) ---------- */
  function writing() {
    var t = H.tasks && H.tasks["라이팅"] ? H.tasks["라이팅"].text : "";
    photoCert("라이팅", t, "공책에 손으로 쓴 글을 찍어요. 타이핑하지 말고, 종이 전체가 잘 보이게요");
    $("pm").textContent = "선생님이 첨삭한 사진은 '내 기록'에서 볼 수 있어요.";
  }

  /* ---------- 사진 크게 보기 ---------- */
  function showPhoto(id, title) {
    var box = document.createElement("div");
    box.className = "photo-view";
    box.innerHTML = '<div class="pv-in"><b>' + esc(title) + '</b><p class="muted">불러오는 중이에요…</p><button class="btn" type="button">닫기</button></div>';
    document.body.appendChild(box);
    function close() { box.remove(); }
    box.querySelector("button").onclick = close;
    box.onclick = function (e) { if (e.target === box) close(); };
    api("photo", { id: id }).then(function (j) {
      var img = document.createElement("img");
      img.src = "data:" + j.mime + ";base64," + j.b64; img.alt = title;
      box.querySelector("p").replaceWith(img);
    }).catch(function (e) { box.querySelector("p").textContent = e.msg || "사진을 불러오지 못했어요."; });
  }

  /* ---------- 강의 ---------- */
  function ytId(u) { var m = String(u || "").match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/); return m ? m[1] : ""; }
  var ytReady = null;
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise(function (res, rej) {
      if (window.YT && YT.Player) { res(); return; }
      window.onYouTubeIframeAPIReady = res;
      var s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = rej; document.head.appendChild(s);
      setTimeout(rej, 10000);
    });
    return ytReady;
  }
  function player(l) {
    var id = ytId(l.url), sent = l.watched;
    view.innerHTML = backBtn() + '<div class="player"><div id="yt"></div></div><h2>' + esc(l.title) + "</h2>" +
      (l.desc ? "<p>" + esc(l.desc) + "</p>" : "") + '<button class="btn" id="lw"' + (sent ? " disabled" : "") + ">" + (sent ? "시청 완료" : "끝까지 보면 자동으로 기록돼요") + "</button>" +
      '<p class="muted" id="lm"></p>';
    function mark() {
      if (sent) return; sent = true; $("lw").disabled = true; $("lw").textContent = "기록하는 중…";
      api("submit", { kind: "강의", text: l.title }).then(function () { $("lw").textContent = "시청 완료"; toast("강의 완강!"); refresh(); })
        .catch(function (e) { sent = false; $("lw").disabled = false; $("lw").textContent = "다 봤어요 (기록하기)"; $("lm").textContent = e.msg; });
    }
    if (!id) { $("yt").outerHTML = '<a class="big" href="' + esc(l.url) + '" target="_blank" rel="noopener" style="position:absolute;inset:0;display:grid;place-items:center">강의 열기</a>'; $("lw").textContent = "다 봤어요 (기록하기)"; $("lw").onclick = mark; return; }
    $("lw").onclick = function () { if (!sent) $("lm").textContent = "영상을 끝까지 보면 자동으로 기록돼요."; };
    loadYT().then(function () {
      var p = new YT.Player("yt", { videoId: id, playerVars: { playsinline: 1, rel: 0 }, events: {
        onStateChange: function (e) { if (e.data === 0) mark(); }
      } });
      var iv = setInterval(function () {
        if (!document.body.contains(document.getElementById("lw"))) { clearInterval(iv); return; }
        try { var d = p.getDuration(), t = p.getCurrentTime(); if (d > 0 && t / d > 0.95) { clearInterval(iv); mark(); } } catch (e) {}
      }, 3000);
    }).catch(function () {
      $("yt").outerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="강의 영상"></iframe>';
      $("lw").textContent = "다 봤어요 (기록하기)"; $("lw").onclick = mark;
    });
  }

  /* ---------- 단어 테스트 ---------- */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var WS = null;
  function wordPick() {
    loading("단어장을 불러오는 중이에요");
    api("words").then(function (j) {
      WS = j.sets || [];
      if (stack[stack.length - 1] !== wordPick) return;
      var books = [], by = {};
      WS.forEach(function (s, i) { var b = String(s.day).split(" · ")[0]; if (!by[b]) { by[b] = []; books.push(b); } by[b].push(i); });
      if (books.length > 1 || WS.length > 30) {
        view.innerHTML = backBtn() + '<h2>단어 테스트</h2><p class="muted">공부하는 단어책을 골라요.</p><div class="stack">' + books.map(function (b, i) {
          return '<button class="list-btn" data-b="' + i + '"><span class="tile" style="background:var(--hi)">' + by[b].length + '</span><span class="grow"><b>' + esc(b) + '</b><small class="muted" style="display:block">' + by[b].length + "개 묶음</small></span>›</button>";
        }).join("") + "</div>";
        view.querySelectorAll("[data-b]").forEach(function (el) { el.onclick = function () { var b = books[+el.dataset.b]; go(function () { wordSets(b, by[b]); }); }; });
      } else wordSets("", WS.map(function (_, i) { return i; }));
    }).catch(function (e) { view.innerHTML = backBtn() + '<p class="empty">' + esc(e.msg) + "</p>"; });
  }
  function wordSets(book, idx) {
    var S = WS || [];
    view.innerHTML = backBtn() + "<h2>" + esc(book || "단어 테스트") + "</h2>" + (idx.length ? '<p class="muted">공부한 Day를 골라요. 10문제가 나와요.</p><div class="stack">' + idx.map(function (i) {
      var s = S[i], name = book ? String(s.day).slice(book.length + 3) : s.day;
      return '<button class="list-btn" data-i="' + i + '"><span class="tile" style="background:var(--hi)">' + s.words.length + '</span><span class="grow"><b>' + esc(name) + "</b></span>›</button>";
    }).join("") + "</div>" : '<p class="empty">아직 단어장이 없어요. 선생님이 올리면 여기에 보여요.</p>');
    view.querySelectorAll("[data-i]").forEach(function (b) { b.onclick = function () { var s = S[+b.dataset.i]; go(function () { wordTest(s); }); }; });
  }
  function wordTest(s) {
    var all = s.words, pool = all.length >= 4 ? all : all.concat([["", "모르겠어요"]]);
    var qs = shuffle(all).slice(0, 10).map(function (w) {
      var o = shuffle([w[1]].concat(shuffle(pool.filter(function (x) { return x[1] !== w[1]; })).slice(0, 3).map(function (x) { return x[1]; })));
      return { q: w[0], o: o, a: o.indexOf(w[1]) };
    });
    quiz(qs, true, function (sc) {
      return api("submit", { kind: "단어 테스트", text: s.day + " " + sc + "/" + qs.length, score: sc, max: qs.length }).then(function () { toast("단어 점수 +" + sc * 10 + "점"); });
    });
  }
  function levelPick() {
    loading("레벨업 시험을 불러오는 중이에요");
    api("level").then(function (j) {
      var S = j.sets || [];
      if (stack[stack.length - 1] !== levelPick) return;
      view.innerHTML = backBtn() + "<h2>레벨업 테스트</h2>" + (S.length ? '<div class="stack">' + S.map(function (s, i) {
        return '<button class="list-btn" data-i="' + i + '"><span class="tile" style="background:var(--c-soft);color:var(--c)">Lv</span><span class="grow"><b>' + esc(s.name) + '</b><div class="muted">' + s.qs.length + "문제</div></span>›</button>";
      }).join("") + "</div>" : '<p class="empty">지금 볼 수 있는 레벨업 시험이 없어요.</p>');
      view.querySelectorAll("[data-i]").forEach(function (b) { b.onclick = function () { var s = S[+b.dataset.i]; go(function () { levelTest(s); }); }; });
    }).catch(function (e) { view.innerHTML = backBtn() + '<p class="empty">' + esc(e.msg) + "</p>"; });
  }
  function levelTest(s) {
    var qs = s.qs.map(function (q) { var idx = shuffle([0, 1, 2, 3]); return { q: q.q, o: idx.map(function (i) { return q.o[i]; }), a: idx.indexOf(q.a) }; });
    qs = shuffle(qs);
    quiz(qs, false, function (sc) {
      var pass = sc / qs.length >= 0.8;
      return api("submit", { kind: "레벨업 테스트", text: s.name + (pass ? " 통과" : " 다시 도전"), score: sc, max: qs.length }).then(function () { toast(pass ? "통과! 선생님이 확인해요" : "다음에 다시 도전해요"); });
    });
  }
  function quiz(qs, isWord, onFinish) {
    var i = 0, sc = 0;
    function step() {
      if (i >= qs.length) {
        view.innerHTML = '<div class="card" style="text-align:center"><div class="muted">결과</div><div class="score" style="font-size:46px;margin:8px 0"><mark>' + sc + "</mark> / " + qs.length + '</div><p class="muted" id="qm">저장하는 중이에요…</p><button class="btn" id="qd" disabled>확인</button></div>';
        onFinish(sc).then(function () { $("qm").textContent = "기록에 저장됐어요."; }, function (e) { $("qm").textContent = e.msg + " (점수가 저장되지 않았어요)"; })
          .then(function () { $("qd").disabled = false; $("qd").onclick = function () { refresh().then(function () { stack = []; render(); }); }; });
        return;
      }
      var q = qs[i];
      view.innerHTML = '<div class="muted">' + (i + 1) + " / " + qs.length + '</div><div class="bar" style="margin:6px 0 14px"><i style="width:' + i / qs.length * 100 + '%"></i></div><div class="card">' +
        (isWord ? '<div class="q">' + esc(q.q) + '</div><div class="muted" style="text-align:center;margin-bottom:12px">뜻을 고르세요</div>' : '<div class="qs">' + esc(q.q) + "</div>") +
        '<div class="opts">' + q.o.map(function (o, j) { return '<button class="opt" data-j="' + j + '">' + esc(o) + "</button>"; }).join("") + "</div></div>";
      view.querySelectorAll(".opt").forEach(function (b) {
        b.onclick = function () {
          var j = +b.dataset.j; view.querySelectorAll(".opt").forEach(function (x) { x.disabled = true; });
          if (j === q.a) { sc++; b.classList.add("right"); } else { b.classList.add("wrong"); var r = view.querySelector('.opt[data-j="' + q.a + '"]'); if (r) r.classList.add("right"); }
          setTimeout(function () { i++; step(); }, 700);
        };
      });
    }
    step();
  }

  /* ---------- 메뉴·설치 안내 ---------- */
  function sheet(html) { $("sheetBody").innerHTML = html + '<button class="btn ghost" id="sx">닫기</button>'; $("sheet").hidden = false; $("sx").onclick = function () { $("sheet").hidden = true; }; }
  $("sheet").onclick = function (e) { if (e.target === this) this.hidden = true; };
  $("menuBtn").onclick = function () {
    var me = cur();
    sheet("<h3>메뉴</h3>" +
      '<a class="btn" href="' + STUDY + '" target="_blank" rel="noopener">삼성영어 가정학습 하러 가기</a>' +
      '<button class="btn ghost" id="m1">다른 학생 추가하기</button>' +
      (me ? '<button class="btn ghost" id="m2">' + esc(me.name) + " 로그아웃 (이 폰에서 지우기)</button>" : "") +
      '<button class="btn ghost" id="m3">홈 화면에 설치하는 방법</button><button class="btn ghost" id="m4">새로고침</button>');
    $("m1").onclick = function () { $("sheet").hidden = true; showLogin(true); };
    if (me) $("m2").onclick = function () { removeAccount(me.k); $("sheet").hidden = true; H = null; start(); };
    $("m3").onclick = function () { installGuide(true); };
    $("m4").onclick = function () { location.reload(); };
  };
  function installGuide(force) {
    if (standalone && !force) return;
    var h;
    if (standalone) h = "<h3>이미 앱으로 열려 있어요</h3><p>다음부터 홈 화면의 <b>셀레나·코어 가정학습</b> 아이콘을 누르면 돼요.</p>";
    else if (inApp) h = "<h3>앱으로 설치하려면</h3><ol><li>카톡·밴드 안에서는 설치가 안 돼요.</li><li>오른쪽 위(또는 아래) <b>⋮</b> 또는 <b>⋯</b> → <b>" + (isIOS ? "Safari로 열기" : "다른 브라우저로 열기") + "</b></li><li>새로 열린 화면에서 다시 이 안내를 따라 해요.</li></ol>";
    else if (deferred) h = '<h3>휴대폰에 앱으로 설치</h3><p>설치하면 아이콘 한 번으로 바로 열려요.</p><button class="btn" id="di">설치하기</button>';
    else if (isIOS) h = "<h3>아이폰 홈 화면에 추가</h3><ol><li>사파리 아래쪽 <b>공유 버튼(네모에 위 화살표)</b></li><li><b>홈 화면에 추가</b></li><li>오른쪽 위 <b>추가</b>를 누르면 끝!</li></ol>";
    else h = "<h3>홈 화면에 추가</h3><ol><li>크롬 오른쪽 위 <b>⋮</b></li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b></li><li><b>설치</b>를 누르면 바탕화면에 아이콘이 생겨요!</li></ol>";
    sheet(h);
    var di = $("di"); if (di) di.onclick = function () { deferred.prompt(); deferred.userChoice.then(function () { deferred = null; $("sheet").hidden = true; }); };
  }
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; });
  if (!standalone && get("stu_install_skip", 0) < Date.now()) setTimeout(function () { if ($("sheet").hidden) { installGuide(false); set("stu_install_skip", Date.now() + 3 * 864e5); } }, 2500);

  start();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(function () {});
})();

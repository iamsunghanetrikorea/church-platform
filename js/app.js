/* 늘사랑 배움 센터: 화면과 동작 (체험판, 이 기기의 저장소만 사용) */
(function () {
  "use strict";
  var C = window.CONFIG, app = document.getElementById("app");
  var B = window.Backend, REMOTE = B.enabled, busy = false, ready = false, flash = "", flashAt = 0;

  /* ---------- 저장소 ---------- */
  var db;
  function blank() { return { users: [], programs: [], resources: [], requests: [], courses: [], enrollments: [], progress: [], favorites: [], recent: [], notices: [], logs: [], courseCounts: {}, session: { userId: null }, prefs: { size: 1, contrast: false } }; }
  function load() {
    if (REMOTE) { db = blank(); try { db.prefs = JSON.parse(localStorage.getItem(C.storageKey + ".prefs")) || db.prefs; } catch (e) {} return; }
    try { db = JSON.parse(localStorage.getItem(C.storageKey)); } catch (e) { db = null; }
    if (!db || !db.users) db = JSON.parse(JSON.stringify(window.SEED));
  }
  function save() {
    try { if (REMOTE) localStorage.setItem(C.storageKey + ".prefs", JSON.stringify(db.prefs)); else localStorage.setItem(C.storageKey, JSON.stringify(db)); }
    catch (e) { toast("저장하지 못했습니다. 기기 저장 공간을 확인한 뒤 다시 눌러 주세요."); }
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function log(action, target) { if (REMOTE) return; db.logs.unshift({ id: uid("l"), actorId: me() ? me().id : null, action: action, target: target, at: today() }); db.logs = db.logs.slice(0, 200); }

  /* ---------- 도우미 ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtDate(s) { if (!s) return ""; var p = s.split("-"); return +p[0] + "년 " + +p[1] + "월 " + +p[2] + "일"; }
  function me() { return db.users.find(function (u) { return u.id === db.session.userId; }) || null; }
  function isAdmin(u) { return !!u && u.role === "admin"; }
  function isStaff(u) { return !!u && (u.role === "admin" || u.role === "leader"); }
  function userName(id) { var u = db.users.find(function (x) { return x.id === id; }); return u ? u.name : "알 수 없음"; }
  function byId(list, id) { return db[list].find(function (x) { return x.id === id; }); }
  function isMember(u) { return !!u && u.status === "active"; }
  var ROLE = { member: "일반 성도", leader: "교육 담당자", admin: "관리자" };
  var STATUS = { pending: "승인 대기", active: "이용 중", inactive: "이용 중지" };
  /* 서버에서 새로 읽어 오기, 서버에 요청 보내기 */
  function refresh() { return B.loadAll().then(function (d) { d.prefs = db.prefs; db = d; }); }
  function remote(make, msg, then) {
    if (busy) return;
    busy = true; app.setAttribute("aria-busy", "true");
    var res;
    Promise.resolve().then(make).then(function (r) { res = r; return refresh(); }).then(function () {
      if (then) then(res);
      render(); toast(typeof msg === "function" ? msg(res) : msg);
    }).catch(function (e) {
      console.error(e);
      var text = B.friendly(e);
      if (/이미 처리된|이미 신청|정원이 차서/.test(text)) return refresh().then(render, render).then(function () { toast(text); });
      if (document.getElementById("formErr")) showErrors([text]); else toast(text);
    }).then(function () { busy = false; app.removeAttribute("aria-busy"); });
  }
  var ICONS = {
    book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M9 8h6"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/>',
    folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
    calendar: '<path d="M4 6h16v14H4z"/><path d="M4 10h16M8 3v5M16 3v5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    person: '<path d="M12 12a4 4 0 100-8 4 4 0 000 8z"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9a4 4 0 010 6"/>',
    mic: '<path d="M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3z"/><path d="M6 11a6 6 0 0012 0M12 17v4"/>',
    star: '<path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.3l-5.6 3 1.2-6.3L3 9.6l6.3-.8z"/>',
    people: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5M15 14.6c3.2-.4 7 1 7 4.4"/>',
    openbook: '<path d="M3 5h7a2 2 0 012 2v13a2 2 0 00-2-2H3z"/><path d="M21 5h-7a2 2 0 00-2 2v13a2 2 0 012-2h7z"/>',
    sprout: '<path d="M12 21v-9"/><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6z"/><path d="M12 15c0-3 2.5-5 6-5 0 3-2.5 5-6 5z"/>',
    school: '<path d="M3 10l9-5 9 5-9 5z"/><path d="M7 12.5V17c2.5 2 7.5 2 10 0v-4.5"/>'
  };
  function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || "") + "</svg>"; }
  function tag(s) {
    var k = /^(승인|공개|완료)$/.test(s) ? "ok" : /^(반려|취소|수정요청|비공개)$/.test(s) ? "no" : "wait";
    return '<span class="tag tag-' + k + '">' + esc(s) + "</span>";
  }
  function href(path, params) {
    var q = new URLSearchParams();
    Object.keys(params || {}).forEach(function (k) { if (params[k]) q.set(k, params[k]); });
    var s = q.toString();
    return "#/" + path + (s ? "?" + s : "");
  }
  function empty(msg, btnHref, btnText) {
    return '<div class="empty"><p>' + esc(msg) + "</p>" + (btnHref ? '<div class="actions"><a class="btn" href="' + btnHref + '">' + esc(btnText) + "</a></div>" : "") + "</div>";
  }
  function setFlash(t) { flash = t; flashAt = Date.now(); }
  function needLogin(what) {
    return '<h1 tabindex="-1">' + esc(what) + '</h1><div class="notice-box"><p>이 화면은 로그인한 뒤에 볼 수 있습니다.</p></div><div class="actions"><a class="btn btn-primary" href="#/">처음 화면에서 로그인하기</a></div>';
  }

  /* ---------- 권한 ---------- */
  function canSee(r, u) {
    if (r.status !== "공개") return !!u && (r.ownerId === u.id || isStaff(u));
    if (r.visibility === "전체 공개") return true;
    if (r.visibility === "교사 전용") return isStaff(u);
    if (r.visibility === "관리자 전용") return isAdmin(u);
    return isMember(u);
  }
  function reqOf(r, u) {
    if (!u) return null;
    return db.requests.filter(function (q) { return q.resourceId === r.id && q.userId === u.id && q.status !== "취소"; }).pop() || null;
  }
  function canOpen(r, u) {
    if (!canSee(r, u)) return false;
    if (r.access !== "approval") return true;
    if (!u) return false;
    var q = reqOf(r, u);
    if (REMOTE && !isMember(u)) return false;
    return isStaff(u) || r.ownerId === u.id || (!!q && q.status === "승인");
  }
  function visible() { var u = me(); return db.resources.filter(function (r) { return r.status === "공개" && canSee(r, u); }); }
  function approvedCount(c) { if (REMOTE) return db.courseCounts[c.id] || 0; return db.enrollments.filter(function (e) { return e.courseId === c.id && e.status === "승인"; }).length; }
  function myEnroll(c, u) {
    if (!u) return null;
    return db.enrollments.filter(function (e) { return e.courseId === c.id && e.userId === u.id; }).pop() || null;
  }
  function active(e) { return !!e && /^(신청|승인|대기)$/.test(e.status); }

  /* ---------- 공통 조각 ---------- */
  function resRow(r) {
    var u = me(), q = reqOf(r, u), side = "";
    if (r.status !== "공개") side = tag(r.status);
    else if (q) side = tag(q.status === "신청" ? "승인 기다리는 중" : q.status);
    else if (r.access === "approval" && !canOpen(r, u)) side = '<span class="tag">신청 후 열람</span>';
    return '<li><a class="row" href="#/resource/' + r.id + '"><span class="row-title">' + esc(r.title) + '</span><span class="row-meta">' + esc(r.type) + ", " + esc(r.category) + "</span>" + side + "</a></li>";
  }
  function resList(items, emptyMsg) {
    return items.length ? '<ul class="plain rows">' + items.map(resRow).join("") + "</ul>" : empty(emptyMsg || "아직 올라온 자료가 없습니다.");
  }
  function searchForm(base, q, label, keep) {
    var voice = (window.SpeechRecognition || window.webkitSpeechRecognition) ? '<button type="button" class="btn" data-action="voice" aria-label="말로 검색하기">' + icon("mic") + "</button>" : "";
    var hidden = Object.keys(keep || {}).map(function (k) { return keep[k] ? '<input type="hidden" name="' + k + '" value="' + esc(keep[k]) + '">' : ""; }).join("");
    return '<form class="search" role="search" data-form="search" data-base="' + base + '">' + hidden +
      '<label class="visually-hidden" for="q">' + esc(label) + '</label><input id="q" name="q" type="search" value="' + esc(q || "") + '" placeholder="' + esc(label) + '" autocomplete="off">' + voice +
      '<button class="btn btn-primary">' + icon("search") + "<span>찾기</span></button></form>";
  }
  function match(r, q) {
    if (!q) return true;
    q = q.trim().toLowerCase();
    return [r.title, r.desc, r.category, r.type, r.author, r.verses].join(" ").toLowerCase().indexOf(q) >= 0;
  }
  function chips(base, key, options, cur, keep) {
    var all = [""].concat(options);
    return '<nav class="chips" aria-label="분류 고르기">' + all.map(function (o) {
      var p = Object.assign({}, keep); p[key] = o;
      return '<a class="chip" href="' + href(base, p) + '"' + (o === (cur || "") ? ' aria-current="true"' : "") + ">" + esc(o || "전체") + "</a>";
    }).join("") + "</nav>";
  }
  function listView(o, p) {
    var cur = p.get(o.key) || "", q = p.get("q") || "";
    var items = visible().filter(o.pick).filter(function (r) { return (!cur || r[o.field] === cur) && match(r, q); }).reverse();
    var keepQ = {}; keepQ.q = q; var keepC = {}; keepC[o.key] = cur;
    return '<h1 tabindex="-1">' + o.title + "</h1><p>" + o.intro + "</p>" + searchForm(o.base, q, o.title + " 안에서 찾기", keepC) +
      (o.options ? chips(o.base, o.key, o.options, cur, keepQ) : "") +
      (items.length ? resList(items) : empty(q || cur ? "찾으시는 자료가 없습니다. 다른 낱말로 찾아보시거나 전체 보기를 눌러 주세요." : "아직 올라온 자료가 없습니다.", q || cur ? href(o.base) : "", "전체 보기"));
  }

  /* ---------- 화면 ---------- */
  var V = {};

  V.home = function () {
    var u = me();
    var menu = [["study", "book", "성경공부"], ["videos", "play", "동영상"], ["library", "folder", "자료실"], ["courses", "calendar", "교육 신청"], ["upload", "upload", "자료 등록"], ["my", "person", "나의 학습"]];
    var news = visible().slice(-3).reverse();
    return (u ? '<div class="who"><p class="hello">' + esc(u.name) + ' 님, 반갑습니다.</p><button class="btn" data-action="logout">로그아웃</button></div>' : "") +
      '<h1 tabindex="-1">오신 것을 환영합니다</h1>' +
      (u ? flashBox() : '<section class="panel" aria-labelledby="loginTitle"><h2 id="loginTitle">로그인</h2>' + flashBox() + signinBox("") +
        (REMOTE ? '<p class="panel-foot">처음 오셨으면 <a href="#/login">회원 가입</a>을 눌러 주세요. 아이디나 비밀번호가 기억나지 않으면 교회 사무실에 문의해 주세요.</p>' : "") + "</section>") +
      (isStaff(u) ? '<div class="actions"><a class="btn" href="#/admin">관리자 화면 열기</a></div>' : "") +
      searchForm("search", "", "교재나 영상 이름을 적어 주세요") +
      (u && !isMember(u) ? '<div class="notice-box"><p>' + (u.status === "inactive" ? "이용이 중지된 계정입니다. 교회 사무실에 문의해 주세요." : "가입 확인을 기다리는 중입니다. 교회에서 승인하면 교회 회원 자료를 보고 신청하실 수 있습니다.") + "</p></div>" : "") +
      "<h2>추천 성경공부</h2>" +
      '<div class="programs">' + db.programs.map(function (p) {
        return '<a class="program" href="#/program/' + p.id + '">' + icon(p.icon) + "<strong>" + esc(p.name) + "</strong><span>" + esc(p.desc) + "</span></a>";
      }).join("") + "</div>" +
      "<h2>메뉴</h2>" +
      '<div class="tiles">' + menu.map(function (m) { return '<a class="tile" href="#/' + m[0] + '">' + icon(m[1]) + "<span>" + m[2] + "</span></a>"; }).join("") + "</div>" +
      "<h2>공지</h2>" +
      (db.notices.length ? db.notices.slice(0, 3).map(function (n) {
        return '<div class="block"><h3>' + esc(n.title) + '</h3><p class="small muted">' + fmtDate(n.publishedAt) + "</p><p>" + esc(n.body) + "</p></div>";
      }).join("") : empty("새 공지가 없습니다.")) +
      "<h2>새로 올라온 자료</h2>" + resList(news);
  };

  V.search = function (a, p) {
    var q = p.get("q") || "";
    var items = q ? visible().filter(function (r) { return match(r, q); }) : [];
    return '<h1 tabindex="-1">찾기</h1>' + searchForm("search", q, "교재나 영상 이름을 적어 주세요") +
      (q ? "<p>" + esc("‘" + q + "’") + " 찾은 결과는 " + items.length + "건입니다.</p>" + (items.length ? resList(items) : empty("찾으시는 자료가 없습니다. 낱말을 짧게 줄여서 다시 찾아보세요.", "#/study", "성경공부 전체 보기")) : "<p>찾고 싶은 낱말을 적고 찾기를 눌러 주세요.</p>");
  };

  V.study = function (a, p) {
    return listView({ title: "성경공부", base: "study", intro: "분류를 고르거나 이름으로 찾아보세요.", key: "cat", field: "category", options: window.CATEGORIES, pick: function (r) { return r.type === "교재"; } }, p);
  };
  V.videos = function (a, p) {
    return listView({ title: "동영상", base: "videos", intro: "보고 싶은 강의를 눌러 주세요.", key: "cat", field: "category", options: window.CATEGORIES, pick: function (r) { return r.type === "강의 영상"; } }, p);
  };
  V.library = function (a, p) {
    return listView({ title: "자료실", base: "library", intro: "교재, 양식, 참고 자료가 모여 있습니다.", key: "type", field: "type", options: window.TYPES, pick: function () { return true; } }, p);
  };

  V.program = function (a) {
    var p = byId("programs", a[0]); if (!p) return V.notfound();
    var rs = visible().filter(function (r) { return r.programId === p.id; });
    function part(t) { return rs.filter(function (r) { return t === "기타" ? r.type !== "교재" && r.type !== "강의 영상" : r.type === t; }); }
    var cs = db.courses.filter(function (c) { return c.programId === p.id; });
    return '<h1 tabindex="-1">' + esc(p.name) + "</h1><p>" + esc(p.desc) + "</p>" +
      '<div class="actions"><a class="btn btn-primary" href="' + href("courses", { program: p.id }) + '">교육 신청하러 가기</a><a class="btn" href="' + href("upload", { program: p.id }) + '">이 과정에 자료 올리기</a></div>' +
      "<h2>교육 교재</h2>" + resList(part("교재"), "아직 올라온 교재가 없습니다.") +
      "<h2>교육 동영상</h2>" + resList(part("강의 영상"), "아직 올라온 영상이 없습니다.") +
      "<h2>관련 자료</h2>" + resList(part("기타"), "아직 올라온 자료가 없습니다.") +
      "<h2>교육 일정</h2>" + (cs.length ? cs.map(courseBlock).join("") : empty("정해진 교육 일정이 없습니다."));
  };

  function videoId(url) {
    try {
      var u = new URL(url), id = "";
      if (/(^|\.)youtube\.com$/.test(u.hostname)) id = u.searchParams.get("v") || (u.pathname.match(/^\/(embed|shorts)\/([\w-]{11})/) || [])[2] || "";
      else if (u.hostname === "youtu.be") id = u.pathname.slice(1);
      return /^[\w-]{11}$/.test(id) ? id : "";
    } catch (e) { return ""; }
  }
  function safeUrl(url) { try { var u = new URL(url); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch (e) { return ""; } }

  V.resource = function (a) {
    var r = byId("resources", a[0]), u = me();
    if (!r) return V.notfound();
    if (!canSee(r, u)) return u ? '<h1 tabindex="-1">볼 수 없는 자료입니다</h1><div class="notice-box err"><p>이 자료는 볼 수 있는 분이 정해져 있습니다. 필요하시면 교육 담당자에게 문의해 주세요.</p></div><div class="actions"><a class="btn" href="#/">처음 화면으로</a></div>' : needLogin(r.visibility === "전체 공개" ? "자료" : "교회 회원 자료");
    var q = reqOf(r, u), open = canOpen(r, u), h = "";
    if (u && r.status === "공개") { db.recent = db.recent.filter(function (x) { return !(x.userId === u.id && x.resourceId === r.id); }); db.recent.push({ userId: u.id, resourceId: r.id, at: today() }); if (REMOTE) B.viewed(r.id).catch(function () {}); else save(); }
    var fav = u && db.favorites.some(function (f) { return f.userId === u.id && f.resourceId === r.id; });
    var done = u && db.progress.some(function (f) { return f.userId === u.id && f.resourceId === r.id; });
    var prog = r.programId ? byId("programs", r.programId) : null;
    h += '<h1 tabindex="-1">' + esc(r.title) + "</h1>" + (r.status !== "공개" ? "<p>" + tag(r.status) + "</p>" : "") + "<p>" + esc(r.desc) + "</p>";
    h += '<dl class="facts"><dt>종류</dt><dd>' + esc(r.type) + ", " + esc(r.category) + "</dd>" +
      (prog ? "<dt>과정</dt><dd>" + esc(prog.name) + "</dd>" : "") +
      (r.author ? "<dt>지은이</dt><dd>" + esc(r.author) + "</dd>" : "") +
      (r.target ? "<dt>대상</dt><dd>" + esc(r.target) + "</dd>" : "") +
      (r.verses ? "<dt>관련 구절</dt><dd>" + esc(r.verses) + "</dd>" : "") +
      "<dt>저작권</dt><dd>" + esc(r.rights) + "</dd><dt>공개 범위</dt><dd>" + esc(r.visibility) + "</dd></dl>";

    if (!open) {
      if (!u) h += '<div class="notice-box"><p>이 교재는 신청한 뒤에 볼 수 있습니다. 먼저 로그인해 주세요.</p></div><div class="actions"><a class="btn btn-primary" href="#/">처음 화면에서 로그인하기</a></div>';
      else if (q && q.status === "신청") h += '<div class="notice-box"><p>신청하셨습니다. 담당자가 승인하면 이 화면에서 바로 보실 수 있습니다.</p></div><div class="actions"><button class="btn" data-action="req-cancel" data-id="' + q.id + '">신청 취소하기</button></div>';
      else {
        if (q && q.status === "반려") h += '<div class="notice-box err"><p>신청이 반려되었습니다. 사유: ' + esc(q.reason || "적힌 사유가 없습니다.") + "</p></div>";
        h += '<div class="notice-box"><p>이 교재는 신청한 뒤 담당자 승인을 받으면 볼 수 있습니다.</p></div><div class="actions"><button class="btn btn-primary" data-action="req-apply" data-id="' + r.id + '">교재 신청하기</button></div>';
      }
    } else {
      h += "<h2>" + (r.type === "강의 영상" ? "영상 보기" : "자료 보기") + "</h2>";
      var url = safeUrl(r.externalUrl), vid = url ? videoId(url) : "";
      if (vid) h += '<iframe class="video" src="https://www.youtube-nocookie.com/embed/' + vid + '" title="' + esc(r.title) + '" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
      if (url) h += '<div class="actions"><a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + (vid ? "유튜브에서 크게 보기" : "자료 열기 (새 창)") + "</a></div>";
      if (r.fileName && REMOTE && r.storageKey) h += "<p>첨부 파일: " + esc(r.fileName) + '</p><div class="actions"><button class="btn btn-primary" data-action="file-open" data-id="' + r.id + '">첨부 파일 열기</button></div>';
      else if (r.fileName) h += '<div class="notice-box"><p>첨부 파일: ' + esc(r.fileName) + ". 체험판에서는 파일이 서버에 올라가지 않아 열어 볼 수 없습니다.</p></div>";
      if (r.body && r.body.length) h += '<div class="reader" id="reader">' + r.body.map(function (s) { return "<h3>" + esc(s[0]) + "</h3><p>" + esc(s[1]) + "</p>"; }).join("") + "</div>";
      if (!url && !r.fileName && !(r.body && r.body.length)) h += '<div class="notice-box"><p>' + (r.type === "강의 영상" ? "영상 주소가 아직 등록되지 않았습니다. 담당자가 올리는 대로 이곳에서 보실 수 있습니다." : "내용이 아직 등록되지 않았습니다.") + "</p></div>";
      h += '<div class="actions">';
      if (r.body && r.body.length && window.speechSynthesis) h += '<button class="btn" data-action="speak" data-target="reader">' + icon("sound") + "<span>소리로 듣기</span></button>";
      if (u && r.status === "공개") h += '<button class="btn' + (done ? "" : " btn-primary") + '" data-action="done" data-id="' + r.id + '" aria-pressed="' + !!done + '">' + icon("check") + "<span>" + (done ? "다 봤어요 (표시됨)" : "다 봤어요") + "</span></button>";
      h += "</div>";
    }
    if (u && r.status === "공개") h += '<div class="actions"><button class="btn" data-action="fav" data-id="' + r.id + '" aria-pressed="' + !!fav + '">' + icon("star") + "<span>" + (fav ? "즐겨찾기에 담김" : "즐겨찾기에 담기") + "</span></button></div>";
    if (u && r.status !== "공개" && (r.ownerId === u.id || isStaff(u))) {
      if (r.note) h += '<div class="notice-box err"><p>담당자 요청: ' + esc(r.note) + "</p></div>";
      h += '<div class="actions"><a class="btn" href="' + href("upload", { id: r.id }) + '">고쳐 쓰기</a></div>';
    }
    var rel = visible().filter(function (x) { return x.id !== r.id && ((r.related || []).indexOf(x.id) >= 0 || (x.related || []).indexOf(r.id) >= 0 || (r.programId && x.programId === r.programId)); }).slice(0, 4);
    if (rel.length) h += "<h2>함께 보면 좋은 자료</h2>" + resList(rel);
    return h;
  };

  function courseBlock(c) {
    var u = me(), e = myEnroll(c, u), n = approvedCount(c), closed = today() > c.deadline, full = n >= c.capacity, h = "";
    h += '<div class="block"><h3>' + esc(c.title) + "</h3><p>" + esc(c.desc) + "</p>" +
      '<dl class="facts"><dt>교육 기간</dt><dd>' + fmtDate(c.startAt) + "부터 " + fmtDate(c.endAt) + "까지</dd><dt>장소</dt><dd>" + esc(c.place) + "</dd><dt>담당</dt><dd>" + esc(c.managerName || userName(c.managerId)) + "</dd>" +
      '<dt>정원</dt><dd class="num">' + c.capacity + "명 가운데 " + n + "명 확정</dd><dt>신청 마감</dt><dd>" + fmtDate(c.deadline) + "</dd></dl>";
    if (active(e)) {
      var msg = e.status === "승인" ? "신청이 승인되었습니다. 교육 날짜에 뵙겠습니다." : e.status === "대기" ? "정원이 차서 대기 중입니다. 자리가 나면 순서대로 안내합니다." : "신청하셨습니다. 담당자 승인을 기다리는 중입니다.";
      h += '<div class="notice-box ' + (e.status === "승인" ? "ok" : "") + '"><p>' + msg + '</p></div><div class="actions"><button class="btn" data-action="enroll-cancel" data-id="' + e.id + '">신청 취소하기</button></div>';
    } else {
      if (e && e.status === "반려") h += '<div class="notice-box err"><p>지난 신청이 반려되었습니다. 사유: ' + esc(e.reason || "적힌 사유가 없습니다.") + "</p></div>";
      if (e && e.status === "완료") h += '<div class="notice-box ok"><p>이 교육을 마치셨습니다.</p></div>';
      else if (closed) h += '<div class="notice-box"><p>신청 기간이 지났습니다.</p></div>';
      else h += '<div class="actions"><button class="btn btn-primary" data-action="enroll-apply" data-id="' + c.id + '">' + (full ? "대기 신청하기" : "신청하기") + "</button></div>" + (full ? '<p class="small muted">정원이 찼습니다. 대기 신청을 하시면 자리가 날 때 순서대로 안내합니다.</p>' : "");
    }
    return h + "</div>";
  }

  V.courses = function (a, p) {
    var cur = p.get("program") || "";
    var cs = db.courses.filter(function (c) { return !cur || c.programId === cur; });
    return '<h1 tabindex="-1">교육 신청</h1><p>과정을 고르고 신청하기를 누르면 됩니다. 신청한 내용은 나의 학습에서 다시 볼 수 있습니다.</p>' +
      '<nav class="chips" aria-label="과정 고르기"><a class="chip" href="#/courses"' + (cur ? "" : ' aria-current="true"') + ">전체</a>" +
      db.programs.map(function (g) { return '<a class="chip" href="' + href("courses", { program: g.id }) + '"' + (cur === g.id ? ' aria-current="true"' : "") + ">" + esc(g.name) + "</a>"; }).join("") + "</nav>" +
      (cs.length ? cs.map(courseBlock).join("") : empty("정해진 교육 일정이 없습니다."));
  };

  V.upload = function (a, p) {
    var u = me(); if (!u) return needLogin("자료 등록");
    var r = p.get("id") ? byId("resources", p.get("id")) : null;
    if (r && !(r.ownerId === u.id || isStaff(u))) r = null;
    var d = r || { programId: p.get("program") || "", category: "주제별 공부", type: "교재", visibility: "교회 회원" };
    function opt(list, cur) { return list.map(function (o) { var v = o.id || o, t = o.name || o; return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(t) + "</option>"; }).join(""); }
    var vis = window.VISIBILITY.filter(function (v) { return v === "관리자 전용" ? isAdmin(u) : v === "교사 전용" ? isStaff(u) : true; });
    return '<h1 tabindex="-1">' + (r ? "자료 고쳐 쓰기" : "자료 등록") + "</h1><p>" + (isStaff(u) ? "제출하면 바로 공개됩니다." : "제출하면 담당자가 살펴본 뒤 공개합니다.") + " 별표가 붙은 칸은 꼭 적어 주세요.</p>" +
      '<div id="formErr" role="alert" tabindex="-1"></div>' +
      '<form data-form="upload" novalidate>' + (r ? '<input type="hidden" name="id" value="' + r.id + '">' : "") +
      '<div class="field"><label for="f-title">제목 *</label><input id="f-title" name="title" type="text" maxlength="80" value="' + esc(d.title) + '"></div>' +
      '<div class="field"><label for="f-desc">설명 *</label><textarea id="f-desc" name="desc" maxlength="500">' + esc(d.desc) + "</textarea></div>" +
      '<div class="field"><label for="f-prog">교육과정</label><select id="f-prog" name="programId"><option value="">과정에 속하지 않음</option>' + opt(db.programs, d.programId) + "</select></div>" +
      '<div class="field"><label for="f-cat">분류 *</label><select id="f-cat" name="category">' + opt(window.CATEGORIES, d.category) + "</select></div>" +
      '<div class="field"><label for="f-type">자료 종류 *</label><select id="f-type" name="type">' + opt(window.TYPES, d.type) + "</select></div>" +
      '<div class="field"><label for="f-url">인터넷 주소</label><input id="f-url" name="externalUrl" type="url" inputmode="url" placeholder="https://" value="' + esc(d.externalUrl) + '"><p class="hint">유튜브 영상이나 외부 자료의 주소를 붙여 넣어 주세요.</p></div>' +
      '<div class="field"><label for="f-file">파일</label><input id="f-file" name="file" type="file" accept=".' + C.fileTypes.join(",.") + '"><p class="hint">PDF, 문서, 사진 파일을 ' + C.maxFileMB + "MB까지 고를 수 있습니다." + (REMOTE ? "" : " 체험판에서는 파일 이름만 기록됩니다.") + (d.fileName ? " 지금 파일: " + esc(d.fileName) : "") + "</p></div>" +
      '<div class="field"><label for="f-body">본문</label><textarea id="f-body" name="body" maxlength="3000">' + esc((d.body || []).map(function (s) { return s[1]; }).join("\n\n")) + '</textarea><p class="hint">화면에서 바로 읽을 글이 있으면 적어 주세요. 주소, 파일, 본문 가운데 하나는 꼭 있어야 합니다.</p></div>' +
      '<div class="field"><label for="f-author">지은이 또는 강사</label><input id="f-author" name="author" type="text" maxlength="40" value="' + esc(d.author) + '"></div>' +
      '<div class="field"><label for="f-verses">관련 성경 구절</label><input id="f-verses" name="verses" type="text" maxlength="80" value="' + esc(d.verses) + '"></div>' +
      '<div class="field"><label for="f-vis">공개 범위 *</label><select id="f-vis" name="visibility">' + opt(vis, d.visibility) + "</select></div>" +
      '<div class="field"><label class="check"><input type="checkbox" name="approval"' + (d.access === "approval" ? " checked" : "") + "><span>신청하고 승인받은 분만 보게 하기</span></label></div>" +
      '<div class="field"><label for="f-rights">저작권, 이용 허락 *</label><input id="f-rights" name="rights" type="text" maxlength="80" value="' + esc(d.rights) + '"><p class="hint">예: 직접 만든 자료, 출판사 허락 받음</p></div>' +
      '<div class="field"><label class="check"><input type="checkbox" name="agree"><span>이 자료를 올리고 나눌 권리가 있음을 확인합니다. *</span></label></div>' +
      '<div class="actions"><button class="btn btn-primary" name="mode" value="submit">제출하기</button><button class="btn" name="mode" value="draft">임시로 저장하기</button></div></form>';
  };

  V.my = function () {
    var u = me(); if (!u) return needLogin("나의 학습");
    var ens = db.enrollments.filter(function (e) { return e.userId === u.id; }).reverse();
    var rqs = db.requests.filter(function (q) { return q.userId === u.id; }).reverse();
    function pickRes(list) { return list.filter(function (x) { return x.userId === u.id; }).map(function (x) { return byId("resources", x.resourceId); }).filter(function (r) { return r && canSee(r, u); }).reverse(); }
    var mine = db.resources.filter(function (r) { return r.ownerId === u.id; }).reverse();
    return '<h1 tabindex="-1">나의 학습</h1>' +
      "<h2>교육 신청 현황</h2>" + (ens.length ? '<ul class="plain rows">' + ens.map(function (e) {
        var c = byId("courses", e.courseId) || {};
        return '<li><div class="row"><span class="row-title">' + esc(c.title) + '</span><span class="row-meta">' + fmtDate(e.requestedAt) + " 신청" + (e.status === "반려" ? ", 사유: " + esc(e.reason || "없음") : "") + '</span><span class="row-side">' + tag(e.status) + (active(e) ? ' <button class="btn" data-action="enroll-cancel" data-id="' + e.id + '">취소</button>' : "") + "</span></div></li>";
      }).join("") + "</ul>" : empty("신청한 교육이 없습니다.", "#/courses", "교육 신청하러 가기")) +
      "<h2>교재 신청 현황</h2>" + (rqs.length ? '<ul class="plain rows">' + rqs.map(function (q) {
        var r = byId("resources", q.resourceId) || {};
        return '<li><a class="row" href="#/resource/' + q.resourceId + '"><span class="row-title">' + esc(r.title) + '</span><span class="row-meta">' + fmtDate(q.requestedAt) + " 신청" + (q.status === "반려" ? ", 사유: " + esc(q.reason || "없음") : "") + "</span>" + tag(q.status) + "</a></li>";
      }).join("") + "</ul>" : empty("신청한 교재가 없습니다.", "#/study", "성경공부 보러 가기")) +
      "<h2>즐겨찾기</h2>" + resList(pickRes(db.favorites), "즐겨찾기에 담은 자료가 없습니다. 자료 화면에서 즐겨찾기에 담기를 눌러 보세요.") +
      "<h2>다 본 자료</h2>" + resList(pickRes(db.progress), "다 봤다고 표시한 자료가 없습니다.") +
      "<h2>최근에 본 자료</h2>" + resList(pickRes(db.recent).slice(0, 5), "최근에 본 자료가 없습니다.") +
      "<h2>내가 올린 자료</h2>" + resList(mine, "올린 자료가 없습니다.");
  };

  /* 로그인 칸: 홈 화면과 관리자 화면에서 함께 씁니다. next 는 로그인한 뒤 갈 곳입니다. */
  function authField(id, name, label, type, auto, hint) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" name="' + name + '" type="' + type + '" autocomplete="' + auto + '"' + (type === "email" ? ' inputmode="email" autocapitalize="off"' : type === "tel" ? ' inputmode="tel"' : auto === "username" ? ' autocapitalize="off" spellcheck="false"' : "") + ">" + (hint ? '<p class="hint">' + hint + "</p>" : "") + "</div>";
  }
  function authShowPw(id) { return '<div class="field"><label class="check"><input type="checkbox" data-change="showpw" data-target="' + id + '"><span>비밀번호 보이게 하기</span></label></div>'; }
  function signinBox(next, staffOnly) {
    if (!REMOTE) {
      return "<p>체험판에서는 아래에서 한 분을 골라 들어갑니다.</p>" + '<div class="actions">' +
        db.users.filter(function (u) { return u.status === "active" && (!staffOnly || isStaff(u)); }).slice(0, 3).map(function (u) {
          return '<button class="btn btn-block" data-action="login" data-id="' + u.id + '" data-next="' + next + '">' + esc(u.name) + " (" + ROLE[u.role] + ")으로 들어가기</button>";
        }).join("") + "</div>";
    }
    return '<div id="formErr" role="alert" tabindex="-1"></div><form data-form="signin" data-next="' + next + '" novalidate>' +
      authField("si-id", "loginId", "아이디", "text", "username", "이메일로 가입하신 분은 이메일을 적어 주세요.") + authField("si-pw", "password", "비밀번호", "password", "current-password") + authShowPw("si-pw") +
      '<div class="actions"><button class="btn btn-primary btn-block">로그인</button></div></form>';
  }
  function flashBox() { var t = flash && Date.now() - flashAt < 60000 ? flash : ""; return t ? '<div class="notice-box ok"><p>' + esc(t) + "</p></div>" : ""; }

  /* 가입과 로그인 도움. 로그인 자체는 홈 화면에서 합니다. */
  V.login = function () {
    if (me()) return '<h1 tabindex="-1">회원 가입</h1><p>이미 로그인하셨습니다.</p><div class="actions"><a class="btn btn-primary" href="#/">처음 화면으로</a></div>';
    if (!REMOTE) return '<h1 tabindex="-1">로그인</h1>' + signinBox("");
    return '<h1 tabindex="-1">회원 가입</h1>' + flashBox() + '<div id="formErr" role="alert" tabindex="-1"></div>' +
      "<p>아이디, 이름, 비밀번호만 적으면 가입됩니다. 가입한 뒤 교회에서 확인하면 이용하실 수 있습니다.</p>" +
      '<form data-form="signup" novalidate>' +
      authField("su-id", "loginId", "아이디", "text", "username", "영문 소문자와 숫자로 4자 이상. 로그인할 때 씁니다.") +
      authField("su-name", "name", "이름", "text", "name") +
      authField("su-pw", "password", "비밀번호", "password", "new-password", "8자 이상으로 정해 주세요.") + authShowPw("su-pw") +
      authField("su-email", "email", "이메일 (적지 않아도 됩니다)", "email", "email") +
      authField("su-phone", "phone", "휴대폰 번호 (적지 않아도 됩니다)", "tel", "tel", "교육 안내를 받을 번호입니다. 예: 010-1234-5678") +
      '<div class="field"><label class="check"><input type="checkbox" name="agree"><span>이름과 적은 연락처를 교회 교육 안내와 신청 처리에 쓰는 데 동의합니다.</span></label></div>' +
      '<div class="actions"><button class="btn btn-primary btn-block">가입하기</button></div></form>' +
      "<h2>이메일로 가입하신 분</h2><p>가입할 때 쓴 이메일을 적으면 로그인 주소를 보내 드립니다. 아이디로 가입하신 분은 교회 사무실에 문의해 주세요.</p>" +
      '<form data-form="link" novalidate>' + authField("ln-email", "email", "이메일", "email", "email") + '<div class="actions"><button class="btn btn-block">로그인 주소 받기</button></div></form>' +
      '<h2>이미 가입하셨나요?</h2><div class="actions"><a class="btn" href="#/">처음 화면에서 로그인하기</a></div>';
  };

  V.me = function () {
    var u = me(), s = db.prefs.size;
    return '<h1 tabindex="-1">내 정보</h1>' +
      (u ? '<dl class="facts"><dt>이름</dt><dd>' + esc(u.name) + "</dd>" + (u.loginId ? "<dt>아이디</dt><dd>" + esc(u.loginId) + "</dd>" : "") + "<dt>구분</dt><dd>" + ROLE[u.role] + (isMember(u) ? "" : ", " + STATUS[u.status]) + '</dd></dl><p>로그아웃은 처음 화면에서 합니다.</p><div class="actions"><a class="btn" href="#/">처음 화면으로</a></div>' +
        '<h2>이름 바꾸기</h2><p>화면과 신청 내역에 보이는 이름입니다.</p><div id="formErr" role="alert" tabindex="-1"></div>' +
        '<form data-form="name" novalidate><div class="field"><label for="me-name">이름</label><input id="me-name" name="name" type="text" maxlength="40" autocomplete="name" value="' + esc(u.name) + '"></div>' +
        '<div class="actions"><button class="btn btn-primary">이름 저장하기</button></div></form>' +
        "<h2>연락처</h2><p>적지 않아도 됩니다. 지우고 저장하면 서버에서도 지워집니다.</p>" +
        '<form data-form="contact" novalidate>' +
        '<div class="field"><label for="me-email">이메일</label><input id="me-email" name="email" type="email" inputmode="email" autocapitalize="off" autocomplete="email" maxlength="120" value="' + esc(u.email) + '"></div>' +
        '<div class="field"><label for="me-phone">휴대폰 번호</label><input id="me-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="' + esc(u.phone) + '"></div>' +
        '<div class="actions"><button class="btn btn-primary">연락처 저장하기</button></div></form>'
        : '<p>로그인하지 않았습니다. 로그인은 처음 화면에서 합니다.</p><div class="actions"><a class="btn btn-primary" href="#/">처음 화면에서 로그인하기</a></div>') +
      "<h2>글자 크기</h2><p>보기 편한 크기를 눌러 주세요.</p>" +
      '<div class="actions">' + ["보통", "크게", "아주 크게"].map(function (t, i) { return '<button class="btn" data-action="size" data-id="' + (i + 1) + '" aria-pressed="' + (s === i + 1) + '">' + t + "</button>"; }).join("") + "</div>" +
      "<h2>화면 색</h2><p>글자가 흐리게 보이면 진한 화면을 켜 주세요.</p>" +
      '<div class="actions"><button class="btn" data-action="contrast" aria-pressed="' + !!db.prefs.contrast + '">' + (db.prefs.contrast ? "진한 화면 켜짐" : "진한 화면 켜기") + "</button></div>" +
      "<h2>도움이 필요할 때</h2><p>" + (C.helpContact ? "문의: " + esc(C.helpContact) : "사용이 어려우시면 교회 사무실이나 교육 담당자에게 말씀해 주세요.") + "</p>" +
      (REMOTE ? "" : "<h2>체험판 초기화</h2><p>체험하면서 입력한 내용을 모두 지우고 처음 상태로 돌립니다.</p>" +
      '<div class="actions"><button class="btn" data-action="reset">처음 상태로 돌리기</button></div>');
  };

  V.admin = function (a, p) {
    var u = me();
    if (!u) return '<h1 tabindex="-1">관리자 로그인</h1><p>교육 담당자와 관리자만 들어올 수 있습니다.</p><section class="panel">' + signinBox("admin", true) + "</section>";
    if (!isStaff(u)) return '<h1 tabindex="-1">관리자 화면</h1><div class="notice-box err"><p>' + esc(u.name) + ' 님은 관리자 화면을 볼 수 없습니다. 이 화면은 교육 담당자와 관리자만 볼 수 있습니다.</p></div>';
    var tabs = [["", "승인 대기"], ["stats", "통계"], ["logs", "변경 이력"]];
    if (isAdmin(u)) tabs.splice(1, 0, ["members", "회원 권한"], ["resources", "자료 관리"], ["courses", "교육 일정"], ["notices", "공지"]);
    var tab = p.get("tab") || "", h = '<h1 tabindex="-1">' + esc(tabs.filter(function (t) { return t[0] === (p.get("tab") || ""); }).map(function (t) { return t[1]; })[0] || "승인 대기") + '</h1><nav class="chips" aria-label="관리 메뉴">' +
      tabs.map(function (t) { return '<a class="chip" href="' + href("admin", { tab: t[0] }) + '"' + (tab === t[0] ? ' aria-current="true"' : "") + ">" + t[1] + "</a>"; }).join("") + "</nav>";
    function rejectForm(action, id, label) {
      return "<details><summary>" + label + '</summary><form data-form="reject" data-action-name="' + action + '" data-id="' + id + '"><div class="field"><label for="why-' + id + '">사유</label><textarea id="why-' + id + '" name="reason" maxlength="200"></textarea></div><button class="btn">' + label + " 확정</button></form></details>";
    }
    if (tab === "members" && isAdmin(u)) {
      h += '<h2>회원 권한</h2><div class="tablewrap"><table><thead><tr><th>이름</th><th>구분</th><th>상태</th></tr></thead><tbody>' + db.users.map(function (m) {
        return "<tr><td>" + esc(m.name) + (m.loginId ? '<br><span class="small muted">아이디 ' + esc(m.loginId) + "</span>" : "") + (m.phone ? '<br><span class="small muted">' + esc(m.phone) + "</span>" : "") + (m.email ? '<br><span class="small muted">' + esc(m.email) + "</span>" : "") + '</td><td><label class="visually-hidden" for="role-' + m.id + '">' + esc(m.name) + ' 구분</label><select id="role-' + m.id + '" data-change="role" data-id="' + m.id + '"' + (m.id === u.id ? " disabled" : "") + ">" +
          Object.keys(ROLE).map(function (k) { return '<option value="' + k + '"' + (m.role === k ? " selected" : "") + ">" + ROLE[k] + "</option>"; }).join("") + "</select></td>" +
          '<td><label class="visually-hidden" for="st-' + m.id + '">' + esc(m.name) + ' 상태</label><select id="st-' + m.id + '" data-change="status" data-id="' + m.id + '"' + (m.id === u.id ? " disabled" : "") + ">" +
          Object.keys(STATUS).map(function (k) { return '<option value="' + k + '"' + (m.status === k ? " selected" : "") + ">" + STATUS[k] + "</option>"; }).join("") + "</select></td></tr>";
      }).join("") + "</tbody></table></div>";
    } else if (tab === "resources" && isAdmin(u)) {
      var all = db.resources.slice().reverse();
      h += "<h2>자료 관리</h2><p>올라온 자료를 모두 보여 줍니다. 지운 자료는 되돌릴 수 없습니다.</p>" + (all.length ? '<ul class="plain rows">' + all.map(function (r) {
        return '<li><div class="row"><a class="row-title" href="#/resource/' + r.id + '">' + esc(r.title) + '</a><span class="row-meta">' + esc(r.type) + ", " + esc(r.status) + (r.fileName ? ", 첨부 파일 있음" : "") + '</span><span class="row-side"><a class="btn" href="' + href("upload", { id: r.id }) + '">고치기</a> <button class="btn" data-action="res-del" data-id="' + r.id + '">지우기</button></span></div></li>';
      }).join("") + "</ul>" : empty("올라온 자료가 없습니다.", "#/upload", "자료 올리러 가기"));
    } else if (tab === "courses" && isAdmin(u)) {
      h += '<h2>교육 일정 올리기</h2><div id="formErr" role="alert" tabindex="-1"></div><form data-form="course" novalidate>' +
        '<div class="field"><label for="c-title">교육 이름</label><input id="c-title" name="title" type="text" maxlength="80"></div>' +
        '<div class="field"><label for="c-prog">교육과정</label><select id="c-prog" name="programId"><option value="">과정에 속하지 않음</option>' + db.programs.map(function (g) { return '<option value="' + esc(g.id) + '">' + esc(g.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="field"><label for="c-desc">설명</label><textarea id="c-desc" name="desc" maxlength="500"></textarea></div>' +
        '<div class="field"><label for="c-place">장소</label><input id="c-place" name="place" type="text" maxlength="40"></div>' +
        '<div class="field"><label for="c-cap">정원 (명)</label><input id="c-cap" name="capacity" type="number" min="1" max="1000" inputmode="numeric"></div>' +
        '<div class="field"><label for="c-start">시작하는 날</label><input id="c-start" name="startAt" type="date"></div>' +
        '<div class="field"><label for="c-end">마치는 날</label><input id="c-end" name="endAt" type="date"></div>' +
        '<div class="field"><label for="c-dead">신청 마감 날</label><input id="c-dead" name="deadline" type="date"></div>' +
        '<button class="btn btn-primary">교육 일정 올리기</button></form>' +
        "<h2>올린 교육 일정</h2>" + (db.courses.length ? '<ul class="plain rows">' + db.courses.map(function (c) { return '<li><div class="row"><span class="row-title">' + esc(c.title) + '</span><span class="row-meta">' + fmtDate(c.startAt) + "부터, 정원 " + c.capacity + '명</span><span class="row-side"><button class="btn" data-action="course-del" data-id="' + c.id + '">지우기</button></span></div></li>'; }).join("") + "</ul>" : empty("올린 교육 일정이 없습니다."));
    } else if (tab === "notices" && isAdmin(u)) {
      h += '<h2>공지 쓰기</h2><div id="formErr" role="alert" tabindex="-1"></div><form data-form="notice" novalidate><div class="field"><label for="n-title">제목</label><input id="n-title" name="title" type="text" maxlength="60"></div><div class="field"><label for="n-body">내용</label><textarea id="n-body" name="body" maxlength="500"></textarea></div><button class="btn btn-primary">공지 올리기</button></form>' +
        "<h2>올린 공지</h2>" + (db.notices.length ? '<ul class="plain rows">' + db.notices.map(function (n) { return '<li><div class="row"><span class="row-title">' + esc(n.title) + '</span><span class="row-meta">' + fmtDate(n.publishedAt) + '</span><span class="row-side"><button class="btn" data-action="notice-del" data-id="' + n.id + '">내리기</button></span></div></li>'; }).join("") + "</ul>" : empty("올린 공지가 없습니다."));
    } else if (tab === "stats") {
      var pend = db.resources.filter(function (r) { return r.status === "검토중"; }).length;
      h += '<h2>통계</h2><p class="small muted">이 기기에 저장된 체험 데이터 기준입니다.</p><div class="stat"><div><b>' + db.users.length + "</b>회원</div><div><b>" + db.resources.filter(function (r) { return r.status === "공개"; }).length + "</b>공개 자료</div><div><b>" + pend + "</b>검토 중 자료</div><div><b>" + db.enrollments.filter(active).length + "</b>진행 중 교육 신청</div></div>" +
        '<h2>과정별 신청</h2><div class="tablewrap"><table><thead><tr><th>과정</th><th>정원</th><th>확정</th><th>승인 대기</th><th>대기</th></tr></thead><tbody>' + db.courses.map(function (c) {
          function n(s) { return db.enrollments.filter(function (e) { return e.courseId === c.id && e.status === s; }).length; }
          return "<tr><td>" + esc(c.title) + '</td><td class="num">' + c.capacity + '</td><td class="num">' + n("승인") + '</td><td class="num">' + n("신청") + '</td><td class="num">' + n("대기") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    } else if (tab === "logs") {
      h += "<h2>변경 이력</h2>" + (db.logs.length ? '<div class="tablewrap"><table><thead><tr><th>날짜</th><th>한 사람</th><th>한 일</th><th>대상</th></tr></thead><tbody>' + db.logs.slice(0, 50).map(function (l) {
        return "<tr><td>" + fmtDate(l.at) + "</td><td>" + esc(l.actorId ? userName(l.actorId) : "") + "</td><td>" + esc(l.action) + "</td><td>" + esc(l.target) + "</td></tr>";
      }).join("") + "</tbody></table></div>" : empty("기록된 변경 이력이 없습니다."));
    } else {
      var rs = db.resources.filter(function (r) { return r.status === "검토중"; });
      var qs = db.requests.filter(function (q) { return q.status === "신청"; });
      var es = db.enrollments.filter(function (e) { return e.status === "신청" || e.status === "대기"; });
      var oks = db.enrollments.filter(function (e) { return e.status === "승인"; });
      h += "<h2>검토할 자료</h2>" + (rs.length ? rs.map(function (r) {
        return '<div class="block"><h3><a href="#/resource/' + r.id + '">' + esc(r.title) + "</a></h3><p>" + esc(userName(r.ownerId)) + " 님이 올림, " + esc(r.type) + ", 공개 범위 " + esc(r.visibility) + ", 저작권 " + esc(r.rights) + '</p><div class="actions"><button class="btn btn-primary" data-action="res-approve" data-id="' + r.id + '">승인하고 공개</button></div>' + rejectForm("res-return", r.id, "수정 요청") + "</div>";
      }).join("") : empty("검토할 자료가 없습니다.")) +
        "<h2>교재 신청</h2>" + (qs.length ? qs.map(function (q) {
          var r = byId("resources", q.resourceId) || {};
          return '<div class="block"><h3>' + esc(r.title) + "</h3><p>" + esc(userName(q.userId)) + " 님, " + fmtDate(q.requestedAt) + ' 신청</p><div class="actions"><button class="btn btn-primary" data-action="req-approve" data-id="' + q.id + '">승인</button></div>' + rejectForm("req-reject", q.id, "반려") + "</div>";
        }).join("") : empty("기다리는 교재 신청이 없습니다.")) +
        "<h2>교육 신청</h2>" + (es.length ? es.map(function (e) {
          var c = byId("courses", e.courseId) || {}, full = approvedCount(c) >= c.capacity;
          return '<div class="block"><h3>' + esc(c.title) + " " + tag(e.status) + "</h3><p>" + esc(userName(e.userId)) + " 님, " + fmtDate(e.requestedAt) + " 신청. 정원 " + c.capacity + "명 가운데 " + approvedCount(c) + "명 확정.</p>" +
            (full ? '<p class="small muted">정원이 차서 지금은 승인할 수 없습니다.</p>' : "") +
            '<div class="actions"><button class="btn btn-primary" data-action="enroll-approve" data-id="' + e.id + '"' + (full ? " disabled" : "") + ">승인</button></div>" + rejectForm("enroll-reject", e.id, "반려") + "</div>";
        }).join("") : empty("기다리는 교육 신청이 없습니다.")) +
        "<h2>확정된 교육 신청자</h2>" + (oks.length ? '<ul class="plain rows">' + oks.map(function (e) {
          var c = byId("courses", e.courseId) || {};
          return '<li><div class="row"><span class="row-title">' + esc(userName(e.userId)) + '</span><span class="row-meta">' + esc(c.title) + '</span><span class="row-side"><button class="btn" data-action="enroll-complete" data-id="' + e.id + '">수료 처리</button></span></div></li>';
        }).join("") + "</ul>" : empty("확정된 신청자가 없습니다."));
    }
    return h;
  };

  V.notfound = function () { return '<h1 tabindex="-1">화면을 찾을 수 없습니다</h1><p>주소가 바뀌었거나 지워진 화면입니다.</p><div class="actions"><a class="btn btn-primary" href="#/">처음 화면으로</a></div>'; };

  /* ---------- 그리기 ---------- */
  var first = true;
  function render() {
    if (window.speechSynthesis) speechSynthesis.cancel();
    var raw = location.hash.replace(/^#\/?/, "");
    if (/^(access_token|error|code)=/.test(raw)) raw = "";
    var parts = raw.split("?"), seg = parts[0].split("/").filter(Boolean);
    var name = seg[0] || "home", view = V[name] || V.notfound;
    app.innerHTML = view(seg.slice(1), new URLSearchParams(parts[1] || ""));
    var u = me(), h1 = app.querySelector("h1");
    document.title = (h1 ? h1.textContent + " | " : "") + C.appName;
    document.getElementById("churchLogo").alt = C.churchName;
    document.body.dataset.mode = name === "admin" ? "admin" : "member";
    document.getElementById("adminBar").hidden = name !== "admin";
    document.getElementById("adminWho").textContent = name === "admin" && u ? u.name + " 님" : "";
    document.getElementById("adminOut").hidden = !u;
    if (name !== "home" && name !== "login") flash = "";
    document.querySelector(".back").hidden = name === "home";
    var key = name === "program" ? "home" : name;
    document.querySelectorAll("[data-nav]").forEach(function (a) { if (a.dataset.nav === key) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (!first) { window.scrollTo(0, 0); if (h1) h1.focus({ preventScroll: true }); }
    first = false;
  }
  function applyPrefs() {
    var r = document.documentElement;
    r.dataset.size = db.prefs.size;
    if (db.prefs.contrast) r.dataset.contrast = "high"; else delete r.dataset.contrast;
    document.getElementById("sizeLabel").textContent = ["보통", "크게", "아주 크게"][db.prefs.size - 1];
  }
  var toastT;
  function toast(msg) {
    var t = document.getElementById("toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 4500);
  }
  function ask(msg) {
    return new Promise(function (res) {
      var d = document.getElementById("confirm");
      if (!d.showModal) return res(window.confirm(msg));
      document.getElementById("confirmMsg").textContent = msg;
      /* 단추 누름을 직접 받습니다. 창이 닫혔다는 신호(close)에만 기대면 일부 환경에서 응답이 오지 않습니다. */
      var settled = false;
      function finish(v) {
        if (settled) return; settled = true;
        d.removeEventListener("click", onClick); d.removeEventListener("close", onClose);
        if (d.open) d.close();
        res(v);
      }
      function onClick(e) { var b = e.target.closest("[data-confirm]"); if (b) finish(b.dataset.confirm === "yes"); }
      function onClose() { finish(false); }
      d.addEventListener("click", onClick); d.addEventListener("close", onClose);
      d.showModal();
      d.querySelector('[data-confirm="no"]').focus();
    });
  }
  function done(msg) { save(); render(); toast(msg); }
  function guard(fn) { var u = me(); if (!isStaff(u)) return toast("권한이 없습니다."); fn(u); }

  /* ---------- 동작 ---------- */
  function has(list, id) { var u = me(); return db[list].findIndex(function (f) { return f.userId === u.id && f.resourceId === id; }); }
  var A = {
    back: function () { if (history.length > 1) history.back(); else location.hash = "#/"; },
    reload: function () { location.reload(); },
    login: function (id, el) { if (REMOTE) return; db.session.userId = id; log("로그인", userName(id)); save(); location.hash = el && el.dataset.next === "admin" ? "#/admin" : "#/"; render(); toast(userName(id) + " 님, 반갑습니다."); },
    logout: function () {
      if (REMOTE) return remote(function () { return B.signOut(); }, "로그아웃했습니다.", function () { if (!/^#\/admin/.test(location.hash)) location.hash = "#/"; });
      db.session.userId = null; save(); if (!/^#\/admin/.test(location.hash)) location.hash = "#/"; render(); toast("로그아웃했습니다.");
    },
    size: function (id) { db.prefs.size = +id; applyPrefs(); done("글자 크기를 바꿨습니다."); },
    "size-cycle": function () { db.prefs.size = db.prefs.size % 3 + 1; applyPrefs(); save(); if (/^#\/me/.test(location.hash)) render(); toast("글자 크기: " + ["보통", "크게", "아주 크게"][db.prefs.size - 1]); },
    contrast: function () { db.prefs.contrast = !db.prefs.contrast; applyPrefs(); done(db.prefs.contrast ? "진한 화면을 켰습니다." : "진한 화면을 껐습니다."); },
    reset: function () { if (REMOTE) return; ask("체험하면서 입력한 내용을 모두 지울까요?").then(function (ok) { if (!ok) return; localStorage.removeItem(C.storageKey); load(); applyPrefs(); location.hash = "#/"; render(); toast("처음 상태로 돌렸습니다."); }); },
    fav: function (id) {
      var u = me(); if (!u) return;
      var i = has("favorites", id), msg = i >= 0 ? "즐겨찾기에서 뺐습니다." : "즐겨찾기에 담았습니다. 나의 학습에서 볼 수 있습니다.";
      if (REMOTE) return remote(function () { return B.toggle("favorites", id, i < 0); }, msg);
      if (i >= 0) db.favorites.splice(i, 1); else db.favorites.push({ userId: u.id, resourceId: id, at: today() });
      done(msg);
    },
    done: function (id) {
      var u = me(); if (!u) return;
      var i = has("progress", id), msg = i >= 0 ? "다 봤어요 표시를 지웠습니다." : "다 봤다고 표시했습니다.";
      if (REMOTE) return remote(function () { return B.toggle("learning_progress", id, i < 0); }, msg);
      if (i >= 0) db.progress.splice(i, 1); else db.progress.push({ userId: u.id, resourceId: id, at: today() });
      done(msg);
    },
    speak: function (id, el) {
      var s = window.speechSynthesis; if (!s) return;
      if (s.speaking) { s.cancel(); el.querySelector("span").textContent = "소리로 듣기"; return; }
      var t = new SpeechSynthesisUtterance(document.getElementById(el.dataset.target).innerText);
      t.lang = "ko-KR"; t.rate = 0.9;
      t.onend = function () { if (el.isConnected) el.querySelector("span").textContent = "소리로 듣기"; };
      el.querySelector("span").textContent = "듣기 멈추기"; s.speak(t);
    },
    voice: function (id, el) {
      var Rec = window.SpeechRecognition || window.webkitSpeechRecognition, form = el.closest("form"), rec = new Rec();
      rec.lang = "ko-KR";
      rec.onresult = function (e) { form.q.value = e.results[0][0].transcript; form.requestSubmit(); };
      rec.onerror = function () { toast("소리를 알아듣지 못했습니다. 다시 눌러서 말씀해 주세요."); };
      toast("찾을 낱말을 말씀해 주세요."); rec.start();
    },
    /* 비공개 저장소의 파일은 5분 동안만 열리는 주소를 받아서 엽니다. */
    "file-open": function (id) {
      var r = byId("resources", id); if (!REMOTE || !r || !r.storageKey) return;
      toast("파일을 여는 중입니다.");
      B.fileUrl(r.storageKey).then(function (url) { location.assign(url); }).catch(function (e) { toast(B.friendly(e)); });
    },
    "req-apply": function (id) {
      var u = me(), r = byId("resources", id); if (!u || !r || !canSee(r, u)) return;
      var q = reqOf(r, u), msg = "신청했습니다. 승인되면 이 화면에서 보실 수 있습니다.";
      if (q && (q.status === "신청" || q.status === "승인")) return toast("이미 신청하셨습니다.");
      if (REMOTE) return remote(function () { return B.requestApply(id); }, msg);
      db.requests.push({ id: uid("q"), resourceId: id, userId: u.id, status: "신청", requestedAt: today() });
      log("교재 신청", r.title); done(msg);
    },
    "req-cancel": function (id) {
      var q = byId("requests", id), u = me(); if (!q || !u || q.userId !== u.id) return;
      ask("교재 신청을 취소할까요?").then(function (ok) {
        if (!ok) return;
        if (REMOTE) return remote(function () { return B.requestSet(id, "취소"); }, "신청을 취소했습니다.");
        q.status = "취소"; log("교재 신청 취소", (byId("resources", q.resourceId) || {}).title); done("신청을 취소했습니다.");
      });
    },
    "req-approve": function (id) {
      guard(function (u) {
        var q = byId("requests", id); if (!q || q.status !== "신청") return;
        if (REMOTE) return remote(function () { return B.requestSet(id, "승인"); }, "승인했습니다.");
        q.status = "승인"; q.reviewerId = u.id; q.reviewedAt = today(); log("교재 신청 승인", userName(q.userId)); done("승인했습니다.");
      });
    },
    "enroll-apply": function (id) {
      var u = me(), c = byId("courses", id); if (!c) return;
      if (!u) { location.hash = "#/"; return toast("먼저 처음 화면에서 로그인해 주세요."); }
      if (active(myEnroll(c, u))) return toast("이미 신청하신 교육입니다.");
      if (today() > c.deadline) return toast("신청 기간이 지났습니다.");
      function msg(st) { return st === "대기" ? "대기 신청을 했습니다. 자리가 나면 안내합니다." : "신청했습니다. 나의 학습에서 결과를 볼 수 있습니다."; }
      if (REMOTE) return remote(function () { return B.enroll(id); }, msg);
      var st = approvedCount(c) >= c.capacity ? "대기" : "신청";
      db.enrollments.push({ id: uid("e"), courseId: id, userId: u.id, status: st, requestedAt: today() });
      log("교육 신청", c.title); done(msg(st));
    },
    "enroll-cancel": function (id) {
      var e = byId("enrollments", id), u = me(); if (!e || !u || (e.userId !== u.id && !isStaff(u)) || !active(e)) return;
      var c = byId("courses", e.courseId) || {};
      ask("‘" + c.title + "’ 신청을 취소할까요?").then(function (ok) {
        if (!ok) return;
        if (REMOTE) return remote(function () { return B.enrollCancel(id); }, "신청을 취소했습니다.");
        var was = e.status; e.status = "취소";
        if (was === "승인") { var w = db.enrollments.find(function (x) { return x.courseId === e.courseId && x.status === "대기"; }); if (w) { w.status = "신청"; log("대기자 순서 올림", userName(w.userId)); } }
        log("교육 신청 취소", c.title); done("신청을 취소했습니다.");
      });
    },
    "enroll-approve": function (id) {
      guard(function (u) {
        var e = byId("enrollments", id); if (!e || !/^(신청|대기)$/.test(e.status)) return;
        var c = byId("courses", e.courseId);
        if (approvedCount(c) >= c.capacity) return toast("정원이 차서 승인할 수 없습니다.");
        if (REMOTE) return remote(function () { return B.enrollReview(id, "approve"); }, "승인했습니다.");
        e.status = "승인"; e.reviewerId = u.id; e.reviewedAt = today(); log("교육 신청 승인", userName(e.userId) + ", " + c.title); done("승인했습니다.");
      });
    },
    "enroll-complete": function (id) {
      guard(function () {
        var e = byId("enrollments", id); if (!e || e.status !== "승인") return;
        if (REMOTE) return remote(function () { return B.enrollReview(id, "complete"); }, "수료 처리했습니다.");
        e.status = "완료"; log("수료 처리", userName(e.userId)); done("수료 처리했습니다.");
      });
    },
    "res-approve": function (id) {
      guard(function (u) {
        var r = byId("resources", id); if (!r) return;
        if (REMOTE) return remote(function () { return B.resourceStatus(id, "공개", ""); }, "승인하고 공개했습니다.");
        r.status = "공개"; r.note = ""; r.approverId = u.id; log("자료 승인, 공개", r.title); done("승인하고 공개했습니다.");
      });
    },
    "res-del": function (id) {
      var r = byId("resources", id); if (!r) return;
      if (!isAdmin(me())) return toast("권한이 없습니다.");
      ask("‘" + r.title + "’ 자료를 지울까요? 첨부 파일과 신청 기록도 함께 지워지고 되돌릴 수 없습니다.").then(function (ok) {
        if (!ok) return;
        if (REMOTE) return remote(function () { return B.resourceDel(id); }, "자료를 지웠습니다.");
        db.resources = db.resources.filter(function (x) { return x.id !== id; });
        ["requests", "favorites", "progress", "recent"].forEach(function (k) { db[k] = db[k].filter(function (x) { return x.resourceId !== id; }); });
        log("자료 지움", r.title); done("자료를 지웠습니다.");
      });
    },
    "course-del": function (id) {
      var c = byId("courses", id); if (!c) return;
      if (!isAdmin(me())) return toast("권한이 없습니다.");
      var n = db.enrollments.filter(function (e) { return e.courseId === id; }).length;
      ask("‘" + c.title + "’ 교육 일정을 지울까요? " + (n ? "신청 기록 " + n + "건도 함께 지워지고 " : "") + "되돌릴 수 없습니다.").then(function (ok) {
        if (!ok) return;
        if (REMOTE) return remote(function () { return B.courseDel(id); }, "교육 일정을 지웠습니다.");
        db.courses = db.courses.filter(function (x) { return x.id !== id; });
        db.enrollments = db.enrollments.filter(function (e) { return e.courseId !== id; });
        log("교육 일정 지움", c.title); done("교육 일정을 지웠습니다.");
      });
    },
    "notice-del": function (id) {
      if (!isAdmin(me())) return toast("권한이 없습니다.");
      ask("이 공지를 내릴까요?").then(function (ok) {
        if (!ok) return;
        if (REMOTE) return remote(function () { return B.noticeDel(id); }, "공지를 내렸습니다.");
        db.notices = db.notices.filter(function (n) { return n.id !== id; }); log("공지 내림", id); done("공지를 내렸습니다.");
      });
    }
  };
  /* 사유가 필요한 동작: [서버에서 하는 일, 체험 모드에서 하는 일, 안내 문구] */
  var R = {
    "res-return": [function (id, why) { return B.resourceStatus(id, "수정요청", why); },
      function (id, why) { var r = byId("resources", id); if (!r) return; r.status = "수정요청"; r.note = why; log("자료 수정 요청", r.title); }, "수정을 요청했습니다."],
    "req-reject": [function (id, why) { return B.requestSet(id, "반려", why); },
      function (id, why, u) { var q = byId("requests", id); if (!q) return; q.status = "반려"; q.reason = why; q.reviewerId = u.id; q.reviewedAt = today(); log("교재 신청 반려", userName(q.userId)); }, "반려했습니다."],
    "enroll-reject": [function (id, why) { return B.enrollReview(id, "reject", why); },
      function (id, why, u) { var e = byId("enrollments", id); if (!e) return; e.status = "반려"; e.reason = why; e.reviewerId = u.id; e.reviewedAt = today(); log("교육 신청 반려", userName(e.userId)); }, "반려했습니다."]
  };

  function showErrors(list) {
    var box = document.getElementById("formErr");
    if (!box) return toast(list[0]);
    box.innerHTML = '<div class="notice-box err"><p>아래 내용을 확인해 주세요.</p><ul>' + list.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
    box.focus(); box.scrollIntoView({ block: "start" });
  }
  function idOk(s) { return /^[a-z0-9][a-z0-9._-]{3,19}$/.test(s); }
  function phoneOk(s) { var n = s.replace(/[^0-9]/g, ""); return /^[0-9+ -]+$/.test(s) && n.length >= 9 && n.length <= 13; }
  function emailOk(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }

  var F = {
    search: function (f) {
      var p = {}; new FormData(f).forEach(function (v, k) { p[k] = String(v).trim(); });
      location.hash = href(f.dataset.base, p);
    },
    reject: function (f) {
      guard(function (u) {
        var why = f.reason.value.trim(), r = R[f.dataset.actionName], id = f.dataset.id;
        if (!r) return;
        if (!why) { f.reason.focus(); return toast("사유를 적어 주세요. 신청하신 분께 보여 드립니다."); }
        if (REMOTE) return remote(function () { return r[0](id, why); }, r[2]);
        r[1](id, why, u); done(r[2]);
      });
    },
    notice: function (f) {
      if (!isAdmin(me())) return toast("권한이 없습니다.");
      var t = f.title.value.trim(), b = f.body.value.trim(), errs = [];
      if (!t) errs.push("제목을 적어 주세요."); if (!b) errs.push("내용을 적어 주세요.");
      if (errs.length) return showErrors(errs);
      if (REMOTE) return remote(function () { return B.noticeAdd(t, b); }, "공지를 올렸습니다.");
      db.notices.unshift({ id: uid("n"), title: t, body: b, publishedAt: today() }); log("공지 올림", t); done("공지를 올렸습니다.");
    },
    course: function (f) {
      var u = me(); if (!isAdmin(u)) return toast("권한이 없습니다.");
      var v = function (n) { return f[n].value.trim(); }, errs = [], cap = parseInt(v("capacity"), 10);
      if (!v("title")) errs.push("교육 이름을 적어 주세요.");
      if (!(cap > 0)) errs.push("정원을 1명 이상으로 적어 주세요.");
      if (!v("startAt") || !v("endAt") || !v("deadline")) errs.push("시작하는 날, 마치는 날, 신청 마감 날을 모두 골라 주세요.");
      else if (v("endAt") < v("startAt")) errs.push("마치는 날이 시작하는 날보다 빠릅니다.");
      if (errs.length) return showErrors(errs);
      if (REMOTE) return remote(function () {
        return B.courseAdd({ title: v("title"), program_id: v("programId") || null, description: v("desc"), place: v("place"), capacity: cap, start_at: v("startAt"), end_at: v("endAt"), registration_deadline: v("deadline"), manager_id: u.id, manager_name: u.name });
      }, "교육 일정을 올렸습니다.");
      db.courses.push({ id: uid("c"), title: v("title"), programId: v("programId"), desc: v("desc"), place: v("place"), capacity: cap, startAt: v("startAt"), endAt: v("endAt"), deadline: v("deadline"), managerId: u.id, managerName: u.name, status: "모집중" });
      log("교육 일정 올림", v("title")); done("교육 일정을 올렸습니다.");
    },
    signin: function (f) {
      var id = f.loginId.value.trim(), pw = f.password.value, errs = [], next = f.dataset.next;
      if (!id) errs.push("아이디를 적어 주세요.");
      else if (id.indexOf("@") >= 0 ? !emailOk(id) : !idOk(id.toLowerCase())) errs.push("아이디를 다시 확인해 주세요. 영문과 숫자로 되어 있습니다.");
      if (!pw) errs.push("비밀번호를 적어 주세요.");
      if (errs.length) return showErrors(errs);
      remote(function () { return B.signIn(id, pw); }, function () { var u = me(); return (u ? u.name + " 님, " : "") + "반갑습니다."; }, function () { location.hash = next === "admin" ? "#/admin" : "#/"; });
    },
    signup: function (f) {
      var id = f.loginId.value.trim().toLowerCase(), name = f.name.value.trim(), pw = f.password.value, email = f.email.value.trim(), phone = f.phone.value.trim(), errs = [];
      if (!idOk(id)) errs.push("아이디는 영문 소문자와 숫자로 4자 이상 20자 이하로 적어 주세요.");
      if (!name) errs.push("이름을 적어 주세요.");
      if (pw.length < 8) errs.push("비밀번호를 8자 이상으로 정해 주세요.");
      if (email && !emailOk(email)) errs.push("이메일 주소를 정확히 적어 주세요. 쓰지 않으려면 비워 두세요.");
      if (phone && !phoneOk(phone)) errs.push("휴대폰 번호를 다시 확인해 주세요. 쓰지 않으려면 비워 두세요.");
      if (!f.agree.checked) errs.push("개인정보 이용에 동의하는 칸에 표시해 주세요.");
      if (errs.length) return showErrors(errs);
      remote(function () { return B.signUp({ loginId: id, name: name, password: pw, email: email, phone: phone }); }, "가입 신청을 받았습니다.", function (res) {
        if (res && res.session) { setFlash("가입했습니다. 교회에서 확인하면 교회 회원 자료를 보실 수 있습니다."); location.hash = "#/"; }
        else setFlash("가입 신청은 받았지만 아직 로그인할 수 없습니다. 서버의 이메일 확인 설정이 켜져 있습니다. 교회 사무실에 알려 주세요.");
      });
    },
    contact: function (f) {
      var u = me(), email = f.email.value.trim(), phone = f.phone.value.trim(), errs = []; if (!u) return;
      if (email && !emailOk(email)) errs.push("이메일 주소를 정확히 적어 주세요. 쓰지 않으려면 비워 두세요.");
      if (phone && !phoneOk(phone)) errs.push("휴대폰 번호를 다시 확인해 주세요. 쓰지 않으려면 비워 두세요.");
      if (errs.length) return showErrors(errs);
      if (REMOTE) return remote(function () { return B.setContact(email, phone); }, "연락처를 저장했습니다.");
      u.email = email; u.phone = phone; done("연락처를 저장했습니다.");
    },
    name: function (f) {
      var u = me(), name = f.name.value.trim(); if (!u) return;
      if (!name) return showErrors(["이름을 적어 주세요."]);
      if (name.length > 40) return showErrors(["이름을 40자 이하로 적어 주세요."]);
      if (name === u.name) return toast("지금 이름과 같습니다.");
      var msg = "이름을 " + name + "(으)로 바꿨습니다.";
      if (REMOTE) return remote(function () { return B.setName(name); }, msg);
      u.name = name; log("이름 변경", name); done(msg);
    },
    link: function (f) {
      var email = f.email.value.trim();
      if (!emailOk(email)) return showErrors(["이메일 주소를 정확히 적어 주세요."]);
      remote(function () { return B.sendLink(email); }, "메일을 보냈습니다.", function () { setFlash("로그인 주소를 메일로 보냈습니다. 받은 편지에서 주소를 누르면 바로 들어옵니다."); });
    },
    upload: function (f, mode) {
      var u = me(); if (!u) return;
      var draft = mode === "draft", errs = [], v = function (n) { return f[n].value.trim(); };
      var file = f.file.files[0], url = v("externalUrl"), old = f.id ? byId("resources", f.id.value) : null;
      if (old && !(old.ownerId === u.id || isStaff(u))) return toast("권한이 없습니다.");
      if (!v("title")) errs.push("제목을 적어 주세요.");
      if (url && !safeUrl(url)) errs.push("인터넷 주소는 https:// 로 시작하는 주소를 적어 주세요.");
      if (file) {
        var ext = file.name.split(".").pop().toLowerCase();
        if (C.fileTypes.indexOf(ext) < 0) errs.push("올릴 수 없는 파일 종류입니다. PDF, 문서, 사진 파일을 골라 주세요.");
        if (file.size > C.maxFileMB * 1048576) errs.push("파일이 너무 큽니다. " + C.maxFileMB + "MB보다 작은 파일을 골라 주세요.");
      }
      if (!draft) {
        if (!v("desc")) errs.push("설명을 적어 주세요.");
        if (!url && !file && !v("body") && !(old && old.fileName)) errs.push("인터넷 주소, 파일, 본문 가운데 하나는 넣어 주세요.");
        if (!v("rights")) errs.push("저작권, 이용 허락 칸을 적어 주세요.");
        if (!f.agree.checked) errs.push("자료를 올릴 권리가 있음을 확인하는 칸에 표시해 주세요.");
      }
      if (errs.length) return showErrors(errs);
      var vis = window.VISIBILITY.indexOf(v("visibility")) >= 0 ? v("visibility") : "교회 회원";
      if ((vis === "관리자 전용" && !isAdmin(u)) || (vis === "교사 전용" && !isStaff(u))) vis = "교회 회원";
      var status = draft ? "임시저장" : isStaff(u) ? "공개" : "검토중", cleanUrl = url ? safeUrl(url) : "";
      var msg = draft ? "임시로 저장했습니다. 나의 학습에서 이어서 쓸 수 있습니다." : isStaff(u) ? "자료를 공개했습니다." : "제출했습니다. 담당자가 살펴본 뒤 공개합니다.";
      if (REMOTE) {
        var row = { title: v("title"), description: v("desc"), program_id: v("programId") || null, category: v("category"), type: v("type"), author: v("author"), verses: v("verses"), visibility: vis, access: f.approval.checked ? "approval" : "instant", rights: v("rights"), status: status };
        var content = { body: v("body"), externalUrl: cleanUrl };
        return remote(function () { return B.saveResource(old ? old.id : null, row, content, file); }, msg, function (rid) { location.hash = "#/resource/" + rid; });
      }
      var r = old || { id: uid("r"), ownerId: u.id };
      r.title = v("title"); r.desc = v("desc"); r.programId = v("programId"); r.category = v("category"); r.type = v("type");
      r.externalUrl = cleanUrl; if (file) r.fileName = file.name;
      r.body = v("body") ? [["내용", v("body")]] : []; r.author = v("author"); r.verses = v("verses");
      r.visibility = vis; r.access = f.approval.checked ? "approval" : "instant"; r.rights = v("rights");
      r.status = status; r.version = (r.version || 0) + 1;
      if (!old) db.resources.push(r);
      log(draft ? "자료 임시저장" : "자료 제출", r.title); save();
      location.hash = "#/resource/" + r.id; render(); toast(msg);
    }
  };

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-action]"); if (!el || el.tagName === "FORM") return;
    var fn = A[el.dataset.action]; if (fn) { e.preventDefault(); if (!busy) fn(el.dataset.id, el); }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target, fn = F[f.dataset.form]; if (!fn) return;
    e.preventDefault(); if (!busy) fn(f, e.submitter ? e.submitter.value : "");
  });
  document.addEventListener("change", function (e) {
    var el = e.target, kind = el.dataset.change;
    if (kind === "showpw") { document.getElementById(el.dataset.target).type = el.checked ? "text" : "password"; return; }
    if (kind !== "role" && kind !== "status") return;
    var u = me(), m = byId("users", el.dataset.id), names = kind === "role" ? ROLE : STATUS;
    if (!isAdmin(u) || !m || m.id === u.id || !names[el.value]) return render();
    var patch = {}; patch[kind] = el.value;
    var msg = m.name + " 님: " + names[el.value];
    if (REMOTE) return remote(function () { return B.memberSet(m.id, patch); }, msg);
    m[kind] = el.value; log("회원 구분 변경", m.name + ", " + names[el.value]); done(msg);
  });
  window.addEventListener("hashchange", function () { if (ready) render(); });

  /* ---------- 시작 ---------- */
  load(); applyPrefs();
  if (!REMOTE) { ready = true; render(); return; }
  document.querySelector(".foot").hidden = true;
  app.innerHTML = "<h1>불러오는 중입니다</h1><p>잠시만 기다려 주세요.</p>";
  B.init(function (userId) {
    if (ready && !busy && userId !== db.session.userId) refresh().then(render).catch(function () {});
  }).then(refresh).then(function () { ready = true; render(); }).catch(function (e) {
    console.error(e);
    app.innerHTML = '<h1>연결하지 못했습니다</h1><div class="notice-box err"><p>' + esc(B.friendly(e)) + '</p></div><div class="actions"><button class="btn btn-primary" data-action="reload">다시 불러오기</button></div>';
  });
})();

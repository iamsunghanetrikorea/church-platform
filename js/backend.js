/* 늘사랑 배움 센터: Supabase 연결
 * data.js 의 supabaseUrl, supabaseAnonKey 가 채워져 있을 때만 켜집니다. 비어 있으면 체험 모드로 동작합니다. */
window.Backend = (function () {
  "use strict";
  var C = window.CONFIG, sb = null, BUCKET = "resources";
  var enabled = !!(C.supabaseUrl && C.supabaseAnonKey);

  function q(p) { return p.then(function (r) { if (r.error) throw r.error; return r.data; }); }
  /* 서버 시각(UTC)을 이 기기의 날짜로 바꿉니다. 날짜만 있는 값은 그대로 둡니다. */
  function day(s) {
    if (!s) return "";
    if (String(s).length <= 10) return String(s);
    var d = new Date(s); if (isNaN(d)) return String(s).slice(0, 10);
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function one(x) { return Array.isArray(x) ? x[0] || null : x || null; }
  function authEmail(id) { id = String(id).trim().toLowerCase(); return id.indexOf("@") >= 0 ? id : id + "@" + C.idEmailDomain; }
  function back() { return location.origin + location.pathname; }

  function loadScript() {
    return new Promise(function (res, rej) {
      if (window.supabase) return res();
      var s = document.createElement("script");
      s.src = C.supabaseScript; s.onload = res; s.onerror = function () { rej(new Error("Failed to fetch")); };
      document.head.appendChild(s);
    });
  }

  function init(onUser) {
    return loadScript().then(function () {
      sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      sb.auth.onAuthStateChange(function (ev, session) {
        // 이 안에서 바로 서버를 부르면 멈출 수 있어 한 박자 늦춥니다.
        setTimeout(function () { onUser(session ? session.user.id : null); }, 0);
      });
    });
  }

  /* 화면이 쓰는 모양으로 한꺼번에 읽어 옵니다. 볼 수 없는 행은 서버가 걸러서 보냅니다. */
  function loadAll() {
    return sb.auth.getSession().then(function (r) {
      var uid = r.data.session ? r.data.session.user.id : null, none = Promise.resolve([]);
      return Promise.all([
        uid ? q(sb.from("profiles").select("*").order("created_at")) : none,
        q(sb.from("programs").select("*").eq("active", true).order("sort_order")),
        q(sb.from("resources").select("*, resource_contents(*)").order("created_at")),
        q(sb.from("courses").select("*").order("start_at")),
        q(sb.rpc("course_counts")),
        q(sb.from("notices").select("*").order("published_at", { ascending: false }).limit(20)),
        uid ? q(sb.from("resource_requests").select("*").order("requested_at")) : none,
        uid ? q(sb.from("enrollments").select("*").order("requested_at")) : none,
        uid ? q(sb.from("favorites").select("*").eq("user_id", uid).order("created_at")) : none,
        uid ? q(sb.from("learning_progress").select("*").eq("user_id", uid).order("updated_at")) : none,
        uid ? q(sb.from("recent_views").select("*").eq("user_id", uid).order("viewed_at")) : none,
        uid ? q(sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(50)) : none
      ]).then(function (a) {
        var counts = {}; a[4].forEach(function (x) { counts[x.course_id] = x.approved; });
        function link(x) { return { userId: x.user_id, resourceId: x.resource_id, at: day(x.created_at || x.updated_at || x.viewed_at) }; }
        return {
          session: { userId: uid },
          users: a[0].map(function (x) { return { id: x.id, name: x.name, role: x.role, status: x.status, loginId: x.login_id || "", email: x.contact_email || "", phone: x.phone || "" }; }),
          programs: a[1].map(function (x) { return { id: x.id, name: x.name, desc: x.description, icon: x.icon, managerId: x.manager_id }; }),
          resources: a[2].map(function (x) {
            var c = one(x.resource_contents) || {};
            return { id: x.id, title: x.title, desc: x.description, category: x.category, type: x.type, programId: x.program_id || "", author: x.author, target: x.target, verses: x.verses,
              ownerId: x.owner_id, rights: x.rights, visibility: x.visibility, access: x.access, status: x.status, note: x.note, version: x.version,
              body: c.body ? [["내용", c.body]] : [], externalUrl: c.external_url || "", storageKey: c.storage_key || "", fileName: c.file_name || "", related: [] };
          }),
          courses: a[3].map(function (x) { return { id: x.id, programId: x.program_id, title: x.title, desc: x.description, place: x.place, managerId: x.manager_id, managerName: x.manager_name, capacity: x.capacity, startAt: x.start_at, endAt: x.end_at, deadline: x.registration_deadline, status: x.status }; }),
          courseCounts: counts,
          notices: a[5].map(function (x) { return { id: x.id, title: x.title, body: x.body, publishedAt: day(x.published_at) }; }),
          requests: a[6].map(function (x) { return { id: x.id, resourceId: x.resource_id, userId: x.user_id, status: x.status, reason: x.reason, requestedAt: day(x.requested_at) }; }),
          enrollments: a[7].map(function (x) { return { id: x.id, courseId: x.course_id, userId: x.user_id, status: x.status, reason: x.reason, requestedAt: day(x.requested_at) }; }),
          favorites: a[8].map(link), progress: a[9].map(link), recent: a[10].map(link),
          logs: a[11].map(function (x) { return { id: x.id, actorId: x.actor_id, action: x.action, target: x.target, at: day(x.created_at) }; })
        };
      });
    });
  }

  function uidNow() { return sb.auth.getSession().then(function (r) { if (!r.data.session) throw new Error("NOT_MEMBER"); return r.data.session.user.id; }); }

  var api = {
    enabled: enabled, init: init, loadAll: loadAll,

    /* 아이디는 로그인용 주소로 바꿔서 씁니다. '@'가 들어 있으면 이메일로 가입한 계정으로 봅니다. */
    signIn: function (idOrEmail, password) { return q(sb.auth.signInWithPassword({ email: authEmail(idOrEmail), password: password })); },
    signUp: function (m) {
      return q(sb.auth.signUp({ email: authEmail(m.loginId), password: m.password, options: { data: { name: m.name, login_id: m.loginId, contact_email: m.email || "", phone: m.phone || "" } } }));
    },
    setContact: function (email, phone) { return q(sb.rpc("set_my_contact", { p_email: email, p_phone: phone })); },
    sendLink: function (email) { return q(sb.auth.signInWithOtp({ email: email, options: { shouldCreateUser: false, emailRedirectTo: back() } })); },
    signOut: function () { return q(sb.auth.signOut()); },

    toggle: function (table, resourceId, on) {
      return uidNow().then(function (uid) {
        return on ? q(sb.from(table).upsert({ user_id: uid, resource_id: resourceId }))
          : q(sb.from(table).delete().eq("user_id", uid).eq("resource_id", resourceId));
      });
    },
    viewed: function (resourceId) {
      return uidNow().then(function (uid) { return q(sb.from("recent_views").upsert({ user_id: uid, resource_id: resourceId, viewed_at: new Date().toISOString() })); });
    },

    requestApply: function (resourceId) { return q(sb.from("resource_requests").insert({ resource_id: resourceId })); },
    requestSet: function (id, status, reason) { return q(sb.from("resource_requests").update({ status: status, reason: reason || "" }).eq("id", id).select("id")).then(mustChange); },

    enroll: function (courseId) { return q(sb.rpc("enroll", { p_course: courseId })); },
    enrollCancel: function (id) { return q(sb.rpc("cancel_enrollment", { p_id: id })); },
    enrollReview: function (id, action, reason) { return q(sb.rpc("review_enrollment", { p_id: id, p_action: action, p_reason: reason || "" })); },

    resourceStatus: function (id, status, note) { return q(sb.from("resources").update({ status: status, note: note || "" }).eq("id", id).select("id")).then(mustChange); },
    /* 자료 저장: 자료 행, 내용 행, 파일 순서로 저장하고 자료 id 를 돌려줍니다. */
    saveResource: function (id, row, content, file) {
      var save = id ? q(sb.from("resources").update(row).eq("id", id).select("id")).then(mustChange).then(function () { return id; })
        : q(sb.from("resources").insert(row).select("id").single()).then(function (d) { return d.id; });
      return save.then(function (rid) {
        var up = Promise.resolve(null);
        if (file) {
          var ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
          var key = rid + "/" + (window.crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + "." + ext;
          up = q(sb.storage.from(BUCKET).upload(key, file, { contentType: file.type || undefined, upsert: false })).then(function () { return key; });
        }
        return up.then(function (key) {
          var c = { resource_id: rid, body: content.body, external_url: content.externalUrl };
          if (key) { c.storage_key = key; c.file_name = file.name.slice(0, 120); }
          return q(sb.from("resource_contents").upsert(c));
        }).then(function () { return rid; });
      });
    },
    fileUrl: function (key) { return q(sb.storage.from(BUCKET).createSignedUrl(key, 300)).then(function (d) { return d.signedUrl; }); },

    memberSet: function (id, patch) { return q(sb.from("profiles").update(patch).eq("id", id).select("id")).then(mustChange); },
    setName: function (name) { return q(sb.rpc("set_my_name", { p_name: name })); },
    noticeAdd: function (title, body) { return q(sb.from("notices").insert({ title: title, body: body })); },
    /* 자료 지우기: 저장소의 파일을 먼저 지우고 자료를 지웁니다. 내용, 신청, 즐겨찾기 기록은 함께 지워집니다. */
    resourceDel: function (id) {
      var st = sb.storage.from(BUCKET);
      return q(st.list(id, { limit: 100 })).then(function (files) {
        var keys = (files || []).map(function (f) { return id + "/" + f.name; });
        return keys.length ? q(st.remove(keys)) : null;
      }).then(function () { return q(sb.from("resources").delete().eq("id", id).select("id")); }).then(mustChange);
    },
    courseDel: function (id) { return q(sb.from("courses").delete().eq("id", id).select("id")).then(mustChange); },
    noticeDel: function (id) { return q(sb.from("notices").delete().eq("id", id)); },
    courseAdd: function (row) { return q(sb.from("courses").insert(row)); },

    /* 서버 오류를 어르신이 읽기 쉬운 말로 바꿉니다. */
    friendly: function (e) {
      var m = String((e && (e.message || e.error_description)) || e || ""), code = e && e.code;
      if (/DUPLICATE/.test(m) || code === "23505") return "이미 신청하셨습니다.";
      if (/FULL/.test(m)) return "정원이 차서 승인할 수 없습니다.";
      if (/CLOSED/.test(m)) return "신청 기간이 지났습니다.";
      if (/REASON_REQUIRED/.test(m)) return "사유를 적어 주세요.";
      if (/BAD_NAME/.test(m)) return "이름을 1자 이상 40자 이하로 적어 주세요.";
      if (/Could not find the function/i.test(m) || code === "PGRST202") return "서버에 이 기능이 아직 설치되지 않았습니다. 관리자에게 알려 주세요.";
      if (/NOT_MEMBER/.test(m)) return "가입 승인을 받은 뒤에 이용하실 수 있습니다.";
      if (/NOT_PENDING|NOT_ACTIVE|NO_CHANGE/.test(m)) return "이미 처리된 내용입니다. 화면을 새로 불러왔습니다.";
      if (/FORBIDDEN|row-level security|permission denied/i.test(m) || code === "42501") return "권한이 없습니다.";
      if (/Invalid login credentials/i.test(m)) return "아이디나 비밀번호가 맞지 않습니다. 다시 확인해 주세요.";
      if (/Email not confirmed/i.test(m)) return "가입 확인이 아직 끝나지 않았습니다. 교회 사무실에 문의해 주세요.";
      if (/already registered|already been registered/i.test(m)) return "이미 쓰고 있는 아이디입니다. 다른 아이디를 적어 주세요.";
      if (/BAD_EMAIL/.test(m)) return "이메일 주소를 정확히 적어 주세요.";
      if (/BAD_PHONE/.test(m)) return "휴대폰 번호를 다시 확인해 주세요.";
      if (/email address .* is invalid|invalid format|validate email/i.test(m)) return "이 아이디로는 가입할 수 없습니다. 관리자에게 알려 주세요.";
      if (/signups? (are )?disabled|not allowed/i.test(m) && !/otp/i.test(m)) return "지금은 가입을 받지 않습니다. 교회 사무실에 문의해 주세요.";
      if (/Password should be|weak/i.test(m)) return "비밀번호를 8자 이상으로 정해 주세요.";
      if (/rate limit|too many/i.test(m)) return "잠시 뒤에 다시 눌러 주세요.";
      if (/Signups not allowed for otp|user not found/i.test(m)) return "가입되지 않은 이메일입니다.";
      if (/mime type|not supported/i.test(m)) return "올릴 수 없는 파일 종류입니다.";
      if (/exceeded the maximum|too large|Payload/i.test(m)) return "파일이 너무 큽니다.";
      if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "인터넷 연결을 확인한 뒤 다시 눌러 주세요.";
      return "처리하지 못했습니다. 잠시 뒤 다시 눌러 주세요.";
    }
  };
  function mustChange(rows) { if (!rows || !rows.length) throw new Error("NO_CHANGE"); return rows; }
  return api;
})();

/* 늘사랑 배움 센터: 설정과 체험용 예시 데이터
 * 아래 자료·일정·회원은 모두 화면 확인용 예시입니다. 실제 내용은 교회 담당자가 확정해 등록합니다. */
window.CONFIG = {
  churchName: "늘사랑교회",
  appName: "늘사랑 배움 센터",
  helpContact: "",          // 예: "교회 사무실 02-000-0000". 비워 두면 일반 안내 문구가 나옵니다.
  maxFileMB: 20,
  fileTypes: ["pdf", "docx", "pptx", "xlsx", "jpg", "jpeg", "png"],
  storageKey: "baeumteo.v1",
  // Supabase 연결: 두 값을 채우면 서버 모드로, 비워 두면 체험 모드로 동작합니다. (supabase/설정방법.md 참고)
  supabaseUrl: "https://vjwhtjlkbazqgtqakkoh.supabase.co",         // 예: "https://abcdefgh.supabase.co"
  supabaseAnonKey: "sb_publishable_AUUKCjgVuoMl-78lFB1xfg_CowuubX3",     // Project Settings > API 의 anon(public) 키. service_role 키는 절대 넣지 않습니다.
  supabaseScript: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
  // 아이디로 가입한 분의 로그인용 주소 꼬리표. 실제로 메일이 가지 않는 주소여야 하며, 정한 뒤에는 바꾸지 않습니다.
  idEmailDomain: "member.neulsarang.invalid"
};

window.CATEGORIES = ["구약", "신약", "성경 인물", "주제별 공부", "통독"];
window.TYPES = ["교재", "강의 영상", "발표자료", "워크시트", "참고문서", "이미지", "외부 링크"];
window.VISIBILITY = ["전체 공개", "교회 회원", "승인된 신청자", "교사 전용", "관리자 전용"];

window.SEED = {
  users: [
    { id: "u1", name: "김성도", role: "member", status: "active" },
    { id: "u2", name: "이리더", role: "leader", status: "active" },
    { id: "u3", name: "박관리", role: "admin", status: "active" },
    { id: "u4", name: "최성도", role: "member", status: "active" }
  ],
  programs: [
    { id: "p1", name: "일대일 제자양육", icon: "people", desc: "양육 교재와 영상으로 한 단계씩 함께 배웁니다.", managerId: "u2" },
    { id: "p2", name: "LMC 교육", icon: "openbook", desc: "과정별 교재, 강의 영상, 교육 일정을 봅니다.", managerId: "u2" },
    { id: "p3", name: "새식구 교육", icon: "sprout", desc: "교회 소개와 기초 신앙 교재를 봅니다.", managerId: "u2" },
    { id: "p4", name: "교회학교", icon: "school", desc: "부서별 교재, 영상, 교사 자료를 봅니다.", managerId: "u2" }
  ],
  resources: [
    { id: "r1", title: "창세기 개관", category: "구약", type: "교재", desc: "창세기의 큰 흐름을 네 부분으로 나누어 살펴봅니다.", author: "교육부", target: "모든 성도", verses: "창세기 1장, 12장, 37장", ownerId: "u2", rights: "교회 자체 제작", visibility: "전체 공개", access: "instant", status: "공개",
      body: [["이 교재의 흐름", "창조, 타락, 족장들의 이야기, 요셉의 이야기 순서로 읽습니다."], ["함께 나눌 질문", "이번 주에 읽은 본문에서 마음에 남은 장면은 무엇입니까? 그 장면이 오늘 나의 생활과 어떻게 이어집니까?"]] },
    { id: "r2", title: "마가복음 함께 읽기", category: "신약", type: "교재", desc: "마가복음을 여덟 주 동안 나누어 읽는 소그룹 교재입니다.", author: "교육부", target: "소그룹", verses: "마가복음 1장부터 16장", ownerId: "u2", rights: "교회 자체 제작", visibility: "승인된 신청자", access: "approval", status: "공개",
      body: [["읽는 방법", "한 주에 두 장씩 소리 내어 읽고, 예수님이 하신 일과 하신 말씀을 한 가지씩 적어 봅니다."], ["모임 순서", "함께 읽기, 느낀 점 나누기, 한 주 동안 실천할 일 정하기, 서로를 위한 기도."]] },
    { id: "r3", title: "다윗의 생애", category: "성경 인물", type: "교재", desc: "목동에서 왕이 되기까지 다윗의 삶을 따라갑니다.", author: "교육부", target: "모든 성도", verses: "사무엘상 16장, 사무엘하 7장", ownerId: "u2", rights: "교회 자체 제작", visibility: "교회 회원", access: "instant", status: "공개",
      body: [["살펴볼 장면", "기름 부음 받는 장면, 골리앗 앞에 선 장면, 광야에서 지낸 시간, 왕으로 세워지는 장면."], ["함께 나눌 질문", "기다림의 시간에 다윗은 무엇을 붙들었습니까?"]] },
    { id: "r4", title: "기도 생활 점검표", category: "주제별 공부", type: "워크시트", desc: "한 주 동안의 기도 시간을 스스로 적어 보는 양식입니다.", author: "교육부", target: "모든 성도", verses: "", ownerId: "u2", rights: "교회 자체 제작", visibility: "교회 회원", access: "instant", status: "공개",
      body: [["쓰는 방법", "날마다 기도한 시간과 기도 제목을 한 줄씩 적습니다. 한 주가 끝나면 응답받은 일에 표시합니다."]] },
    { id: "r5", title: "성경 통독 계획표", category: "통독", type: "참고문서", desc: "하루 분량을 정해 꾸준히 읽도록 돕는 계획표 양식입니다.", author: "교육부", target: "모든 성도", verses: "", ownerId: "u2", rights: "교회 자체 제작", visibility: "전체 공개", access: "instant", status: "공개",
      body: [["쓰는 방법", "읽은 날에 표시합니다. 밀린 날이 있어도 오늘 분량부터 다시 시작합니다."]] },
    { id: "r6", title: "일대일 제자양육 첫걸음", programId: "p1", category: "주제별 공부", type: "교재", desc: "양육을 시작하는 분을 위한 안내 교재입니다.", author: "양육부", target: "양육 신청자", verses: "", ownerId: "u2", rights: "교회 자체 제작", visibility: "승인된 신청자", access: "approval", status: "공개",
      body: [["양육은 이렇게 진행합니다", "양육자와 한 주에 한 번 만나 교재를 함께 읽고 이야기를 나눕니다. 세부 단계는 담당자가 안내합니다."]] },
    { id: "r7", title: "새식구 환영 안내", programId: "p3", category: "주제별 공부", type: "교재", desc: "처음 오신 분께 교회 생활을 안내합니다.", author: "새가족부", target: "새식구", verses: "", ownerId: "u2", rights: "교회 자체 제작", visibility: "전체 공개", access: "instant", status: "공개",
      body: [["환영합니다", "새식구 교육 일정과 장소는 교육 신청 화면에서 확인할 수 있습니다. 궁금한 점은 담당자에게 편하게 물어보세요."]] },
    { id: "r8", title: "교회학교 교사 지침", programId: "p4", category: "주제별 공부", type: "참고문서", desc: "교사만 볼 수 있는 자료입니다.", author: "교회학교", target: "교사", verses: "", ownerId: "u2", rights: "교회 자체 제작", visibility: "교사 전용", access: "instant", status: "공개",
      body: [["교사 지침", "부서와 연령 구분, 보호자 동의 절차는 관리자가 설정한 내용을 따릅니다."]] },
    { id: "r9", title: "LMC 교육 안내", programId: "p2", category: "주제별 공부", type: "참고문서", desc: "LMC 교육의 정식 명칭과 세부 과정은 교회 담당자가 확정한 뒤 올립니다.", author: "교육부", target: "모든 성도", verses: "", ownerId: "u2", rights: "교회 자체 제작", visibility: "교회 회원", access: "instant", status: "공개",
      body: [["안내", "세부 교육 내용과 기간은 담당자가 확정하는 대로 이곳에 올립니다."]] },
    { id: "v1", title: "창세기 개관 강의", category: "구약", type: "강의 영상", desc: "창세기 개관 교재와 함께 보는 강의입니다.", author: "교육부", target: "모든 성도", verses: "창세기 1장", ownerId: "u2", rights: "교회 자체 제작", visibility: "전체 공개", access: "instant", status: "공개", externalUrl: "", related: ["r1"] },
    { id: "v2", title: "새식구 교육 영상", programId: "p3", category: "주제별 공부", type: "강의 영상", desc: "새식구 교육 때 함께 보는 영상입니다.", author: "새가족부", target: "새식구", verses: "", ownerId: "u2", rights: "교회 자체 제작", visibility: "교회 회원", access: "instant", status: "공개", externalUrl: "", related: ["r7"] },
    { id: "r10", title: "감사 묵상 나눔 양식", category: "주제별 공부", type: "워크시트", desc: "소그룹에서 감사 제목을 나눌 때 쓰는 양식입니다.", author: "김성도", target: "소그룹", verses: "", ownerId: "u1", rights: "직접 만든 자료", visibility: "교회 회원", access: "instant", status: "검토중",
      body: [["쓰는 방법", "한 주 동안 감사한 일 세 가지를 적고 모임에서 나눕니다."]] }
  ],
  courses: [
    { id: "c1", programId: "p1", title: "일대일 제자양육", desc: "양육자와 일대일로 만나 배웁니다. 양육자 연결은 담당자 승인 뒤 안내합니다.", place: "교육관", managerId: "u2", capacity: 12, startAt: "2027-01-10", endAt: "2027-04-25", deadline: "2026-12-27", status: "모집중" },
    { id: "c2", programId: "p2", title: "LMC 교육", desc: "세부 교육 내용은 교회 담당자가 확정한 뒤 안내합니다.", place: "교육관", managerId: "u2", capacity: 20, startAt: "2027-01-17", endAt: "2027-03-28", deadline: "2027-01-03", status: "모집중" },
    { id: "c3", programId: "p3", title: "새식구 교육", desc: "교회에 처음 오신 분을 위한 교육입니다.", place: "새가족실", managerId: "u2", capacity: 15, startAt: "2026-12-13", endAt: "2027-01-03", deadline: "2026-12-10", status: "모집중" },
    { id: "c4", programId: "p4", title: "교회학교 교사 교육", desc: "새 학기 교사로 섬기실 분을 위한 교육입니다.", place: "교육관", managerId: "u2", capacity: 2, startAt: "2026-12-20", endAt: "2026-12-27", deadline: "2026-12-17", status: "모집중" }
  ],
  enrollments: [
    { id: "e1", courseId: "c4", userId: "u4", status: "승인", requestedAt: "2026-12-01", reviewedAt: "2026-12-02" }
  ],
  requests: [],
  progress: [],
  favorites: [],
  recent: [],
  notices: [
    { id: "n1", title: "새 학기 교육 신청을 받습니다", body: "교육 신청 화면에서 과정을 고르고 신청하기를 누르시면 됩니다. 어려우시면 교육 담당자에게 말씀해 주세요.", publishedAt: "2026-12-01" }
  ],
  logs: [],
  session: { userId: null },
  prefs: { size: 1, contrast: false }
};

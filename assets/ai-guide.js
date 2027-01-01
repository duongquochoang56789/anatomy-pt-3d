// AnatomyPT 3D · Trợ lý AI Hoàng Dương
// Trợ lý hội thoại tự nhiên giúp người dùng làm quen app, khám phá bài tập 3D, cơ giải phẫu và điều khiển cảnh trực tiếp.

const AI_GREET_KEY = "anatomypt_ai_greeted_v2";
const AI_HISTORY_KEY = "anatomypt_ai_history_v1";

const REGION_VI = {
  dau: "Đầu & cổ",
  vai: "Vai, ngực & lưng trên",
  canh: "Cánh tay & cẳng tay",
  tay: "Bàn tay",
  than: "Thân mình & lõi bụng",
  hong: "Hông & đùi",
  cang: "Gối & cẳng chân",
  chan: "Bàn chân",
};

const SYSTEM_VI = {
  co: "Cơ",
  xuong: "Xương",
  khop: "Khớp & dây chằng",
  tk: "Dây thần kinh",
  can: "Cân mạc",
};

const BASE_COM_BAIS = new Set(["tt-dung", "tt-squat", "tt-gap-hong", "tt-mot-chan", "tt-di"]);

function stripAccent(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s+/_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function norm(str) {
  return stripAccent(str);
}

function tokenize(str) {
  return norm(str).split(" ").filter((t) => t.length > 1);
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function goldTitle(t) {
  return `<strong>${escapeHtml(t)}</strong>`;
}

function fmtVnLabel(key) {
  const info = window.appGP?.DL?.[key];
  return info?.v || key;
}

function getContext() {
  const gp = window.appGP;
  if (!gp) return { gp: null, mode: "loading" };
  const T = gp.T || {};
  if (T.bai) {
    const bai = T.bai;
    const isCD = !!gp.CD?.[bai];
    const isNTT = !!gp.NTT?.[bai] || BASE_COM_BAIS.has(bai);
    const info = gp.BT?.[bai] || gp.CD?.[bai] || gp.NTT?.[bai];
    const title = info?.ten || (bai === "tt-di" ? "Đi bộ cơ bản" : bai);
    if (isCD) return { gp, mode: "cd", id: bai, title, info };
    if (isNTT) return { gp, mode: "tt", id: bai, title, info };
    return { gp, mode: "bai", id: bai, title, info };
  }
  if (T.chon?.t) {
    const key = T.chon.t;
    const info = gp.DL?.[key];
    return { gp, mode: "co", id: key, title: info?.v || key, info };
  }
  return { gp, mode: "home" };
}

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.webdriver;
  } catch (_) {
    return !!navigator.webdriver;
  }
}

function showToastSafe(msg) {
  const el = document.getElementById("thongBao");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("hien");
  clearTimeout(showToastSafe._t);
  showToastSafe._t = setTimeout(() => el.classList.remove("hien"), 2200);
}

function setThemeById(id) {
  window.dispatchEvent(new CustomEvent("anatomy:setTheme", { detail: id }));
}

function openExerciseById(id) {
  const gp = window.appGP;
  if (!gp || !id) return false;
  if (gp.BT?.[id]) {
    gp.moBai(id);
    return true;
  }
  if (gp.CD?.[id]) {
    const btn = document.querySelector(`#cd [data-bai="${CSS.escape(id)}"]`);
    if (btn) btn.click();
    else gp.moBai(id);
    return true;
  }
  if (gp.NTT?.[id]) {
    const parentBai = gp.NTT[id].bai;
    gp.moBai(parentBai);
    setTimeout(() => {
      const btn = document.querySelector(`#phai [data-nghe="${CSS.escape(id)}"]`);
      if (btn) {
        const det = btn.closest("details");
        if (det) det.open = true;
        btn.click();
      }
    }, 110);
    return true;
  }
  if (BASE_COM_BAIS.has(id)) {
    gp.moBai(id);
    return true;
  }
  return false;
}

function openMuscleById(key) {
  const gp = window.appGP;
  if (!gp || !key || !gp.DL?.[key]) return false;
  gp.chon(key, null, true);
  return true;
}

// ── Catalog search helpers ──────────────────────────────────────────────────

function getAllExercises() {
  const gp = window.appGP;
  if (!gp?.BT) return [];
  return Object.entries(gp.BT).map(([id, v]) => {
    const chinhNames = (v.chinh || []).map((k) => gp.DL?.[k]?.v || "").filter(Boolean);
    const phuNames = (v.phu || []).map((k) => gp.DL?.[k]?.v || "").filter(Boolean);
    return {
      id,
      ten: v.ten || id,
      en: v.en || "",
      nhomCd: v.nhom?.cd || "",
      nhomNh: v.nhom?.nh || "",
      chinh: v.chinh || [],
      phu: v.phu || [],
      chinhNames,
      phuNames,
      text: norm([v.ten, v.en, v.nhom?.cd, v.nhom?.nh, ...chinhNames, ...phuNames].join(" ")),
      raw: v,
    };
  });
}

function findExercisesByQuery(qNorm, limit = 5) {
  const list = getAllExercises();
  const qTokens = tokenize(qNorm);
  if (!qTokens.length) return [];
  const scored = [];
  for (const ex of list) {
    let score = 0;
    const nTen = norm(ex.ten);
    const nEn = norm(ex.en);
    if (nTen === qNorm || nEn === qNorm) score += 120;
    if (nTen.includes(qNorm)) score += 70;
    if (nEn.includes(qNorm)) score += 55;
    for (const t of qTokens) {
      if (nTen.includes(t)) score += 22;
      if (nEn.includes(t)) score += 16;
      if (norm(ex.nhomCd).includes(t)) score += 12;
      if (norm(ex.nhomNh).includes(t)) score += 8;
      if ((ex.chinhNames || []).some((m) => norm(m).includes(t))) score += 14;
      if ((ex.phuNames || []).some((m) => norm(m).includes(t))) score += 7;
    }
    if (score > 0) scored.push({ ex, score });
  }
  scored.sort((a, b) => b.score - a.score || a.ex.ten.length - b.ex.ten.length);
  return scored.slice(0, limit).map((x) => x.ex);
}

function findMusclesByQuery(qNorm, limit = 5) {
  const gp = window.appGP;
  if (!gp?.DL) return [];
  const qTokens = tokenize(qNorm);
  if (!qTokens.length) return [];
  const scored = [];
  for (const [key, info] of Object.entries(gp.DL)) {
    const v = norm(info.v || "");
    const k = norm(info.k || "");
    const la = norm(info.la || "");
    let score = 0;
    if (v === qNorm) score += 100;
    if (v.includes(qNorm)) score += 60;
    if (qTokens.length > 1 && qTokens.every((t) => v.includes(t) || k.includes(t))) score += 48;
    for (const t of qTokens) {
      if (v.includes(t)) score += 24;
      if (k.includes(t)) score += 22;
      if (la.includes(t)) score += 12;
    }
    if (score > 0) {
      if (info.h === "co") score += 6;
      if (info.l === 1) score += 4;
      scored.push({ key, info, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.key);
}

function findPartMotions(qNorm, limit = 4) {
  const gp = window.appGP;
  if (!gp?.CD) return [];
  const qTokens = tokenize(qNorm);
  if (!qTokens.length) return [];
  const scored = [];
  for (const [id, v] of Object.entries(gp.CD)) {
    const hay = norm([v.ten, v.en, v.nhom, v.khop].join(" "));
    let score = 0;
    if (hay.includes(qNorm)) score += 60;
    for (const t of qTokens) if (hay.includes(t)) score += 18;
    if (score > 0) scored.push({ id, v, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

function findBodyLessons(qNorm, limit = 4) {
  const gp = window.appGP;
  if (!gp?.NTT) return [];
  const qTokens = tokenize(qNorm);
  if (!qTokens.length) return [];
  const scored = [];
  for (const [id, v] of Object.entries(gp.NTT)) {
    const hay = norm([v.ten, id].join(" "));
    let score = 0;
    if (hay.includes(qNorm)) score += 60;
    for (const t of qTokens) if (hay.includes(t)) score += 18;
    if (score > 0) scored.push({ id, v, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

function exercisesForMuscleKey(muscleKey) {
  const gp = window.appGP;
  if (!gp?.BT) return [];
  const muscle = gp.DL?.[muscleKey];
  const baseV = muscle?.v || "";
  // short muscle root e.g. "Cơ ngực to" -> "Cơ ngực"
  const root = baseV.replace(/\s*\(.*\)/, "").replace(/\s*(phần|bó|đầu)\b.*/i, "").trim();
  const res = [];
  for (const [id, v] of Object.entries(gp.BT)) {
    let hit = false;
    for (const mk of [...(v.chinh || []), ...(v.phu || []), ...(v.on || [])]) {
      const info = gp.DL?.[mk];
      if (!info) continue;
      const mv = info.v || "";
      if (mk === muscleKey || (root.length > 5 && mv.includes(root))) {
        hit = true;
        break;
      }
    }
    if (hit) res.push({ id, ten: v.ten, nhomCd: v.nhom?.cd, nh: v.nhom?.nh });
  }
  return res;
}

// ── NLU Domain helpers ─────────────────────────────────────────────────────

const GROUP_KEYWORDS = [
  { key: "nguc", test: /\b(nguc|pec|chest|bench|press nguc|dang nguc|ep nguc)\b/, cd: ["ĐẨY NGANG"] },
  { key: "lung", test: /\b(lung|xô|xo|keo|lat|pull|row|deadlift|than tren)\b/, cd: ["KÉO NGANG", "KÉO DỌC"] },
  { key: "chan", test: /\b(chan|dui|mong|glute|squat|gối|goi|bap chan|cang chan|hip|gập hông|gap hong)\b/, cd: ["SQUAT", "GẬP HÔNG"] },
  { key: "vai", test: /\b(vai|deltoid|dang vai|day vai|shoulder)\b/, cd: ["ĐẨY DỌC"] },
  { key: "tay", test: /\b(tay|biceps|triceps|nhi dau|tam dau|khuỷu|khuyu|cang tay|forearm)\b/, cd: [] },
  { key: "bung", test: /\b(bung|core|plank|xoay|chong xoay|abs|oblique|gập bụng|gap bung)\b/, cd: ["CORE", "XOAY VÀ CHỐNG XOAY"] },
];

const LEVEL_KEYWORDS = [
  { name: "Đơn giản hóa", test: /\b(nguoi moi|moi bat dau|de|don gian|co ban|beginner|easy)\b/ },
  { name: "Tiêu chuẩn", test: /\b(tieu chuan|trung cap|standard|co ban nang|ly tuong)\b/ },
  { name: "Power", test: /\b(power|bùng nổ|bung no|bao luc|nang cao|kho|advanced|manh)\b/ },
  { name: "Máy", test: /\b(may|machine|cable|cáp|cap|smith|guided)\b/ },
  { name: "Cô lập bổ trợ", test: /\b(co lap|isolat|bo tro|mot co|dinh hinh)\b/ },
  { name: "Từng bên", test: /\b(tung ben|unilateral|mot ben|mot tay|1 ben|can bang)\b/ },
];

const PAIN_ZONES = [
  { key: "lưng dưới", test: /\b(dau lung duoi|dau lung|low back|lumbar|that lung|đau lưng)\b/ },
  { key: "vai", test: /\b(dau vai|rotator|chop xoay|shoulder)\b/ },
  { key: "gối", test: /\b(dau goi|dau khop goi|knee)\b/ },
  { key: "khuỷu tay", test: /\b(dau khuyu|khuyu|elbow)\b/ },
  { key: "cổ tay", test: /\b(co tay|dau co tay|wrist)\b/ },
  { key: "cổ", test: /\b(dau co|dau co vai|neck)\b/ },
];

// ── Main response builder ──────────────────────────────────────────────────

function buildAssistantReply(userText) {
  const raw = String(userText || "").trim();
  const q = norm(raw);
  const ctx = getContext();
  const gp = ctx.gp;
  const actions = [];
  const chips = [];

  if (!q) {
    return {
      text: "Anh/chị cứ nhắn câu hỏi bất kỳ bằng tiếng Việt tự nhiên nhé. Ví dụ: “Mở Squat tạ đòn”, “Bài tập ngực cho người mới”, hoặc “Hướng dẫn dùng app”.",
      actions,
      chips: ["Hướng dẫn dùng app", "Mở Squat tạ đòn", "Bài tập ngực người mới"],
    };
  }

  // 1. Greeting / identity / author / thanks
  if (/^(xin chao|chao|hi|hello|hey|alo|ad oi|ban oi|tro ly oi)\b/.test(q) || q === "chao ban") {
    return {
      text:
        "Chào anh/chị! Em là **Trợ lý AI của Hoàng Dương**, đồng hành cùng nền tảng **AnatomyPT 3D** — nơi giải phẫu 3D và cơ sinh học tập luyện được biến thành trải nghiệm dễ làm quen.\n\n" +
        "Em có thể giúp anh/chị:\n" +
        "• **Tìm & mở bài tập 3D** kèm kỹ thuật, cơ chính, lỗi thường gặp\n" +
        "• **Khám phá cơ, xương, khớp & trọng tâm** trực tiếp trên mô hình\n" +
        "• **Hướng dẫn dùng app** từng bước cho người mới\n" +
        "• **Điều khiển nhanh** góc xoay, bóc lớp cơ, bật/tắt mũ giáp Iron Man, đổi giao diện",
      actions: [
        { kind: "tour", label: "Tham quan app cùng em (30 giây)" },
        { kind: "example", id: "squat-ta-don", label: "Mở ví dụ: Squat tạ đòn" },
      ],
      chips: ["Làm quen app trong 1 phút", "Tôi đau lưng dưới nên tập gì?", "Bài tập ngực cho người mới"],
    };
  }

  if (/\b(ai tao ra|tac gia|hoang duong|nam tran|vifit|chu so huu|who made)\b/.test(q)) {
    return {
      text:
        "Ứng dụng **AnatomyPT 3D** được xây dựng và phát triển bởi **Hoàng Dương**, dựa trên nền tảng kiến thức giải phẫu mã nguồn mở (BodyParts3D, Z-Anatomy, Brainder, University of Dundee CAHID).\n\n" +
        "Mũ giáp 3D trên mô hình là phiên bản **Iron Man** lấy cảm hứng cơ khí — anh/chị có thể bật/tắt nhanh trong mục **Cài đặt → Mũ giáp Iron Man** hoặc nhắn ngay với em.",
      chips: ["Tắt mũ Iron Man", "Đổi nền tối", "Hướng dẫn sử dụng"],
    };
  }

  if (/^(cam on|thanks|thank you|tks|ok cam on|hay qua|tuyet)\b/.test(q)) {
    return {
      text: "Dạ, rất vui vì giúp được anh/chị! Nếu muốn xem thêm bài tập nào hoặc chỉnh góc 3D khác, anh/chị cứ nhắn em bất cứ lúc nào nhé.",
      chips: ["Mở Deadlift Romania", "Giải thích bóc lớp cơ", "Bài tập bụng an toàn"],
    };
  }

  // 2. Direct app controls via chat
  if (/\b(doi nen|giao dien|che do sang|che do toi|toi chuyen nghiep|xanh phong mo|light|dark|teal)\b/.test(q)) {
    let theme = null;
    if (/\b(toi|dark|den|chuyen nghiep)\b/.test(q)) theme = "dark";
    else if (/\b(xanh|teal|phong mo)\b/.test(q)) theme = "teal";
    else if (/\b(sang|light|y khoa)\b/.test(q)) theme = "light";
    if (theme) {
      setThemeById(theme);
      const label = theme === "dark" ? "Tối chuyên nghiệp" : theme === "teal" ? "Xanh phòng mổ" : "Sáng y khoa";
      return {
        text: `Em đã đổi giao diện sang **${label}** rồi nhé. Anh/chị cũng có thể nhấn phím **T** bất cứ lúc nào để xoay vòng 3 chế độ nền.`,
        actions: [{ kind: "theme", id: theme, label: `Đã áp dụng: ${label}` }],
        chips: ["Xem trước từ phía sau", "Bóc lớp cơ 3", "Hướng dẫn dùng app"],
      };
    }
  }

  if (/\b(boc lop co|boc co|lop co)\b/.test(q)) {
    const m = q.match(/(\d)/);
    const val = m ? Math.max(1, Math.min(5, Number(m[1]))) : null;
    if (val) {
      const inp = document.getElementById("boc");
      if (inp) {
        inp.value = String(val);
        inp.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return {
        text: `Em đã đặt **Bóc lớp cơ tầng ${val}/5** giúp anh/chị. Tầng 1 là toàn bộ cơ nông, tầng 2–4 bóc dần từng lớp sâu, tầng 5 nhìn sâu nhất vào khung xương và cơ sâu.`,
        chips: ["Bóc lớp cơ 1", "Xem xương", "Xoay người sang sau"],
      };
    }
    return {
      text:
        "Thanh **Bóc lớp cơ** nằm ở thanh điều khiển phía dưới, kéo từ **1 đến 5** (hoặc bấm phím `[` và `]` trên bàn phím):\n" +
        "• **1**: Đầy đủ các lớp cơ nông\n" +
        "• **2–4**: Lột dần từng tầng cơ để thấy lớp dưới\n" +
        "• **5**: Nhìn sâu vào hệ cơ sâu và khung xương\n\n" +
        "Anh/chị cũng có thể nhắn trực tiếp: “bóc lớp cơ 3”.",
      chips: ["Bóc lớp cơ 3", "Xem mũ Iron Man", "Đổi nền tối"],
    };
  }

  if (/\b(iron man|mu giap|mat na|mu do|nhen|spider|bat mu|tat mu|bo mu)\b/.test(q)) {
    const sw = document.getElementById("muN1");
    const wantOff = /\b(tat|bo|an|off|go)\b/.test(q);
    const wantOn = /\b(bat|hien|on|mac)\b/.test(q);
    if (sw) {
      const cur = sw.getAttribute("aria-checked") === "true";
      const target = wantOff ? false : wantOn ? true : !cur;
      if (cur !== target) sw.click();
    }
    return {
      text:
        "Mũ giáp **Iron Man 3D** đỏ – vàng kim loại được gắn theo chuyển động đầu nhân vật 3D, tự động ẩn khi anh/chị soi cơ vùng đầu để không che giải phẫu.\n\n" +
        "Bật/tắt linh hoạt bằng mục **Cài đặt → Mũ giáp Iron Man** hoặc nhắn “tắt mũ Iron Man” / “bật mũ Iron Man” với em bất cứ lúc nào.",
      actions: [{ kind: "cam_head", label: "Soi cận mặt trước nhân vật" }],
      chips: ["Soi mặt trước", "Xem xương đầu", "Hướng dẫn dùng app"],
    };
  }

  if (/\b(xoay|goc nhin|nhin tu|phia truoc|phia sau|ben trai|ben phai|trai|phai|reset|ve ban dau|goc ban dau)\b/.test(q) && raw.length < 55) {
    const angles = [
      { test: /\b(truoc|front|mat)\b/, g: "0", label: "chính diện (Trước)" },
      { test: /\b(sau|back|phia sau)\b/, g: "180", label: "phía sau (Sau)" },
      { test: /\b(trai|left)\b/, g: "90", label: "bên trái (Trái)" },
      { test: /\b(phai|right)\b/, g: "-90", label: "bên phải (Phải)" },
    ];
    const hitAngle = angles.find((a) => a.test.test(q));
    if (hitAngle) {
      const btn = document.querySelector(`.goc button[data-g="${hitAngle.g}"]`);
      if (btn) btn.click();
      return {
        text: `Em đã xoay góc nhìn 3D sang **${hitAngle.label}** để anh/chị quan sát rõ hơn. Phím tắt nhanh là **1–4**, phím **R** để trở về góc ban đầu.`,
        chips: ["Bóc lớp cơ 3", "Xoay phía sau", "Giải thích bảng bên phải"],
      };
    }
    if (/\b(reset|ve ban dau|ban dau)\b/.test(q)) {
      document.getElementById("lai")?.click();
      return { text: "Em đã đưa camera về **góc ban đầu** nhé.", chips: ["Mở Squat tạ đòn", "Bật mũ Iron Man"] };
    }
  }

  // 3. Shortcuts
  if (/\b(phim tat|keyboard|shortcut|ban phim)\b/.test(q)) {
    return {
      text:
        "Một số **phím tắt** giúp thao tác nhanh như PT chuyên nghiệp:\n" +
        "• `/` — Tìm kiếm cơ, bài tập, dây thần kinh\n" +
        "• `Space` — Phát / dừng mô phỏng bài tập\n" +
        "• `1` `2` `3` `4` — Góc nhìn Trước / Sau / Trái / Phải\n" +
        "• `[` `]` — Giảm / tăng bóc lớp cơ\n" +
        "• `T` — Đổi nền Sáng / Tối / Xanh phòng mổ\n" +
        "• `R` — Về góc camera ban đầu\n" +
        "• `Esc` — Bỏ chọn hoặc đóng bảng",
      actions: [{ kind: "shortcuts", label: "Mở bảng phím tắt trên màn hình" }],
      chips: ["Hướng dẫn dùng app", "Bóc lớp cơ 2", "Đổi nền tối"],
    };
  }

  // 4. How to use / onboarding / tour
  if (/\b(huong dan|cach dung|cach su dung|lam quen|bat dau|newbie|nguoi moi|tour|tham quan|app nay la gi|dung the nao|su dung the nao|tro giup|help)\b/.test(q) && !/nguoi moi.*(nguc|vai|chan|lung|bai|tap)/.test(q)) {
    return {
      text:
        "Em dẫn anh/chị **làm quen AnatomyPT 3D trong 1 phút** theo 4 bước rất gọn:\n\n" +
        "1. **Xoay & quan sát 3D**: Giữ chuột trái kéo để xoay, giữ chuột phải để di chuyển, lăn chuột để phóng to/thu nhỏ. Trên điện thoại: một ngón để xoay, hai ngón để thu/phóng.\n" +
        "2. **Mở bài tập hoặc bấm trực tiếp vào cơ**: Gõ tên bài vào ô tìm kiếm bên trái (`/`), hoặc bấm vào một bó cơ trên hình để xem nguyên ủy – bám tận – động tác – thần kinh.\n" +
        "3. **Đọc & nghe bảng bên phải**: Có thẻ **Copy link** để gửi học viên, **Lưu bài** ghim vào mục *Đã lưu*, sơ đồ độ nặng theo đoạn và giọng thuyết minh tiếng Việt.\n" +
        "4. **Thanh điều khiển dưới**: Đổi góc nhanh **Trước / Sau / Trái / Phải**, kéo **Bóc lớp cơ 1–5**, bấm **Dừng / 1x / 0,5x** và kéo thanh trượt xem từng đoạn động tác.",
      actions: [
        { kind: "tour", label: "Bật hướng dẫn tương tác trên màn hình" },
        { kind: "example", id: "squat-ta-don", label: "Thực hành ngay với Squat tạ đòn" },
      ],
      chips: ["Phím tắt nhanh", "Bóc lớp cơ 3", "Tôi đau lưng dưới"],
    };
  }

  // 5. Safety / Pain / Injury first (prioritize safety)
  const painHit = PAIN_ZONES.find((z) => z.test.test(q));
  const isPainQuery = /\b(dau|nhon|te|chan thuong|bi an|bi benh|khong thoai mai|chong mat|co tat|chuot rut|injur)\b/.test(q) || !!painHit;
  const wantsMuscleInfo = /\b(co nao|co gi|co chinh|co phu|la gi|chuc nang|nguyen uy|bam tan|dong tac|gioi thieu|tim co|xem co)\b/.test(q);
  if (isPainQuery && !(wantsMuscleInfo && !/\b(tap gi|nen tap|bai tap|dau nen|bi dau)\b/.test(q))) {
    const zone = painHit ? painHit.key : "vùng đang khó chịu";
    const zoneFilter = norm(zone);
    // Try to find a safer/easier variant from the data
    let saferId = null;
    for (const [id, v] of Object.entries(gp?.BT || {})) {
      const dung = norm(v.dung || "");
      if (zone === "lưng dưới" && norm(v.ten).includes("cat") && dung.includes("lung duoi")) {
        saferId = id;
        break;
      }
      if (zone === "vai" && norm(id).includes("hit-dat") && !saferId) {
        saferId = id;
      }
    }
    if (!saferId) {
      // Fallback: find an easy / machine exercise that mentions the zone in its safety stop text
      for (const [id, v] of Object.entries(gp?.BT || {})) {
        const dung = norm(v.dung || "");
        if (dung.includes(zoneFilter) || (zone === "lưng dưới" && dung.includes("lung duoi"))) {
          saferId = id;
          if (v.nhom?.nh === "Máy" || v.nhom?.nh === "Đơn giản hóa") break;
        }
      }
    }
    if (!saferId && gp?.BT?.["squat-om-ta-truoc-nguc-xuong-ghe"]) saferId = "squat-om-ta-truoc-nguc-xuong-ghe";
    const actionsList = [];
    if (saferId && gp?.BT?.[saferId]) {
      actionsList.push({ kind: "example", id: saferId, label: `Mở phương án nhẹ hơn: ${gp.BT[saferId].ten}` });
    } else if (gp?.BT?.["plank"]) {
      actionsList.push({ kind: "example", id: "plank", label: "Mở bài mẫu an toàn: Plank" });
    }
    // find matching body lesson about posture/pain
    const lessonHits = findBodyLessons(zoneFilter + " dau", 1);
    if (lessonHits[0]) {
      actionsList.push({ kind: "tt", id: lessonHits[0].id, label: `Xem bài trọng tâm: ${lessonHits[0].v.ten}` });
    }
    actionsList.push({ kind: "filter_dialog", label: "Lọc các bài ít áp lực lưng/cột sống" });

    return {
      text:
        `⚠️ **Ưu tiên an toàn trước tiên** — em thấy anh/chị nhắc tới ${zone}. Trước khi tập nặng, hãy dừng ngay nếu có **đau nhói**, **tê lan xuống tay/chân**, yếu cơ hoặc chóng mặt, và tham khảo bác sĩ / PT chuyên môn trực tiếp.\n\n` +
        "Nguyên tắc làm quen an toàn trên app:\n" +
        "• Mở bài tập → xem mục **Dừng** (đau nhói/thấy tê...) và mục **Bài dễ hơn** ngay trong bảng bên phải.\n" +
        "• Chọn nhóm **Đơn giản hóa** hoặc **Máy** (dễ kiểm soát đường đi hơn).\n" +
        "• Tập chậm ở tốc độ **0,5x** để quan sát đúng khớp và góc cơ.\n" +
        "• Nhờ em lọc “bài tập đơn giản hóa cho người mới” nếu anh/chị mới bắt đầu.",
      actions: actionsList,
      chips: ["Bài tập người mới an toàn", "Bài tập lưng không đau lưng dưới", "Cách bóc lớp cơ"],
    };
  }

  // 6. Beginner workout plan / general advice
  if (/\b(lo trinh|giao an|bai tap cho nguoi moi|nguoi moi nen tap gi|tap gi|tap hom nay|chuong trinh|full body|toan than|workout)\b/.test(q)) {
    const picks = ["squat-cham-ghe", "hit-dat-chong-goi", "keo-ta-don-tua-nguc", "gap-hong-gay", "dead-bug"]
      .filter((id) => gp?.BT?.[id]);
    const lines = picks.map((id, i) => {
      const v = gp.BT[id];
      return `${i + 1}. **${v.ten}** (${v.nhom?.nh || "Cơ bản"}) — ${(v.lam || []).slice(0, 2).join("; ")}.`;
    });
    return {
      text:
        "Gợi ý lộ trình **Người mới 8 tuần** (bắt đầu tay không → máy → tạ nhẹ → bài chuẩn):\n\n" +
        lines.join("\n") +
        "\n\nAnh/chị bấm từng thẻ bên dưới để mở mô phỏng 3D ngay lập tức nhé.",
      actions: [...picks.map((id) => ({ kind: "example", id, label: `Mở: ${gp.BT[id].ten}` })), { kind: "beginner", label: "Mở Combo lộ trình 8 tuần cho người mới →" }],
      chips: ["Giải thích kỹ thuật bài đầu tiên", "Các lỗi hay gặp ở Squat", "Tôi mới tập, nên xem phần nào?"],
    };
  }

  // 7. Specific explain current exercise
  if (ctx.mode === "bai" && /\b(bai nay|ky thuat|loi hay gap|loi|cach lam|co gi|co chinh|co phu|bai de hon|bai kho hon|dung lai|chinh xac)\b/.test(q)) {
    const b = ctx.info;
    const chinhList = (b.chinh || []).map((k) => fmtVnLabel(k)).slice(0, 5);
    const phuList = (b.phu || []).map((k) => fmtVnLabel(k)).slice(0, 5);
    const lamLines = (b.lam || []).map((s, i) => `${i + 1}. ${s}`);
    const loiLines = (b.loi || []).map((s) => `• ${s}`);
    const nhacLines = (b.nhac || []).map((s) => `• ${s}`);
    const parts = [`**${b.ten}** (${b.en || ""}) — nhóm **${b.nhom?.cd || ""} / ${b.nhom?.nh || ""}**:`];
    if (chinhList.length) parts.push(`• **Cơ chính:** ${chinhList.join(", ")}`);
    if (phuList.length) parts.push(`• **Cơ hỗ trợ:** ${phuList.join(", ")}`);
    if (lamLines.length) parts.push(`\n**Cách thực hiện:**\n${lamLines.join("\n")}`);
    if (nhacLines.length) parts.push(`\n**Lưu ý kỹ thuật:**\n${nhacLines.join("\n")}`);
    if (loiLines.length) parts.push(`\n**Lỗi hay gặp:**\n${loiLines.join("\n")}`);
    if (b.dung) parts.push(`\n**Dừng lại ngay nếu:** ${b.dung}.`);
    const actionsList = [];
    if (b.de) actionsList.push({ kind: "example", id: b.de, label: `Dễ hơn: ${gp.BT?.[b.de]?.ten || b.de}` });
    if (b.kho) actionsList.push({ kind: "example", id: b.kho, label: `Khó hơn: ${gp.BT?.[b.kho]?.ten || b.kho}` });
    return {
      text: parts.join("\n"),
      actions: actionsList,
      chips: ["Xem từng đoạn chậm 0,5x", "Bóc lớp cơ xem cơ chính", "Tôi gặp lỗi này thì sửa sao?"],
    };
  }

  // 8. Exercise search / open intent
  const isQuestionExplainingAction = /\b(la gi|chuc nang|nguyen uy|bam tan|giai thich|dong tac gi|co tac dung)\b/.test(q);
  const explicitOpen = /\b(mo|hien thi|cho xem|xem|tim|bai tap|goi y)\b/.test(q);
  const isFilterIntent = /\b(bai tap|nhom|cho nguoi moi|cho nguoi|loc|danh sach|luyện|tap)\b/.test(q);
  const levelHit = LEVEL_KEYWORDS.find((l) => l.test.test(q));
  const groupHit = GROUP_KEYWORDS.find((g) => g.test.test(q));
  // If user names an explicit exercise title, check exact-match before general muscle lookup
  const directExHits = findExercisesByQuery(q, 4);
  const exactExerciseMatch =
    directExHits[0] &&
    (norm(directExHits[0].ten) === q.replace(/^(mo|xem|cho toi xem|bai tap)\s+/i, "").trim() ||
      (directExHits[0].ten.length >= 4 && q.replace(/^(mo|xem)\s+/i, "").trim().length >= 3 && norm(directExHits[0].ten).includes(q.replace(/^(mo|xem)\s+/i, "").trim())));

  if (!isQuestionExplainingAction && exactExerciseMatch && !levelHit) {
    const top = directExHits[0];
    openExerciseById(top.id);
    const v = top.raw;
    const chinh = (v.chinh || []).map((k) => fmtVnLabel(k)).slice(0, 4);
    return {
      text:
        `Em đã mở **${top.ten}** (${top.en || top.nhomCd}) trên mô hình 3D rồi nhé!\n\n` +
        (chinh.length ? `**Cơ chính:** ${chinh.join(", ")}.\n\n` : "") +
        `**Kỹ thuật nhanh:**\n${(v.lam || []).map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\n` +
        `Bảng bên phải đang hiển thị sơ đồ độ nặng và nút nghe thuyết minh. Anh/chị muốn em giải thích chi tiết lỗi hay gặp không?`,
      actions: [
        { kind: "example", id: top.id, label: `Xem lại: ${top.ten}` },
        ...(v.de ? [{ kind: "example", id: v.de, label: `Bản dễ hơn: ${gp.BT?.[v.de]?.ten || v.de}` }] : []),
      ],
      chips: ["Các lỗi hay gặp của bài này", "Bóc lớp cơ xem cơ chính", "Xoay góc nhìn sang sau"],
    };
  }

  // 9. Muscle / anatomy structure lookup (before generic exercise list when asking about a muscle)
  const muscleHits = findMusclesByQuery(q, 4);
  if (
    muscleHits.length >= 1 &&
    (/\b(co|xuong|khop|than kinh|can mac|tim|moi|chuc nang|nguyen uy|bam tan|dong tac|la gi|gioi thieu)\b/.test(q) ||
      isQuestionExplainingAction ||
      muscleHits.some((k) => norm(gp.DL[k].v).includes(q) || q.includes(norm(gp.DL[k].v))))
  ) {
    const topKey = muscleHits[0];
    const info = gp.DL[topKey];
    const sysName = SYSTEM_VI[info.h] || info.h || "Cấu trúc";
    const vg = REGION_VI[info.vg] || info.vg || "";
    openMuscleById(topKey);
    const lines = [
      `Em đã chọn **${info.v}**${info.la ? ` (*${info.la}*)` : ""} trên mô hình 3D.`,
      "",
      `• **Hệ:** ${sysName}${vg ? ` · Vùng ${vg}` : ""}`,
    ];
    if (info.nu) lines.push(`• **Nguyên ủy:** ${info.nu}`);
    if (info.bt) lines.push(`• **Bám tận:** ${info.bt}`);
    if (info.dt) lines.push(`• **Động tác:** ${info.dt}`);
    if (Array.isArray(info.tk) && info.tk.length) lines.push(`• **Thần kinh chi phối:** ${info.tk.join(", ")}`);
    if (info.lo) lines.push(`• **Phân loại:** ${info.lo}`);
    const related = exercisesForMuscleKey(topKey);
    if (related.length) {
      lines.push(`\n**Bài tập liên quan (${related.length} bài):** ${related.slice(0, 4).map((r) => r.ten).join(", ")}.`);
    }
    return {
      text: lines.join("\n"),
      actions: [
        { kind: "co", id: topKey, label: `Xem lại cơ trên 3D: ${info.v}` },
        ...(related[0] ? [{ kind: "example", id: related[0].id, label: `Mở bài tập mẫu: ${related[0].ten}` }] : []),
      ],
      chips: ["Các bài tập cho cơ này", "Bóc lớp cơ 3 để nhìn rõ sâu", "Xem phần cơ kế bên"],
    };
  }

  // Filtered list of exercises (group/level/muscle)
  if (isFilterIntent || groupHit || levelHit) {
    let pool = getAllExercises();
    if (groupHit?.cd?.length && !levelHit) {
      const filteredCd = pool.filter((e) => groupHit.cd.includes(e.nhomCd));
      if (filteredCd.length) pool = filteredCd;
    }
    if (groupHit) {
      const gMap = {
        nguc: ["nguc", "pec"],
        lung: ["xô", "xo", "lung", "lưng", "lat", "trapez", "tram"],
        chan: ["đùi", "dui", "mông", "mong", "gastrocnem", "soleus", "chày", "chay", "adductor", "khép", "gấp hông", "gập hông"],
        vai: ["vai", "deltoid", "đen-ta", "trên gai", "gai"],
        tay: ["nhị đầu", "nhi dau", "tam đầu", "tam dau", "cánh tay", "canh tay", "cẳng tay", "biceps", "triceps"],
        bung: ["bụng", "bung", "core", "xiên", "xien", "ngang", "thẳng bụng", "thang bung"],
      }[groupHit.key] || [];
      const byMuscle = pool.filter((e) =>
        [...e.chinhNames, ...e.phuNames].some((n) => gMap.some((kw) => norm(n).includes(norm(kw))))
      );
      if (byMuscle.length >= 2) pool = byMuscle;
    }
    if (levelHit) {
      const byLvl = pool.filter((e) => e.nhomNh === levelHit.name);
      if (byLvl.length) pool = byLvl;
    }
    // Prefer non-machine / simple if beginner
    if (/\b(nguoi moi|moi bat dau|beginner|de)\b/.test(q) && !levelHit) {
      const easy = pool.filter((e) => e.nhomNh === "Đơn giản hóa" || e.nhomNh === "Máy");
      if (easy.length) pool = easy;
    }
    const picked = pool.slice(0, 4);
    if (picked.length) {
      const labelDesc = [
        groupHit ? `vùng **${groupHit.key === "bung" ? "core/bụng" : groupHit.key}**` : "",
        levelHit ? `nhóm **${levelHit.name}**` : "",
      ].filter(Boolean).join(" · ");
      const lines = picked.map(
        (e, i) => `${i + 1}. **${e.ten}** — ${e.nhomCd} (${e.nhomNh}): ${(e.raw.lam || [])[0] || ""}`
      );
      return {
        text:
          `Em đã lọc ra ${picked.length} bài phù hợp${labelDesc ? ` cho ${labelDesc}` : ""} từ kho 144 bài tập:\n\n` +
          lines.join("\n") +
          "\n\nBấm trực tiếp vào thẻ bên dưới để mở mô phỏng 3D kèm thuyết minh.",
        actions: picked.map((e) => ({
          kind: "example",
          id: e.id,
          label: `Mở: ${e.ten} (${e.nhomNh})`,
        })),
        chips: ["Cho tôi bài dễ hơn", "Xem cơ chính của bài đầu tiên", "Tìm bài tập bằng máy"],
      };
    }
  }

  // 10. Part motion CD
  const cdHits = findPartMotions(q, 3);
  if (cdHits.length >= 1 && /\b(phan co|chuyen dong|co mot phan|nhi dau|tam dau|dang nguc|nguc tren|nguc duoi|mong lon|xô|xo|thang bung|dui sau|bap chan|chay truoc|chop xoay)\b/.test(q)) {
    const top = cdHits[0];
    openExerciseById(top.id);
    return {
      text:
        `Em đã mở chuyển động 3D **${top.v.ten}** (${top.v.nhom || "Phần cơ"}).\n\n` +
        `• **Khớp / chuyển động:** ${top.v.khop || "—"}\n` +
        (top.v.dai ? `• **Giai đoạn giãn (cơ dài):** ${top.v.dai}\n` : "") +
        (top.v.ngan ? `• **Giai đoạn co (cơ ngắn):** ${top.v.ngan}\n` : "") +
        "\nAnh/chị có thể bấm nút phát hoặc kéo thanh trượt ở dưới để xem từng nhịp co–giãn.",
      actions: [{ kind: "cd", id: top.id, label: `Xem lại: ${top.v.ten}` }],
      chips: ["Cho tôi bài tập cho phần cơ này", "Bóc lớp cơ 3", "Xem phần cơ khác"],
    };
  }

  // 11. Center of mass / gait NTT
  const ttHits = findBodyLessons(q, 3);
  if (ttHits.length >= 1 && /\b(trong tam|dang di|tu the|dieu bo|chay|squat|gap hong|mot chan|sệ|lech|bàn chân|ban chan|goi uon|khập khiễng|khap khieng|mang thai)\b/.test(q)) {
    const top = ttHits[0];
    openExerciseById(top.id);
    return {
      text:
        `Em đã mở bài học trọng tâm **${top.v.ten}** lên mô hình 3D.\n\n` +
        "Ở chế độ này anh/chị sẽ thấy trục trọng tâm, lực phản hồi mặt đất và tư thế từng giai đoạn (bấm phát hoặc kéo thanh trượt để tự trải nghiệm).",
      actions: [{ kind: "tt", id: top.id, label: `Xem lại: ${top.v.ten}` }],
      chips: ["Đi bộ cơ bản khác gì chạy?", "Phân tích tư thế đứng", "Về chế độ bài tập"],
    };
  }

  // 12. Fallback: smart keyword answer using app scope
  if (/\b(xoay hinh|dieu khien|camera|chuot|cham|bong|ngon tay|keo)\b/.test(q)) {
    return {
      text:
        "Ao làm quen thao tác 3D siêu mượt nhé:\n" +
        "• **Máy tính:** giữ chuột trái kéo để xoay; giữ chuột phải (hoặc Shift + chuột trái) để di chuyển; lăn chuột để phóng to/thu nhỏ.\n" +
        "• **Điện thoại / máy tính bảng:** một ngón kéo để xoay; hai ngón chụm/mở để thu–phóng; hai ngón kéo để di chuyển.\n" +
        "• **Bấm vào cơ trên hình:** mở ngay tên cơ, nguyên ủy, bám tận và động tác.",
      chips: ["Hướng dẫn dùng app", "Tìm cơ ngực", "Mở Squat tạ đòn"],
    };
  }

  return {
    text:
      "Em chưa nhận ra yêu cầu chính xác của anh/chị, nhưng em có thể hỗ trợ ngay các việc này:\n\n" +
      "• Nhắn **tên bài tập** (vd: “Deadlift Romania”, “Kéo xà đơn”) để mở 3D\n" +
      "• Nhắn **tên cơ** (vd: “Cơ ngực to”, “Cơ mông lớn”) để soi trực tiếp\n" +
      "• Nhắn **nhóm + trình độ** (vd: “bài tập ngực cho người mới”)\n" +
      "• Nhắn **thao tác nhanh** (vd: “đổi nền tối”, “bóc lớp cơ 3”, “xoay phía sau”)\n" +
      "• Hoặc chọn gợi ý bên dưới để bắt đầu ngay nhé!",
    actions: [
      { kind: "tour", label: "Hướng dẫn sử dụng tương tác" },
      { kind: "example", id: "squat-ta-don", label: "Mở bài tập mẫu: Squat tạ đòn" },
    ],
    chips: ["Làm quen app 1 phút", "Bài tập ngực cho người mới", "Tôi đau vai nên tập gì?"],
  };
}

// ── UI creation & Chat engine ──────────────────────────────────────────────

export function initAIGuide() {
  if (document.getElementById("aiFab")) return;

  // Inject Iron Man-inspired assistant avatar SVG
  const helmetAvatarSvg = `
    <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="imRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ef3e44"/>
          <stop offset=".55" stop-color="#b70d16"/>
          <stop offset="1" stop-color="#64060b"/>
        </linearGradient>
        <linearGradient id="imGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffe9a6"/>
          <stop offset=".5" stop-color="#e8b23c"/>
          <stop offset="1" stop-color="#9e6612"/>
        </linearGradient>
      </defs>
      <path d="M18 3.2c-6.5 0-10.6 4-11.2 9.8-.3 2.6-.1 5.8.9 8.7.8 2.4 1.7 4.7 3.1 6.6 1.9 2.5 4.2 4.2 7.2 4.2s5.3-1.7 7.2-4.2c1.4-1.9 2.3-4.2 3.1-6.6 1-2.9 1.2-6.1.9-8.7C29 7.2 24.5 3.2 18 3.2Z" fill="url(#imRed)" stroke="#4c0408" stroke-width="1.1"/>
      <path d="M18 12.2v11.3M11.8 15.8c2.1-.8 4.6-.6 6.2.3 1.6-.9 4.1-1.1 6.2-.3l-1.9 3.1-2.9-.5-1.4 2.4-1.4-2.4-2.9.5-1.9-3.1Z" fill="url(#imGold)" opacity=".92"/>
      <path d="M11.6 12.1c1.8-.7 4.2-.6 5.6.4l-1.2 1.4c-1.3-.6-2.8-.7-4.4-.3v-1.5ZM24.4 12.1c-1.8-.7-4.2-.6-5.6.4l1.2 1.4c1.3-.6 2.8-.7 4.4-.3v-1.5Z" fill="#0b0d12"/>
      <path d="M12.1 13.1c1.2-.3 2.4-.2 3.4.2l-.8.9c-.8-.3-1.7-.4-2.6-.2v-.9ZM23.9 13.1c-1.2-.3-2.4-.2-3.4.2l.8.9c.8-.3 1.7-.4 2.6-.2v-.9Z" fill="#f5fdff"/>
      <path d="M14.6 24.4c2.2.6 4.6.6 6.8 0-.7 1.7-2 2.5-3.4 2.5s-2.7-.8-3.4-2.5Z" fill="#3a0407"/>
    </svg>
  `;

  // Build DOM: Dock wrapper, FAB button, Proactive onboarding bubble, Chat Panel
  const wrap = document.createElement("div");
  wrap.id = "aiWrap";
  wrap.className = "aiWrap";
  wrap.innerHTML = `
    <button id="aiNudge" class="aiNudge" type="button" hidden aria-live="polite">
      <span class="aiNudgeDot" aria-hidden="true"></span>
      <span class="aiNudgeTxt">Em là trợ lý AI Hoàng Dương. Cần em <b>dẫn quen app</b> không?</span>
      <span class="aiNudgeClose" role="button" aria-label="Ẩn lời chào">×</span>
    </button>

    <button id="aiFab" class="aiFab" type="button" aria-label="Mở Trợ lý AI Hoàng Dương" aria-expanded="false" aria-controls="aiPanel">
      <span class="aiFabIcon">${helmetAvatarSvg}</span>
      <span class="aiFabTxt">Trợ lý AI</span>
      <span class="aiFabPulse" aria-hidden="true"></span>
    </button>

    <aside id="aiPanel" class="aiPanel" role="dialog" aria-modal="false" aria-label="Trợ lý AI Hoàng Dương" hidden>
      <header class="aiHead">
        <div class="aiAvatar">${helmetAvatarSvg}</div>
        <div class="aiHeadInfo">
          <b>Trợ lý AI Hoàng Dương</b>
          <small><span class="aiDot"></span>Hướng dẫn tự nhiên · Sẵn sàng</small>
        </div>
        <div class="aiHeadBtns">
          <button id="aiTourBtn" class="aiIconBtn" type="button" title="Hướng dẫn tham quan app" aria-label="Bắt đầu tham quan app">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.8 9.2a2.4 2.4 0 1 1 3.4 2.2c-.8.4-1.2.9-1.2 1.8"/><circle cx="12" cy="16.8" r=".7" fill="currentColor"/></svg>
          </button>
          <button id="aiClose" class="aiIconBtn" type="button" title="Đóng trợ lý" aria-label="Đóng bảng trợ lý AI">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
      </header>

      <div class="aiGuideBar" id="aiGuideBar">
        <button type="button" class="aiGuidePill" data-ai-act="tour">Tham quan 30s</button>
        <button type="button" class="aiGuidePill" data-ai-act="quick">Mẹo làm quen</button>
        <button type="button" class="aiGuidePill" data-ai-act="shortcuts">Phím tắt</button>
      </div>

      <div id="aiMessages" class="aiMessages" aria-live="polite"></div>

      <div id="aiChips" class="aiChips" aria-label="Gợi ý câu hỏi"></div>

      <form id="aiForm" class="aiForm" autocomplete="off">
        <input id="aiInput" class="aiInput" type="text" placeholder="Hỏi em: mở squat, đau lưng, bóc lớp cơ..." aria-label="Nhập câu hỏi cho trợ lý AI" />
        <button id="aiSend" class="aiSend" type="submit" disabled aria-label="Gửi câu hỏi">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
        </button>
      </form>
    </aside>
  `;
  document.body.append(wrap);

  const fab = document.getElementById("aiFab");
  const panel = document.getElementById("aiPanel");
  const msgs = document.getElementById("aiMessages");
  const chipsEl = document.getElementById("aiChips");
  const form = document.getElementById("aiForm");
  const input = document.getElementById("aiInput");
  const sendBtn = document.getElementById("aiSend");
  const nudge = document.getElementById("aiNudge");
  const closeBtn = document.getElementById("aiClose");

  let isOpen = false;
  let typingNode = null;
  let isSending = false;

  function scrollBottom() {
    msgs.scrollTop = msgs.scrollHeight;
  }

  function setOpen(open) {
    isOpen = !!open;
    panel.hidden = !isOpen;
    fab.setAttribute("aria-expanded", isOpen ? "true" : "false");
    document.body.classList.toggle("ai-open", isOpen);
    if (nudge) nudge.hidden = true;
    if (isOpen) {
      if (!msgs.children.length) renderWelcome();
      setTimeout(() => input?.focus(), 40);
      scrollBottom();
      // On mobile, keep left/right drawers from fighting the chat panel
      if (window.innerWidth <= 820) {
        document.getElementById("trai")?.classList.remove("ra");
        const mc = document.getElementById("manChe");
        if (mc) mc.hidden = true;
      }
    }
  }

  function addMessage(role, html, actions = [], chips = null, animate = true) {
    const div = document.createElement("div");
    div.className = `aiMsg aiMsg--${role}`;
    if (role === "bot") {
      div.innerHTML = `
        <div class="aiMsgAvatar">${helmetAvatarSvg}</div>
        <div class="aiMsgCol">
          <div class="aiBubble">${html}</div>
        </div>
      `;
    } else {
      div.innerHTML = `<div class="aiBubble">${escapeHtml(html)}</div>`;
    }
    msgs.append(div);

    if (animate && !prefersReducedMotion()) {
      div.classList.add("aiMsgIn");
    }

    if (role === "bot" && actions?.length) {
      const actBar = document.createElement("div");
      actBar.className = "aiActions";
      for (const act of actions) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "aiActionBtn";
        b.textContent = act.label;
        b.addEventListener("click", () => handleAction(act));
        actBar.append(b);
      }
      (div.querySelector(".aiMsgCol") || div.querySelector(".aiBubble"))?.append(actBar);
    }

    if (role === "bot" && Array.isArray(chips)) {
      renderChips(chips);
    }

    scrollBottom();
    return div;
  }

  function markdownLite(text) {
    // Safe, small bold/code renderer on already escaped text
    const escaped = escapeHtml(text);
    return escaped
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/^\s*[•\-]\s?/gm, "• ")
      .replace(/\n/g, "<br>");
  }

  function renderChips(chips) {
    chipsEl.innerHTML = "";
    if (!Array.isArray(chips) || !chips.length) return;
    for (const label of chips.slice(0, 4)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "aiChip";
      b.textContent = label;
      b.addEventListener("click", () => sendMessage(label));
      chipsEl.append(b);
    }
  }

  function renderWelcome() {
    addMessage(
      "bot",
      "Chào anh/chị! Em là <b>Trợ lý AI Hoàng Dương</b> — cùng anh/chị làm quen với mô hình giải phẫu & bài tập 3D.\n\n" +
        "Anh/chị có thể nhắn tự nhiên như đang trao đổi với huấn luyện viên, ví dụ: <i>“Mở Squat tạ đòn”</i>, <i>“Tôi đau lưng dưới”</i> hay <i>“Cách dùng app”</i>.",
      [
        { kind: "tour", label: "Dẫn em tham quan app 30 giây" },
        { kind: "example", id: "squat-ta-don", label: "Mở thử bài Squat tạ đòn" },
      ],
      ["Hướng dẫn dùng app", "Bài tập ngực người mới", "Tôi đau lưng dưới nên tập gì?"],
      false
    );
  }

  function handleAction(act) {
    if (!act) return;
    const gp = window.appGP;
    if (act.kind === "example" || act.kind === "bai") {
      openExerciseById(act.id);
      showToastSafe("Đã mở bài tập 3D");
    } else if (act.kind === "cd") {
      openExerciseById(act.id);
    } else if (act.kind === "tt") {
      openExerciseById(act.id);
    } else if (act.kind === "co") {
      openMuscleById(act.id);
    } else if (act.kind === "tour") {
      setOpen(false);
      if (typeof gp?.help === "function") gp.help();
      else document.getElementById("xemHD")?.click();
    } else if (act.kind === "shortcuts") {
      document.getElementById("moPhimTat")?.click();
    } else if (act.kind === "theme") {
      // already applied
    } else if (act.kind === "cam_head") {
      setOpen(false);
      if (gp?.ctl && gp?.camera) {
        gp.ctl.target.set(0, 1.565, 0.01);
        gp.camera.position.set(0.28, 1.57, 0.52);
        gp.ctl.update();
        gp.veNgay();
      }
    } else if (act.kind === "filter_dialog") {
      const q = document.getElementById("q");
      if (q) {
        q.value = "Đơn giản hóa";
        q.dispatchEvent(new Event("input", { bubbles: true }));
      }
      showToastSafe("Đã lọc bài Đơn giản hóa ở bảng bên trái");
    }
  }

  function showTyping() {
    if (typingNode) return;
    typingNode = document.createElement("div");
    typingNode.className = "aiMsg aiMsg--bot aiTypingRow";
    typingNode.innerHTML = `
      <div class="aiMsgAvatar">${helmetAvatarSvg}</div>
      <div class="aiBubble aiTyping"><span></span><span></span><span></span></div>
    `;
    msgs.append(typingNode);
    scrollBottom();
  }

  function hideTyping() {
    typingNode?.remove();
    typingNode = null;
  }

  function sendMessage(text) {
    const q = String(text || "").trim();
    if (!q) return;
    if (text === input.value || !input.value) input.value = "";
    updateSendState();

    addMessage("user", q);
    isSending = true;

    let reply;
    try {
      reply = buildAssistantReply(q);
    } catch (err) {
      console.error("AI guide error:", err);
      reply = {
        text: "Em gặp lỗi nhỏ khi xử lý câu này, anh/chị thử hỏi lại bằng câu ngắn hơn nhé! Ví dụ: “mở Squat tạ đòn” hoặc “hướng dẫn dùng app”.",
        actions: [],
        chips: ["Hướng dẫn dùng app", "Mở Squat tạ đòn"],
      };
    }
    const instant = prefersReducedMotion();

    if (instant) {
      addMessage("bot", markdownLite(reply.text), reply.actions || [], reply.chips || []);
      isSending = false;
      return;
    }

    showTyping();
    const delay = Math.min(420, 200 + Math.min(180, q.length * 4));
    setTimeout(() => {
      hideTyping();
      addMessage("bot", markdownLite(reply.text), reply.actions || [], reply.chips || []);
      isSending = false;
    }, delay);
  }

  function updateSendState() {
    if (sendBtn) sendBtn.disabled = !input.value.trim();
  }

  // Event wiring
  fab.addEventListener("click", () => setOpen(!isOpen));
  closeBtn.addEventListener("click", () => {
    setOpen(false);
    fab.focus();
  });

  document.getElementById("aiTourBtn")?.addEventListener("click", () => {
    setOpen(false);
    const gp = window.appGP;
    if (typeof gp?.help === "function") gp.help();
    else document.getElementById("xemHD")?.click();
  });

  document.getElementById("aiGuideBar")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ai-act]");
    if (!btn) return;
    const act = btn.dataset.aiAct;
    if (act === "tour") handleAction({ kind: "tour" });
    else if (act === "quick") sendMessage("Làm quen app trong 1 phút");
    else if (act === "shortcuts") handleAction({ kind: "shortcuts" });
  });

  input.addEventListener("input", updateSendState);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.value.trim()) sendMessage(input.value);
    }
    if (e.key === "Escape" && isOpen) {
      e.stopPropagation();
      setOpen(false);
      fab.focus();
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (input.value.trim()) sendMessage(input.value);
  });

  // Proactive nudge dismissal
  nudge?.querySelector(".aiNudgeClose")?.addEventListener("click", (e) => {
    e.stopPropagation();
    nudge.hidden = true;
    try {
      localStorage.setItem(AI_GREET_KEY, "1");
    } catch (_) {}
  });
  nudge?.addEventListener("click", (e) => {
    if (e.target.closest(".aiNudgeClose")) return;
    nudge.hidden = true;
    setOpen(true);
  });

  // Update contextual chips dynamically when selection changes
  window.addEventListener("anatomy:state", () => {
    if (!isOpen) return;
    const ctx = getContext();
    if (ctx.mode === "bai") {
      const shortName = ctx.title.length > 22 ? ctx.title.slice(0, 20) + "…" : ctx.title;
      renderChips([`Kỹ thuật & lỗi hay gặp của ${shortName}`, "Cơ chính nào đang hoạt động?", "Bài dễ hơn / khó hơn"]);
    } else if (ctx.mode === "co") {
      renderChips(["Giải thích cơ này dễ hiểu", "Bài tập nào tập cơ này?", "Bóc lớp cơ 3 để xem rõ sâu"]);
    }
  });

  // Show welcome nudge after intro ends (once per browser)
  function maybeShowNudge() {
    if (document.body.classList.contains("dangChao")) {
      setTimeout(maybeShowNudge, 900);
      return;
    }
    if (isOpen) return;
    let seen = false;
    try {
      seen = localStorage.getItem(AI_GREET_KEY) === "1";
    } catch (_) {}
    if (!seen && nudge && !navigator.webdriver) {
      nudge.hidden = false;
      setTimeout(() => {
        if (isOpen) nudge.hidden = true;
      }, 14000);
    }
  }

  window.addEventListener("anatomy:ready", () => {
    setTimeout(maybeShowNudge, 1300);
  });
  if (window.appGP) setTimeout(maybeShowNudge, 1500);

  // Expose programmatic API for tests & future extensions
  window.anatomyAI = {
    open: () => setOpen(true),
    close: () => setOpen(false),
    ask: (q) => {
      if (!isOpen) setOpen(true);
      sendMessage(q);
    },
    reply: (q) => buildAssistantReply(q),
    isOpen: () => isOpen,
  };
}

// Wait for engine or DOM
if (typeof window !== "undefined") {
  if (window.appGP) {
    initAIGuide();
  } else {
    window.addEventListener("anatomy:ready", initAIGuide, { once: true });
    document.addEventListener("DOMContentLoaded", () => {
      if (window.appGP) initAIGuide();
    });
  }
}

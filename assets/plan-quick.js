// AnatomyPT 3D · Shared 7-day plan storage & quick-add popover
// Works on static /bai-tap/<slug>/ pages and inside the 3D Studio.

(function () {
  const STORAGE_KEY = "anatomypt_plan_v1";
  const PROGRESS_KEY = "anatomypt_progress_v1";
  const DAY_IDS = ["t2", "t3", "t4", "t5", "t6", "t7", "cn"];
  const DAY_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const DAY_LABELS = [
    "Thứ 2",
    "Thứ 3",
    "Thứ 4",
    "Thứ 5",
    "Thứ 6",
    "Thứ 7",
    "Chủ nhật",
  ];

  // ===== Date & ISO week helpers (local timezone, UTC+7 safe) =====
  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toDateIso(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function addDays(d, n) {
    const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
    copy.setDate(copy.getDate() + n);
    return copy;
  }

  function getIsoWeekKey(d = new Date()) {
    const tmp = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
    const dayNum = tmp.getDay() || 7;
    tmp.setDate(tmp.getDate() + 4 - dayNum);
    const yearStart = new Date(tmp.getFullYear(), 0, 1, 12, 0, 0, 0);
    const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
    return `${tmp.getFullYear()}-W${pad2(weekNo)}`;
  }

  function getPrevIsoWeekKey(d = new Date()) {
    return getIsoWeekKey(addDays(d, -7));
  }

  function getTodayDayId(d = new Date()) {
    const jsDay = d.getDay();
    return DAY_IDS[jsDay === 0 ? 6 : jsDay - 1];
  }

  function dateForWeekDay(weekRefDate, dayId) {
    const isoDay = DAY_IDS.indexOf(dayId) + 1; // 1..7 (Mon..Sun)
    if (isoDay <= 0) return toDateIso(weekRefDate);
    const wkKey = getIsoWeekKey(weekRefDate); // e.g. YYYY-Www
    const [isoYear, wStr] = wkKey.split("-W");
    const year = Number(isoYear);
    const weekNum = Number(wStr);
    const jan4 = new Date(year, 0, 4, 12, 0, 0, 0);
    const jan4IsoDay = jan4.getDay() || 7;
    const week1Mon = addDays(jan4, 1 - jan4IsoDay);
    const target = addDays(week1Mon, (weekNum - 1) * 7 + (isoDay - 1));
    return toDateIso(target);
  }

  function emptyProgress() {
    return { v: 1, weeks: {}, checkins: [] };
  }

  function normalizeProgress(raw) {
    const base = emptyProgress();
    if (!raw || typeof raw !== "object") return base;
    if (raw.weeks && typeof raw.weeks === "object") {
      for (const [wk, daysObj] of Object.entries(raw.weeks)) {
        if (!daysObj || typeof daysObj !== "object") continue;
        const outDays = {};
        for (const id of DAY_IDS) {
          const src = daysObj[id];
          if (!src || typeof src !== "object") continue;
          outDays[id] = {
            done: Math.max(0, Number(src.done) || 0),
            total: Math.max(0, Number(src.total) || 0),
            checkedIn: Boolean(src.checkedIn),
          };
        }
        if (Object.keys(outDays).length) base.weeks[wk] = outDays;
      }
    }
    if (Array.isArray(raw.checkins)) {
      const set = new Set(
        raw.checkins.filter((s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s))
      );
      base.checkins = Array.from(set).sort();
    }
    return base;
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? normalizeProgress(JSON.parse(raw)) : emptyProgress();
    } catch (_) {
      return emptyProgress();
    }
  }

  function saveProgress(prog) {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(prog));
    } catch (_) {}
    window.dispatchEvent(new CustomEvent("anatomyprogress:change", { detail: { progress: prog } }));
  }

  function syncWeekSnapshot(plan, date = new Date()) {
    if (!plan || !Array.isArray(plan.days)) return loadProgress();
    const prog = loadProgress();
    const wk = getIsoWeekKey(date);
    const prevWk = getPrevIsoWeekKey(date);
    if (!prog.weeks[wk]) prog.weeks[wk] = {};
    // Keep previous week snapshot intact if it exists; do not overwrite historical week
    const curDay = prog.weeks[wk];
    const todayId = getTodayDayId(date);
    const todayIso = toDateIso(date);

    for (const day of plan.days) {
      const done = day.exercises.filter((e) => e.done).length;
      const total = day.exercises.length;
      const prevEntry = curDay[day.id] || { done: 0, total: 0, checkedIn: false };
      let checkedIn = Boolean(prevEntry.checkedIn);
      // Auto check-in today when all scheduled exercises on today are completed
      if (day.id === todayId && total > 0 && done === total && !checkedIn) {
        checkedIn = true;
        if (!prog.checkins.includes(todayIso)) {
          prog.checkins.push(todayIso);
          prog.checkins.sort();
        }
      }
      curDay[day.id] = { done, total, checkedIn };
    }
    // Preserve previous week data untouched (if any)
    if (!prog.weeks[prevWk]) prog.weeks[prevWk] = {};
    // Do not auto-touch current week's checkin on other days; just persist snapshots
    saveProgress(prog);
    return prog;
  }

  function toggleDayCheckin(dayId, date = new Date()) {
    const prog = loadProgress();
    const wk = getIsoWeekKey(date);
    if (!prog.weeks[wk]) prog.weeks[wk] = {};
    const entry = prog.weeks[wk][dayId] || { done: 0, total: 0, checkedIn: false };
    entry.checkedIn = !entry.checkedIn;
    prog.weeks[wk][dayId] = entry;

    const iso = dateForWeekDay(date, dayId);
    const idx = prog.checkins.indexOf(iso);
    if (entry.checkedIn && idx < 0) {
      prog.checkins.push(iso);
      prog.checkins.sort();
    } else if (!entry.checkedIn && idx >= 0) {
      prog.checkins.splice(idx, 1);
    }
    saveProgress(prog);
    return { ok: true, checkedIn: entry.checkedIn, dayId, dateIso: iso, progress: prog };
  }

  function computeStreaks(prog, date = new Date()) {
    const set = new Set((prog && prog.checkins) || []);
    const todayIso = toDateIso(date);
    const yestIso = toDateIso(addDays(date, -1));
    const checkedToday = set.has(todayIso);

    let current = 0;
    let cursor = checkedToday ? date : addDays(date, -1);
    if (set.has(toDateIso(cursor))) {
      while (set.has(toDateIso(cursor))) {
        current++;
        cursor = addDays(cursor, -1);
      }
    } else if (!checkedToday && !set.has(yestIso)) {
      // If only yesterday or earlier missing? If yesterday is present, checkedToday branch already handled above.
      current = 0;
    }

    // Compute best consecutive streak across sorted checkins
    const sorted = Array.from(set).sort();
    let best = 0;
    let run = 0;
    let prevTime = null;
    for (const s of sorted) {
      const [y, m, d] = s.split("-").map(Number);
      const dt = new Date(y, m - 1, d, 12, 0, 0, 0).getTime();
      if (prevTime !== null && Math.round((dt - prevTime) / 86400000) === 1) {
        run++;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prevTime = dt;
    }
    return { current, best, checkedToday };
  }

  function getWeekComparison(plan, date = new Date()) {
    const prog = loadProgress();
    const curKey = getIsoWeekKey(date);
    const prevKey = getPrevIsoWeekKey(date);
    const curWeek = (prog.weeks && prog.weeks[curKey]) || {};
    const prevWeek = (prog.weeks && prog.weeks[prevKey]) || {};

    let curSum = 0;
    let curPlanned = 0;
    let prevSum = 0;

    const days = DAY_IDS.map((id, idx) => {
      const planDay = plan?.days ? plan.days.find((d) => d.id === id) : null;
      const planDone = planDay ? planDay.exercises.filter((e) => e.done).length : 0;
      const planTotal = planDay ? planDay.exercises.length : 0;
      const cSnap = curWeek[id] || {};
      const pSnap = prevWeek[id] || {};

      const curDone = Math.max(Number(cSnap.done) || 0, planDone);
      const curTotal = Math.max(Number(cSnap.total) || 0, planTotal);
      const curChecked = Boolean(cSnap.checkedIn);
      const prevDone = Number(pSnap.done) || 0;
      const prevChecked = Boolean(pSnap.checkedIn);

      curSum += curDone;
      curPlanned += curTotal;
      prevSum += prevDone;

      return {
        id,
        short: DAY_SHORT[idx],
        label: DAY_LABELS[idx],
        curDone,
        curTotal,
        curChecked,
        prevDone,
        prevChecked,
      };
    });

    return {
      currentKey: curKey,
      prevKey: prevKey,
      days,
      curSum,
      curPlanned,
      prevSum,
      delta: curSum - prevSum,
    };
  }

  function emptyPlan() {
    const days = DAY_IDS.map((id, idx) => ({
      id,
      label: DAY_LABELS[idx],
      focus: "",
      rest: false,
      exercises: [],
    }));
    return {
      v: 1,
      trainee: "",
      goal: "hypertrophy",
      template: "",
      days,
    };
  }

  function normalizePlan(raw) {
    const base = emptyPlan();
    if (!raw || typeof raw !== "object") return base;
    base.trainee = typeof raw.trainee === "string" ? raw.trainee.slice(0, 80) : "";
    base.goal = typeof raw.goal === "string" ? raw.goal.slice(0, 32) : "hypertrophy";
    base.template = typeof raw.template === "string" ? raw.template.slice(0, 48) : "";
    if (Array.isArray(raw.days)) {
      base.days = base.days.map((d, idx) => {
        const src = raw.days.find((x) => x && x.id === d.id) || raw.days[idx] || {};
        const exs = Array.isArray(src.exercises)
          ? src.exercises
              .filter((e) => e && typeof e.slug === "string" && e.slug)
              .map((e, i) => ({
                uid: String(e.uid || `ex-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`),
                slug: e.slug,
                name: String(e.name || e.slug).slice(0, 100),
                sets: Math.max(1, Math.min(12, Number(e.sets) || 3)),
                reps: String(e.reps || "8-12").slice(0, 20),
                rest: Math.max(15, Math.min(300, Number(e.rest) || 90)),
                note: String(e.note || "").slice(0, 160),
                done: Boolean(e.done),
              }))
          : [];
        return {
          id: d.id,
          label: d.label,
          focus: typeof src.focus === "string" ? src.focus.slice(0, 80) : "",
          rest: Boolean(src.rest),
          exercises: exs,
        };
      });
    }
    return base;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalizePlan(JSON.parse(raw)) : emptyPlan();
    } catch (_) {
      return emptyPlan();
    }
  }

  function save(plan) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    } catch (_) {}
    window.dispatchEvent(new CustomEvent("anatomyplan:change", { detail: { plan } }));
  }

  function totalCount(plan) {
    const p = plan || load();
    return p.days.reduce((sum, d) => sum + (d.exercises ? d.exercises.length : 0), 0);
  }

  function dayTotalSets(day) {
    if (!day || !day.exercises) return 0;
    return day.exercises.reduce((sum, ex) => sum + (Number(ex.sets) || 0), 0);
  }

  function addExercise(dayIdx, slug, opts = {}) {
    const plan = load();
    const day = plan.days[dayIdx];
    if (!day) return { added: false, plan };
    day.rest = false;
    day.exercises.push({
      uid: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slug: String(slug),
      name: String(opts.name || slug).slice(0, 100),
      sets: Math.max(1, Math.min(12, Number(opts.sets) || 3)),
      reps: String(opts.reps || "8-12").slice(0, 20),
      rest: Math.max(15, Math.min(300, Number(opts.rest) || 90)),
      note: String(opts.note || "").slice(0, 160),
      done: false,
    });
    if (opts.focus && !day.focus) day.focus = String(opts.focus).slice(0, 80);
    save(plan);
    return { added: true, day, plan };
  }

  function encodeShare(plan) {
    const compact = {
      v: 2,
      t: plan.trainee || "",
      g: plan.goal || "hypertrophy",
      n: plan.template || "",
      d: plan.days.map((d) => ({
        i: d.id,
        f: d.focus || "",
        r: d.rest ? 1 : 0,
        e: d.exercises.map((e) => [e.slug, e.sets, e.reps, e.rest, e.note || ""]),
      })),
    };
    const bytes = new TextEncoder().encode(JSON.stringify(compact));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeShare(encoded, baiMap = null) {
    const b64 = String(encoded || "").replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
    const raw = atob(b64 + pad);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const compact = JSON.parse(new TextDecoder().decode(bytes));
    const daysMap = new Map((compact.d || []).map((d) => [d.i, d]));
    const plan = emptyPlan();
    plan.trainee = compact.t || "";
    plan.goal = compact.g || "hypertrophy";
    plan.template = compact.n || "";
    plan.days = plan.days.map((d) => {
      const src = daysMap.get(d.id);
      if (!src) return d;
      return {
        id: d.id,
        label: d.label,
        focus: src.f || "",
        rest: Boolean(src.r),
        exercises: (src.e || []).map((arr, idx) => {
          const slug = arr[0];
          // Backward compatible: v1 tuple = [slug, name, sets, reps, rest, note], v2 = [slug, sets, reps, rest, note]
          const isV1 = typeof arr[1] === "string";
          const exName = isV1 ? arr[1] : (baiMap && baiMap[slug]?.ten) || slug;
          const sets = isV1 ? arr[2] : arr[1];
          const reps = isV1 ? arr[3] : arr[2];
          const rest = isV1 ? arr[4] : arr[3];
          const note = isV1 ? arr[5] : arr[4];
          return {
            uid: `sh-${d.id}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            slug,
            name: exName,
            sets: Number(sets) || 3,
            reps: String(reps || "8-12"),
            rest: Number(rest) || 90,
            note: String(note || ""),
            done: false,
          };
        }),
      };
    });
    return plan;
  }

  // Toast utility (shared)
  let toastTimer = null;
  function showToast(html) {
    let el = document.getElementById("planGlobalToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "planGlobalToast";
      el.className = "plan-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.innerHTML = html;
    el.classList.add("hien");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("hien"), 2800);
  }

  // Quick-add popover for static SEO pages
  let activePop = null;
  let activeBtn = null;

  function closePopover() {
    if (activePop) {
      activePop.remove();
      activePop = null;
    }
    activeBtn = null;
  }

  function openPopover(btn) {
    if (activeBtn === btn && activePop) {
      closePopover();
      return;
    }
    closePopover();
    activeBtn = btn;

    const slug = btn.dataset.planAdd || "";
    const name = btn.dataset.planName || slug;
    const plan = load();

    const pop = document.createElement("div");
    pop.className = "plan-popover";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Chọn ngày tập cho bài " + name);

    let btnsHtml = "";
    plan.days.forEach((d, idx) => {
      const count = d.exercises.length;
      btnsHtml += `<button type="button" class="plan-pop-day" data-day-idx="${idx}" title="${d.label}${count ? ` · ${count} bài` : ""}">${DAY_SHORT[idx]}</button>`;
    });

    pop.innerHTML = `
      <div class="plan-pop-head">
        <span>Thêm vào ngày tập</span>
        <button type="button" class="plan-pop-close" aria-label="Đóng">×</button>
      </div>
      <div class="plan-pop-grid">${btnsHtml}</div>
      <div class="plan-pop-foot">
        <span>Tổng tuần: <b class="plan-pop-total">${totalCount(plan)}</b> bài</span>
        <a href="/lich-tap.html">Mở lịch tập →</a>
      </div>
    `;

    document.body.appendChild(pop);
    activePop = pop;

    // Position below/above button inside viewport
    const rect = btn.getBoundingClientRect();
    const popW = pop.offsetWidth;
    const popH = pop.offsetHeight;
    let left = Math.min(window.innerWidth - popW - 12, Math.max(12, rect.left));
    let top = rect.bottom + 8;
    if (top + popH > window.innerHeight - 12) {
      top = Math.max(12, rect.top - popH - 8);
    }
    pop.style.left = left + "px";
    pop.style.top = top + "px";

    pop.querySelector(".plan-pop-close").addEventListener("click", closePopover);
    pop.querySelectorAll(".plan-pop-day").forEach((dayBtn) => {
      dayBtn.addEventListener("click", () => {
        const idx = Number(dayBtn.dataset.dayIdx);
        const res = addExercise(idx, slug, { name });
        const label = res.day?.label || DAY_LABELS[idx];
        const tot = totalCount(res.plan);
        closePopover();
        showToast(`Đã thêm vào ${label} · Tuần có ${tot} bài <a href="/lich-tap.html">Mở lịch →</a>`);
        // Update button label feedback
        btn.textContent = `✓ Đã thêm ${DAY_SHORT[idx]}`;
        setTimeout(() => {
          btn.textContent = "+ Thêm vào lịch 7 ngày";
        }, 2400);
      });
    });
  }

  document.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-plan-add]");
    if (addBtn) {
      e.preventDefault();
      openPopover(addBtn);
      return;
    }
    if (activePop && !activePop.contains(e.target)) {
      closePopover();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePopover();
  });

  window.AnatomyPlan = {
    STORAGE_KEY,
    PROGRESS_KEY,
    DAY_IDS,
    DAY_SHORT,
    DAY_LABELS,
    toDateIso,
    getIsoWeekKey,
    getPrevIsoWeekKey,
    getTodayDayId,
    loadProgress,
    saveProgress,
    syncWeekSnapshot,
    toggleDayCheckin,
    computeStreaks,
    getWeekComparison,
    emptyPlan,
    normalizePlan,
    load,
    save,
    totalCount,
    dayTotalSets,
    addExercise,
    encodeShare,
    decodeShare,
    showToast,
    closePopover,
  };
})();

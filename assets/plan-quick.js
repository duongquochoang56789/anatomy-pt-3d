// AnatomyPT 3D · Shared 7-day plan storage & quick-add popover
// Works on static /bai-tap/<slug>/ pages and inside the 3D Studio.

(function () {
  const STORAGE_KEY = "anatomypt_plan_v1";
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
      v: 1,
      t: plan.trainee || "",
      g: plan.goal || "hypertrophy",
      n: plan.template || "",
      d: plan.days.map((d) => ({
        i: d.id,
        f: d.focus || "",
        r: d.rest ? 1 : 0,
        e: d.exercises.map((e) => [e.slug, e.name, e.sets, e.reps, e.rest, e.note || ""]),
      })),
    };
    const bytes = new TextEncoder().encode(JSON.stringify(compact));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeShare(encoded) {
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
        exercises: (src.e || []).map((arr, idx) => ({
          uid: `sh-${d.id}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          slug: arr[0],
          name: arr[1] || arr[0],
          sets: Number(arr[2]) || 3,
          reps: String(arr[3] || "8-12"),
          rest: Number(arr[4]) || 90,
          note: String(arr[5] || ""),
          done: false,
        })),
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
    DAY_IDS,
    DAY_SHORT,
    DAY_LABELS,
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

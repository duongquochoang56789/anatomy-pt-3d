// AnatomyPT 3D · Studio UI Enhancement Layer
// Keeps all engine.js logic intact and adds theme switching, deep links, favorites, quick tabs, shortcuts & mobile UX.
// Tác giả & phát triển: Hoàng Dương

const BASE_TITLE = "AnatomyPT 3D · Giải Phẫu Cơ Thể Người 3D & Cơ Sinh Học Tập Luyện cho PT";
const THEMES = [
  { id: "light", bg: "#e5ecef", label: "Sáng y khoa" },
  { id: "dark", bg: "#0f181e", label: "Tối chuyên nghiệp" },
  { id: "teal", bg: "#143634", label: "Xanh phòng mổ" },
];
const THEME_KEY = "anatomypt_theme";
const FAV_KEY = "anatomypt_favs";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

let toastTimer = null;
function showToast(msg) {
  const el = $("#thongBao");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("hien");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("hien"), 2100);
}

function getThemeIndex() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    const idx = THEMES.findIndex((t) => t.id === saved);
    return idx >= 0 ? idx : 0;
  } catch (_) {
    return 0;
  }
}

let themeIdx = getThemeIndex();

function applyTheme(idx, persist = true) {
  themeIdx = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
  const theme = THEMES[themeIdx];
  document.documentElement.dataset.theme = theme.id;
  if (typeof window.appGP?.setBg === "function") {
    window.appGP.setBg(theme.bg);
  }
  // Sync CSS variable fallback so panels match active theme immediately
  document.documentElement.style.setProperty("--nen", theme.bg);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme.bg);
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme.id);
    } catch (_) {}
    showToast("Giao diện: " + theme.label);
  }
}

// Pre-apply dataset on load
document.documentElement.dataset.theme = THEMES[themeIdx].id;

function loadFavs() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function saveFavs(list) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(list));
  } catch (_) {}
}

function favKey(type, id) {
  return `${type}::${id}`;
}

function isFav(type, id) {
  const k = favKey(type, id);
  return loadFavs().some((f) => f.key === k);
}

function toggleFav(item) {
  const list = loadFavs();
  const key = favKey(item.type, item.id);
  const idx = list.findIndex((f) => f.key === key);
  if (idx >= 0) {
    list.splice(idx, 1);
    saveFavs(list);
    showToast("Đã bỏ lưu: " + item.label);
    return false;
  }
  list.unshift({ key, ...item });
  saveFavs(list);
  showToast("Đã lưu: " + item.label);
  return true;
}

function renderFavs() {
  const box = $("#favBox");
  if (!box) return;
  const list = loadFavs();
  box.innerHTML = "";
  if (!list.length) {
    const p = document.createElement("p");
    p.className = "favVoid";
    p.textContent = "Chưa có mục nào được lưu. Khi mở một bài tập hoặc cấu trúc cơ, nhấn nút Lưu bài trong bảng bên phải để ghim nhanh vào đây.";
    box.append(p);
    return;
  }
  const hd = document.createElement("div");
  hd.className = "favHd";
  hd.textContent = `Đã lưu (${list.length})`;
  box.append(hd);
  for (const item of list) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "dong";
    const span = document.createElement("span");
    span.textContent = item.label;
    const del = document.createElement("span");
    del.className = "favDel";
    del.textContent = "×";
    del.title = "Bỏ lưu";
    row.append(span, del);
    row.addEventListener("click", (e) => {
      if (e.target === del) {
        e.stopPropagation();
        toggleFav(item);
        renderFavs();
        syncPhaiActions();
        return;
      }
      openItem(item.type, item.id);
    });
    box.append(row);
  }
}

const BASE_COM_BAIS = new Set(["tt-dung", "tt-squat", "tt-gap-hong", "tt-mot-chan", "tt-di"]);

function openItem(type, id) {
  const gp = window.appGP;
  if (!gp) return;
  if (type === "bai") {
    gp.moBai(id);
  } else if (type === "cd") {
    const btn = document.querySelector(`#cd [data-bai="${CSS.escape(id)}"]`);
    if (btn) btn.click();
    else gp.moBai(id);
  } else if (type === "tt") {
    if (gp.NTT?.[id]) {
      const parentBai = gp.NTT[id].bai;
      gp.moBai(parentBai);
      setTimeout(() => {
        const phai = $("#phai");
        if (!phai) return;
        const btn = phai.querySelector(`[data-nghe="${CSS.escape(id)}"]`);
        if (btn) {
          const det = btn.closest("details");
          if (det) det.open = true;
          btn.click();
        }
      }, 90);
    } else if (BASE_COM_BAIS.has(id)) {
      gp.moBai(id);
    } else {
      const btn = document.querySelector(`#tt [data-bai="${CSS.escape(id)}"]`);
      if (btn) btn.click();
    }
  } else if (type === "co") {
    gp.chon(id, null, true);
  }
}

function getCurrentSelection() {
  const gp = window.appGP;
  const T = gp?.T;
  if (!T) return null;
  if (T.bai) {
    const bai = T.bai;
    let info = gp.BT?.[bai] || gp.CD?.[bai] || gp.NTT?.[bai];
    let label = info?.ten || info?.en || bai;
    let type = gp.BT?.[bai] ? "bai" : gp.CD?.[bai] ? "cd" : gp.NTT?.[bai] ? "tt" : BASE_COM_BAIS.has(bai) ? "tt" : "bai";
    if (BASE_COM_BAIS.has(bai)) {
      const h2 = $("#phai h2")?.textContent?.trim();
      if (h2) label = h2;
      else if (bai === "tt-di") label = "Trọng tâm cơ thể: Đi bộ";
      else label = "Trọng tâm cơ thể";
    }
    return { type, id: bai, label };
  }
  if (T.chon?.t) {
    const id = T.chon.t;
    const info = gp.DL?.[id];
    const label = info?.v ? `${info.v}${info.la ? ` (${info.la})` : ""}` : id;
    return { type: "co", id, label };
  }
  return null;
}

let syncTimer = null;
function syncUrlAndTitle(detail) {
  const gp = window.appGP;
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";

  if (detail?.bai) {
    const bai = detail.bai;
    const info = gp?.BT?.[bai] || gp?.CD?.[bai] || gp?.NTT?.[bai];
    let ten = info?.ten || bai;
    if (gp?.CD?.[bai]) {
      url.searchParams.set("cd", bai);
    } else if (BASE_COM_BAIS.has(bai) || !gp?.BT?.[bai]) {
      url.searchParams.set("tt", bai);
      const h2 = $("#phai h2")?.textContent?.trim();
      if (h2) ten = h2;
      else if (bai === "tt-di") ten = "Trọng tâm cơ thể: Đi bộ";
      else if (BASE_COM_BAIS.has(bai)) ten = "Trọng tâm cơ thể";
    } else {
      url.searchParams.set("bai", bai);
    }
    document.title = `${ten} · AnatomyPT 3D`;
  } else if (detail?.chon?.t) {
    const id = detail.chon.t;
    const info = gp?.DL?.[id];
    const label = info?.v || id;
    url.searchParams.set("co", id);
    document.title = `${label} · AnatomyPT 3D`;
  } else {
    document.title = BASE_TITLE;
  }

  try {
    history.replaceState(null, "", url.pathname + (url.search || ""));
  } catch (_) {}
}

function getGuideHref(sel) {
  const gp = window.appGP;
  if (!sel) return null;
  if (sel.type === "bai" && gp?.BT?.[sel.id]) {
    return `bai-tap/${encodeURIComponent(sel.id)}/`;
  }
  if (sel.type === "cd" && gp?.CD?.[sel.id]) {
    return `phan-co/${encodeURIComponent(sel.id)}/`;
  }
  if (sel.type === "tt") {
    if (gp?.NTT?.[sel.id]) {
      return `trong-tam/${encodeURIComponent(sel.id)}/`;
    }
    const firstNtt = Object.keys(gp?.NTT || {}).find((k) => gp.NTT[k]?.bai === sel.id);
    if (firstNtt) return `trong-tam/${encodeURIComponent(firstNtt)}/`;
  }
  return null;
}

function refreshSidePlanCount() {
  const el = $("#sidePlanCount");
  if (!el) return;
  const AP = window.AnatomyPlan;
  const plan = AP ? AP.load() : null;
  const cnt = plan ? AP.totalCount(plan) : 0;
  const streaks = AP?.computeStreaks ? AP.computeStreaks(AP.loadProgress()) : { current: 0 };
  el.textContent = streaks.current > 0 ? `${streaks.current} ngày · ${cnt} bài` : `${cnt} bài`;
}

function syncPhaiActions() {
  const phai = $("#phai");
  if (!phai || phai.hidden) return;
  const sel = getCurrentSelection();
  const existing = phai.querySelector(".phaiActs");

  if (!sel) {
    if (existing) existing.remove();
    phai.querySelector(".dayPickRow")?.remove();
    return;
  }

  const saved = isFav(sel.type, sel.id);
  const guideHref = getGuideHref(sel);

  if (existing) {
    const favBtn = existing.querySelector('[data-act="fav"]');
    if (favBtn) {
      favBtn.setAttribute("aria-pressed", saved ? "true" : "false");
      favBtn.lastChild.textContent = saved ? "Đã lưu" : "Lưu bài";
    }
    const guideLink = existing.querySelector('[data-act="guide"]');
    if (guideHref) {
      if (guideLink) {
        guideLink.setAttribute("href", guideHref);
        guideLink.textContent = sel.type === "bai" ? "Bài viết" : sel.type === "cd" ? "Giải phẫu" : "Phân tích";
      } else {
        const a = document.createElement("a");
        a.className = "phaiGuide";
        a.dataset.act = "guide";
        a.href = guideHref;
        a.setAttribute("aria-label", "Mở trang hướng dẫn chi tiết");
        a.textContent = sel.type === "bai" ? "Bài viết" : sel.type === "cd" ? "Giải phẫu" : "Phân tích";
        existing.append(a);
      }
    } else if (guideLink) {
      guideLink.remove();
    }
    const planBtn = existing.querySelector('[data-act="plan"]');
    if (sel.type === "bai") {
      if (!planBtn) {
        const pb = document.createElement("button");
        pb.type = "button";
        pb.dataset.act = "plan";
        pb.textContent = "+ Thêm vào lịch 7 ngày";
        pb.addEventListener("click", () => toggleDayPicker(phai, sel));
        existing.append(pb);
      }
    } else if (planBtn) {
      planBtn.remove();
      phai.querySelector(".dayPickRow")?.remove();
    }
    return;
  }

  const bar = document.createElement("div");
  bar.className = "phaiActs";

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.dataset.act = "copy";
  copyBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l2-2a5 5 0 0 0-7.07-7.07l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.54-.54l-2 2a5 5 0 0 0 7.07 7.07l1.2-1.2"/></svg><span>Copy</span>';
  copyBtn.addEventListener("click", async () => {
    const shareUrl = location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = shareUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.append(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast("Đã sao chép liên kết trực tiếp");
    } catch (_) {
      showToast("Liên kết: " + shareUrl);
    }
  });

  const favBtn = document.createElement("button");
  favBtn.type = "button";
  favBtn.dataset.act = "fav";
  favBtn.setAttribute("aria-pressed", saved ? "true" : "false");
  favBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.85-4.25 4.14 1 5.86L12 16.88l-5.25 2.77 1-5.86L3.5 9.65l5.9-.85L12 3.5z"/></svg><span></span>';
  favBtn.lastChild.textContent = saved ? "Đã lưu" : "Lưu bài";
  favBtn.addEventListener("click", () => {
    const cur = getCurrentSelection();
    if (!cur) return;
    const now = toggleFav(cur);
    favBtn.setAttribute("aria-pressed", now ? "true" : "false");
    favBtn.lastChild.textContent = now ? "Đã lưu" : "Lưu bài";
    if ($("#tabLoc button[data-loc='fav']")?.getAttribute("aria-pressed") === "true") {
      renderFavs();
    }
  });

  bar.append(copyBtn, favBtn);

  const aiBtn = document.createElement("button");
  aiBtn.type = "button";
  aiBtn.dataset.act = "ask-ai";
  aiBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.6A8 8 0 1 1 21 12z"/><path d="M9.5 10a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1 1-1.1 1.8"/><circle cx="12" cy="16.5" r=".6" fill="currentColor"/></svg><span>Hỏi AI</span>';
  aiBtn.addEventListener("click", () => {
    const cur = getCurrentSelection();
    if (window.anatomyAI?.open) {
      window.anatomyAI.open();
      if (cur?.type === "bai") window.anatomyAI.ask(`Kỹ thuật và các lỗi hay gặp của ${cur.label}`);
      else if (cur?.type === "co") window.anatomyAI.ask(`Giải thích cơ ${cur.label} dễ hiểu`);
    }
  });

  bar.append(aiBtn);

  if (guideHref) {
    const a = document.createElement("a");
    a.className = "phaiGuide";
    a.dataset.act = "guide";
    a.href = guideHref;
    a.setAttribute("aria-label", "Mở trang hướng dẫn chi tiết");
    a.textContent = sel.type === "bai" ? "Bài viết" : sel.type === "cd" ? "Giải phẫu" : "Phân tích";
    bar.append(a);
  }

  if (sel.type === "bai") {
    const pb = document.createElement("button");
    pb.type = "button";
    pb.dataset.act = "plan";
    pb.textContent = "+ Thêm vào lịch 7 ngày";
    pb.addEventListener("click", () => toggleDayPicker(phai, sel));
    bar.append(pb);
  }

  const header = phai.querySelector(".dauBang");
  if (header && header.nextSibling) {
    phai.insertBefore(bar, header.nextSibling);
  } else {
    phai.prepend(bar);
  }
}

function toggleDayPicker(phai, sel) {
  const existing = phai.querySelector(".dayPickRow");
  if (existing) {
    existing.remove();
    return;
  }
  const AP = window.AnatomyPlan;
  if (!AP) return;
  const row = document.createElement("div");
  row.className = "dayPickRow";
  AP.DAY_SHORT.forEach((label, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.title = AP.DAY_LABELS[idx];
    btn.addEventListener("click", () => {
      const res = AP.addExercise(idx, sel.id, { name: sel.label });
      refreshSidePlanCount();
      row.remove();
      showToast(`Đã thêm vào ${AP.DAY_LABELS[idx]} (${AP.totalCount(res.plan)} bài/tuần)`);
    });
    row.append(btn);
  });
  const bar = phai.querySelector(".phaiActs");
  if (bar && bar.nextSibling) phai.insertBefore(row, bar.nextSibling);
  else if (bar) bar.after(row);
}

function setupPhaiObserver() {
  const phai = $("#phai");
  if (!phai) return;
  let scheduled = false;
  const obs = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      syncPhaiActions();
    });
  });
  obs.observe(phai, { childList: true, subtree: false });
}

function setActiveTab(name) {
  $$("#tabLoc button").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.loc === name ? "true" : "false");
  });
  const duyet = $("#duyet");
  const favBox = $("#favBox");
  const details = $$("#duyet > details.muc");

  if (name === "fav") {
    if (duyet) duyet.hidden = true;
    if (favBox) {
      favBox.hidden = false;
      renderFavs();
    }
    const kq = $("#kq");
    if (kq) {
      const qVal = ($("#q")?.value || "").trim();
      if (!qVal) kq.hidden = true;
    }
    return;
  }

  if (favBox) favBox.hidden = true;
  if (duyet) duyet.hidden = false;

  const map = {
    all: [],
    bai: [0],
    cd: [1, 3, 4],
    tt: [2],
  };
  const openIdx = map[name] || [];
  details.forEach((d, i) => {
    d.open = openIdx.includes(i);
  });
}

function setupTabsAndSearch() {
  const tabLoc = $("#tabLoc");
  if (tabLoc) {
    tabLoc.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-loc]");
      if (!btn) return;
      setActiveTab(btn.dataset.loc);
    });
  }

  const q = $("#q");
  const xoaTim = $("#xoaTim");
  if (xoaTim && q) {
    xoaTim.addEventListener("click", () => {
      q.value = "";
      q.dispatchEvent(new Event("input", { bubbles: true }));
      q.focus();
    });
  }

  if (q) {
    q.addEventListener("input", () => {
      const val = q.value.trim();
      if (val && $("#favBox")) {
        $("#favBox").hidden = true;
        const duyet = $("#duyet");
        if (duyet) duyet.hidden = false;
      }
    });
  }
}

function setupMobileScrim() {
  const trai = $("#trai");
  const manChe = $("#manChe");
  const moTrai = $("#moTrai");
  if (!trai || !manChe) return;

  const sync = () => {
    const open = trai.classList.contains("ra");
    manChe.hidden = !open;
    if (moTrai) moTrai.setAttribute("aria-expanded", open ? "true" : "false");
  };
  new MutationObserver(sync).observe(trai, { attributes: true, attributeFilter: ["class"] });
  manChe.addEventListener("click", () => {
    trai.classList.remove("ra");
    sync();
  });
}

function setupIntroSkip() {
  const inject = () => {
    const chao = $(".chuChao");
    if (!chao) {
      $(".boQuaChao")?.remove();
      return;
    }
    if ($(".boQuaChao")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "boQuaChao";
    btn.textContent = "Bỏ qua giới thiệu →";
    btn.addEventListener("click", () => {
      const gp = window.appGP;
      if (gp?.CHAO?.dung) gp.CHAO.dung();
      else if (typeof gp?.CHAO?.het === "boolean") gp.CHAO.khung?.();
      btn.remove();
    });
    document.body.append(btn);
  };
  new MutationObserver(inject).observe(document.body, { childList: true });
  inject();
}

function setupShortcuts() {
  const dlg = $("#phimTatDlg");
  $("#dongPhimTat")?.addEventListener("click", () => dlg?.close());
  $("#moPhimTat")?.addEventListener("click", () => dlg?.showModal());

  document.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    if (dlg?.open) return;

    if (e.key === "/") {
      e.preventDefault();
      $("#q")?.focus();
    } else if (e.key === " ") {
      const mp = $("#mp");
      const mpChay = $("#mpChay");
      if (mp && !mp.hidden && mpChay) {
        e.preventDefault();
        mpChay.click();
      }
    } else if (e.key === "r" || e.key === "R") {
      $("#lai")?.click();
    } else if (e.key === "t" || e.key === "T") {
      e.preventDefault();
      applyTheme(themeIdx + 1, true);
    } else if (e.key === "?") {
      e.preventDefault();
      dlg?.showModal();
    } else if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") {
      const angles = ["0", "180", "90", "-90"];
      const btn = $(`.goc button[data-g="${angles[Number(e.key) - 1]}"]`);
      if (btn) btn.click();
    } else if (e.key === "[" || e.key === "]") {
      const boc = $("#boc");
      if (boc) {
        const cur = Number(boc.value) || 1;
        const next = Math.max(Number(boc.min) || 1, Math.min(Number(boc.max) || 5, cur + (e.key === "]" ? 1 : -1)));
        if (next !== cur) {
          boc.value = String(next);
          boc.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
    }
  });
}

function applyDeepLinks() {
  const gp = window.appGP;
  if (!gp) return;
  const params = new URLSearchParams(location.search);
  const bai = params.get("bai");
  const cd = params.get("cd");
  const tt = params.get("tt");
  const co = params.get("co");
  const q = params.get("q");

  if (bai && gp.BT?.[bai]) {
    gp.moBai(bai);
  } else if (cd && gp.CD?.[cd]) {
    openItem("cd", cd);
  } else if (tt && (gp.NTT?.[tt] || BASE_COM_BAIS.has(tt))) {
    openItem("tt", tt);
  } else if (co && gp.DL?.[co]) {
    gp.chon(co, null, true);
  } else if (q) {
    const inp = $("#q");
    if (inp) {
      inp.value = q;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
}

function init() {
  setupPhaiObserver();
  setupTabsAndSearch();
  setupMobileScrim();
  setupIntroSkip();
  setupShortcuts();

  $("#doiNen")?.addEventListener("click", () => {
    applyTheme(themeIdx + 1, true);
  });

  window.addEventListener("anatomy:setTheme", (e) => {
    const idx = THEMES.findIndex((t) => t.id === e.detail);
    if (idx >= 0) applyTheme(idx, true);
  });

  window.addEventListener("anatomy:state", (e) => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      const detail = e.detail || { bai: window.appGP?.T?.bai, chon: window.appGP?.T?.chon };
      syncUrlAndTitle(detail);
      syncPhaiActions();
    }, 0);
  });

  window.addEventListener("anatomy:ready", () => {
    applyTheme(themeIdx, false);
    applyDeepLinks();
    syncPhaiActions();
    refreshSidePlanCount();
    syncUrlAndTitle({ bai: window.appGP?.T?.bai, chon: window.appGP?.T?.chon });
  });

  window.addEventListener("anatomyplan:change", refreshSidePlanCount);
  window.addEventListener("anatomyprogress:change", refreshSidePlanCount);
  refreshSidePlanCount();

  if (window.appGP) {
    applyTheme(themeIdx, false);
    applyDeepLinks();
    syncPhaiActions();
  }
}

init();

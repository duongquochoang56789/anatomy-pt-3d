// Flashcard deck helpers + Studio controller for the existing 3D exercise engine.

export function buildDeck(bai) {
  if (!bai || typeof bai !== "object") return [];
  return Object.keys(bai)
    .filter((slug) => bai[slug] && typeof bai[slug] === "object")
    .sort((a, b) => {
      const sa = Number(bai[a]?.nhom?.so);
      const sb = Number(bai[b]?.nhom?.so);
      return (Number.isFinite(sa) ? sa : Infinity) - (Number.isFinite(sb) ? sb : Infinity) || a.localeCompare(b);
    });
}

export function stepDeck(deck, index, delta) {
  if (!deck.length) return -1;
  const cur = index >= 0 && index < deck.length ? index : 0;
  return (cur + delta % deck.length + deck.length) % deck.length;
}

export function findExercise(deck, slug) {
  if (!deck.length) return -1;
  const i = deck.indexOf(slug);
  return i >= 0 ? i : 0;
}

export function cardDetails(slug, item = {}, dl = {}) {
  const text = (v) => (typeof v === "string" ? v.trim() : "");
  const muscles = Array.isArray(item?.chinh)
    ? item.chinh.map((key) => text(dl?.[key]?.v) || key).filter((v) => typeof v === "string" && v)
    : [];
  return {
    slug,
    name: text(item?.ten) || slug,
    group: text(item?.nhom?.cd),
    muscles,
    cue: text(item?.nhac?.[0]),
    mistake: text(item?.loi?.[0]),
  };
}

const $ = (id) => document.getElementById(id);

export function setupFlashcards(win = globalThis, doc = globalThis.document) {
  const panel = $("flashcards");
  const launch = $("moFlashcard");
  const deckEl = $("trai");
  if (!panel || !launch || !deckEl) return null;

  let active = false;
  let revealed = false;
  let shownSlug = null;
  let prevFocus = null;
  let installed = false;
  let panelInert = false;

  const el = (id) => $(id);
  const gp = () => win.appGP;
  const deck = () => buildDeck(gp()?.BT);
  const currentIndex = (d) => findExercise(d, gp()?.T?.bai);

  function clearPanelInert() {
    const inspector = el("phai");
    inspector?.removeAttribute("inert");
    inspector?.removeAttribute("aria-hidden");
    panelInert = false;
  }

  function updateReveal() {
    const front = el("fcFront");
    const back = el("fcBack");
    const flip = el("fcFlip");
    if (front) front.hidden = revealed;
    if (back) back.hidden = !revealed;
    if (flip) {
      flip.textContent = revealed ? "Xem câu hỏi" : "Lật thẻ";
      flip.setAttribute("aria-expanded", String(revealed));
    }
  }

  function render(reset = false) {
    const g = gp();
    const d = deck();
    const title = el("fcTitle");
    const count = el("fcCount");
    const group = el("fcGroup");
    const name = el("fcName");
    const muscles = el("fcMuscles");
    const cue = el("fcCue");
    const mistake = el("fcMistake");
    const cueBlock = el("fcCueBlock");
    const mistakeBlock = el("fcMistakeBlock");
    const guide = el("fcGuide");
    const prev = el("fcPrev");
    const next = el("fcNext");
    const flip = el("fcFlip");
    const pager = el("fcPager");
    const position = el("fcPosition");
    const body = panel.querySelector(".fcBody");

    if (!active) return;
    if (!d.length) {
      if (title) title.textContent = "Flashcard 3D";
      if (count) count.textContent = "Chưa sẵn sàng";
      if (name) name.textContent = "Đang tải dữ liệu bài tập…";
      if (muscles) muscles.replaceChildren();
      if (guide) guide.hidden = true;
      if (prev) prev.disabled = true;
      if (next) next.disabled = true;
      if (flip) flip.disabled = true;
      if (pager) pager.hidden = true;
      return;
    }

    const idx = currentIndex(d);
    if (idx < 0) {
      close();
      return;
    }
    const slug = d[idx];
    if (reset || slug !== shownSlug) {
      shownSlug = slug;
      revealed = false;
      if (body) body.scrollTop = 0;
    }
    const card = cardDetails(slug, g.BT?.[slug], g.DL);

    if (title) title.textContent = "Flashcard 3D";
    if (count) count.textContent = `${idx + 1} / ${d.length}`;
    if (position) position.style.setProperty("--fc-progress", `${((idx + 1) / d.length) * 100}%`);
    if (pager) pager.hidden = false;
    if (group) {
      group.textContent = card.group || "Bài tập";
      group.hidden = false;
    }
    if (name) name.textContent = card.name;

    if (muscles) {
      muscles.replaceChildren(
        ...card.muscles.map((label) => {
          const li = doc.createElement("li");
          li.textContent = label;
          return li;
        }),
      );
    }
    if (cue) cue.textContent = card.cue;
    if (cueBlock) cueBlock.hidden = !card.cue;
    if (mistake) mistake.textContent = card.mistake;
    if (mistakeBlock) mistakeBlock.hidden = !card.mistake;
    if (guide) {
      guide.href = `bai-tap/${encodeURIComponent(slug)}/`;
      guide.hidden = false;
    }

    if (prev) prev.disabled = false;
    if (next) next.disabled = false;
    if (flip) flip.disabled = !card.muscles.length && !card.cue && !card.mistake;
    updateReveal();
  }

  function go(delta) {
    if (!active) return;
    const g = gp();
    const d = deck();
    if (!d.length) return;
    const idx = stepDeck(d, currentIndex(d), delta);
    const slug = d[idx];
    if (!slug) return;
    try {
      g.dungMay?.();
      g.moBai?.(slug);
    } finally {
      // Engine dispatch is synchronous; render even if a guard stopped the call.
      renderTimer();
    }
  }

  function renderAndSync() {
    if (!active) return;
    render();
    const g = gp();
    const inspector = el("phai");
    if (!inspector) return;
    const hasExercise = g?.T?.bai && g?.BT?.[g.T.bai];
    if (hasExercise) {
      panelInert = true;
      inspector.setAttribute("inert", "");
      if (doc.body.classList.contains("anPhai")) el("moPhai")?.click();
    } else {
      clearPanelInert();
    }
  }

  let timer = 0;
  function renderTimer() {
    clearTimeout(timer);
    timer = setTimeout(renderAndSync, 0);
  }

  function open() {
    if (active || !gp()) return;
    active = true;
    shownSlug = null;
    revealed = false;
    prevFocus = doc.activeElement;
    win.anatomyAI?.close?.();
    doc.body.classList.add("fc-open");
    panel.hidden = false;
    launch.setAttribute("aria-expanded", "true");
    launch.setAttribute("aria-pressed", "true");
    deckEl.classList.remove("ra");
    const g = gp();
    const d = deck();
    const idx = currentIndex(d);
    if (idx < 0) {
      render();
      return;
    }
    const slug = d[idx];
    try {
      if (g.T?.bai !== slug) {
        g.dungMay?.();
        g.moBai?.(slug);
      } else if (doc.body.classList.contains("anPhai")) {
        el("moPhai")?.click();
      }
    } finally {
      render(true);
      renderAndSync();
      el("fcClose")?.focus({ preventScroll: true });
    }
  }

  function close(restoreFocus = true) {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    doc.body.classList.remove("fc-open");
    panel.hidden = true;
    clearPanelInert();
    launch.setAttribute("aria-expanded", "false");
    launch.setAttribute("aria-pressed", "false");
    if (restoreFocus) {
      const target = prevFocus && targetIsUsable(prevFocus) ? prevFocus : launch;
      target?.focus?.({ preventScroll: true });
    }
    prevFocus = null;
  }

  function targetIsUsable(target) {
    if (!target || typeof target.focus !== "function" || target.hidden) return false;
    if (!target.isConnected) return false;
    if (target.closest?.("[hidden]")) return false;
    return !target.closest?.("#trai.ra") || !target.closest?.(".trai");
  }

  function onState() {
    if (!active) return;
    renderTimer();
  }

  function onKeydown(e) {
    if (!active || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    const tag = (t?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || t?.isContentEditable) return;
    if (el("phimTatDlg")?.open || doc.body.classList.contains("ai-open")) return;
    if (e.key === "Escape") {
      if (el("trai")?.classList.contains("ra")) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (el("anPhai") === null && doc.querySelector("dialog[open]")) return;
      e.preventDefault();
      go(e.key === "ArrowRight" ? 1 : -1);
    }
  }

  function onKeySpace(e) {
    if (!active || e.key !== " " || e.repeat) return;
    if (e.target?.closest?.("#flashcards button, #moFlashcard")) {
      e.stopPropagation();
    }
  }

  function init() {
    if (installed) return;
    const g = gp();
    if (!g?.BT || typeof g.moBai !== "function") return;
    installed = true;
    launch.disabled = false;
    launch.addEventListener("click", () => (active ? close() : open()));
    el("fcClose")?.addEventListener("click", () => close());
    el("fcPrev")?.addEventListener("click", () => go(-1));
    el("fcNext")?.addEventListener("click", () => go(1));
    el("fcFlip")?.addEventListener("click", () => {
      revealed = !revealed;
      updateReveal();
    });
    win.addEventListener("anatomy:state", onState);
    doc.addEventListener("keydown", onKeydown, true);
    doc.addEventListener("keydown", onKeySpace);
    if (el("flashcards")?.hidden) render();
    const initial = new URLSearchParams(win.location?.search || "").get("flashcard");
    if (initial === "1" && !active) open();
  }

  if (win.appGP) init();
  else win.addEventListener("anatomy:ready", init, { once: true });

  return { open, close, go, isOpen: () => active };
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setupFlashcards(), { once: true });
  } else {
    setupFlashcards();
  }
}

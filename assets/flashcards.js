// Flashcard deck helpers and Studio controller. Uses the existing 3D engine only.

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
  return (cur + (delta % deck.length) + deck.length) % deck.length;
}

export function findExercise(deck, slug) {
  if (!deck.length) return -1;
  const i = deck.indexOf(slug);
  return i >= 0 ? i : 0;
}

export function cardDetails(slug, item = {}, dl = {}) {
  const text = (v) => (typeof v === "string" ? v.trim() : "");
  const muscles = Array.isArray(item?.chinh)
    ? item.chinh.map((key) => text(dl?.[key]?.v) || text(key)).filter(Boolean)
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

export function setupFlashcards(win = globalThis, doc = globalThis.document) {
  const panel = doc?.getElementById("flashcards");
  const launch = doc?.getElementById("moFlashcard");
  const drawer = doc?.getElementById("trai");
  if (!panel || !launch || !drawer) return null;

  const el = (id) => doc.getElementById(id);
  const gp = () => win.appGP;
  const deck = () => buildDeck(gp()?.BT);
  const currentIndex = (d) => findExercise(d, gp()?.T?.bai);

  let active = false;
  let revealed = false;
  let shownSlug = null;
  let prevFocus = null;
  let installed = false;
  let wasCollapsed = false;
  let timer = 0;

  function clearPanelInert() {
    const inspector = el("phai");
    inspector?.removeAttribute("inert");
    inspector?.removeAttribute("aria-hidden");
  }

  function updateReveal() {
    const front = el("fcFront");
    const back = el("fcBack");
    const flip = el("fcFlip");
    const face = el("fcFaceLabel");
    if (front) front.hidden = revealed;
    if (back) back.hidden = !revealed;
    if (face) face.textContent = revealed ? "Đáp án" : "Câu hỏi";
    if (flip) {
      flip.textContent = revealed ? "Xem câu hỏi" : "Lật thẻ";
      flip.setAttribute("aria-expanded", String(revealed));
    }
  }

  function render(reset = false) {
    if (!active) return;
    const g = gp();
    const d = deck();
    const title = el("fcTitle");
    const count = el("fcCount");
    const group = el("fcGroup");
    const name = el("fcName");
    const muscles = el("fcMuscles");
    const musclesBlock = el("fcMusclesBlock");
    const cue = el("fcCue");
    const mistake = el("fcMistake");
    const cueBlock = el("fcCueBlock");
    const mistakeBlock = el("fcMistakeBlock");
    const guide = el("fcGuide");
    const prev = el("fcPrev");
    const next = el("fcNext");
    const flip = el("fcFlip");
    const bar = el("fcProgressBar");
    const announce = el("fcAnnounce");
    const body = panel.querySelector(".fcBody");

    if (!d.length) {
      if (title) title.textContent = "Flashcard 3D";
      if (count) count.textContent = "Chưa sẵn sàng";
      if (name) name.textContent = "Đang tải dữ liệu bài tập…";
      if (muscles) muscles.replaceChildren();
      if (musclesBlock) musclesBlock.hidden = true;
      if (cueBlock) cueBlock.hidden = true;
      if (mistakeBlock) mistakeBlock.hidden = true;
      if (guide) guide.hidden = true;
      if (prev) prev.disabled = true;
      if (next) next.disabled = true;
      if (flip) flip.disabled = true;
      if (bar) bar.style.width = "0%";
      return;
    }

    const currentSlug = g?.T?.bai;
    const idx = g?.BT?.[currentSlug] ? d.indexOf(currentSlug) : -1;
    if (idx < 0) {
      close(false);
      return;
    }

    const slug = d[idx];
    const changed = reset || slug !== shownSlug;
    if (changed) {
      shownSlug = slug;
      revealed = false;
      if (body) body.scrollTop = 0;
    }
    const card = cardDetails(slug, g.BT?.[slug], g.DL);

    if (title) title.textContent = "Flashcard 3D";
    if (count) count.textContent = `${idx + 1} / ${d.length}`;
    if (bar) bar.style.width = `${((idx + 1) / d.length) * 100}%`;
    if (announce && changed) announce.textContent = `${card.name}. Thẻ ${idx + 1} trên ${d.length}.`;
    if (group) group.textContent = card.group || "Bài tập";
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
    if (musclesBlock) musclesBlock.hidden = !card.muscles.length;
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

  function renderAndSync() {
    if (!active) return;
    render();
    if (!active) return;
    const g = gp();
    const inspector = el("phai");
    if (!inspector) return;
    const hasExercise = Boolean(g?.T?.bai && g?.BT?.[g.T.bai]);
    if (hasExercise) {
      inspector.setAttribute("inert", "");
      if (doc.body.classList.contains("anPhai")) el("moPhai")?.click();
    } else {
      clearPanelInert();
    }
  }

  function renderTimer() {
    clearTimeout(timer);
    timer = setTimeout(renderAndSync, 0);
  }

  function go(delta) {
    if (!active) return;
    const g = gp();
    const d = deck();
    if (!d.length) return;
    const slug = d[stepDeck(d, currentIndex(d), delta)];
    if (!slug) return;
    const current = g?.T?.bai;
    if (slug === current) {
      renderTimer();
      return;
    }
    try {
      g.dungMay?.();
      g.moBai?.(slug);
    } finally {
      renderTimer();
    }
  }

  function isSmallOverlay() {
    return Boolean(
      win.matchMedia?.("(max-width: 820px), (max-height: 500px) and (orientation: landscape)")?.matches,
    );
  }

  function focusTarget(prev) {
    if (prev && typeof prev.focus === "function" && prev.isConnected && !prev.hidden && !prev.closest?.("[hidden]")) {
      const inDrawer = prev.closest?.("#trai");
      if (!inDrawer) return prev;
      if (!doc.body.classList.contains("anTrai") && (!isSmallOverlay() || drawer.classList.contains("ra"))) return prev;
    }
    if (launch.isConnected && !launch.hidden && !launch.closest?.("[hidden]") && !isSmallOverlay()) return launch;
    return el("moTrai") || launch;
  }

  function open() {
    if (active || !gp()?.BT) return;
    const d = deck();
    if (!d.length) return;
    active = true;
    shownSlug = null;
    revealed = false;
    prevFocus = doc.activeElement;
    wasCollapsed = doc.body.classList.contains("anPhai");
    win.anatomyAI?.close?.();
    doc.body.classList.add("fc-open");
    panel.hidden = false;
    launch.setAttribute("aria-expanded", "true");
    launch.setAttribute("aria-pressed", "true");
    if (drawer.classList.contains("ra")) el("gonTrai")?.click();

    const g = gp();
    const slug = d[currentIndex(d)];
    try {
      if (g.T?.bai !== slug) {
        g.dungMay?.();
        g.moBai?.(slug);
      } else if (doc.body.classList.contains("anPhai")) {
        el("moPhai")?.click();
      }
    } finally {
      clearTimeout(timer);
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
    const inspector = el("phai");
    if (restoreFocus && wasCollapsed && inspector && !inspector.hidden && !doc.body.classList.contains("anPhai")) {
      inspector.querySelector(".thuGon")?.click();
    }
    wasCollapsed = false;
    if (restoreFocus) focusTarget(prevFocus)?.focus?.({ preventScroll: true });
    prevFocus = null;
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
    if (doc.querySelector("dialog[open]") || doc.body.classList.contains("ai-open")) return;
    if (drawer.classList.contains("ra")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      go(e.key === "ArrowRight" ? 1 : -1);
    }
  }

  function onKeySpace(e) {
    if (e.key !== " " || e.defaultPrevented) return;
    if (e.target?.closest?.("#flashcards button, #moFlashcard")) e.stopPropagation();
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
    panel.addEventListener("keydown", onKeySpace);
    launch.addEventListener("keydown", onKeySpace);
  }

  if (win.appGP?.BT) init();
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

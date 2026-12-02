const sitePages = ["index.html", "districts.html", "journal.html", "gallery.html"];
const slideParameter = "_slide";
const reducedPageMotion = matchMedia("(prefers-reduced-motion: reduce)");
const page = document.documentElement;

function pageIndex(url) {
  return sitePages.indexOf(url.pathname.split("/").pop() || "index.html");
}

function readPageArrival() {
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const direction = fragment.get(slideParameter);
  if (direction === "forward" || direction === "back") {
    url.hash = fragment.get("anchor") || "";
    history.replaceState(history.state, "", url);
    return direction;
  }
  if (performance.getEntriesByType("navigation")[0]?.type === "back_forward") return "back";
  return null;
}

const pageArrival = readPageArrival();
if (pageArrival && !reducedPageMotion.matches) page.dataset.pageArrival = pageArrival;

function setupPageNavigation() {
  const currentPage = pageIndex(new URL(location.href));
  const folder = new URL(".", location.href).href;
  let pendingDestination;
  let departureTimer;
  let arrivalTimer;

  if (pageArrival && location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }

  function finishArrival() {
    clearTimeout(arrivalTimer);
    if (!page.dataset.pageArrival) return;
    delete page.dataset.pageArrival;
    page.dispatchEvent(new Event("page-revealed"));
  }

  if (page.dataset.pageArrival) arrivalTimer = setTimeout(finishArrival, 650);

  function followLink() {
    if (!pendingDestination) return;
    clearTimeout(departureTimer);
    const destination = pendingDestination;
    pendingDestination = undefined;
    location.assign(destination);
  }

  page.addEventListener("animationend", (event) => {
    if (event.target !== page) return;
    if (event.animationName === "page-slide-away") followLink();
    if (event.animationName === "page-slide-reveal") finishArrival();
  });

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href]");
    if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download") || reducedPageMotion.matches) return;

    const destination = new URL(link.href);
    const destinationPage = pageIndex(destination);
    if (new URL(".", destination).href !== folder || destinationPage < 0 || destinationPage === currentPage) return;

    event.preventDefault();
    if (page.dataset.pageLeaving) return;
    const direction = destinationPage > currentPage ? "forward" : "back";
    finishArrival();
    page.dataset.pageLeaving = direction;
    const fragment = new URLSearchParams({ [slideParameter]: direction });
    if (destination.hash) fragment.set("anchor", destination.hash.slice(1));
    destination.hash = fragment.toString();
    pendingDestination = destination.href;
    departureTimer = setTimeout(followLink, 290);
  });

  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    const departure = page.dataset.pageLeaving;
    delete page.dataset.pageLeaving;
    delete page.dataset.pageArrival;
    if (departure && !reducedPageMotion.matches) {
      page.dataset.pageArrival = departure === "forward" ? "back" : "forward";
      arrivalTimer = setTimeout(finishArrival, 650);
    }
  });
}

function runOpening(opening) {
  if (!opening || pageArrival || location.hash || reducedPageMotion.matches) return;

  const navigation = performance.getEntriesByType("navigation")[0];
  if (navigation?.type === "back_forward") return;

  try {
    if (sessionStorage.getItem("star-city-opening-shown")) return;
    sessionStorage.setItem("star-city-opening-shown", "true");
  } catch {
    // The homepage can also be opened from the local filesystem.
  }

  opening.hidden = false;

  const cover = document.querySelector(".cover-image");
  const ready = cover?.decode ? cover.decode().catch(() => {}) : Promise.resolve();
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  Promise.all([wait(320), Promise.race([ready, wait(850)])]).then(() => {
    opening.classList.add("is-leaving");
    setTimeout(() => {
      opening.hidden = true;
    }, 260);
  });
}

function setupCoverNavigation() {
  const nav = document.querySelector("[data-cover-nav]");
  if (!nav) return;

  const cover = document.querySelector(".cover");

  function updateNavigation() {
    nav.classList.toggle("is-solid", cover.getBoundingClientRect().bottom <= nav.offsetHeight + 17);
  }

  window.addEventListener("scroll", updateNavigation, { passive: true });
  window.addEventListener("resize", updateNavigation);
  updateNavigation();
}

function setupCollection(collection) {
  const controls = collection.querySelector("[data-filter-controls]");
  const filters = Array.from(controls.querySelectorAll("[data-filter]"));
  const items = Array.from(collection.querySelectorAll("[data-item]"));
  const search = collection.querySelector("[data-search]");
  const searchField = collection.querySelector("[data-search-field]");
  const resultCount = collection.querySelector("[data-result-count]");
  const empty = collection.querySelector("[data-empty]");
  const reset = collection.querySelector("[data-reset]");
  let activeFilter = "all";

  const itemNames = items.map((item) => item.querySelector("h2, h3").textContent.toLowerCase());

  function updateResults() {
    const query = search?.value.trim().toLowerCase() ?? "";
    let visibleCount = 0;

    items.forEach((item, index) => {
      const categoryMatches = activeFilter === "all" || item.dataset.category === activeFilter;
      const searchMatches = itemNames[index].includes(query);
      item.hidden = !categoryMatches || !searchMatches;
      if (!item.hidden) visibleCount++;
    });

    resultCount.textContent = `显示 ${visibleCount} 条`;
    if (empty) empty.hidden = visibleCount !== 0;
  }

  function selectFilter(value) {
    activeFilter = value;
    filters.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
    });
    updateResults();
  }

  filters.forEach((button) => {
    button.addEventListener("click", () => selectFilter(button.dataset.filter));
  });
  search?.addEventListener("input", updateResults);
  reset?.addEventListener("click", () => {
    search.value = "";
    selectFilter("all");
    search.focus();
  });

  controls.hidden = false;
  resultCount.hidden = false;
  if (searchField) searchField.hidden = false;
  updateResults();
}

const navigationPreviews = {
  districts: {
    title: "街区索引",
    intro: "从五一广场的人流走到潮宗街的巷口，再沿着湘江走一段。",
    index: ["全部街区", "districts.html"],
    shortcuts: [
      ["五一广场", "districts.html#wuyi-square"],
      ["潮宗街", "districts.html#chaozong-street"],
      ["太平街", "districts.html#taiping-street"],
      ["渔人码头", "districts.html#fishermans-wharf"],
    ],
    photos: [
      ["wuyi-wide.jpg", "五一广场", "入夜后的路口", "districts.html#wuyi-square"],
      ["chao-bricks.png", "潮宗街", "红砖与麻石路", "districts.html#chaozong-street"],
      ["fishermans-wharf.jpg", "渔人码头", "湘江沿岸", "districts.html#fishermans-wharf"],
    ],
  },
  journal: {
    title: "街头志",
    intro: "从一块招牌、一处小院或一顿街边吃食，看长沙人的日常。",
    index: ["全部专题", "journal.html"],
    shortcuts: [
      ["招牌与店面", "journal.html#signs"],
      ["街边味道", "journal.html#food"],
      ["街巷日常", "journal.html#lane"],
      ["沿江散步", "journal.html#river"],
    ],
    photos: [
      ["taiping-market.jpg", "抬头读招牌", "太平街的店门与摊位", "journal.html#signs"],
      ["street-food.jpg", "从一口街边味道说起", "在老城商圈坐下来吃一顿", "journal.html#food"],
    ],
  },
  gallery: {
    title: "街区画廊",
    intro: "从招牌亮起到江岸安静下来，用摄影看看长沙街道的不同一面。",
    index: ["浏览全部照片", "gallery.html"],
    shortcuts: [
      ["解放西路", "gallery.html#photo-wuyi"],
      ["潮宗街小院", "gallery.html#photo-chao-yard"],
      ["太平街夜色", "gallery.html#photo-taiping"],
    ],
    photos: [
      ["cover-changsha-1600.jpg", "过街的人", "解放西路", "gallery.html#photo-wuyi"],
      ["chao-yard.png", "门前一角", "潮宗街", "gallery.html#photo-chao-yard"],
      ["taiping-night.jpg", "等招牌亮起来", "太平街", "gallery.html#photo-taiping"],
    ],
  },
};

function createPreviewLink(text, href) {
  const link = document.createElement("a");
  link.href = href;
  link.textContent = text;
  return link;
}

function createPreviewSection(key, content) {
  const section = document.createElement("section");
  const summary = document.createElement("div");
  const title = document.createElement("h2");
  const intro = document.createElement("p");
  const shortcuts = document.createElement("ul");
  const index = createPreviewLink(...content.index);
  const photos = document.createElement("div");

  section.className = "nav-preview-section";
  section.inert = true;
  section.dataset.layout = key;
  summary.className = "nav-preview-summary";
  title.textContent = content.title;
  intro.textContent = content.intro;
  shortcuts.className = "nav-preview-shortcuts";
  index.className = "text-link";
  photos.className = "nav-preview-photos";

  content.shortcuts.forEach(([label, href]) => {
    const item = document.createElement("li");
    item.append(createPreviewLink(label, href));
    shortcuts.append(item);
  });

  content.photos.forEach(([filename, label, caption, href]) => {
    const link = createPreviewLink(label, href);
    const frame = document.createElement("span");
    const image = new Image();
    const name = document.createElement("span");
    const detail = document.createElement("span");
    frame.className = "nav-preview-photo";
    image.src = "assets/" + filename;
    image.alt = "";
    image.decoding = "async";
    name.className = "nav-preview-name";
    name.textContent = label;
    detail.className = "nav-preview-caption";
    detail.textContent = caption;
    frame.append(image);
    link.replaceChildren(frame, name, detail);
    photos.append(link);
  });

  summary.append(title, intro, shortcuts, index);
  section.append(summary, photos);
  return section;
}

function setupNavigationPreview(header) {
  if (!header) return;

  const navigation = header.querySelector("nav");
  const previewLinks = navigation.querySelectorAll("[data-preview]");
  const panel = document.createElement("div");
  const backdrop = document.createElement("div");
  const trigger = document.createElement("button");
  const icon = document.createElement("span");
  const sections = new Map();
  let currentSection;
  let open = false;
  let hoverTimer;
  let closeTimer;

  panel.id = "navigation-preview";
  panel.className = "nav-preview";
  panel.inert = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "导航预览");
  backdrop.className = "nav-preview-backdrop";
  backdrop.setAttribute("aria-hidden", "true");
  trigger.type = "button";
  trigger.className = "nav-preview-trigger";
  trigger.setAttribute("aria-controls", panel.id);
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", "预览街区画廊");
  icon.className = "icon-grid";
  icon.setAttribute("aria-hidden", "true");
  trigger.append(icon);
  navigation.append(trigger);
  header.append(panel);
  header.after(backdrop);

  Object.entries(navigationPreviews).forEach(([key, content]) => {
    const section = createPreviewSection(key, content);
    sections.set(key, section);
    panel.append(section);
  });

  function updateHeight() {
    if (open) panel.style.height = currentSection.offsetHeight + "px";
  }

  const observer = new ResizeObserver(updateHeight);

  function closePreview(restoreFocus = false) {
    clearTimeout(hoverTimer);
    clearTimeout(closeTimer);
    if (!open) return;
    if (restoreFocus && panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    open = false;
    panel.inert = true;
    panel.style.height = "0px";
    trigger.setAttribute("aria-expanded", "false");
    header.classList.remove("has-preview");
    backdrop.classList.remove("is-visible");
    observer.disconnect();
  }

  function openPreview(key, moveFocus = false) {
    clearTimeout(closeTimer);
    clearTimeout(hoverTimer);
    const section = sections.get(key);
    if (section !== currentSection) {
      if (currentSection) {
        currentSection.inert = true;
        currentSection.classList.remove("is-active");
      }
      observer.disconnect();
      currentSection = section;
      currentSection.inert = false;
      currentSection.classList.add("is-active");
    }

    open = true;
    panel.inert = false;
    header.classList.add("has-preview");
    trigger.setAttribute("aria-expanded", "true");
    backdrop.classList.add("is-visible");
    updateHeight();
    observer.observe(currentSection);
    if (moveFocus) currentSection.querySelector("a").focus({ preventScroll: true });
  }

  previewLinks.forEach((link) => {
    link.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      clearTimeout(closeTimer);
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => openPreview(link.dataset.preview), open ? 55 : 90);
    });
    link.addEventListener("pointerleave", () => clearTimeout(hoverTimer));
    link.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown") return;
      event.preventDefault();
      openPreview(link.dataset.preview, true);
    });
  });
  navigation.querySelector('a[href="index.html"]').addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") closePreview(true);
  });
  header.addEventListener("pointerenter", () => clearTimeout(closeTimer));
  header.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse" || panel.contains(document.activeElement)) return;
    closeTimer = setTimeout(() => closePreview(), 150);
  });
  trigger.addEventListener("click", (event) => {
    if (open) closePreview();
    else openPreview("gallery", event.detail === 0);
  });
  header.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) closePreview();
  });
  panel.addEventListener("click", (event) => {
    if (event.target.closest("a")) closePreview(true);
  });
  backdrop.addEventListener("click", () => closePreview(true));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePreview(true);
  });
}
function setupPhotoGallery(gallery, viewer) {
  if (!gallery || !viewer || typeof viewer.showModal !== "function") return;

  const photos = Array.from(gallery.querySelectorAll("[data-gallery-photo]"));
  const image = viewer.querySelector("[data-viewer-image]");
  const status = viewer.querySelector("[data-viewer-status]");
  const stage = viewer.querySelector("[data-viewer-stage]");
  const closeButton = viewer.querySelector("[data-viewer-close]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let photoIndex = 0;
  let source;
  let touchStart;
  let lastSwipe = 0;
  let imageTransition;

  function showPhoto(index) {
    photoIndex = (index + photos.length) % photos.length;
    const photo = photos[photoIndex];
    image.alt = photo.querySelector("img").alt;
    image.src = photo.href;
    status.textContent = `第 ${photoIndex + 1} 张，共 ${photos.length} 张`;
  }

  function openPhoto(photo) {
    source = photo;
    showPhoto(photos.indexOf(photo));
    if (viewer.open) return;
    viewer.showModal();
    document.body.classList.add("viewer-open");
    closeButton.focus({ preventScroll: true });
  }

  function openFromHash() {
    const photo = photos.find((item) => "#" + item.id === location.hash);
    if (photo) openPhoto(photo);
  }

  gallery.addEventListener("click", (event) => {
    const photo = event.target.closest("[data-gallery-photo]");
    if (!photo || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openPhoto(photo);
  });
  image.addEventListener("load", () => {
    if (!viewer.open || reducedMotion.matches) return;
    imageTransition?.cancel();
    imageTransition = image.animate([
      { opacity: .35, transform: "scale(.985)" },
      { opacity: 1, transform: "scale(1)" },
    ], { duration: 180, easing: "ease-out" });
  });
  closeButton.addEventListener("click", () => viewer.close());
  viewer.querySelectorAll("[data-viewer-step]").forEach((button) => {
    button.addEventListener("click", () => showPhoto(photoIndex + Number(button.dataset.viewerStep)));
  });
  viewer.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    showPhoto(photoIndex + (event.key === "ArrowLeft" ? -1 : 1));
  });
  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  stage.addEventListener("pointercancel", () => { touchStart = undefined; });
  stage.addEventListener("pointerup", (event) => {
    if (touchStart?.id !== event.pointerId) return;
    const x = event.clientX - touchStart.x;
    const y = event.clientY - touchStart.y;
    touchStart = undefined;
    if (Math.abs(x) < 45 || Math.abs(x) < Math.abs(y) * 1.25) return;
    lastSwipe = Date.now();
    showPhoto(photoIndex + (x < 0 ? 1 : -1));
  });
  stage.addEventListener("click", (event) => {
    if (event.target === stage && Date.now() - lastSwipe > 300) viewer.close();
  });
  viewer.addEventListener("close", () => {
    document.body.classList.remove("viewer-open");
    imageTransition?.cancel();
    if (photos.some((photo) => "#" + photo.id === location.hash)) {
      const url = new URL(location.href);
      url.hash = "";
      history.replaceState(history.state, "", url);
    }
    source?.focus({ preventScroll: true });
  });
  window.addEventListener("hashchange", openFromHash);
  if (page.dataset.pageArrival) page.addEventListener("page-revealed", openFromHash, { once: true });
  else openFromHash();
}

document.addEventListener("DOMContentLoaded", () => {
  setupPageNavigation();
  runOpening(document.querySelector("[data-opening]"));
  setupCoverNavigation();
  document.querySelectorAll("[data-collection]").forEach(setupCollection);
  setupNavigationPreview(document.querySelector(".nav"));
  setupPhotoGallery(document.querySelector("[data-gallery]"), document.querySelector("[data-photo-viewer]"));
});

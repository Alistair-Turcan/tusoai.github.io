"use strict";

const main = document.querySelector("#main");
const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector(".menu-toggle");
const mobileShade = document.querySelector(".mobile-shade");
const smallScreen = window.matchMedia("(max-width: 760px)");
const toc = document.querySelector("#on-this-page");
const templates = [...document.querySelectorAll('template[id^="page-"]')];
const pages = new Map(templates.map(template => [template.id.slice(5), template]));
let currentPage = "";
let sectionObserver;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let developmentReplay;

// The score paths use only the manuscript's extracted vector vertices.
// Ingredient selections are an illustrative tour, not timed experiment records.
const explorationFrames = [
  {sources: ["scgpt", "geneformer", "genept"], models: ["mlp", "ridge"], label: "Gene representations → MLP and ridge candidates"},
  {sources: ["string", "biogrid"], models: ["ridge", "neighbors"], label: "Protein networks → regression and response transfer"},
  {sources: ["reactome", "go", "hallmark"], models: ["ridge", "mlp"], label: "Pathway features → alternative predictors"},
  {sources: ["depmap"], models: ["neighbors", "ridge"], label: "Dependency profiles → similar measured perturbations"},
  {sources: ["progeny", "collectri"], models: ["ridge", "extreme"], label: "Regulatory features → continuous and extreme responses"},
  {sources: ["primekg", "protein-lm", "genept"], models: ["mlp", "ridge"], label: "Additional representations → candidate comparisons"},
  {sources: ["string", "depmap", "go", "reactome"], models: ["ridge", "neighbors", "extreme"], label: "Combine feature blocks → compare model blends"},
  {sources: ["string", "depmap", "go", "reactome", "hallmark", "progeny", "collectri"], models: ["ridge", "neighbors", "extreme"], label: "Response blending → cross-fitted amplitude calibration"},
];
const retainedSources = ["string", "depmap", "reactome", "go", "hallmark", "progeny", "collectri"];

function initDevelopmentReplay() {
  developmentReplay?.destroy();
  developmentReplay = null;
  const figure = main.querySelector(".perturb-replay");
  if (!figure) return;

  const history = JSON.parse(document.querySelector("#tusoperturb-curve-data").textContent);
  const vertices = history.series["Biomni-Tuso"].vertices;
  const duration = 12000;
  const x = iteration => 48 + (iteration / 500) * 376;
  const y = value => 250 - ((value - .74) / .24) * 216;
  const clip = figure.querySelector("#history-reveal rect");
  const cursor = figure.querySelector(".chart-cursor");
  const dot = figure.querySelector(".chart-current-point");
  const score = figure.querySelector("[data-current-score]");
  const count = figure.querySelector("[data-current-iteration]");
  const slider = figure.querySelector("#replay-position");
  const positionLabel = figure.querySelector(".replay-position-label");
  const toggle = figure.querySelector(".replay-toggle");
  const restart = figure.querySelector(".replay-restart");
  const status = figure.querySelector("[data-exploration-status]");
  const sources = [...figure.querySelectorAll("[data-source]")];
  const models = [...figure.querySelectorAll("[data-model]")];
  const links = [...figure.querySelectorAll("[data-circuit-link]")];
  const nodes = [...figure.querySelectorAll("[data-circuit-node]")];
  const particle = figure.querySelector(".circuit-particle");
  const linkLengths = links.map(path => path.getTotalLength());
  let progress = 1;
  let playing = false;
  let raf = 0;
  let lastTimestamp;
  let activeFrame = -2;
  let activePhase = -1;
  let lastIteration = -1;

  function bestScoreAt(iteration) {
    let value = vertices[0].validation_metric;
    for (const vertex of vertices) {
      if (vertex.iteration > iteration) break;
      value = vertex.validation_metric;
    }
    return value;
  }

  function draw() {
    const iteration = progress * 500;
    const displayedIteration = Math.floor(iteration);
    const value = bestScoreAt(iteration);
    clip.setAttribute("width", String(Math.max(0, x(iteration) - 47)));
    cursor.setAttribute("x1", String(x(iteration)));
    cursor.setAttribute("x2", String(x(iteration)));
    dot.setAttribute("cx", String(x(iteration)));
    dot.setAttribute("cy", String(y(value)));
    score.textContent = value.toFixed(3);
    slider.setAttribute("aria-valuetext", `Iteration ${displayedIteration} of 500; best validation metric ${value.toFixed(3)}`);
    if (displayedIteration !== lastIteration) {
      count.textContent = String(displayedIteration);
      slider.value = String(displayedIteration);
      positionLabel.textContent = `${displayedIteration} / 500`;
      lastIteration = displayedIteration;
    }
    const complete = progress >= 1;
    const frameIndex = complete ? -1 : Math.min(explorationFrames.length - 1, Math.floor(progress * explorationFrames.length));
    if (frameIndex !== activeFrame) {
      activeFrame = frameIndex;
      const frame = complete
        ? {sources: retainedSources, models: ["ridge", "neighbors", "extreme"], label: "Selected: 9 feature blocks · 8,700 features"}
        : explorationFrames[frameIndex];
      sources.forEach(node => node.classList.toggle("active", frame.sources.includes(node.dataset.source)));
      models.forEach(node => node.classList.toggle("active", frame.models.includes(node.dataset.model)));
      status.textContent = frame.label;
    }
    const cycle = (progress * explorationFrames.length * 4) % 4;
    const phase = complete ? -1 : Math.floor(cycle);
    if (phase !== activePhase) {
      activePhase = phase;
      links.forEach((link, i) => link.classList.toggle("active", i === phase));
      nodes.forEach((node, i) => node.classList.toggle("active", i === phase || (phase === 3 && i === 0)));
    }
    if (phase >= 0) {
      const point = links[phase].getPointAtLength(linkLengths[phase] * (cycle - phase));
      particle.setAttribute("cx", String(point.x));
      particle.setAttribute("cy", String(point.y));
    }
    figure.dataset.state = complete ? "complete" : playing ? "playing" : "paused";
  }

  function updateButton() {
    toggle.textContent = playing ? "Pause" : progress >= 1 ? "Play" : "Continue";
    toggle.setAttribute("aria-label", playing ? "Pause TusoPerturb development replay" : "Play TusoPerturb development replay");
  }

  function tick(timestamp) {
    if (!playing) return;
    if (lastTimestamp !== undefined) progress = Math.min(1, progress + (timestamp - lastTimestamp) / duration);
    lastTimestamp = timestamp;
    draw();
    if (progress >= 1) {
      playing = false;
      updateButton();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    lastTimestamp = undefined;
    draw();
    updateButton();
  }

  function play(fromStart = false) {
    cancelAnimationFrame(raf);
    if (fromStart || progress >= 1) progress = 0;
    playing = true;
    lastTimestamp = undefined;
    draw();
    updateButton();
    raf = requestAnimationFrame(tick);
  }

  toggle.addEventListener("click", () => playing ? pause() : play());
  restart.addEventListener("click", () => play(true));
  slider.addEventListener("input", () => {
    const requestedIteration = Number(slider.value);
    pause();
    progress = requestedIteration / 500;
    draw();
    updateButton();
  });
  developmentReplay = {
    pause,
    finish: () => { pause(); progress = 1; draw(); updateButton(); },
    destroy: () => { playing = false; cancelAnimationFrame(raf); },
  };
  draw();
  if (!reducedMotion.matches && !document.hidden) play(true);
}

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) developmentReplay?.finish();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) developmentReplay?.pause();
});


function setMenu(open) {
  sidebar.classList.toggle("open", open);
  sidebar.inert = smallScreen.matches && !open;
  mobileShade.hidden = !open;
  document.body.classList.toggle("nav-open", open);
  document.querySelector(".document-layout").inert = open;
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  menuToggle.querySelector("use").setAttribute("href", open ? "#i-close" : "#i-menu");
}
menuToggle.addEventListener("click", () => setMenu(!sidebar.classList.contains("open")));
mobileShade.addEventListener("click", () => setMenu(false));
sidebar.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link) return;
  setMenu(false);
  if (link.getAttribute("href") === location.hash) {
    window.scrollTo({top:0, behavior:"instant"});
    main.focus({preventScroll:true});
  }
});
smallScreen.addEventListener("change", () => setMenu(false));
setMenu(false);

function renderRoute() {
  let hash;
  try { hash = decodeURIComponent(location.hash.slice(1)); }
  catch { hash = "overview"; }
  const parts = hash.split("/");
  const pageId = pages.has(parts[0]) ? parts[0] : "overview";
  const sectionId = parts[1];
  const changed = currentPage !== pageId;
  if (changed) {
    const template = pages.get(pageId);
    main.classList.remove("page-enter");
    main.replaceChildren(template.content.cloneNode(true));
    document.body.dataset.page = pageId;
    // Restart a short entrance transition only when the document changes.
    void main.offsetWidth;
    main.classList.add("page-enter");
    document.title = `${template.dataset.title} · TusoAI Documentation`;
    document.querySelector('meta[name="description"]').content = template.dataset.description;
    document.querySelectorAll(".side-nav [data-page]").forEach(link => {
      if (link.dataset.page === pageId) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    toc.replaceChildren();
    const sections = [...main.querySelectorAll("section[id]")];
    for (const section of sections) {
      const heading = section.querySelector("h2");
      if (!heading) continue;
      const link = document.createElement("a");
      link.href = `#${pageId}/${section.id}`;
      link.textContent = section.classList.contains("paper-callout") ? "The paper" : heading.textContent;
      link.dataset.section = section.id;
      toc.append(link);
    }
    sectionObserver?.disconnect();
    sectionObserver = new IntersectionObserver(entries => {
      const entry = entries.find(item => item.isIntersecting);
      if (!entry) return;
      for (const link of toc.children) {
        if (link.dataset.section === entry.target.id) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }, {rootMargin:"-100px 0px -50% 0px", threshold:0});
    sections.forEach(section => sectionObserver.observe(section));
    currentPage = pageId;
    initDevelopmentReplay();
  }
  setMenu(false);
  requestAnimationFrame(() => {
    const section = sectionId && [...main.querySelectorAll("section[id]")].find(item => item.id === sectionId);
    if (section) section.scrollIntoView({behavior: "instant", block:"start"});
    else window.scrollTo({top:0, behavior:"instant"});
    if (changed && document.activeElement !== document.body) main.focus({preventScroll:true});
  });
}
window.addEventListener("hashchange", renderRoute);
renderRoute();
document.querySelector(".skip-link").addEventListener("click", event => {
  event.preventDefault();
  main.focus({preventScroll:true});
  window.scrollTo({top:0, behavior:"instant"});
});

let toastTimeout;
function showToast(message) {
  const toast = document.querySelector("#toast");
  clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimeout = setTimeout(() => toast.classList.remove("visible"), 2300);
}

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-copy]");
  if (!button) return;
  const target = document.getElementById(button.dataset.copy);
  if (!target) return;
  const text = target.textContent.trim();
  try {
    await navigator.clipboard.writeText(text);
    const originalLabel = button.querySelector("span").textContent;
    button.disabled = true;
    button.querySelector("span").textContent = "Copied";
    button.querySelector("use").setAttribute("href", "#i-check");
    showToast("Copied to clipboard");
    setTimeout(() => {
      if (button.isConnected) {
        button.disabled = false;
        button.querySelector("span").textContent = originalLabel;
        button.querySelector("use").setAttribute("href", "#i-copy");
      }
    }, 2300);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(target);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    showToast("Text selected. Press Ctrl+C or ⌘C to copy.");
  }
});

const searchDialog = document.querySelector("#search-dialog");
const searchInput = document.querySelector("#search-input");
const searchResults = document.querySelector("#search-results");
let selectedResult = 0;
const cleanText = value => value.replace(/\s+/g, " ").trim();
const searchIndex = templates.flatMap(template => {
  const id = template.id.slice(5);
  const entries = [{route:id, title:template.dataset.title, group:template.dataset.group, description:template.dataset.description, content:cleanText(template.content.textContent)}];
  for (const section of template.content.querySelectorAll("section[id]")) {
    const heading = section.querySelector("h2");
    if (!heading) continue;
    const description = section.querySelector("p")?.textContent || template.dataset.description;
    entries.push({route:`${id}/${section.id}`, title:cleanText(heading.textContent), group:`${template.dataset.group} / ${template.dataset.title}`, description:cleanText(description), content:cleanText(section.textContent)});
  }
  return entries;
});

function selectResult(index) {
  const buttons = [...searchResults.querySelectorAll(".search-result")];
  if (!buttons.length) return;
  selectedResult = (index + buttons.length) % buttons.length;
  buttons.forEach((button, item) => button.setAttribute("aria-selected", String(item === selectedResult)));
  searchInput.setAttribute("aria-activedescendant", buttons[selectedResult].id);
  buttons[selectedResult].scrollIntoView({block:"nearest"});
}

function drawResults() {
  const query = searchInput.value.trim().toLowerCase();
  const words = query.split(/\s+/).filter(Boolean);
  let matches;
  if (!words.length) matches = searchIndex.filter(entry => !entry.route.includes("/"));
  else matches = searchIndex.map(entry => {
    const title = entry.title.toLowerCase();
    const full = `${entry.title} ${entry.group} ${entry.description} ${entry.content}`.toLowerCase();
    const score = words.every(word => full.includes(word)) ? words.reduce((total,word) => total + (title.includes(word) ? 15 : 1) + (entry.description.toLowerCase().includes(word) ? 4 : 0), 0) + (!entry.route.includes("/") ? 2 : 0) : 0;
    return {...entry,score};
  }).filter(entry => entry.score > 0).sort((a,b) => b.score - a.score).slice(0,8);
  searchResults.replaceChildren();
  searchInput.removeAttribute("aria-activedescendant");
  const label = document.createElement("div");
  label.className = "search-section-label";
  label.setAttribute("role", "presentation");
  label.textContent = words.length ? `${matches.length} ${matches.length === 1 ? "result" : "results"}` : "Browse the documentation";
  searchResults.append(label);
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.className = "search-empty";
    empty.textContent = `No results for “${searchInput.value.trim()}”. Try “evaluation”, “task”, or “setup”.`;
    searchResults.append(empty);
  }
  matches.forEach((entry, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-result";
    button.setAttribute("role", "option");
    button.id = `search-option-${index}`;
    button.tabIndex = -1;
    const group = document.createElement("span");
    group.className = "search-result-group";
    group.textContent = entry.group;
    const title = document.createElement("span");
    title.className = "search-result-title";
    title.textContent = entry.title;
    const description = document.createElement("span");
    description.className = "search-result-description";
    description.textContent = entry.description;
    button.append(group, title, description);
    button.addEventListener("click", () => {
      searchDialog.close();
      if (location.hash === `#${entry.route}`) renderRoute();
      else location.hash = entry.route;
    });
    searchResults.append(button);
  });
  selectResult(0);
}

function openSearch() {
  setMenu(false);
  searchInput.value = "";
  drawResults();
  searchDialog.showModal();
  searchInput.focus();
}
document.querySelector(".search-trigger").addEventListener("click", openSearch);
document.querySelector(".search-close").addEventListener("click", () => searchDialog.close());
searchInput.addEventListener("input", drawResults);
searchDialog.addEventListener("click", event => {
  const rect = searchDialog.getBoundingClientRect();
  if (event.target === searchDialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) searchDialog.close();
});
searchInput.addEventListener("keydown", event => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    selectResult(selectedResult + (event.key === "ArrowDown" ? 1 : -1));
  }
  if (event.key === "Enter") {
    event.preventDefault();
    searchResults.querySelectorAll(".search-result")[selectedResult]?.click();
  }
});
document.addEventListener("keydown", event => {
  const isTyping = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
  if ((event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !isTyping && !searchDialog.open)) {
    event.preventDefault();
    if (searchDialog.open) searchDialog.close();
    else openSearch();
  }
  if (event.key === "Escape" && sidebar.classList.contains("open")) {
    setMenu(false);
    menuToggle.focus();
  }
});
const shortcut = document.querySelector(".search-trigger kbd");
if (!/Mac|iPhone|iPad/.test(navigator.platform)) shortcut.textContent = "Ctrl K";

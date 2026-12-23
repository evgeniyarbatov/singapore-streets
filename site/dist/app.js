/* global L, SITE_BASE */

(function () {
  "use strict";

  const base = typeof SITE_BASE === "string" ? SITE_BASE : "/";
  const SINGAPORE = [
    [1.23, 103.62],
    [1.47, 104.03],
  ];
  const OPENING_CATEGORY = "Malay & Archipelago";
  const ALL_CATEGORIES = "all";
  const LIST_CHUNK = 150;
  const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

  let streets = [];
  let meta = {};
  let filtered = [];
  // The category lit on arrival is a suggestion: searching or listing drops it.
  let openingCategory = false;

  let map = null;
  let greyLines = null;
  let litLines = null;
  let hoverLines = null;
  let label = null;
  let detailMap = null;
  let detailLine = null;
  let detailOpener = null;

  let listed = 0;
  let listObserver = null;

  const byId = (id) => document.getElementById(id);
  const els = {
    search: byId("search"),
    collection: byId("collection"),
    category: byId("category"),
    tag: byId("tag"),
    district: byId("district"),
    categoryField: document.querySelector(".category-field"),
    districtField: document.querySelector(".district-field"),
    matchCount: byId("match-count"),
    clear: byId("clear"),
    streetCount: byId("street-count"),
    story: byId("story"),
    list: byId("list"),
    letters: byId("letters"),
    legend: byId("map-legend"),
    viewMap: byId("view-map"),
    viewList: byId("view-list"),
    tabs: Array.from(document.querySelectorAll(".tab")),
    detail: byId("detail"),
    detailBody: byId("detail-body"),
    detailMap: byId("detail-map"),
    detailClose: byId("detail-close"),
    detailBackdrop: byId("detail-backdrop"),
  };

  function dataUrl(path) {
    return base.replace(/\/?$/, "/") + path.replace(/^\//, "");
  }

  function cssColor(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // Google encoded polyline decoder (precision 5).
  // Multiple independent paths for one street are joined with ';'
  // (semicolon is outside the Google polyline character set).
  function decodePolyline(str) {
    if (!str) return [];
    let index = 0;
    const len = str.length;
    let lat = 0;
    let lng = 0;
    const coordinates = [];

    while (index < len) {
      let result = 0;
      let shift = 0;
      let b;
      do {
        b = str.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlat = result & 1 ? ~(result >> 1) : result >> 1;
      lat += dlat;

      result = 0;
      shift = 0;
      do {
        b = str.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlng = result & 1 ? ~(result >> 1) : result >> 1;
      lng += dlng;

      coordinates.push([lat / 1e5, lng / 1e5]);
    }
    return coordinates;
  }

  /** @returns {Array<Array<[number, number]>>} */
  function decodeStreetPolylines(str) {
    if (!str) return [];
    return str
      .split(";")
      .map(decodePolyline)
      .filter((coords) => coords.length >= 2);
  }

  function fillSelect(select, options, allLabel) {
    select.replaceChildren(new Option(allLabel, ""));
    for (const [value, text] of options) select.add(new Option(text, value));
  }

  function currentCollection() {
    return (meta.collections || []).find((c) => c.id === els.collection.value) || null;
  }

  function hasFilter() {
    return Boolean(
      els.search.value.trim() ||
        els.collection.value ||
        els.category.value ||
        els.tag.value ||
        els.district.value
    );
  }

  function applyFilters({ refit = true } = {}) {
    const q = els.search.value.trim().toLowerCase();
    const category = els.category.value;
    const tag = els.tag.value;
    const district = els.district.value;
    const collection = currentCollection();
    const members = collection && new Set(collection.streets);

    filtered = streets.filter(
      (street) =>
        (!members || members.has(street.name)) &&
        (!category || street.category === category) &&
        (!tag || street.tags.includes(tag)) &&
        (!district || street.district === district) &&
        (!q || street.haystack.includes(q))
    );

    const total = streets.length.toLocaleString();
    els.matchCount.textContent = hasFilter()
      ? `${filtered.length.toLocaleString()} of ${total} streets`
      : `${total} streets`;
    els.clear.classList.toggle("hidden", !hasFilter());

    renderStory(collection);
    renderLegend();
    if (!els.viewList.classList.contains("hidden")) renderList();
    lightStreets(refit && Boolean(q || tag || district || collection));
    syncUrl();
  }

  function syncUrl() {
    const url = new URL(window.location.href);
    const set = (key, value) =>
      value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
    set("q", els.search.value.trim());
    set("collection", els.collection.value);
    set("tag", els.tag.value);
    set("district", els.district.value);
    set("view", els.viewList.classList.contains("hidden") ? "" : "list");
    const onlyCategory = !els.search.value.trim() && !els.collection.value && !els.tag.value;
    const unfilteredMap = onlyCategory && !els.viewMap.classList.contains("hidden");
    set(
      "category",
      openingCategory ? "" : els.category.value || (unfilteredMap ? ALL_CATEGORIES : "")
    );
    history.replaceState(null, "", url);
  }

  function dropOpeningCategory() {
    if (!openingCategory) return;
    openingCategory = false;
    els.category.value = "";
  }

  function chooseCategory(category) {
    openingCategory = false;
    els.category.value = category;
    els.collection.value = "";
    applyFilters();
  }

  function renderLegend() {
    const focused = document.activeElement?.dataset?.category;
    const entries = [["", "All streets", streets.length]].concat(
      Object.entries(meta.categories).map(([name, count]) => [name, name, count])
    );
    els.legend.innerHTML = entries
      .map(
        ([value, name, count]) =>
          `<button type="button" data-category="${escapeAttr(value)}" aria-pressed="${
            value ? value === els.category.value : !hasFilter()
          }"><span>${escapeHtml(name)}</span><span class="count">${count.toLocaleString()}</span></button>`
      )
      .join("");
    if (focused !== undefined) {
      els.legend.querySelector(`[data-category="${CSS.escape(focused)}"]`)?.focus();
    }
    const pressed = els.legend.querySelector('[aria-pressed="true"]');
    if (pressed) els.legend.scrollLeft = pressed.offsetLeft - els.legend.offsetLeft - 48;
  }

  function storyHtml(story) {
    const sources = story.sources
      .map(
        (s) =>
          `<li><a href="${escapeAttr(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a></li>`
      )
      .join("");
    // Paragraphs are escaped by scripts/wiki_stories.py and hold only footnote links.
    return `${story.paragraphs.map((p) => `<p>${p}</p>`).join("")}
      <details class="sources"><summary>Sources</summary><ol>${sources}</ol></details>`;
  }

  function renderStory(collection) {
    els.story.classList.toggle("hidden", !collection);
    els.story.innerHTML = collection
      ? `<h2>${escapeHtml(collection.title)}</h2>${storyHtml(collection)}`
      : "";
  }

  // List

  function letterOf(street) {
    const first = street.name[0].toUpperCase();
    return first >= "A" && first <= "Z" ? first : "#";
  }

  function cardHtml(street, previous) {
    const letter = letterOf(street);
    const heading =
      previous && letterOf(previous) === letter
        ? ""
        : `<h2 class="letter" id="letter-${letter === "#" ? "other" : letter}">${letter}</h2>`;
    const tags = street.tags
      .slice(0, 3)
      .map((t) => `<span class="pill tag">${escapeHtml(t)}</span>`)
      .join("");
    return `${heading}<button type="button" class="street-card" data-name="${escapeAttr(street.name)}">
      <span class="name">${escapeHtml(street.name)}</span>
      <span class="meta"><span class="pill">${escapeHtml(street.category)}</span>${tags}</span>
    </button>`;
  }

  function appendCards(until) {
    const end = Math.min(filtered.length, until);
    let html = "";
    for (let i = listed; i < end; i++) html += cardHtml(filtered[i], filtered[i - 1]);
    listed = end;
    const sentinel = els.list.querySelector(".sentinel");
    sentinel.insertAdjacentHTML("beforebegin", html);
    if (listed === filtered.length) sentinel.remove();
    else {
      // Observing again reports a sentinel that is still in view after a short chunk.
      listObserver.unobserve(sentinel);
      listObserver.observe(sentinel);
    }
  }

  function renderList() {
    listObserver ??= new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) appendCards(listed + LIST_CHUNK);
      },
      { rootMargin: "1200px" }
    );
    listObserver.disconnect();
    listed = 0;

    const present = new Set(filtered.map(letterOf));
    els.letters.innerHTML = [..."#ABCDEFGHIJKLMNOPQRSTUVWXYZ"]
      .map((l) => `<button type="button" data-letter="${l}" ${present.has(l) ? "" : "disabled"}>${l}</button>`)
      .join("");

    if (!filtered.length) {
      els.list.innerHTML = `<p class="empty-state">No streets match these filters.</p>`;
      return;
    }
    els.list.innerHTML = `<div class="sentinel"></div>`;
    appendCards(LIST_CHUNK);
  }

  function jumpToLetter(letter) {
    const index = filtered.findIndex((street) => letterOf(street) === letter);
    if (index >= listed) appendCards(index + LIST_CHUNK);
    byId(`letter-${letter === "#" ? "other" : letter}`).scrollIntoView();
  }

  // Map

  function makePane(name, zIndex) {
    map.createPane(name).style.zIndex = zIndex;
    return L.canvas({ pane: name, padding: 0.3 });
  }

  function lines(paneName, zIndex, weight) {
    return L.polyline([], {
      renderer: makePane(paneName, zIndex),
      pane: paneName,
      interactive: false,
      smoothFactor: 1.5,
      weight,
    }).addTo(map);
  }

  function styleMap() {
    greyLines.setStyle({ color: cssColor("--street"), opacity: 1 });
    litLines.setStyle({ color: cssColor("--lit"), opacity: 1 });
    hoverLines.setStyle({ color: cssColor("--ink"), opacity: 1 });
  }

  function weightsForZoom() {
    const zoom = map.getZoom();
    const grey = zoom < 12 ? 1 : zoom < 14 ? 1.5 : 3;
    greyLines.setStyle({ weight: grey });
    litLines.setStyle({ weight: grey + 1.25 });
    hoverLines.setStyle({ weight: grey + 4 });
  }

  function lightStreets(refit) {
    if (!map) return;
    clearHighlight();
    const lit = hasFilter() ? filtered : [];
    litLines.setLatLngs(lit.flatMap((street) => street.paths));
    if (refit && lit.length) {
      map.fitBounds(litLines.getBounds(), { padding: [32, 32], maxZoom: 16, animate: false });
    }
  }

  function squaredDistance(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
    const ex = px - ax - t * dx;
    const ey = py - ay - t * dy;
    return ex * ex + ey * ey;
  }

  // Singapore sits on the equator, so degrees of latitude and longitude are the same length.
  function nearestStreet(latlng, pixels) {
    const reach = (pixels * 360) / (256 * 2 ** map.getZoom());
    const { lat, lng } = latlng;
    let best = null;
    let bestDistance = reach * reach;
    for (const street of streets) {
      const [south, west, north, east] = street.box;
      if (lat < south - reach || lat > north + reach) continue;
      if (lng < west - reach || lng > east + reach) continue;
      for (const path of street.paths) {
        for (let i = 1; i < path.length; i++) {
          const [aLat, aLng] = path[i - 1];
          const [bLat, bLng] = path[i];
          const distance = squaredDistance(lat, lng, aLat, aLng, bLat, bLng);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = street;
          }
        }
      }
    }
    return best;
  }

  function clearHighlight() {
    hoverLines.setLatLngs([]);
    label.remove();
    map.getContainer().classList.remove("on-street");
  }

  function highlight(street, latlng) {
    if (!street) {
      clearHighlight();
      return;
    }
    hoverLines.setLatLngs(street.paths);
    label.setLatLng(latlng).setContent(escapeHtml(street.name));
    if (!map.hasLayer(label)) label.addTo(map);
    map.getContainer().classList.add("on-street");
  }

  function wireMap() {
    const touch = window.matchMedia("(hover: none)");
    let pending = null;
    map.on("mousemove", (event) => {
      if (touch.matches) return;
      if (!pending) {
        requestAnimationFrame(() => {
          highlight(nearestStreet(pending, 8), pending);
          pending = null;
        });
      }
      pending = event.latlng;
    });
    map.on("mouseout", () => !touch.matches && clearHighlight());
    map.on("click", (event) => {
      const street = nearestStreet(event.latlng, touch.matches ? 22 : 8);
      highlight(street, event.latlng);
      if (!street) return;
      if (!touch.matches) {
        openDetail(street.name);
        return;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "link-button";
      button.textContent = "Open story and details";
      button.addEventListener("click", () => openDetail(street.name));
      const content = document.createElement("div");
      content.append(Object.assign(document.createElement("strong"), { textContent: street.name }), button);
      label.remove();
      L.popup({ closeButton: false }).setLatLng(event.latlng).setContent(content).openOn(map);
    });
    map.on("popupclose", clearHighlight);
    map.on("zoomend", weightsForZoom);
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", styleMap);
  }

  function ensureMap() {
    if (map) {
      map.invalidateSize();
      return;
    }
    map = L.map("map").fitBounds(SINGAPORE);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    greyLines = lines("streets", 410, 1);
    litLines = lines("lit", 420, 2);
    hoverLines = lines("hover", 430, 5);
    label = L.tooltip({ direction: "top", offset: [0, -8] });
    greyLines.setLatLngs(streets.flatMap((street) => street.paths));
    styleMap();
    weightsForZoom();
    wireMap();
    lightStreets(els.search.value || els.collection.value || els.tag.value);
  }

  function setView(name) {
    const isMap = name === "map";
    if (!isMap) dropOpeningCategory();
    els.viewMap.classList.toggle("hidden", !isMap);
    els.viewList.classList.toggle("hidden", isMap);
    els.categoryField.classList.toggle("hidden", isMap);
    for (const tab of els.tabs) {
      const active = tab.dataset.view === name;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-pressed", String(active));
    }
    if (isMap) ensureMap();
    applyFilters();
  }

  // Street detail

  function storiesFor(street) {
    const words = new Set(street.name.split(" "));
    const elements = meta.elements
      .filter((element) => words.has(element.name))
      .map(
        (element) =>
          `<section class="element"><h3>About “${escapeHtml(element.name)}”</h3>${storyHtml(element)}</section>`
      )
      .join("");
    const collections = meta.collections
      .filter((c) => c.streets.includes(street.name))
      .map(
        (c) =>
          `<p><a href="?collection=${encodeURIComponent(c.id)}" data-collection="${escapeAttr(c.id)}">${escapeHtml(c.title)}</a> (${c.streets.length} streets)</p>`
      )
      .join("");
    return collections + elements;
  }

  function openDetail(name) {
    const street = streets.find((s) => s.name === name);
    if (!street) return;

    const tags = street.tags.map((t) => `<span class="pill tag">${escapeHtml(t)}</span>`).join("");
    const rows = [
      ["Aliases", street.aliases.join(", ")],
      ["District", street.district],
      ["Etymology", street.etymology],
      ["Memory", street.memory_note],
    ]
      .filter(([, value]) => value)
      .map(([key, value]) => `<dt>${key}</dt><dd>${escapeHtml(value)}</dd>`)
      .join("");

    els.detailBody.innerHTML = `
      <h2>${escapeHtml(street.name)}</h2>
      <div class="detail-meta"><span class="pill">${escapeHtml(street.category)}</span>${tags}</div>
      <dl>${rows}</dl>
      ${storiesFor(street)}`;

    if (els.detail.classList.contains("hidden")) detailOpener = document.activeElement;
    els.detail.classList.remove("hidden");
    els.detailBackdrop.classList.remove("hidden");
    els.detail.scrollTop = 0;
    els.detailClose.focus();
    showDetailMap(street);

    const url = new URL(window.location.href);
    url.searchParams.set("street", street.name);
    history.replaceState(null, "", url);
  }

  function showDetailMap(street) {
    els.detailMap.classList.toggle("hidden", !street.paths.length);
    if (!street.paths.length) return;
    if (!detailMap) {
      detailMap = L.map(els.detailMap, { zoomControl: false, preferCanvas: true });
      detailMap.attributionControl.setPrefix(false);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(detailMap);
    }
    detailLine?.remove();
    detailMap.invalidateSize();
    detailLine = L.polyline(street.paths, { color: cssColor("--lit"), weight: 5 });
    detailMap.fitBounds(detailLine.getBounds(), { padding: [16, 16], maxZoom: 17, animate: false });
    detailLine.addTo(detailMap);
  }

  function closeDetail() {
    if (els.detail.classList.contains("hidden")) return;
    els.detail.classList.add("hidden");
    els.detailBackdrop.classList.add("hidden");
    detailOpener?.focus({ preventScroll: true });
    const url = new URL(window.location.href);
    url.searchParams.delete("street");
    history.replaceState(null, "", url);
  }

  function openCollection(id) {
    openingCategory = false;
    els.search.value = "";
    els.category.value = "";
    els.tag.value = "";
    els.district.value = "";
    els.collection.value = id;
    applyFilters();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, "&#39;");
  }

  function wireEvents() {
    let typing;
    els.search.addEventListener("input", () => {
      clearTimeout(typing);
      typing = setTimeout(() => {
        dropOpeningCategory();
        applyFilters();
      }, 150);
    });
    for (const select of [els.tag, els.district]) {
      select.addEventListener("change", () => {
        dropOpeningCategory();
        applyFilters();
      });
    }
    els.category.addEventListener("change", () => chooseCategory(els.category.value));
    els.collection.addEventListener("change", () => openCollection(els.collection.value));
    els.clear.addEventListener("click", () => {
      openCollection("");
      map?.fitBounds(SINGAPORE);
      els.search.focus();
    });

    els.legend.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.category) chooseCategory(button.dataset.category);
      else openCollection("");
    });

    for (const tab of els.tabs) {
      tab.addEventListener("click", () => setView(tab.dataset.view));
    }

    els.list.addEventListener("click", (event) => {
      const card = event.target.closest(".street-card");
      if (card) openDetail(card.dataset.name);
    });
    els.letters.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (button) jumpToLetter(button.dataset.letter);
    });

    els.detailBody.addEventListener("click", (event) => {
      const link = event.target.closest("[data-collection]");
      if (!link || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      closeDetail();
      openCollection(link.dataset.collection);
    });
    els.detailClose.addEventListener("click", closeDetail);
    els.detailBackdrop.addEventListener("click", closeDetail);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeDetail();
    });
  }

  async function loadGzipJson(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load ${url}: ${response.status}`);
    }
    if (!window.DecompressionStream) {
      throw new Error("Browser does not support DecompressionStream (gzip)");
    }
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    const text = await new Response(stream).text();
    return JSON.parse(text);
  }

  function prepareStreet(street) {
    street.paths = decodeStreetPolylines(street.polyline);
    street.haystack = [
      street.name,
      street.category,
      ...street.tags,
      ...street.aliases,
      street.district,
    ]
      .join(" ")
      .toLowerCase();
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const path of street.paths) {
      for (const [lat, lng] of path) {
        box[0] = Math.min(box[0], lat);
        box[1] = Math.min(box[1], lng);
        box[2] = Math.max(box[2], lat);
        box[3] = Math.max(box[3], lng);
      }
    }
    street.box = box;
  }

  async function loadMeta() {
    const response = await fetch(dataUrl("data/meta.json"));
    if (!response.ok) throw new Error(`Failed to load meta.json: ${response.status}`);
    return response.json();
  }

  function restoreFilters(params) {
    const pick = (select, value) => {
      if ([...select.options].some((o) => o.value === value)) select.value = value;
    };
    els.search.value = params.get("q") || "";
    pick(els.collection, params.get("collection") || "");
    pick(els.tag, params.get("tag") || "");
    pick(els.district, params.get("district") || "");
    pick(els.category, params.get("category") || "");
    openingCategory =
      !hasFilter() && params.get("category") !== ALL_CATEGORIES && params.get("view") !== "list";
    if (openingCategory) pick(els.category, OPENING_CATEGORY);
  }

  async function init() {
    try {
      [streets, meta] = await Promise.all([
        loadGzipJson(dataUrl("data/streets.json.gz")),
        loadMeta(),
      ]);
    } catch (err) {
      document.body.insertAdjacentHTML(
        "afterbegin",
        `<p class="empty-state" role="alert">Failed to load catalog data.</p>`
      );
      console.error(err);
      return;
    }
    streets.forEach(prepareStreet);
    els.streetCount.textContent = streets.length.toLocaleString();

    fillSelect(els.collection, meta.collections.map((c) => [c.id, c.title]), "Choose a story");
    fillSelect(els.category, Object.keys(meta.categories).map((c) => [c, c]), "All categories");
    fillSelect(els.tag, meta.tags.map((t) => [t, t]), "All tags");
    const districts = [...new Set(streets.map((s) => s.district).filter(Boolean))].sort();
    fillSelect(els.district, districts.map((d) => [d, d]), "All districts");
    els.districtField.classList.toggle("hidden", !meta.has_district);

    const params = new URLSearchParams(window.location.search);
    restoreFilters(params);
    wireEvents();
    setView(params.get("view") === "list" ? "list" : "map");
    if (params.get("street")) openDetail(params.get("street"));
  }

  init();
})();

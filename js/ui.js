/* UI wiring: sidebar, dataset cards, dropzone, modals, controls. */

import { state, emit, nextId } from "./state.js";
import { parseInput, joinCountries } from "./parsers.js";
import { buildLayer } from "./renderer.js";
import { RAMPS, SCHEME_KIND } from "./styles.js";
import { SAMPLES } from "./samples.js";

const DEFAULT_STYLE = () => ({
  color: "#4cc9f0",
  colorBy: null,
  colorScheme: "viridis",
  sizeBy: null,
  minSize: 4,
  maxSize: 12,
  opacity: 0.8,
  weight: 2.5,
  classification: "quantile",
  classes: 7,
  cluster: false,
  heatmap: false,
});

const COLOR_OPTIONS = ["#4cc9f0", "#f72585", "#ffd166", "#b388ff", "#06d6a0", "#f4a261", "#ef476f", "#118ab2", "#ffadad", "#caffbf"];

export function initUI() {
  renderSidebar();
  wireDropzone();
  wireSampleButtons();
  wireWelcomeButtons();
  wirePaste();
  wireBasemap();
  wireExport();
  wireAboutModal();
  wireMobileToggle();
  updateEmptyState();
}

function renderSidebar() {
  const container = document.getElementById("datasets");
  container.innerHTML = "";
  if (state.datasets.length === 0) {
    container.innerHTML = `<p class="empty-hint">No data loaded yet. Drop a file, paste data, or pick a sample below.</p>`;
    return;
  }
  state.datasets.forEach((ds) => container.appendChild(datasetCard(ds)));
}

function datasetCard(ds) {
  const card = document.createElement("div");
  card.className = "dataset-card";
  card.dataset.id = ds.id;
  if (ds.id === state.selectedId) card.classList.add("selected");

  const numericCols = ds.columns?.filter((c) =>
    ds.rows?.slice(0, 50).some((r) => typeof r[c] === "number" && Number.isFinite(r[c]))
  ) || [];
  const allCols = ds.columns || [];

  const swatch = `<span class="swatch" style="background:${ds.style.color}"></span>`;
  const modeBadge = `<span class="mode-badge mode-${ds.inferred.mode}">${ds.inferred.mode}</span>`;
  const featCount = ds.geojson.features.length;

  card.innerHTML = `
    <header class="card-header">
      <label class="card-toggle">
        <input type="checkbox" ${ds.visible ? "checked" : ""} data-action="toggle" />
        ${swatch}
        <span class="card-name" contenteditable="true" spellcheck="false">${escapeHtml(ds.name)}</span>
      </label>
      <button class="card-collapse" data-action="collapse" aria-label="Collapse">▾</button>
    </header>
    <div class="card-meta">
      ${modeBadge}
      <span class="feat-count">${featCount.toLocaleString()} features</span>
      ${ds.joinStats ? `<span class="join-stat" title="Matched ${ds.joinStats.matched} of ${ds.joinStats.matched + ds.joinStats.totalUnmatched} rows">${ds.joinStats.matched} matched</span>` : ""}
    </div>
    <div class="card-body">
      ${selectField("Color by", "colorBy", [["", "— single color —"], ...allCols.map((c) => [c, c])], ds.style.colorBy || "")}
      ${ds.style.colorBy ? selectField("Color scheme", "colorScheme", Object.keys(RAMPS).map((k) => [k, k]), ds.style.colorScheme) : colorPicker(ds.style.color)}
      ${ds.inferred.mode === "points" ? selectField("Size by", "sizeBy", [["", "— uniform —"], ...numericCols.map((c) => [c, c])], ds.style.sizeBy || "") : ""}
      ${ds.inferred.mode === "points" ? `
        <div class="row">
          <label>Min ${rangeInput("minSize", ds.style.minSize, 2, 20, 1)}</label>
          <label>Max ${rangeInput("maxSize", ds.style.maxSize, 4, 40, 1)}</label>
        </div>
        <div class="row toggles">
          <label class="toggle"><input type="checkbox" data-prop="cluster" ${ds.style.cluster ? "checked" : ""}/> Cluster</label>
          <label class="toggle"><input type="checkbox" data-prop="heatmap" ${ds.style.heatmap ? "checked" : ""}/> Heatmap</label>
        </div>
      ` : ""}
      <label>Opacity ${rangeInput("opacity", ds.style.opacity, 0, 1, 0.05)}</label>
      ${ds._legend ? renderLegend(ds._legend) : ""}
      <div class="card-actions">
        <button data-action="fit">Zoom to</button>
        <button data-action="duplicate">Duplicate</button>
        <button class="danger" data-action="remove">Remove</button>
      </div>
    </div>
  `;

  // Wire actions
  card.querySelector('[data-action="toggle"]').addEventListener("change", (e) => {
    ds.visible = e.target.checked;
    if (ds.visible) ds.layer && ds.layer.addTo(state.map);
    else ds.layer && state.map.removeLayer(ds.layer);
    emit();
  });
  card.querySelector('[data-action="collapse"]').addEventListener("click", () => {
    card.classList.toggle("collapsed");
  });
  card.querySelector('[data-action="fit"]').addEventListener("click", () => fitToDataset(ds));
  card.querySelector('[data-action="remove"]').addEventListener("click", () => removeDataset(ds.id));
  card.querySelector('[data-action="duplicate"]').addEventListener("click", () => duplicateDataset(ds));
  card.querySelector(".card-name").addEventListener("blur", (e) => {
    ds.name = e.target.textContent.trim() || ds.name;
    emit();
  });
  card.querySelectorAll("select[data-prop]").forEach((sel) => {
    sel.addEventListener("change", (e) => {
      const prop = e.target.dataset.prop;
      ds.style[prop] = e.target.value || null;
      rebuildLayer(ds);
    });
  });
  card.querySelectorAll("input[type=range][data-prop]").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const prop = e.target.dataset.prop;
      ds.style[prop] = parseFloat(e.target.value);
      rebuildLayer(ds);
    });
  });
  card.querySelectorAll("input[type=checkbox][data-prop]").forEach((inp) => {
    inp.addEventListener("change", (e) => {
      const prop = e.target.dataset.prop;
      ds.style[prop] = e.target.checked;
      // mutual exclusion of cluster + heatmap
      if (prop === "cluster" && e.target.checked) ds.style.heatmap = false;
      if (prop === "heatmap" && e.target.checked) ds.style.cluster = false;
      rebuildLayer(ds);
    });
  });
  card.querySelectorAll(".swatch-pick").forEach((sw) => {
    sw.addEventListener("click", () => {
      ds.style.color = sw.dataset.color;
      rebuildLayer(ds);
    });
  });
  return card;
}

function selectField(label, prop, options, current) {
  const opts = options.map(([v, l]) => `<option value="${escapeHtml(v)}" ${v === current ? "selected" : ""}>${escapeHtml(l)}</option>`).join("");
  return `<label>${label}<select data-prop="${prop}">${opts}</select></label>`;
}

function rangeInput(prop, value, min, max, step) {
  return `<input type="range" data-prop="${prop}" min="${min}" max="${max}" step="${step}" value="${value}" />`;
}

function colorPicker(current) {
  return `<label>Color
    <div class="color-strip">${COLOR_OPTIONS.map((c) => `<button class="swatch-pick ${c === current ? "active" : ""}" style="background:${c}" data-color="${c}" aria-label="${c}"></button>`).join("")}</div>
  </label>`;
}

function renderLegend(legend) {
  if (!legend) return "";
  const items = legend.stops.map((s) => `<div class="legend-item"><span class="swatch" style="background:${s.color}"></span>${escapeHtml(s.label)}</div>`).join("");
  return `<div class="legend"><div class="legend-title">${escapeHtml(legend.by || "")}</div>${items}</div>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function rebuildLayer(ds) {
  const wasVisible = ds.visible;
  if (ds.layer) state.map.removeLayer(ds.layer);
  buildLayer(ds);
  if (wasVisible) ds.layer.addTo(state.map);
  renderSidebar();
}

function fitToDataset(ds) {
  try {
    if (ds.layer?.getBounds) {
      const b = ds.layer.getBounds();
      if (b.isValid()) state.map.fitBounds(b, { padding: [40, 40], maxZoom: 8 });
    }
  } catch (e) { console.warn(e); }
}

function removeDataset(id) {
  const idx = state.datasets.findIndex((d) => d.id === id);
  if (idx === -1) return;
  const ds = state.datasets[idx];
  if (ds.layer) state.map.removeLayer(ds.layer);
  state.datasets.splice(idx, 1);
  renderSidebar();
  updateEmptyState();
}

function duplicateDataset(ds) {
  const copy = { ...ds, id: nextId(), name: ds.name + " (copy)", style: { ...ds.style }, layer: null, visible: true };
  copy.geojson = JSON.parse(JSON.stringify(ds.geojson));
  state.datasets.push(copy);
  buildLayer(copy);
  copy.layer.addTo(state.map);
  renderSidebar();
}

function updateEmptyState() {
  const welcome = document.getElementById("welcome");
  if (state.datasets.length === 0) {
    welcome.removeAttribute("hidden");
  } else {
    welcome.setAttribute("hidden", "");
  }
}

export async function addDatasetFromInput(opts) {
  showLoading(`Loading ${opts.name || opts.file?.name || "data"}…`);
  try {
    const parsed = await parseInput(opts);
    const ds = {
      id: nextId(),
      name: opts.name || (opts.file?.name) || "Untitled",
      source: opts.source || "file",
      ...parsed,
      style: { ...DEFAULT_STYLE(), ...(opts.suggested || {}) },
      visible: true,
      layer: null,
    };

    if (ds.rawType === "csv-countries") {
      showLoading("Joining country boundaries…");
      await joinCountries(ds);
    }

    if (!ds.geojson.features.length) {
      throw new Error("No mappable features in this dataset.");
    }

    state.datasets.push(ds);
    buildLayer(ds);
    ds.layer.addTo(state.map);
    fitToDataset(ds);
    renderSidebar();
    updateEmptyState();
    return ds;
  } catch (e) {
    showError(e.message || String(e));
    throw e;
  } finally {
    hideLoading();
  }
}

async function loadSample(sample) {
  const res = await fetch(sample.file);
  if (!res.ok) throw new Error(`Failed to fetch sample (HTTP ${res.status}).`);
  const text = await res.text();
  await addDatasetFromInput({
    text,
    name: sample.label,
    source: "sample",
    suggested: sample.suggested,
  });
}

function wireDropzone() {
  const drop = document.getElementById("dropzone");
  const body = document.body;
  ["dragenter", "dragover"].forEach((ev) => body.addEventListener(ev, (e) => {
    e.preventDefault(); drop.classList.add("active");
  }));
  ["dragleave", "drop"].forEach((ev) => body.addEventListener(ev, (e) => {
    if (e.type === "dragleave" && e.target !== body && e.target !== drop) return;
    drop.classList.remove("active");
  }));
  body.addEventListener("drop", async (e) => {
    e.preventDefault();
    drop.classList.remove("active");
    const files = [...(e.dataTransfer?.files || [])];
    for (const file of files) {
      await addDatasetFromInput({ file, source: "file" }).catch(() => {});
    }
  });
  document.getElementById("file-input").addEventListener("change", async (e) => {
    for (const f of e.target.files) {
      await addDatasetFromInput({ file: f, source: "file" }).catch(() => {});
    }
    e.target.value = "";
  });
}

function wireWelcomeButtons() {
  document.querySelectorAll('[data-welcome-action="browse"]').forEach((b) =>
    b.addEventListener("click", () => document.getElementById("file-input").click())
  );
  document.querySelectorAll('[data-welcome-action="paste"]').forEach((b) =>
    b.addEventListener("click", () => document.getElementById("paste-modal").removeAttribute("hidden"))
  );
}

function wireSampleButtons() {
  const list = document.getElementById("sample-list");
  list.innerHTML = "";
  for (const s of SAMPLES) {
    const btn = document.createElement("button");
    btn.className = "sample-btn";
    btn.innerHTML = `<span class="sample-icon">${s.icon}</span><span class="sample-meta"><span class="sample-label">${escapeHtml(s.label)}</span><span class="sample-desc">${escapeHtml(s.desc)}</span></span>`;
    btn.addEventListener("click", () => loadSample(s).catch((e) => showError(e.message)));
    list.appendChild(btn);
  }
}

function wirePaste() {
  const modal = document.getElementById("paste-modal");
  document.getElementById("paste-cancel").addEventListener("click", () => modal.setAttribute("hidden", ""));
  document.getElementById("paste-load").addEventListener("click", async () => {
    const text = document.getElementById("paste-text").value;
    const name = document.getElementById("paste-name").value.trim() || "Pasted data";
    if (!text.trim()) return;
    modal.setAttribute("hidden", "");
    document.getElementById("paste-text").value = "";
    document.getElementById("paste-name").value = "";
    await addDatasetFromInput({ text, name, source: "paste" }).catch(() => {});
  });
  modal.querySelectorAll("[data-close-modal]").forEach((el) => el.addEventListener("click", () => modal.setAttribute("hidden", "")));
}

function wireBasemap() {
  document.getElementById("basemap-select").addEventListener("change", (e) => {
    window.AtlasStudio.setBasemap(e.target.value);
  });
}

function wireAboutModal() {
  const modal = document.getElementById("about-modal");
  document.getElementById("about-btn").addEventListener("click", () => modal.removeAttribute("hidden"));
  modal.querySelectorAll("[data-close-modal]").forEach((el) => el.addEventListener("click", () => modal.setAttribute("hidden", "")));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal").forEach((m) => m.setAttribute("hidden", ""));
    }
  });
}

function wireMobileToggle() {
  document.getElementById("sidebar-toggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });
}

function wireExport() {
  document.getElementById("export-btn").addEventListener("click", async () => {
    showLoading("Rendering PNG…");
    try {
      const mapEl = document.getElementById("map");
      const canvas = await renderMapToCanvas(mapEl);
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `atlas-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`;
      a.click();
    } catch (e) {
      showError("Export failed: " + e.message);
    } finally {
      hideLoading();
    }
  });
}

async function renderMapToCanvas(mapEl) {
  // Lightweight export: capture the visible map via leaflet-image fallback to canvas of tile layer
  // Without a heavyweight lib, we approximate by serializing the SVG/canvas overlays.
  // For best results we instruct users to use OS screenshot — see note in About.
  throw new Error("Use your OS screenshot tool (Cmd+Shift+4 on macOS) for now — full PNG export is on the roadmap.");
}

function showLoading(msg) {
  const el = document.getElementById("status");
  el.textContent = msg;
  el.className = "status loading";
  el.removeAttribute("hidden");
}
function hideLoading() {
  setTimeout(() => document.getElementById("status").setAttribute("hidden", ""), 200);
}
function showError(msg) {
  const el = document.getElementById("status");
  el.textContent = "⚠ " + msg;
  el.className = "status error";
  el.removeAttribute("hidden");
  setTimeout(() => el.setAttribute("hidden", ""), 6000);
}

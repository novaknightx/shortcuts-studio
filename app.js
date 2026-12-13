/* Shortcuts Studio UI Controller */
(function () {
  "use strict";

  const {
    GRADIENTS,
    ICONS,
    ACTION_CATEGORIES,
    ACTION_MAP,
    DEFAULT_SHORTCUTS,
    GALLERY_TEMPLATES,
    uid,
    makeStep,
    runShortcut,
  } = window.ShortcutsEngine;

  const { svg, actionIcon, shortcutIcon } = window.AppIcons;

  const STORAGE_KEY = "shortcuts_studio_v1";
  const THEME_KEY = "shortcuts_studio_theme";

  let shortcuts = loadShortcuts();
  let currentNav = "all"; // all | favorites | quick | gallery | settings
  let activeShortcutId = null;
  let activeAbort = null;
  let dragIndex = null;
  let lastFocusedInput = null;
  let stepOutputs = {};
  let expandedStepIds = new Set();
  let advancedStepIds = new Set();
  let selectedActionCat = "all";

  // DOM refs
  const $ = (id) => document.getElementById(id);

  // Flat neutral swatch palette (maps existing color IDs without gradients)
  const FLAT_COLOR_SWATCH = {
    indigo: "#5e5ce6",
    blue: "#3b82f6",
    teal: "#14b8a6",
    green: "#22c55e",
    orange: "#f97316",
    red: "#eb0028",
    pink: "#ec4899",
    graphite: "#52525b",
    gold: "#eab308",
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  const MAX_IMPORT_SHORTCUTS = 100;
  const MAX_IMPORT_ACTIONS = 200;

  function stripAuthHeaderLines(rawHeaders) {
    return String(rawHeaders ?? "")
      .split(/\r?\n/)
      .filter((line) => !/^\s*authorization\s*:/i.test(line))
      .join("\n");
  }

  function sanitizeParams(rawParams) {
    const out = {};
    if (!rawParams || typeof rawParams !== "object" || Array.isArray(rawParams)) return out;
    Object.keys(rawParams).forEach((k) => {
      if (FORBIDDEN_KEYS.has(k) || k.length > 48) return;
      const v = rawParams[k];
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
        let str = String(v).slice(0, 20000);
        if (k === "headers") str = stripAuthHeaderLines(str);
        out[k] = str;
      }
    });
    return out;
  }

  function sanitizeShortcut(raw) {
    if (!raw || typeof raw !== "object" || typeof raw.name !== "string" || !Array.isArray(raw.actions)) {
      return null;
    }
    const validColor = GRADIENTS.some((g) => g.id === raw.color) ? raw.color : "red";
    const validIcon = ICONS.includes(raw.icon) ? raw.icon : "⚡";
    const actions = raw.actions
      .slice(0, MAX_IMPORT_ACTIONS)
      .filter((a) => a && typeof a.type === "string" && Object.prototype.hasOwnProperty.call(ACTION_MAP, a.type))
      .map((a) => ({
        id: uid(),
        type: a.type,
        params: sanitizeParams(a.params),
      }));
    return {
      id: uid(),
      name: raw.name.trim().slice(0, 80) || "Imported Shortcut",
      icon: validIcon,
      color: validColor,
      favorite: Boolean(raw.favorite),
      quick: Boolean(raw.quick),
      actions,
    };
  }

  function loadShortcuts() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map(sanitizeShortcut).filter(Boolean);
        }
      }
    } catch (_) {
      // fall through to defaults
    }
    return deepClone(DEFAULT_SHORTCUTS);
  }

  function saveShortcuts() {
    try {
      const cleaned = shortcuts.map((sc) => Object.assign({}, sc, {
        actions: (sc.actions || []).map((a) => (
          a.type === "fetch_url" && a.params && a.params.headers
            ? Object.assign({}, a, { params: Object.assign({}, a.params, { headers: stripAuthHeaderLines(a.params.headers) }) })
            : a
        )),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    } catch (_) {
      toast("Could not save to localStorage");
    }
    updateCounts();
  }

  function getActiveShortcut() {
    return shortcuts.find((s) => s.id === activeShortcutId) || null;
  }

  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    $("toast-container").appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function friendlyVarLabel(v) {
    if (v === "_last") return "Previous result";
    if (v === "_index") return "Repeat count";
    if (v === "_item") return "Current item";
    return v;
  }

  // Convert stored token text into plain everyday words (never contains "=" or "{{")
  function plainValue(raw) {
    let s = String(raw ?? "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    s = s.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => friendlyVarLabel(key));
    s = s.replace(/=/g, " equals ");
    s = s.replace(/\{\{/g, "").replace(/\}\}/g, "");
    return s.length > 52 ? s.slice(0, 49) + "..." : s;
  }

  function conditionPhrase(op) {
    switch (op) {
      case "equals": return "is";
      case "not_equals": return "is not";
      case "contains": return "contains";
      case "not_contains": return "does not contain";
      case "starts_with": return "starts with";
      case "gt": return "is greater than";
      case "lt": return "is less than";
      case "empty": return "is empty";
      case "not_empty": return "has any value";
      default: return "matches";
    }
  }

  function describeStep(step) {
    const p = step.params || {};
    const text = (v, fallback) => plainValue(v) || fallback;
    switch (step.type) {
      case "text":
        return `Use text: ${text(p.value, "empty")}`;
      case "ask_input": {
        const t = p.inputType || "text";
        if (t === "number") return "Ask for a number";
        if (t === "date") return "Ask for a date";
        if (t === "time") return "Ask for a time";
        return `Ask: ${text(p.prompt, "Enter a value")}`;
      }
      case "match_text":
        return `Find the first match of ${text(p.pattern, "pattern")} in ${text(p.input, "previous result").toLowerCase()}`;
      case "base64_encode":
        return `Encode ${text(p.text, "previous result").toLowerCase()} as Base64`;
      case "base64_decode":
        return `Decode Base64 from ${text(p.text, "previous result").toLowerCase()}`;
      case "transform_text": {
        const modes = {
          uppercase: "Make uppercase",
          lowercase: "Make lowercase",
          title: "Capitalize words",
          trim: "Trim spaces",
          reverse: "Reverse text",
          length: "Count characters",
          word_count: "Count words",
        };
        return `${modes[p.mode] || "Change text"} from ${text(p.input, "previous result").toLowerCase()}`;
      }
      case "replace_text":
        return p.find
          ? `Replace ${text(p.find, "text")} with ${text(p.replace, "nothing")}`
          : "Find and replace text";
      case "gen_password":
        return `Create a ${text(p.length, "16")} character password`;
      case "split_text": {
        const delims = { comma: "commas", newline: "lines", space: "spaces", tab: "tabs" };
        const sep = p.delimiter === "custom" ? text(p.custom, "custom text") : (delims[p.delimiter] || "commas");
        return `Split ${text(p.input, "previous result").toLowerCase()} by ${sep}`;
      }
      case "set_var": {
        const val = plainValue(p.value);
        const target = text(p.name, "a name");
        if (!val || val.toLowerCase() === "previous result") {
          return `Save the previous result as ${target}`;
        }
        return `Save ${val} as ${target}`;
      }
      case "get_var":
        return `Use the value of ${text(p.name, "a saved value")}`;
      case "adjust_var":
        return `${p.op === "subtract" ? "Subtract" : "Add"} ${text(p.amount, "1")} ${p.op === "subtract" ? "from" : "to"} ${text(p.name, "count")}`;
      case "dict_set":
        return `Save ${text(p.value, "previous result").toLowerCase()} under ${text(p.key, "a key")}`;
      case "dict_get":
        return `Get the value stored as ${text(p.key, "a key")}`;
      case "json_get":
        return `Get the value at ${text(p.path, "path")} from the JSON`;
      case "if": {
        const lhs = text(p.left, "previous result");
        const phrase = conditionPhrase(p.op);
        if (p.op === "empty" || p.op === "not_empty") {
          return `If ${lhs.toLowerCase()} ${phrase}`;
        }
        return `If ${lhs.toLowerCase()} ${phrase} ${text(p.right, "value")}`;
      }
      case "else":
        return "Otherwise run the steps below";
      case "end_if":
        return "Finish this check";
      case "repeat":
        return `Repeat the steps below ${text(p.count, "3")} times`;
      case "repeat_each":
        return `Run for each item in ${text(p.input, "previous result").toLowerCase()}`;
      case "end_repeat":
        return "Finish repeating";
      case "stop_output":
        return `Stop and return ${text(p.value, "previous result").toLowerCase()}`;
      case "choose_menu": {
        const count = String(p.options ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 8).length;
        return `Let the user pick one of ${count} option${count === 1 ? "" : "s"}`;
      }
      case "choose_list":
        return "Let the user pick an item from the list";
      case "show_alert":
        return `Show an alert that says ${text(p.message, "Done")}`;
      case "extract_urls":
        return `Find the web addresses in ${text(p.text, "previous result").toLowerCase()}`;
      case "run_shortcut":
        return `Run the shortcut named ${text(p.name, "a shortcut")}`;
      case "comment":
        return text(p.note, "Personal note");
      case "calculate": {
        const ops = {
          add: "plus",
          sub: "minus",
          mul: "times",
          div: "divided by",
          mod: "remainder of",
          pow: "to the power of",
          round: "rounded",
          random: "random between",
        };
        if (p.op === "round") return `Round ${text(p.a, "number")}`;
        if (p.op === "random") return `Pick a random number from ${text(p.a, "1")} to ${text(p.b, "6")}`;
        return `${text(p.a, "number")} ${ops[p.op] || "with"} ${text(p.b, "number")}`;
      }
      case "date_now": {
        const formats = {
          readable: "Get today's date and time",
          date: "Get today's date",
          time: "Get the current time",
          iso: "Get the full timestamp",
          greeting: "Get time of day greeting",
        };
        return formats[p.format] || "Get current date";
      }
      case "adjust_date": {
        const amt = text(p.amount, "1");
        const isNeg = amt.startsWith("-");
        const shownAmt = isNeg ? amt.slice(1) : amt;
        return `${isNeg ? "Subtract" : "Add"} ${shownAmt} ${text(p.unit, "days")} ${isNeg ? "from" : "to"} the date`;
      }
      case "format_date": {
        const styles = { short: "short text", long: "long text", iso: "ISO format", time: "time only" };
        return `Format the date as ${styles[p.style] || "short text"}`;
      }
      case "date_diff":
        return `Count the ${text(p.unit, "days")} between two dates`;
      case "list": {
        const count = String(p.items ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean).length;
        return `List with ${count} item${count === 1 ? "" : "s"}`;
      }
      case "random_item":
        return `Pick a random item from ${text(p.input, "previous result").toLowerCase()}`;
      case "count_items":
        return `Count items in ${text(p.input, "previous result").toLowerCase()}`;
      case "get_item":
        return `Get item number ${text(p.index, "1")} from ${text(p.input, "previous result").toLowerCase()}`;
      case "join_list":
        return `Combine items with ${text(p.separator, "comma")}`;
      case "filter_list": {
        const conds = {
          contains: "contain",
          starts_with: "start with",
          equals: "equal",
          not_empty: "are not empty",
        };
        if (p.condition === "not_empty") return "Keep the items that are not empty";
        return `Keep the items that ${conds[p.condition] || "contain"} ${text(p.value, "text")}`;
      }
      case "sort_list": {
        const orders = {
          az: "A to Z",
          za: "Z to A",
          num_asc: "numbers low to high",
          num_desc: "numbers high to low",
        };
        return `Sort the list from ${orders[p.order] || "A to Z"}`;
      }
      case "show_result":
        return `Show: ${text(p.text, "previous result")}`;
      case "copy_clipboard":
        return `Copy ${text(p.text, "previous result").toLowerCase()} to clipboard`;
      case "url_encode":
        return `Prepare ${text(p.text, "previous result").toLowerCase()} for a web link`;
      case "url_decode":
        return "Decode the URL text";
      case "open_url":
        return `Open link ${text(p.url, "in browser")}`;
      case "fetch_url": {
        const method = String(p.method || "GET").toUpperCase() === "POST" ? "POST" : "GET";
        return `Send a ${method} request to the address`;
      }
      case "fetch_headers":
        return "Read the headers from the address";
      case "wait":
        return `Pause for ${text(p.seconds, "1")} second${String(p.seconds) === "1" ? "" : "s"}`;
      default:
        return "Run this step";
    }
  }

  // Expose for tests.js
  window.describeStep = describeStep;

  function hydrateStaticIcons() {
    document.querySelectorAll("[data-icon]").forEach((el) => {
      const name = el.dataset.icon;
      const size = el.classList.contains("empty-icon") ? 22 : el.classList.contains("search-icon") ? 18 : 20;
      el.innerHTML = svg(name, size);
    });
    $("btn-back").innerHTML = svg("back", 22);
    $("btn-fab-new").innerHTML = svg("plus", 26);
    $("btn-close-sheet").innerHTML = svg("close", 20);
    $("btn-toggle-runner").innerHTML = svg("up", 18);
    const modalClose = document.querySelector("#modal-badge [data-close]");
    if (modalClose) modalClose.innerHTML = svg("close", 20);
  }

  function updateCounts() {
    $("count-all").textContent = shortcuts.length;
    $("count-fav").textContent = shortcuts.filter((s) => s.favorite).length;
    $("count-quick").textContent = shortcuts.filter((s) => s.quick).length;
  }

  // Theme
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    $("theme-icon").innerHTML = svg(isDark ? "sun" : "moon", 18);
    $("theme-label").textContent = isDark ? "Light Mode" : "Dark Mode";
    const desc = $("settings-theme-desc");
    if (desc) desc.textContent = isDark ? "Dark theme" : "Light theme";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (_) {}
  }

  // Navigation
  function showLibraryView(nav = currentNav) {
    currentNav = nav;
    activeShortcutId = null;
    document.body.classList.remove("in-editor");
    closeActionSheet();

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === nav);
    });
    document.querySelectorAll(".bottom-nav-item").forEach((btn) => {
      const target = btn.dataset.view;
      const isLib = (nav === "all" || nav === "favorites" || nav === "quick") && target === "all";
      btn.classList.toggle("active", isLib || target === nav);
    });
    document.querySelectorAll(".filter-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === nav);
    });

    $("topbar-library-left").classList.remove("hidden");
    $("topbar-editor-left").classList.add("hidden");
    $("topbar-editor-right").classList.add("hidden");
    $("view-editor").classList.add("hidden");
    $("view-library").classList.add("hidden");
    $("view-gallery").classList.add("hidden");
    $("view-settings").classList.add("hidden");

    if (nav === "gallery") {
      $("page-title").textContent = "Gallery";
      $("topbar-library-right").classList.add("hidden");
      $("view-gallery").classList.remove("hidden");
      renderGallery();
    } else if (nav === "settings") {
      $("page-title").textContent = "Settings";
      $("topbar-library-right").classList.add("hidden");
      $("view-settings").classList.remove("hidden");
    } else {
      const titles = { all: "All Shortcuts", favorites: "Favorites", quick: "Quick Actions" };
      $("page-title").textContent = titles[nav] || "All Shortcuts";
      $("topbar-library-right").classList.remove("hidden");
      $("view-library").classList.remove("hidden");
      renderLibrary();
    }
  }

  function openEditor(shortcutId) {
    activeShortcutId = shortcutId;
    const sc = getActiveShortcut();
    if (!sc) return showLibraryView("all");

    stepOutputs = {};
    expandedStepIds.clear();
    advancedStepIds.clear();
    selectedActionCat = "all";
    clearRunnerUI();
    closeActionSheet();
    document.body.classList.add("in-editor");

    $("topbar-library-left").classList.add("hidden");
    $("topbar-library-right").classList.add("hidden");
    $("topbar-editor-left").classList.remove("hidden");
    $("topbar-editor-right").classList.remove("hidden");
    $("view-library").classList.add("hidden");
    $("view-gallery").classList.add("hidden");
    $("view-settings").classList.add("hidden");
    $("view-editor").classList.remove("hidden");

    syncEditorHeader(sc);
    renderCategoryChips();
    renderActionPalette();
    renderActionList();
  }

  function syncEditorHeader(sc) {
    $("editor-title").value = sc.name;
    const badge = $("btn-customize-badge");
    badge.innerHTML = shortcutIcon(sc.icon, 18);
    const favBtn = $("btn-toggle-fav");
    favBtn.innerHTML = svg("star", 20);
    favBtn.classList.toggle("is-fav", Boolean(sc.favorite));
  }

  // Library Rendering
  function renderLibrary() {
    const q = ($("library-search").value || "").trim().toLowerCase();
    let list = shortcuts.slice();
    if (currentNav === "favorites") list = list.filter((s) => s.favorite);
    if (currentNav === "quick") list = list.filter((s) => s.quick);
    if (q) list = list.filter((s) => s.name.toLowerCase().includes(q));

    const grid = $("shortcuts-grid");
    const empty = $("library-empty");

    if (!list.length) {
      grid.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }

    empty.classList.add("hidden");
    grid.innerHTML = list.map((sc) => `
      <article class="shortcut-tile" data-id="${escapeHtml(sc.id)}">
        <div class="tile-icon">${shortcutIcon(sc.icon, 20)}</div>
        <div class="tile-main">
          <div class="tile-title">${escapeHtml(sc.name)}</div>
          <div class="tile-meta">
            <span>${sc.actions.length} step${sc.actions.length === 1 ? "" : "s"}</span>
            ${sc.favorite ? "<span>Favorite</span>" : ""}
          </div>
        </div>
        <div class="tile-controls">
          <button class="tile-btn" data-action="run" title="Run shortcut" aria-label="Run ${escapeHtml(sc.name)}">${svg("play", 18)}</button>
          <button class="tile-btn" data-action="dup" title="Duplicate" aria-label="Duplicate ${escapeHtml(sc.name)}">${svg("copy", 17)}</button>
          <button class="tile-btn" data-action="del" title="Delete" aria-label="Delete ${escapeHtml(sc.name)}">${svg("trash", 17)}</button>
        </div>
      </article>
    `).join("");

    grid.querySelectorAll(".shortcut-tile").forEach((tile) => {
      const id = tile.dataset.id;
      tile.addEventListener("click", (e) => {
        const btn = e.target.closest(".tile-btn");
        if (btn) {
          e.stopPropagation();
          const act = btn.dataset.action;
          if (act === "run") {
            openEditor(id);
            executeActiveShortcut();
          } else if (act === "dup") {
            duplicateShortcut(id);
          } else if (act === "del") {
            deleteShortcut(id);
          }
          return;
        }
        openEditor(id);
      });
    });
  }

  function renderGallery() {
    const grid = $("gallery-grid");
    grid.innerHTML = GALLERY_TEMPLATES.map((tpl, idx) => `
      <article class="gallery-card">
        <div class="gallery-card-head">
          <div class="gallery-badge">${shortcutIcon(tpl.icon, 20)}</div>
          <div>
            <h3>${escapeHtml(tpl.name)}</h3>
            <span class="gallery-count">${tpl.actions.length} steps</span>
          </div>
        </div>
        <p>${escapeHtml(plainValue(tpl.description))}</p>
        <button class="btn btn-primary btn-full" data-tpl="${idx}">Add Shortcut</button>
      </article>
    `).join("");

    grid.querySelectorAll("button[data-tpl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tpl = GALLERY_TEMPLATES[Number(btn.dataset.tpl)];
        const sc = {
          id: uid(),
          name: tpl.name,
          icon: tpl.icon,
          color: tpl.color,
          favorite: false,
          quick: false,
          actions: tpl.actions.map((a) => ({ id: uid(), type: a.type, params: deepClone(a.params) })),
        };
        shortcuts.unshift(sc);
        saveShortcuts();
        toast(`Added "${sc.name}"`);
        openEditor(sc.id);
      });
    });
  }

  function createNewShortcut() {
    const sc = {
      id: uid(),
      name: "New Shortcut",
      icon: "⚡",
      color: "red",
      favorite: currentNav === "favorites",
      quick: currentNav === "quick",
      actions: [],
    };
    shortcuts.unshift(sc);
    saveShortcuts();
    openEditor(sc.id);
    setTimeout(() => {
      $("editor-title").focus();
      $("editor-title").select();
    }, 50);
  }

  function duplicateShortcut(id) {
    const src = shortcuts.find((s) => s.id === id);
    if (!src) return;
    const copy = deepClone(src);
    copy.id = uid();
    copy.name = src.name + " Copy";
    copy.actions = copy.actions.map((a) => Object.assign({}, a, { id: uid() }));
    shortcuts.unshift(copy);
    saveShortcuts();
    renderLibrary();
    toast("Shortcut duplicated");
  }

  function deleteShortcut(id) {
    const src = shortcuts.find((s) => s.id === id);
    if (!src) return;
    if (!confirm(`Delete "${src.name}"?`)) return;
    shortcuts = shortcuts.filter((s) => s.id !== id);
    saveShortcuts();
    renderLibrary();
    toast("Shortcut deleted");
  }

  // Bottom Sheet Controls (mobile)
  function openActionSheet() {
    $("action-library").classList.add("open");
    $("sheet-backdrop").classList.remove("hidden");
  }

  function closeActionSheet() {
    $("action-library").classList.remove("open");
    $("sheet-backdrop").classList.add("hidden");
  }

  // Category filter chips
  function renderCategoryChips() {
    const wrap = $("action-cat-chips");
    const chips = [{ id: "all", label: "All" }].concat(
      ACTION_CATEGORIES.map((c) => ({ id: c.name, label: c.name }))
    );
    wrap.innerHTML = chips.map((c) => `
      <button type="button" class="cat-chip ${selectedActionCat === c.id ? "active" : ""}" data-cat="${escapeHtml(c.id)}">${escapeHtml(c.label)}</button>
    `).join("");

    wrap.querySelectorAll(".cat-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedActionCat = btn.dataset.cat;
        renderCategoryChips();
        renderActionPalette();
      });
    });
  }

  // Action Palette
  function renderActionPalette() {
    const q = ($("action-search").value || "").trim().toLowerCase();
    const wrap = $("action-categories");
    let html = "";

    ACTION_CATEGORIES.forEach((cat) => {
      if (selectedActionCat !== "all" && cat.name !== selectedActionCat) return;
      const items = cat.items.filter((it) =>
        !q || it.name.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q) || cat.name.toLowerCase().includes(q)
      );
      if (!items.length) return;
      html += `<div class="cat-title">${escapeHtml(cat.name)}</div>`;
      items.forEach((it) => {
        html += `
          <button type="button" class="palette-item" draggable="true" data-type="${escapeHtml(it.type)}">
            <span class="action-badge">${actionIcon(it.type, 18)}</span>
            <span class="palette-meta">
              <span class="palette-name">${escapeHtml(it.name)}</span>
              <span class="palette-desc">${escapeHtml(plainValue(it.desc))}</span>
            </span>
          </button>
        `;
      });
    });

    wrap.innerHTML = html || `<div class="runner-placeholder" style="padding:12px">No matching actions.</div>`;

    wrap.querySelectorAll(".palette-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        addAction(btn.dataset.type);
        if (window.innerWidth < 720) closeActionSheet();
      });
      btn.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/action-type", btn.dataset.type);
      });
    });
  }

  function addAction(type, insertAt = null) {
    const sc = getActiveShortcut();
    if (!sc) return;
    const step = makeStep(type);
    if (insertAt === null || insertAt < 0 || insertAt > sc.actions.length) {
      sc.actions.push(step);
    } else {
      sc.actions.splice(insertAt, 0, step);
    }
    expandedStepIds.add(step.id);
    saveShortcuts();
    renderActionList();
  }

  function getDeclaredVars(actions, upToIdx) {
    const set = new Set(["_last"]);
    for (let i = 0; i < upToIdx; i++) {
      if (actions[i].type === "set_var") {
        const n = (actions[i].params && actions[i].params.name || "").trim();
        if (n) set.add(n);
      }
      if (actions[i].type === "repeat") {
        set.add("_index");
      }
      if (actions[i].type === "repeat_each") {
        set.add("_index");
        set.add("_item");
      }
    }
    return Array.from(set);
  }

  function renderActionList() {
    const sc = getActiveShortcut();
    if (!sc) return;
    const list = $("action-list");
    const empty = $("canvas-empty");

    if (!sc.actions.length) {
      list.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");

    let indent = 0;
    list.innerHTML = sc.actions.map((step, idx) => {
      const def = ACTION_MAP[step.type] || { name: step.type, params: [] };
      if (step.type === "else" || step.type === "end_if" || step.type === "end_repeat") {
        indent = Math.max(0, indent - 1);
      }
      const indentClass = indent === 1 ? "indented" : indent >= 2 ? "indented-2" : "";
      const isExpanded = expandedStepIds.has(step.id);
      const isAdvanced = advancedStepIds.has(step.id);
      const varsHere = getDeclaredVars(sc.actions, idx);
      const subtitle = describeStep(step, sc.actions, idx);

      const paramsHtml = (def.params || []).map((pm) => {
        const val = step.params && step.params[pm.key] !== undefined ? step.params[pm.key] : "";
        const friendlyPlaceholder = plainValue(pm.placeholder || "");
        let field = "";
        if (pm.type === "textarea") {
          field = `<textarea class="param-textarea" data-key="${pm.key}" placeholder="${escapeHtml(friendlyPlaceholder)}">${escapeHtml(val)}</textarea>`;
        } else if (pm.type === "select") {
          field = `<select class="param-select" data-key="${pm.key}">` +
            pm.options.map((o) => `<option value="${escapeHtml(o.value)}" ${val === o.value ? "selected" : ""}>${escapeHtml(o.label)}</option>`).join("") +
            `</select>`;
        } else {
          field = `<input class="param-input" type="text" data-key="${pm.key}" value="${escapeHtml(val)}" placeholder="${escapeHtml(friendlyPlaceholder)}" />`;
        }
        return `<div class="param-row"><label class="param-label">${escapeHtml(pm.label)}</label>${field}</div>`;
      }).join("");

      const hasTextField = (def.params || []).some((pm) => pm.type === "text" || pm.type === "textarea");
      const magicHtml = hasTextField && step.type !== "get_var"
        ? `<div class="magic-bar"><span class="magic-prefix">Insert</span>${varsHere.map((v) => `<button type="button" class="magic-chip" data-token="{{${escapeHtml(v)}}}">${escapeHtml(friendlyVarLabel(v))}</button>`).join("")}</div>`
        : "";

      const advancedHtml = `
        <button type="button" class="advanced-toggle" data-adv="${escapeHtml(step.id)}">${isAdvanced ? "Hide advanced" : "Advanced"}</button>
        ${isAdvanced ? `
          <div class="advanced-box">
            <div>Action key: ${escapeHtml(step.type)}</div>
            <div>Step id: ${escapeHtml(step.id)}</div>
            ${varsHere.length ? `<div>Available tokens: ${escapeHtml(varsHere.map((v) => v + " (" + friendlyVarLabel(v) + ")").join(", "))}</div>` : ""}
          </div>
        ` : ""}
      `;

      const outVal = stepOutputs[step.id];
      const outHtml = outVal !== undefined && outVal !== null && outVal !== ""
        ? `<div class="action-result-pill">${escapeHtml(String(outVal).slice(0, 200))}</div>`
        : "";

      const cardHtml = `
        <div class="action-card ${indentClass}" draggable="true" data-idx="${idx}" data-id="${escapeHtml(step.id)}">
          <div class="action-head" data-toggle-step="${escapeHtml(step.id)}" role="button" tabindex="0" aria-expanded="${isExpanded}">
            <span class="action-step-num">${idx + 1}</span>
            <span class="action-badge">${actionIcon(step.type, 18)}</span>
            <div class="action-head-text">
              <div class="action-name">${escapeHtml(def.name)}</div>
              <div class="action-subtitle">${escapeHtml(subtitle)}</div>
            </div>
            <span class="action-expand-icon">${svg(isExpanded ? "up" : "down", 18)}</span>
          </div>
          ${isExpanded ? `
            <div class="action-body">
              <div class="action-tools">
                <span class="drag-handle" title="Drag to reorder">${svg("grip", 18)}</span>
                <button type="button" class="btn-icon" data-act="up" title="Move up" aria-label="Move up">${svg("up", 18)}</button>
                <button type="button" class="btn-icon" data-act="down" title="Move down" aria-label="Move down">${svg("down", 18)}</button>
                <button type="button" class="btn-icon" data-act="dup" title="Duplicate" aria-label="Duplicate">${svg("copy", 17)}</button>
                <button type="button" class="btn-icon" data-act="del" title="Remove" aria-label="Remove">${svg("trash", 17)}</button>
              </div>
              ${paramsHtml}
              ${magicHtml}
              ${advancedHtml}
            </div>
          ` : ""}
          ${outHtml}
        </div>
      `;

      if (step.type === "if" || step.type === "else" || step.type === "repeat" || step.type === "repeat_each") {
        indent++;
      }
      return cardHtml;
    }).join("");

    // Bind events
    list.querySelectorAll(".action-card").forEach((card) => {
      const idx = Number(card.dataset.idx);
      const step = sc.actions[idx];

      const head = card.querySelector("[data-toggle-step]");
      if (head) {
        const toggle = () => {
          if (expandedStepIds.has(step.id)) expandedStepIds.delete(step.id);
          else expandedStepIds.add(step.id);
          renderActionList();
        };
        head.addEventListener("click", toggle);
        head.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        });
      }

      const advBtn = card.querySelector("[data-adv]");
      if (advBtn) {
        advBtn.addEventListener("click", () => {
          if (advancedStepIds.has(step.id)) advancedStepIds.delete(step.id);
          else advancedStepIds.add(step.id);
          renderActionList();
        });
      }

      card.querySelectorAll(".param-input, .param-textarea, .param-select").forEach((el) => {
        el.addEventListener("focus", () => {
          if (el.tagName !== "SELECT") lastFocusedInput = el;
        });
        el.addEventListener("input", () => {
          step.params[el.dataset.key] = el.value;
          const sub = card.querySelector(".action-subtitle");
          if (sub) sub.textContent = describeStep(step, sc.actions, idx);
          saveShortcuts();
        });
        el.addEventListener("change", () => {
          step.params[el.dataset.key] = el.value;
          const sub = card.querySelector(".action-subtitle");
          if (sub) sub.textContent = describeStep(step, sc.actions, idx);
          saveShortcuts();
        });
      });

      card.querySelectorAll(".magic-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const target = card.contains(lastFocusedInput)
            ? lastFocusedInput
            : card.querySelector(".param-input, .param-textarea");
          if (!target) return;
          const token = chip.dataset.token;
          const start = target.selectionStart ?? target.value.length;
          const end = target.selectionEnd ?? target.value.length;
          target.value = target.value.slice(0, start) + token + target.value.slice(end);
          target.focus();
          target.setSelectionRange(start + token.length, start + token.length);
          step.params[target.dataset.key] = target.value;
          const sub = card.querySelector(".action-subtitle");
          if (sub) sub.textContent = describeStep(step, sc.actions, idx);
          saveShortcuts();
        });
      });

      card.querySelectorAll(".action-tools .btn-icon").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.act;
          if (act === "up" && idx > 0) {
            const [m] = sc.actions.splice(idx, 1);
            sc.actions.splice(idx - 1, 0, m);
          } else if (act === "down" && idx < sc.actions.length - 1) {
            const [m] = sc.actions.splice(idx, 1);
            sc.actions.splice(idx + 1, 0, m);
          } else if (act === "dup") {
            const copy = { id: uid(), type: step.type, params: deepClone(step.params) };
            sc.actions.splice(idx + 1, 0, copy);
            expandedStepIds.add(copy.id);
          } else if (act === "del") {
            sc.actions.splice(idx, 1);
            expandedStepIds.delete(step.id);
            advancedStepIds.delete(step.id);
          }
          saveShortcuts();
          renderActionList();
        });
      });

      // Drag reorder
      card.addEventListener("dragstart", (e) => {
        dragIndex = idx;
        card.classList.add("dragging");
        e.dataTransfer.setData("text/reorder-idx", String(idx));
      });
      card.addEventListener("dragend", () => {
        dragIndex = null;
        card.classList.remove("dragging");
        list.querySelectorAll(".drag-over").forEach((n) => n.classList.remove("drag-over"));
      });
      card.addEventListener("dragover", (e) => {
        e.preventDefault();
        card.classList.add("drag-over");
      });
      card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
      card.addEventListener("drop", (e) => {
        e.preventDefault();
        card.classList.remove("drag-over");
        const newType = e.dataTransfer.getData("text/action-type");
        if (newType) {
          addAction(newType, idx);
          return;
        }
        const fromIdx = dragIndex !== null ? dragIndex : Number(e.dataTransfer.getData("text/reorder-idx"));
        if (!Number.isNaN(fromIdx) && fromIdx !== idx) {
          const [moved] = sc.actions.splice(fromIdx, 1);
          sc.actions.splice(idx, 0, moved);
          saveShortcuts();
          renderActionList();
        }
      });
    });
  }

  // Runner UI
  function clearRunnerUI() {
    $("runner-tab-output").innerHTML = `<div class="runner-placeholder">Tap Run to start this shortcut.</div>`;
    $("runner-tab-vars").innerHTML = `<div class="runner-placeholder">No saved values yet.</div>`;
    $("runner-tab-trace").innerHTML = `<div class="runner-placeholder">Completed steps will appear here.</div>`;
    $("vars-count").textContent = "0";
    const status = $("runner-status");
    status.textContent = "Ready";
    status.className = "runner-status";
  }

  function appendOutput(text, isError = false) {
    const box = $("runner-tab-output");
    if (box.querySelector(".runner-placeholder")) box.innerHTML = "";
    const div = document.createElement("div");
    div.className = "output-block" + (isError ? " error" : "");
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function renderVars(vars) {
    const keys = Object.keys(vars);
    $("vars-count").textContent = String(keys.length);
    const wrap = $("runner-tab-vars");
    if (!keys.length) {
      wrap.innerHTML = `<div class="runner-placeholder">No saved values yet.</div>`;
      return;
    }
    wrap.innerHTML = `<table class="var-table"><thead><tr><th>Name</th><th>Value</th></tr></thead><tbody>` +
      keys.map((k) => `<tr><td>${escapeHtml(friendlyVarLabel(k))}</td><td>${escapeHtml(vars[k])}</td></tr>`).join("") +
      `</tbody></table>`;
  }

  function renderTrace(trace) {
    const wrap = $("runner-tab-trace");
    wrap.innerHTML = trace.map((t) => `
      <div class="trace-row">
        <span class="trace-step">${t.step}</span>
        <span>${escapeHtml(t.name)}</span>
        <span class="trace-val">${escapeHtml(t.value)}</span>
      </div>
    `).join("");
  }

  function validateModalInput(val, inputType) {
    const trimmed = String(val ?? "").trim();
    if (inputType === "number") {
      if (trimmed === "" || !Number.isFinite(Number(trimmed))) return "Please enter a valid number.";
    } else if (inputType === "date") {
      if (trimmed === "" || Number.isNaN(new Date(trimmed).getTime())) return "Please enter a valid date (for example 2026-12-31).";
    } else if (inputType === "time") {
      if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(trimmed)) return "Please enter a valid time (for example 09:30).";
    }
    return "";
  }

  function openRuntimeModal({ title, message, isInput = false, defaultValue = "", inputType = "text" }) {
    return new Promise((resolve) => {
      const backdrop = $("modal-runtime");
      const input = $("runtime-modal-input");
      const cancelBtn = $("runtime-modal-cancel");
      const okBtn = $("runtime-modal-ok");
      let errEl = $("runtime-modal-error");
      if (!errEl) {
        errEl = document.createElement("p");
        errEl.id = "runtime-modal-error";
        errEl.style.margin = "0";
        errEl.style.fontSize = "12.5px";
        errEl.style.color = "var(--accent)";
        input.parentNode.appendChild(errEl);
      }
      errEl.textContent = "";

      $("runtime-modal-title").textContent = title;
      $("runtime-modal-message").textContent = message;
      input.classList.toggle("hidden", !isInput);
      cancelBtn.classList.toggle("hidden", !isInput);
      input.type = inputType === "date" || inputType === "time" || inputType === "number" ? inputType : "text";
      input.value = defaultValue;
      backdrop.classList.remove("hidden");

      if (isInput) setTimeout(() => { input.focus(); input.select(); }, 30);
      else setTimeout(() => okBtn.focus(), 30);

      function cleanup(val) {
        errEl.textContent = "";
        backdrop.classList.add("hidden");
        okBtn.removeEventListener("click", onOk);
        cancelBtn.removeEventListener("click", onCancel);
        input.removeEventListener("keydown", onKey);
        resolve(val);
      }
      function onOk() {
        if (isInput) {
          const err = validateModalInput(input.value, inputType);
          if (err) {
            errEl.textContent = err;
            input.focus();
            return;
          }
        }
        cleanup(isInput ? input.value : true);
      }
      function onCancel() { cleanup(null); }
      function onKey(e) {
        if (e.key === "Enter") onOk();
        if (e.key === "Escape") onCancel();
      }
      okBtn.addEventListener("click", onOk);
      cancelBtn.addEventListener("click", onCancel);
      input.addEventListener("keydown", onKey);
    });
  }

  function openChoiceModal(title, message, options) {
    return new Promise((resolve) => {
      const backdrop = $("modal-runtime");
      const input = $("runtime-modal-input");
      const cancelBtn = $("runtime-modal-cancel");
      const okBtn = $("runtime-modal-ok");
      const errEl = $("runtime-modal-error");
      if (errEl) errEl.textContent = "";

      let listEl = $("runtime-modal-choices");
      if (!listEl) {
        listEl = document.createElement("div");
        listEl.id = "runtime-modal-choices";
        listEl.style.display = "flex";
        listEl.style.flexDirection = "column";
        listEl.style.gap = "8px";
        listEl.style.maxHeight = "50vh";
        listEl.style.overflowY = "auto";
        input.parentNode.appendChild(listEl);
      }
      listEl.innerHTML = "";
      listEl.classList.remove("hidden");

      $("runtime-modal-title").textContent = title;
      $("runtime-modal-message").textContent = message;
      input.classList.add("hidden");
      okBtn.classList.add("hidden");
      cancelBtn.classList.remove("hidden");
      backdrop.classList.remove("hidden");

      function cleanup(val) {
        listEl.innerHTML = "";
        listEl.classList.add("hidden");
        okBtn.classList.remove("hidden");
        backdrop.classList.add("hidden");
        cancelBtn.removeEventListener("click", onCancel);
        resolve(val);
      }

      options.forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-subtle btn-full";
        b.style.justifyContent = "flex-start";
        b.textContent = opt.label;
        b.addEventListener("click", () => cleanup(opt.value));
        listEl.appendChild(b);
      });

      function onCancel() { cleanup(null); }
      cancelBtn.addEventListener("click", onCancel);
    });
  }

  async function executeActiveShortcut() {
    const sc = getActiveShortcut();
    if (!sc) return;
    if (!sc.actions.length) {
      toast("Add at least one action first");
      return;
    }

    if (activeAbort) activeAbort.abort();
    activeAbort = new AbortController();
    stepOutputs = {};
    clearRunnerUI();
    renderActionList();

    $("btn-run").classList.add("hidden");
    $("btn-stop").classList.remove("hidden");
    const status = $("runner-status");
    status.textContent = "Running";
    status.className = "runner-status busy";

    try {
      const res = await runShortcut(sc, {
        signal: activeAbort.signal,
        findShortcut: (name) =>
          shortcuts.find((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase()) || null,
        askInput: (promptText, defVal, inputType) =>
          openRuntimeModal({ title: sc.name, message: promptText, isInput: true, defaultValue: defVal, inputType }),
        chooseOption: (promptText, options) =>
          openChoiceModal(sc.name, promptText, options),
        showAlert: (msg, title) =>
          openRuntimeModal({ title: title || sc.name, message: msg, isInput: false }),
        onOutput: (msg, isErr) => appendOutput(msg, isErr),
        onVars: (vars) => renderVars(vars),
        onTrace: (trace) => renderTrace(trace),
        onStepStart: (stepId) => {
          document.querySelectorAll(".action-card").forEach((c) => c.classList.remove("running"));
          const el = document.querySelector(`.action-card[data-id="${stepId}"]`);
          if (el) {
            el.classList.add("running");
            el.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        },
        onStepDone: (stepId, val) => {
          stepOutputs[stepId] = val;
          const el = document.querySelector(`.action-card[data-id="${stepId}"]`);
          if (el) el.classList.remove("running");
        },
        onStepError: (stepId, errMsg) => {
          const el = document.querySelector(`.action-card[data-id="${stepId}"]`);
          if (el) {
            el.classList.remove("running");
            el.classList.add("error");
          }
          appendOutput("Error: " + errMsg, true);
        },
      });

      if (!res.outputs.length && res.last !== "") {
        appendOutput("Result: " + res.last, false);
      }
      renderActionList();
      status.textContent = "Finished";
      status.className = "runner-status ok";
    } catch (err) {
      document.querySelectorAll(".action-card.running").forEach((c) => c.classList.remove("running"));
      const isStopped = err && err.isShortcutControl && (err.kind === "stop" || err.kind === "cancel");
      if (isStopped) {
        status.textContent = "Stopped";
        status.className = "runner-status";
      } else {
        status.textContent = "Error";
        status.className = "runner-status err";
      }
    } finally {
      activeAbort = null;
      $("btn-run").classList.remove("hidden");
      $("btn-stop").classList.add("hidden");
    }
  }

  // Import / Export
  function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importJsonFile(file) {
    if (file.size > 2 * 1024 * 1024) {
      toast("Import file too large (max 2 MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const items = (Array.isArray(parsed) ? parsed : [parsed]).slice(0, MAX_IMPORT_SHORTCUTS);
        let count = 0;
        items.forEach((raw) => {
          const clean = sanitizeShortcut(raw);
          if (clean) {
            shortcuts.unshift(clean);
            count++;
          }
        });
        if (!count) throw new Error("No valid shortcuts found in file");
        saveShortcuts();
        showLibraryView("all");
        toast(`Imported ${count} shortcut${count === 1 ? "" : "s"}`);
      } catch (_) {
        toast("Import failed: invalid shortcut file");
      }
    };
    reader.readAsText(file);
  }

  // Customize Modal
  function openBadgeModal() {
    const sc = getActiveShortcut();
    if (!sc) return;

    const sw = $("color-swatches");
    sw.innerHTML = GRADIENTS.map((g) =>
      `<button type="button" class="swatch ${sc.color === g.id ? "active" : ""}" data-color="${g.id}" style="background:${FLAT_COLOR_SWATCH[g.id] || "#52525b"}" title="${g.id}" aria-label="${g.id}"></button>`
    ).join("");
    sw.querySelectorAll(".swatch").forEach((b) => {
      b.addEventListener("click", () => {
        sc.color = b.dataset.color;
        sw.querySelectorAll(".swatch").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        saveShortcuts();
        syncEditorHeader(sc);
      });
    });

    const ig = $("icon-grid");
    ig.innerHTML = ICONS.map((ic) =>
      `<button type="button" class="emoji-btn ${sc.icon === ic ? "active" : ""}" data-icon="${escapeHtml(ic)}" aria-label="Choose icon">${shortcutIcon(ic, 20)}</button>`
    ).join("");
    ig.querySelectorAll(".emoji-btn").forEach((b) => {
      b.addEventListener("click", () => {
        sc.icon = b.dataset.icon;
        ig.querySelectorAll(".emoji-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        saveShortcuts();
        syncEditorHeader(sc);
      });
    });

    const chk = $("chk-quick-action");
    chk.checked = Boolean(sc.quick);
    chk.onchange = () => {
      sc.quick = chk.checked;
      saveShortcuts();
    };

    $("modal-badge").classList.remove("hidden");
  }

  // Init listeners
  function init() {
    if ("serviceWorker" in navigator && !window.Capacitor) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      });
    }

    // Mobile fix: scroll focused inputs into view when the soft keyboard opens
    document.addEventListener("focusin", (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        setTimeout(() => {
          try { e.target.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (_) {}
        }, 280);
      }
    });

    // Touch long-press reordering on step drag handles
    let touchReorder = null;
    document.addEventListener("touchstart", (e) => {
      const handle = e.target.closest(".drag-handle");
      if (!handle) return;
      const card = handle.closest(".action-card");
      if (!card) return;
      const startIdx = Number(card.dataset.idx);
      const startY = e.touches[0].clientY;
      const timer = setTimeout(() => {
        touchReorder = { startIdx, currentIdx: startIdx, card };
        card.classList.add("dragging");
      }, 280);
      touchReorder = { timer, startY, card, active: false };
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      if (!touchReorder) return;
      if (touchReorder.timer && Math.abs(e.touches[0].clientY - touchReorder.startY) > 12) {
        clearTimeout(touchReorder.timer);
        touchReorder = null;
        return;
      }
      if (touchReorder.startIdx === undefined) return;
      e.preventDefault();
      const target = document.elementFromPoint(e.touches[0].clientX, e.touches[0].clientY);
      const overCard = target && target.closest(".action-card");
      if (overCard) {
        const overIdx = Number(overCard.dataset.idx);
        if (!Number.isNaN(overIdx) && overIdx !== touchReorder.currentIdx) {
          const sc = getActiveShortcut();
          if (sc) {
            const [moved] = sc.actions.splice(touchReorder.currentIdx, 1);
            sc.actions.splice(overIdx, 0, moved);
            touchReorder.currentIdx = overIdx;
            saveShortcuts();
            renderActionList();
          }
        }
      }
    }, { passive: false });
    const endTouchReorder = () => {
      if (!touchReorder) return;
      if (touchReorder.timer) clearTimeout(touchReorder.timer);
      if (touchReorder.card) touchReorder.card.classList.remove("dragging");
      touchReorder = null;
    };
    document.addEventListener("touchend", endTouchReorder, { passive: true });
    document.addEventListener("touchcancel", endTouchReorder, { passive: true });

    // Android hardware back button via @capacitor/app
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
      window.Capacitor.Plugins.App.addListener("backButton", () => {
        if (!$("modal-runtime").classList.contains("hidden")) {
          const cancelBtn = $("runtime-modal-cancel");
          const okBtn = $("runtime-modal-ok");
          if (!cancelBtn.classList.contains("hidden")) cancelBtn.click();
          else okBtn.click();
          return;
        }
        if (!$("modal-badge").classList.contains("hidden")) {
          $("modal-badge").classList.add("hidden");
          return;
        }
        if ($("action-library").classList.contains("open")) {
          closeActionSheet();
          return;
        }
        if (activeShortcutId) {
          if (activeAbort) activeAbort.abort();
          showLibraryView(currentNav === "gallery" || currentNav === "settings" ? "all" : currentNav);
          return;
        }
        window.Capacitor.Plugins.App.exitApp();
      });
    }

    hydrateStaticIcons();

    const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
    applyTheme(savedTheme);
    updateCounts();

    document.querySelectorAll(".nav-item, .bottom-nav-item, .filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => showLibraryView(btn.dataset.view));
    });

    const toggleTheme = () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
    };
    $("btn-theme").addEventListener("click", toggleTheme);
    $("btn-settings-theme").addEventListener("click", toggleTheme);

    $("library-search").addEventListener("input", renderLibrary);
    $("action-search").addEventListener("input", renderActionPalette);

    $("btn-new-shortcut").addEventListener("click", createNewShortcut);
    $("btn-empty-new").addEventListener("click", createNewShortcut);
    $("btn-fab-new").addEventListener("click", createNewShortcut);
    $("btn-back").addEventListener("click", () => {
      if (activeAbort) activeAbort.abort();
      showLibraryView(currentNav === "gallery" || currentNav === "settings" ? "all" : currentNav);
    });

    $("editor-title").addEventListener("input", (e) => {
      const sc = getActiveShortcut();
      if (!sc) return;
      sc.name = e.target.value || "Untitled Shortcut";
      saveShortcuts();
    });

    $("btn-toggle-fav").addEventListener("click", () => {
      const sc = getActiveShortcut();
      if (!sc) return;
      sc.favorite = !sc.favorite;
      saveShortcuts();
      syncEditorHeader(sc);
    });

    $("btn-customize-badge").addEventListener("click", openBadgeModal);
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => $(btn.dataset.close).classList.add("hidden"));
    });

    $("btn-run").addEventListener("click", executeActiveShortcut);
    $("btn-stop").addEventListener("click", () => { if (activeAbort) activeAbort.abort(); });
    $("btn-clear-run").addEventListener("click", () => {
      stepOutputs = {};
      clearRunnerUI();
      renderActionList();
    });

    $("btn-focus-actions").addEventListener("click", () => {
      if (window.innerWidth < 720) openActionSheet();
      else $("action-search").focus();
    });

    $("btn-open-sheet").addEventListener("click", openActionSheet);
    $("btn-close-sheet").addEventListener("click", closeActionSheet);
    $("sheet-close-area").addEventListener("click", closeActionSheet);
    $("sheet-backdrop").addEventListener("click", closeActionSheet);

    $("btn-toggle-runner").addEventListener("click", () => {
      const panel = $("runner-panel");
      const expanded = panel.classList.toggle("expanded");
      $("btn-toggle-runner").innerHTML = svg(expanded ? "down" : "up", 18);
    });

    // Drop on empty canvas
    $("editor-canvas").addEventListener("dragover", (e) => e.preventDefault());
    $("editor-canvas").addEventListener("drop", (e) => {
      if (e.target.closest(".action-card")) return;
      const newType = e.dataTransfer.getData("text/action-type");
      if (newType) addAction(newType);
    });

    // Runner tabs
    document.querySelectorAll(".runner-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".runner-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.tab;
        ["output", "vars", "trace"].forEach((id) => {
          $("runner-tab-" + id).classList.toggle("hidden", id !== target);
        });
      });
    });

    // Import / Export
    const triggerImport = () => $("file-import").click();
    const triggerExportAll = () => {
      downloadJson("shortcuts-library.shortcut.json", shortcuts);
      toast("Exported all shortcuts");
    };
    $("btn-import").addEventListener("click", triggerImport);
    $("btn-settings-import").addEventListener("click", triggerImport);
    $("btn-export-all").addEventListener("click", triggerExportAll);
    $("btn-settings-export").addEventListener("click", triggerExportAll);
    $("file-import").addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) importJsonFile(e.target.files[0]);
      e.target.value = "";
    });
    $("btn-export-one").addEventListener("click", () => {
      const sc = getActiveShortcut();
      if (!sc) return;
      const slug = sc.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "shortcut";
      downloadJson(`${slug}.shortcut.json`, sc);
      toast(`Exported "${sc.name}"`);
    });

    showLibraryView("all");
  }

  init();
})();

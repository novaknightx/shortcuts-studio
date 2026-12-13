(function () {
  "use strict";

  const { makeStep, runShortcut, ACTION_MAP } = window.ShortcutsEngine;
  const resultsEl = document.getElementById("test-results");
  const summaryEl = document.getElementById("test-summary");
  let passed = 0;
  let failed = 0;

  function record(name, ok, detail) {
    if (ok) passed++;
    else failed++;
    const row = document.createElement("div");
    row.className = "test-row";

    const badge = document.createElement("span");
    badge.className = "test-badge " + (ok ? "pass" : "fail");
    badge.textContent = ok ? "PASS" : "FAIL";

    const title = document.createElement("span");
    title.className = "test-name";
    title.textContent = name;

    const info = document.createElement("span");
    info.className = "test-detail";
    info.textContent = detail || "";

    row.appendChild(badge);
    row.appendChild(title);
    row.appendChild(info);
    resultsEl.appendChild(row);
  }

  async function expectThrows(fn) {
    try {
      await fn();
      return null;
    } catch (err) {
      return err;
    }
  }

  async function runAll() {
    // 1. Stop does not call onStepError or push ERROR to trace
    {
      const ac = new AbortController();
      let stepErrorCalled = false;
      let traceRef = [];
      setTimeout(() => ac.abort(), 30);
      const err = await expectThrows(() =>
        runShortcut(
          {
            actions: [
              makeStep("repeat", { count: "5" }),
              makeStep("wait", { seconds: "1" }),
              makeStep("end_repeat"),
            ],
          },
          {
            signal: ac.signal,
            askInput: async () => "",
            showAlert: async () => {},
            onTrace: (t) => { traceRef = t.slice(); },
            onStepError: () => { stepErrorCalled = true; },
          }
        )
      );
      const stopEntries = traceRef.filter((t) => t.name === "Stopped");
      const errorEntries = traceRef.filter((t) => t.name === "ERROR");
      const ok = Boolean(err && err.isShortcutControl && err.kind === "stop" && !stepErrorCalled && errorEntries.length === 0 && stopEntries.length === 1);
      record("Stop sets control signal without ERROR", ok, `kind=${err?.kind}, stepErr=${stepErrorCalled}, errors=${errorEntries.length}, stops=${stopEntries.length}`);
    }

    // 2. Cancelled by user does not call onStepError or push ERROR
    {
      let stepErrorCalled = false;
      let traceRef = [];
      const err = await expectThrows(() =>
        runShortcut(
          { actions: [makeStep("ask_input", { prompt: "Name?" })] },
          {
            askInput: async () => null,
            showAlert: async () => {},
            onTrace: (t) => { traceRef = t.slice(); },
            onStepError: () => { stepErrorCalled = true; },
          }
        )
      );
      const errorEntries = traceRef.filter((t) => t.name === "ERROR");
      const ok = Boolean(err && err.isShortcutControl && err.kind === "cancel" && !stepErrorCalled && errorEntries.length === 0);
      record("Cancel ask_input without ERROR", ok, `kind=${err?.kind}, stepErr=${stepErrorCalled}, errors=${errorEntries.length}`);
    }

    // 3. Calculate rejects invalid numbers
    {
      const e1 = await expectThrows(() =>
        runShortcut({ actions: [makeStep("calculate", { a: "abc", op: "add", b: "2" })] }, { askInput: async () => "", showAlert: async () => {} })
      );
      const e2 = await expectThrows(() =>
        runShortcut({ actions: [makeStep("calculate", { a: "10", op: "mul", b: "xyz" })] }, { askInput: async () => "", showAlert: async () => {} })
      );
      const e3 = await expectThrows(() =>
        runShortcut({ actions: [makeStep("calculate", { a: "", op: "add", b: "5" })] }, { askInput: async () => "", showAlert: async () => {} })
      );
      const ok = Boolean(e1 && /not a valid number/i.test(e1.message) && e2 && /not a valid number/i.test(e2.message) && e3 && /empty/i.test(e3.message));
      record("Calculate throws clear error on invalid inputs", ok, `${e1?.message || "no err"} | ${e3?.message || "no err"}`);
    }

    // 4. Calculate valid numbers & round default decimals
    {
      const r1 = await runShortcut({ actions: [makeStep("calculate", { a: "12", op: "add", b: "30" })] }, { askInput: async () => "", showAlert: async () => {} });
      const r2 = await runShortcut({ actions: [makeStep("calculate", { a: "3.7", op: "round", b: "" })] }, { askInput: async () => "", showAlert: async () => {} });
      const ok = r1.last === "42" && r2.last === "4";
      record("Calculate valid arithmetic and round", ok, `add=${r1.last}, round=${r2.last}`);
    }

    // 5. Split Text (comma and custom)
    {
      const r1 = await runShortcut(
        {
          actions: [
            makeStep("text", { value: "red, green, blue" }),
            makeStep("split_text", { input: "{{_last}}", delimiter: "comma" }),
          ],
        },
        { askInput: async () => "", showAlert: async () => {} }
      );
      const r2 = await runShortcut(
        {
          actions: [
            makeStep("text", { value: "a|b|c" }),
            makeStep("split_text", { input: "{{_last}}", delimiter: "custom", custom: "|" }),
          ],
        },
        { askInput: async () => "", showAlert: async () => {} }
      );
      const ok = r1.last === "red\ngreen\nblue" && r2.last === "a\nb\nc";
      record("Split Text (comma & custom separator)", ok, `comma=${JSON.stringify(r1.last)}`);
    }

    // 6. Get Item from List (1-based & range errors)
    {
      const r1 = await runShortcut(
        {
          actions: [
            makeStep("list", { items: "First\nSecond\nThird" }),
            makeStep("get_item", { input: "{{_last}}", index: "2" }),
          ],
        },
        { askInput: async () => "", showAlert: async () => {} }
      );
      const eOut = await expectThrows(() =>
        runShortcut(
          {
            actions: [
              makeStep("list", { items: "First\nSecond" }),
              makeStep("get_item", { input: "{{_last}}", index: "5" }),
            ],
          },
          { askInput: async () => "", showAlert: async () => {} }
        )
      );
      const eZero = await expectThrows(() =>
        runShortcut(
          {
            actions: [
              makeStep("list", { items: "First\nSecond" }),
              makeStep("get_item", { input: "{{_last}}", index: "0" }),
            ],
          },
          { askInput: async () => "", showAlert: async () => {} }
        )
      );
      const ok = r1.last === "Second" && Boolean(eOut && /out of range/i.test(eOut.message)) && Boolean(eZero && /out of range/i.test(eZero.message));
      record("Get Item from List (1-based & range errors)", ok, `item2=${r1.last}, err5=${eOut?.message}`);
    }

    // 7. Repeat with Each exposes _item and _index
    {
      const collected = [];
      await runShortcut(
        {
          actions: [
            makeStep("list", { items: "Alpha\nBeta\nGamma" }),
            makeStep("repeat_each", { input: "{{_last}}" }),
            makeStep("show_result", { text: "{{_index}}:{{_item}}", popup: "no" }),
            makeStep("end_repeat"),
          ],
        },
        {
          askInput: async () => "",
          showAlert: async () => {},
          onOutput: (msg) => collected.push(msg),
        }
      );
      const ok = collected.join(",") === "1:Alpha,2:Beta,3:Gamma";
      record("Repeat with Each ({{_item}} & {{_index}})", ok, collected.join(", "));
    }

    // 8. Stop and Output halts execution early without ERROR
    {
      let stepErrorCalled = false;
      const res = await runShortcut(
        {
          actions: [
            makeStep("text", { value: "Early result" }),
            makeStep("stop_output", { value: "{{_last}}" }),
            makeStep("text", { value: "Should NOT run" }),
          ],
        },
        {
          askInput: async () => "",
          showAlert: async () => {},
          onStepError: () => { stepErrorCalled = true; },
        }
      );
      const ok = res.last === "Early result" && !stepErrorCalled && res.outputs.length === 1;
      record("Stop and Output stops cleanly with value", ok, `last=${JSON.stringify(res.last)}, stepErr=${stepErrorCalled}`);
    }

    // 9. New actions registered in ACTION_MAP
    {
      const required = ["repeat_each", "split_text", "get_item", "stop_output"];
      const missing = required.filter((t) => !ACTION_MAP[t]);
      record("All 4 new actions registered in ACTION_MAP", missing.length === 0, missing.length ? "Missing: " + missing.join(", ") : "All present");
    }

    // 10. Static file checks (index.html, styles.css, sw.js, actions.js)
    try {
      const [html, css, sw, acts] = await Promise.all([
        fetch("./index.html").then((r) => r.text()),
        fetch("./styles.css").then((r) => r.text()),
        fetch("./sw.js").then((r) => r.text()),
        fetch("./actions.js").then((r) => r.text()),
      ]);
      const darkDefault = /<html[^>]+data-theme="dark"/i.test(html);
      const cleanTitle = /<title>Shortcuts Studio<\/title>/.test(html);
      const noBranding = !/OnePlus/i.test(html) && !/OnePlus/i.test(css) && !/OXYGEN/i.test(html) && !/Apple Shortcuts automation/i.test(acts);
      const noBlue = !/0,\s*122,\s*255/.test(css);
      const swV7 = /shortcuts-studio-v7/.test(sw);
      const swWorker = /match-worker\.js/.test(sw);

      record("index.html defaults to data-theme='dark'", darkDefault, darkDefault ? "dark" : "not dark");
      record("Page title is 'Shortcuts Studio'", cleanTitle, cleanTitle ? "OK" : "mismatch");
      record("No OnePlus / OXYGEN / Apple Shortcuts default text", noBranding, noBranding ? "clean" : "found forbidden branding");
      record("styles.css has no rgba(0, 122, 255)", noBlue, noBlue ? "clean" : "still present");
      record("sw.js cache bumped to shortcuts-studio-v7", swV7, swV7 ? "v7" : "wrong version");
      record("match-worker.js listed in sw.js ASSETS", swWorker, swWorker ? "present" : "missing");
    } catch (err) {
      record("Static file fetch checks", false, err.message);
    }

    // 11. No step subtitle contains "=" or "{{"
    try {
      const iframe = document.createElement("iframe");
      iframe.src = "./index.html";
      iframe.style.display = "none";
      document.body.appendChild(iframe);
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Iframe load timed out")), 4000);
        iframe.onload = () => { clearTimeout(timer); resolve(); };
      });
      const describe = iframe.contentWindow.describeStep;
      const { DEFAULT_SHORTCUTS, GALLERY_TEMPLATES } = window.ShortcutsEngine;
      const allSteps = [];
      Object.keys(ACTION_MAP).forEach((type) => allSteps.push(makeStep(type)));
      DEFAULT_SHORTCUTS.forEach((sc) => sc.actions.forEach((a) => allSteps.push(a)));
      GALLERY_TEMPLATES.forEach((tpl) => tpl.actions.forEach((a) => allSteps.push(a)));

      const bad = [];
      allSteps.forEach((step) => {
        const sub = describe(step);
        if (sub.includes("=") || sub.includes("{{")) {
          bad.push(`${step.type}: "${sub}"`);
        }
      });
      iframe.remove();
      record("No step subtitle contains '=' or '{{'", bad.length === 0, bad.length ? bad.join(" | ") : `${allSteps.length} steps checked`);
    } catch (err) {
      record("No step subtitle contains '=' or '{{'", false, err.message);
    }

    // --- PHASE 2 CHECKS ---
    const noopHooks = { askInput: async () => "", showAlert: async () => {} };

    // P2.1 Match Text
    {
      const r1 = await runShortcut({ actions: [makeStep("match_text", { input: "Order 4281 ready", pattern: "\\d+", group: "0" })] }, noopHooks);
      const r2 = await runShortcut({ actions: [makeStep("match_text", { input: "User: Alice", pattern: "User: (\\w+)", group: "1" })] }, noopHooks);
      const eBad = await expectThrows(() => runShortcut({ actions: [makeStep("match_text", { input: "abc", pattern: "[unclosed", group: "0" })] }, noopHooks));
      const eLong = await expectThrows(() => runShortcut({ actions: [makeStep("match_text", { input: "a".repeat(20001), pattern: "a", group: "0" })] }, noopHooks));
      const ok = r1.last === "4281" && r2.last === "Alice" && Boolean(eBad && /Invalid pattern/i.test(eBad.message)) && Boolean(eLong && /too long/i.test(eLong.message));
      record("Match Text (match, group, invalid regex, max len)", ok, `m=${r1.last}, g=${r2.last}`);
    }

    // P2.2 Adjust Date
    {
      const r1 = await runShortcut({ actions: [makeStep("adjust_date", { date: "2026-01-01T00:00:00.000Z", amount: "3", unit: "days" })] }, noopHooks);
      const eBad = await expectThrows(() => runShortcut({ actions: [makeStep("adjust_date", { date: "not-a-date", amount: "1", unit: "days" })] }, noopHooks));
      const ok = r1.last === "2026-01-04T00:00:00.000Z" && Boolean(eBad && /cannot be read/i.test(eBad.message));
      record("Adjust Date (add days & unreadable date)", ok, r1.last);
    }

    // P2.3 Format Date (4 styles)
    {
      const base = "2026-05-10T14:30:00.000Z";
      const s = await runShortcut({ actions: [makeStep("format_date", { date: base, style: "short" })] }, noopHooks);
      const l = await runShortcut({ actions: [makeStep("format_date", { date: base, style: "long" })] }, noopHooks);
      const i = await runShortcut({ actions: [makeStep("format_date", { date: base, style: "iso" })] }, noopHooks);
      const t = await runShortcut({ actions: [makeStep("format_date", { date: base, style: "time" })] }, noopHooks);
      const ok = Boolean(s.last && l.last && i.last === base && t.last);
      record("Format Date (short, long, iso, time)", ok, `short=${s.last}, time=${t.last}`);
    }

    // P2.4 Date Difference
    {
      const r1 = await runShortcut({ actions: [makeStep("date_diff", { start: "2026-01-01T00:00:00.000Z", end: "2026-01-05T12:00:00.000Z", unit: "days" })] }, noopHooks);
      const eBad = await expectThrows(() => runShortcut({ actions: [makeStep("date_diff", { start: "nope", end: "2026-01-05T00:00:00.000Z", unit: "days" })] }, noopHooks));
      const ok = r1.last === "4" && Boolean(eBad && /cannot be read/i.test(eBad.message));
      record("Date Difference (whole days & unreadable date)", ok, `days=${r1.last}`);
    }

    // P2.5 Dictionary
    {
      const r1 = await runShortcut({ actions: [
        makeStep("dict_set", { key: "city", value: "Bengaluru" }),
        makeStep("dict_get", { key: "city" }),
      ] }, noopHooks);
      const rMiss = await runShortcut({ actions: [makeStep("dict_get", { key: "missing" })] }, noopHooks);
      const eForbid = await expectThrows(() => runShortcut({ actions: [makeStep("dict_set", { key: "__proto__", value: "x" })] }, noopHooks));
      const ok = r1.last === "Bengaluru" && rMiss.last === "" && Boolean(eForbid);
      record("Dictionary (save, get, missing, forbidden key)", ok, `city=${r1.last}, miss=${JSON.stringify(rMiss.last)}`);
    }

    // P2.6 Get Value from JSON
    {
      const r1 = await runShortcut({ actions: [makeStep("json_get", { input: '{"data":{"city":"Pune"},"items":[{"name":"Tea"}]}', path: "items.0.name" })] }, noopHooks);
      const eMiss = await expectThrows(() => runShortcut({ actions: [makeStep("json_get", { input: '{"a":1}', path: "a.b" })] }, noopHooks));
      const eBad = await expectThrows(() => runShortcut({ actions: [makeStep("json_get", { input: '{bad', path: "a" })] }, noopHooks));
      const ok = r1.last === "Tea" && Boolean(eMiss && /not found/i.test(eMiss.message)) && Boolean(eBad && /Invalid JSON/i.test(eBad.message));
      record("Get Value from JSON (valid, missing, invalid)", ok, `val=${r1.last}`);
    }

    // P2.7 Get Contents of URL (old defaults + Authorization blocked)
    {
      const rDef = await runShortcut({ actions: [makeStep("fetch_url", { url: "https://jsonplaceholder.typicode.com/todos/1" })] }, noopHooks);
      const eAuth = await expectThrows(() => runShortcut({ actions: [makeStep("fetch_url", { url: "https://jsonplaceholder.typicode.com/todos/1", method: "GET", headers: "Authorization: Bearer secret" })] }, noopHooks));
      const ok = rDef.last.includes("delectus aut autem") && Boolean(eAuth && /Authorization header is blocked/i.test(eAuth.message));
      record("Get Contents of URL (defaults & Auth blocked)", ok, eAuth ? "auth blocked" : "auth allowed");
    }

    // P2.8 Get Headers of URL
    {
      const rHdr = await runShortcut({ actions: [makeStep("fetch_headers", { url: "https://jsonplaceholder.typicode.com/todos/1" })] }, noopHooks);
      const ok = rHdr.last.includes(":") && /content-type/i.test(rHdr.last);
      record("Get Headers of URL returns header lines", ok, rHdr.last.split("\n")[0] || "empty");
    }

    // P2.9 Adjust Variable
    {
      const r1 = await runShortcut({ actions: [
        makeStep("set_var", { name: "count", value: "5" }),
        makeStep("adjust_var", { name: "count", op: "add", amount: "3" }),
        makeStep("adjust_var", { name: "count", op: "subtract", amount: "2" }),
      ] }, noopHooks);
      const eNan = await expectThrows(() => runShortcut({ actions: [
        makeStep("set_var", { name: "count", value: "hello" }),
        makeStep("adjust_var", { name: "count", op: "add", amount: "1" }),
      ] }, noopHooks));
      const ok = r1.last === "6" && r1.vars.count === "6" && Boolean(eNan && /not a valid number/i.test(eNan.message));
      record("Adjust Variable (add/subtract & non-number error)", ok, `count=${r1.last}`);
    }

    // P2.10 Ask for Input with type (invalid number rejected)
    {
      const eNum = await expectThrows(() => runShortcut({ actions: [makeStep("ask_input", { prompt: "Age?", inputType: "number" })] }, { askInput: async () => "abc", showAlert: async () => {} }));
      const rNum = await runShortcut({ actions: [makeStep("ask_input", { prompt: "Age?", inputType: "number" })] }, { askInput: async () => "24", showAlert: async () => {} });
      const ok = Boolean(eNum && /not a valid number/i.test(eNum.message)) && rNum.last === "24";
      record("Ask for Input with type (invalid number rejected)", ok, `valid=${rNum.last}`);
    }

    // P2.11 Filter List (4 conditions)
    {
      const items = "Apple\nApricot\nBanana\n\nBerry";
      const fc = await runShortcut({ actions: [makeStep("filter_list", { input: items, condition: "contains", value: "ap" })] }, noopHooks);
      const fs = await runShortcut({ actions: [makeStep("filter_list", { input: items, condition: "starts_with", value: "ba" })] }, noopHooks);
      const fe = await runShortcut({ actions: [makeStep("filter_list", { input: items, condition: "equals", value: "berry" })] }, noopHooks);
      const fn = await runShortcut({ actions: [makeStep("filter_list", { input: items, condition: "not_empty", value: "" })] }, noopHooks);
      const ok = fc.last === "Apple\nApricot" && fs.last === "Banana" && fe.last === "Berry" && fn.last === "Apple\nApricot\nBanana\nBerry";
      record("Filter List (contains, starts_with, equals, not_empty)", ok, fc.last.replace(/\n/g, ", "));
    }

    // P2.12 Sort List (4 orders)
    {
      const az = await runShortcut({ actions: [makeStep("sort_list", { input: "Pear\nApple\nMango", order: "az" })] }, noopHooks);
      const za = await runShortcut({ actions: [makeStep("sort_list", { input: "Pear\nApple\nMango", order: "za" })] }, noopHooks);
      const na = await runShortcut({ actions: [makeStep("sort_list", { input: "10\n2\n30", order: "num_asc" })] }, noopHooks);
      const nd = await runShortcut({ actions: [makeStep("sort_list", { input: "10\n2\n30", order: "num_desc" })] }, noopHooks);
      const ok = az.last === "Apple\nMango\nPear" && za.last === "Pear\nMango\nApple" && na.last === "2\n10\n30" && nd.last === "30\n10\n2";
      record("Sort List (A-Z, Z-A, low-high, high-low)", ok, na.last.replace(/\n/g, ", "));
    }

    // P2.13 Base64 & URL Decode
    {
      const enc = await runShortcut({ actions: [makeStep("base64_encode", { text: "Hello!" })] }, noopHooks);
      const dec = await runShortcut({ actions: [makeStep("base64_decode", { text: enc.last })] }, noopHooks);
      const eB64 = await expectThrows(() => runShortcut({ actions: [makeStep("base64_decode", { text: "!!!notbase64!!!" })] }, noopHooks));
      const uDec = await runShortcut({ actions: [makeStep("url_decode", { text: "hello%20world%21" })] }, noopHooks);
      const eUrl = await expectThrows(() => runShortcut({ actions: [makeStep("url_decode", { text: "%E0%A4%A" })] }, noopHooks));
      const ok = dec.last === "Hello!" && Boolean(eB64 && /Invalid Base64/i.test(eB64.message)) && uDec.last === "hello world!" && Boolean(eUrl && /Invalid URL-encoded/i.test(eUrl.message));
      record("Base64 & URL Decode (valid & invalid)", ok, `b64=${dec.last}, url=${uDec.last}`);
    }

    // --- PHASE 3A CHECKS ---

    // P3A.1 Match Text worker timeout on catastrophic backtracking regex
    {
      const eSlow = await expectThrows(() =>
        runShortcut(
          { actions: [makeStep("match_text", { input: "a".repeat(30) + "!", pattern: "(a+)+$", group: "0" })] },
          noopHooks
        )
      );
      const ok = Boolean(eSlow && /took too long/i.test(eSlow.message));
      record("Match Text worker timeout on slow regex", ok, eSlow ? eSlow.message : "did not time out");
    }

    // P3A.2 Choose from Menu (pick value & cancel stops run)
    {
      const rPick = await runShortcut(
        { actions: [makeStep("choose_menu", { prompt: "Pick", options: "First | one\nSecond | two\nThird | three" })] },
        { askInput: async () => "", showAlert: async () => {}, chooseOption: async (_, opts) => opts[1].value }
      );
      const eCancel = await expectThrows(() =>
        runShortcut(
          { actions: [makeStep("choose_menu", { prompt: "Pick", options: "A\nB" })] },
          { askInput: async () => "", showAlert: async () => {}, chooseOption: async () => null }
        )
      );
      const ok = rPick.last === "two" && Boolean(eCancel && eCancel.isShortcutControl && eCancel.kind === "cancel");
      record("Choose from Menu (value & cancel stops run)", ok, `pick=${rPick.last}, cancel=${eCancel?.kind}`);
    }

    // P3A.3 Choose from List
    {
      const rList = await runShortcut(
        { actions: [
          makeStep("list", { items: "Red\nGreen\nBlue" }),
          makeStep("choose_list", { prompt: "Color?", input: "{{_last}}" }),
        ] },
        { askInput: async () => "", showAlert: async () => {}, chooseOption: async (_, opts) => opts[2].value }
      );
      record("Choose from List picks item", rList.last === "Blue", `picked=${rList.last}`);
    }

    // P3A.4 Show Alert (modal receives title & message, no Result output added)
    {
      let seenTitle = "";
      let seenMsg = "";
      const rAlert = await runShortcut(
        { name: "Demo", actions: [makeStep("show_alert", { title: "Heads Up", message: "All done" })] },
        {
          askInput: async () => "",
          showAlert: async (msg, title) => { seenMsg = msg; seenTitle = title; },
        }
      );
      const ok = seenTitle === "Heads Up" && seenMsg === "All done" && rAlert.outputs.length === 0;
      record("Show Alert modal & no Result output", ok, `title=${seenTitle}, outputs=${rAlert.outputs.length}`);
    }

    // P3A.5 Extract URLs (unique, deduplicated, empty when none)
    {
      const rUrls = await runShortcut(
        { actions: [makeStep("extract_urls", { text: "Visit https://example.com and http://test.org/a plus https://example.com." })] },
        noopHooks
      );
      const rNone = await runShortcut(
        { actions: [makeStep("extract_urls", { text: "No links here at all." })] },
        noopHooks
      );
      const ok = rUrls.last === "https://example.com\nhttp://test.org/a" && rNone.last === "";
      record("Extract URLs (2 unique, dedupe, none)", ok, rUrls.last.replace(/\n/g, ", "));
    }

    // P3A.6 Run Another Shortcut (returns result, missing name, nesting limit 5)
    {
      const sub = {
        id: "sub_1",
        name: "Helper",
        actions: [
          makeStep("set_var", { name: "incoming", value: "{{_last}}" }),
          makeStep("set_var", { name: "x", value: "inner" }),
          makeStep("transform_text", { input: "{{incoming}}", mode: "uppercase" }),
        ],
      };
      const loopSc = {
        id: "loop_1",
        name: "SelfLoop",
        actions: [makeStep("run_shortcut", { name: "SelfLoop" })],
      };
      const lookup = (n) => {
        const lower = n.toLowerCase();
        if (lower === "helper") return sub;
        if (lower === "selfloop") return loopSc;
        return null;
      };
      const rNested = await runShortcut(
        { actions: [
          makeStep("set_var", { name: "x", value: "outer" }),
          makeStep("run_shortcut", { name: "helper", input: "hello" }),
        ] },
        { askInput: async () => "", showAlert: async () => {}, findShortcut: lookup }
      );
      const eMiss = await expectThrows(() =>
        runShortcut({ actions: [makeStep("run_shortcut", { name: "Ghost" })] }, { askInput: async () => "", showAlert: async () => {}, findShortcut: lookup })
      );
      const eDeep = await expectThrows(() =>
        runShortcut({ actions: [makeStep("run_shortcut", { name: "SelfLoop" })] }, { askInput: async () => "", showAlert: async () => {}, findShortcut: lookup })
      );
      const ok =
        rNested.last === "HELLO" &&
        rNested.vars.x === "outer" &&
        Boolean(eMiss && /No shortcut named Ghost was found\./.test(eMiss.message)) &&
        Boolean(eDeep && /nesting is too deep/i.test(eDeep.message));
      record("Run Another Shortcut (result, isolated, missing, limit 5)", ok, `res=${rNested.last}, outerX=${rNested.vars.x}`);
    }

    summaryEl.textContent = `${passed} passed · ${failed} failed`;
    summaryEl.className = "test-summary " + (failed === 0 ? "pass" : "fail");
  }

  runAll();
})();

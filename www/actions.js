/* Action Registry, Templates, and Async Execution Engine */
(function (global) {
  "use strict";

  const GRADIENTS = [
    { id: "indigo", css: "linear-gradient(135deg, #5e5ce6, #bf5af2)" },
    { id: "blue", css: "linear-gradient(135deg, #007aff, #5ac8fa)" },
    { id: "teal", css: "linear-gradient(135deg, #30b0c7, #34c759)" },
    { id: "green", css: "linear-gradient(135deg, #34c759, #248a3d)" },
    { id: "orange", css: "linear-gradient(135deg, #ff9500, #ff5e3a)" },
    { id: "red", css: "linear-gradient(135deg, #ff3b30, #ff2d55)" },
    { id: "pink", css: "linear-gradient(135deg, #ff375f, #bf5af2)" },
    { id: "graphite", css: "linear-gradient(135deg, #48484a, #2c2c2e)" },
    { id: "gold", css: "linear-gradient(135deg, #ffcc00, #ff9500)" },
  ];

  const ICONS = [
    "⚡", "✨", "🚀", "🧠", "📋", "🔍", "🌐", "🔐",
    "🕒", "⏱", "📝", "🎯", "💬", "📊", "🔔", "🛠",
    "📅", "🎲", "🧮", "💡", "🎧", "📷", "📁", "🌟",
  ];

  const ACTION_CATEGORIES = [
    {
      name: "Input & Text",
      items: [
        {
          type: "text",
          name: "Text",
          icon: "📝",
          color: "#ff9500",
          desc: "Define a static or templated text block",
          defaults: { value: "Hello, world!" },
          params: [{ key: "value", label: "Text", type: "textarea", placeholder: "Enter text or {{variable}}..." }],
        },
        {
          type: "ask_input",
          name: "Ask for Input",
          icon: "💬",
          color: "#007aff",
          desc: "Prompt the user for a value at runtime",
          defaults: { prompt: "Enter a value:", defaultValue: "", inputType: "text" },
          params: [
            { key: "prompt", label: "Prompt", type: "text", placeholder: "Question to ask..." },
            { key: "defaultValue", label: "Default", type: "text", placeholder: "Optional default" },
            {
              key: "inputType",
              label: "Type",
              type: "select",
              options: [
                { value: "text", label: "Text" },
                { value: "number", label: "Number" },
                { value: "date", label: "Date" },
                { value: "time", label: "Time" },
              ],
            },
          ],
        },
        {
          type: "transform_text",
          name: "Transform Text",
          icon: "Aa",
          color: "#ff9500",
          desc: "Change case, trim, reverse, or count words",
          defaults: { input: "{{_last}}", mode: "uppercase" },
          params: [
            { key: "input", label: "Input", type: "text", placeholder: "{{_last}}" },
            {
              key: "mode",
              label: "Operation",
              type: "select",
              options: [
                { value: "uppercase", label: "UPPERCASE" },
                { value: "lowercase", label: "lowercase" },
                { value: "title", label: "Title Case" },
                { value: "trim", label: "Trim Whitespace" },
                { value: "reverse", label: "Reverse" },
                { value: "length", label: "Character Count" },
                { value: "word_count", label: "Word Count" },
              ],
            },
          ],
        },
        {
          type: "replace_text",
          name: "Replace Text",
          icon: "⇄",
          color: "#ff9500",
          desc: "Find and replace text inside a string",
          defaults: { input: "{{_last}}", find: "", replace: "" },
          params: [
            { key: "input", label: "In Text", type: "text", placeholder: "{{_last}}" },
            { key: "find", label: "Find", type: "text", placeholder: "Substring to find" },
            { key: "replace", label: "Replace With", type: "text", placeholder: "Replacement" },
          ],
        },
        {
          type: "gen_password",
          name: "Generate Password",
          icon: "🔐",
          color: "#5856d6",
          desc: "Create a cryptographically random password",
          defaults: { length: "16", symbols: "yes" },
          params: [
            { key: "length", label: "Length", type: "number", placeholder: "16" },
            {
              key: "symbols",
              label: "Include Symbols",
              type: "select",
              options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No (Letters & Numbers)" },
              ],
            },
          ],
        },
        {
          type: "split_text",
          name: "Split Text",
          icon: "✂",
          color: "#ff9500",
          desc: "Split text into a list of items",
          defaults: { input: "{{_last}}", delimiter: "comma", custom: "" },
          params: [
            { key: "input", label: "Text", type: "text", placeholder: "Previous result" },
            {
              key: "delimiter",
              label: "Separator",
              type: "select",
              options: [
                { value: "comma", label: "Comma (,)" },
                { value: "newline", label: "New Line" },
                { value: "space", label: "Space" },
                { value: "tab", label: "Tab" },
                { value: "custom", label: "Custom" },
              ],
            },
            { key: "custom", label: "Custom Separator", type: "text", placeholder: "e.g. ; or |" },
          ],
        },
        {
          type: "match_text",
          name: "Match Text",
          icon: "⌕",
          color: "#ff9500",
          desc: "Find the first text match using a pattern",
          defaults: { input: "{{_last}}", pattern: "", group: "0" },
          params: [
            { key: "input", label: "Text", type: "textarea", placeholder: "Previous result" },
            { key: "pattern", label: "Pattern", type: "text", placeholder: "Regular expression" },
            { key: "group", label: "Capture Group", type: "number", placeholder: "0" },
          ],
        },
        {
          type: "base64_encode",
          name: "Base64 Encode",
          icon: "B64",
          color: "#5856d6",
          desc: "Encode text as Base64",
          defaults: { text: "{{_last}}" },
          params: [{ key: "text", label: "Text", type: "textarea", placeholder: "Previous result" }],
        },
        {
          type: "base64_decode",
          name: "Base64 Decode",
          icon: "TXT",
          color: "#5856d6",
          desc: "Decode Base64 text back to readable text",
          defaults: { text: "{{_last}}" },
          params: [{ key: "text", label: "Base64 Text", type: "textarea", placeholder: "Previous result" }],
        },
      ],
    },
    {
      name: "Variables & Logic",
      items: [
        {
          type: "set_var",
          name: "Set Variable",
          icon: "🏷",
          color: "#5856d6",
          desc: "Save a value with a friendly name",
          defaults: { name: "myVar", value: "{{_last}}" },
          params: [
            { key: "name", label: "Name", type: "text", placeholder: "e.g. username" },
            { key: "value", label: "Value", type: "text", placeholder: "Previous result" },
          ],
        },
        {
          type: "get_var",
          name: "Get Variable",
          icon: "📌",
          color: "#5856d6",
          desc: "Reuse a saved value",
          defaults: { name: "myVar" },
          params: [{ key: "name", label: "Name", type: "text", placeholder: "e.g. username" }],
        },
        {
          type: "adjust_var",
          name: "Adjust Variable",
          icon: "±",
          color: "#5856d6",
          desc: "Add or subtract a number from a saved variable",
          defaults: { name: "count", op: "add", amount: "1" },
          params: [
            { key: "name", label: "Variable Name", type: "text", placeholder: "count" },
            {
              key: "op",
              label: "Operation",
              type: "select",
              options: [
                { value: "add", label: "Add" },
                { value: "subtract", label: "Subtract" },
              ],
            },
            { key: "amount", label: "Amount", type: "number", placeholder: "1" },
          ],
        },
        {
          type: "dict_set",
          name: "Save to Dictionary",
          icon: "D+",
          color: "#5856d6",
          desc: "Store a value under a key for this run",
          defaults: { key: "city", value: "{{_last}}" },
          params: [
            { key: "key", label: "Key", type: "text", placeholder: "city" },
            { key: "value", label: "Value", type: "text", placeholder: "Previous result" },
          ],
        },
        {
          type: "dict_get",
          name: "Get from Dictionary",
          icon: "D",
          color: "#5856d6",
          desc: "Read a value saved in the dictionary for this run",
          defaults: { key: "city" },
          params: [{ key: "key", label: "Key", type: "text", placeholder: "city" }],
        },
        {
          type: "json_get",
          name: "Get Value from JSON",
          icon: "{}",
          color: "#5856d6",
          desc: "Read a value at a key path from JSON text",
          defaults: { input: "{{_last}}", path: "title" },
          params: [
            { key: "input", label: "JSON Text", type: "textarea", placeholder: "Previous result" },
            { key: "path", label: "Key Path", type: "text", placeholder: "data.city or items.0.name" },
          ],
        },
        {
          type: "if",
          name: "If",
          icon: "🔀",
          color: "#8e8e93",
          desc: "Run actions only when a condition matches",
          defaults: { left: "{{_last}}", op: "contains", right: "" },
          params: [
            { key: "left", label: "If Value", type: "text", placeholder: "Previous result" },
            {
              key: "op",
              label: "Condition",
              type: "select",
              options: [
                { value: "equals", label: "Equals" },
                { value: "not_equals", label: "Does Not Equal" },
                { value: "contains", label: "Contains" },
                { value: "not_contains", label: "Does Not Contain" },
                { value: "starts_with", label: "Starts With" },
                { value: "gt", label: "Is Greater Than" },
                { value: "lt", label: "Is Less Than" },
                { value: "empty", label: "Is Empty" },
                { value: "not_empty", label: "Has Any Value" },
              ],
            },
            { key: "right", label: "Target", type: "text", placeholder: "Comparison value" },
          ],
        },
        {
          type: "else",
          name: "Otherwise",
          icon: "↳",
          color: "#8e8e93",
          desc: "Alternative branch for an If block",
          defaults: {},
          params: [],
        },
        {
          type: "end_if",
          name: "End If",
          icon: "✓",
          color: "#8e8e93",
          desc: "Finish the If / Otherwise section",
          defaults: {},
          params: [],
        },
        {
          type: "repeat",
          name: "Repeat",
          icon: "↻",
          color: "#8e8e93",
          desc: "Repeat the steps inside multiple times",
          defaults: { count: "3" },
          params: [{ key: "count", label: "Times", type: "number", placeholder: "3" }],
        },
        {
          type: "repeat_each",
          name: "Repeat with Each",
          icon: "🔁",
          color: "#8e8e93",
          desc: "Run the steps inside for each item in a list",
          defaults: { input: "{{_last}}" },
          params: [{ key: "input", label: "List", type: "text", placeholder: "Previous result" }],
        },
        {
          type: "end_repeat",
          name: "End Repeat",
          icon: "✓",
          color: "#8e8e93",
          desc: "Finish the Repeat section",
          defaults: {},
          params: [],
        },
        {
          type: "stop_output",
          name: "Stop and Output",
          icon: "⏹",
          color: "#eb0028",
          desc: "Stop the shortcut and return a value",
          defaults: { value: "{{_last}}" },
          params: [{ key: "value", label: "Output", type: "textarea", placeholder: "Previous result" }],
        },
        {
          type: "choose_menu",
          name: "Choose from Menu",
          icon: "☰",
          color: "#8e8e93",
          desc: "Show up to 8 options for the user to pick",
          defaults: { prompt: "Choose an option", options: "Option 1\nOption 2\nOption 3" },
          params: [
            { key: "prompt", label: "Prompt", type: "text", placeholder: "Choose an option" },
            { key: "options", label: "Options", type: "textarea", placeholder: "One per line, or Label | value" },
          ],
        },
        {
          type: "choose_list",
          name: "Choose from List",
          icon: "☰",
          color: "#34c759",
          desc: "Let the user pick one item from a list",
          defaults: { prompt: "Choose an item", input: "{{_last}}" },
          params: [
            { key: "prompt", label: "Prompt", type: "text", placeholder: "Choose an item" },
            { key: "input", label: "List", type: "textarea", placeholder: "Previous result" },
          ],
        },
        {
          type: "run_shortcut",
          name: "Run Another Shortcut",
          icon: "▶",
          color: "#eb0028",
          desc: "Run a saved shortcut by name",
          defaults: { name: "", input: "" },
          params: [
            { key: "name", label: "Shortcut Name", type: "text", placeholder: "Daily Greeting" },
            { key: "input", label: "Input (optional)", type: "text", placeholder: "Optional starting value" },
          ],
        },
        {
          type: "comment",
          name: "Comment",
          icon: "#",
          color: "#636366",
          desc: "Add a note (ignored at runtime)",
          defaults: { note: "Explain what this section does..." },
          params: [{ key: "note", label: "Note", type: "textarea", placeholder: "Note..." }],
        },
      ],
    },
    {
      name: "Numbers & Dates",
      items: [
        {
          type: "calculate",
          name: "Calculate",
          icon: "🧮",
          color: "#af52de",
          desc: "Perform math on two numbers or generate random",
          defaults: { a: "{{_last}}", op: "add", b: "1" },
          params: [
            { key: "a", label: "First Number", type: "text", placeholder: "{{_last}} or 10" },
            {
              key: "op",
              label: "Operation",
              type: "select",
              options: [
                { value: "add", label: "+ Add" },
                { value: "sub", label: "− Subtract" },
                { value: "mul", label: "× Multiply" },
                { value: "div", label: "÷ Divide" },
                { value: "mod", label: "% Modulo" },
                { value: "pow", label: "^ Power" },
                { value: "round", label: "Round A" },
                { value: "random", label: "Random (A..B)" },
              ],
            },
            { key: "b", label: "Second Number", type: "text", placeholder: "e.g. 5" },
          ],
        },
        {
          type: "date_now",
          name: "Current Date",
          icon: "📅",
          color: "#ff3b30",
          desc: "Get the current date or time",
          defaults: { format: "readable" },
          params: [
            {
              key: "format",
              label: "Format",
              type: "select",
              options: [
                { value: "readable", label: "Readable Date & Time" },
                { value: "date", label: "Date Only" },
                { value: "time", label: "Time Only" },
                { value: "iso", label: "ISO 8601" },
                { value: "greeting", label: "Greeting (Morning/Afternoon/Evening)" },
              ],
            },
          ],
        },
        {
          type: "adjust_date",
          name: "Adjust Date",
          icon: "📅",
          color: "#ff3b30",
          desc: "Add or subtract time from a date",
          defaults: { date: "{{_last}}", amount: "1", unit: "days" },
          params: [
            { key: "date", label: "Date", type: "text", placeholder: "Previous result" },
            { key: "amount", label: "Amount", type: "number", placeholder: "1" },
            {
              key: "unit",
              label: "Unit",
              type: "select",
              options: [
                { value: "minutes", label: "Minutes" },
                { value: "hours", label: "Hours" },
                { value: "days", label: "Days" },
                { value: "weeks", label: "Weeks" },
              ],
            },
          ],
        },
        {
          type: "format_date",
          name: "Format Date",
          icon: "📅",
          color: "#ff3b30",
          desc: "Format a date in a chosen style",
          defaults: { date: "{{_last}}", style: "short" },
          params: [
            { key: "date", label: "Date", type: "text", placeholder: "Previous result" },
            {
              key: "style",
              label: "Style",
              type: "select",
              options: [
                { value: "short", label: "Short" },
                { value: "long", label: "Long" },
                { value: "iso", label: "ISO 8601" },
                { value: "time", label: "Time Only" },
              ],
            },
          ],
        },
        {
          type: "date_diff",
          name: "Date Difference",
          icon: "📅",
          color: "#ff3b30",
          desc: "Count the time between two dates",
          defaults: { start: "{{_last}}", end: "", unit: "days" },
          params: [
            { key: "start", label: "Start Date", type: "text", placeholder: "Previous result" },
            { key: "end", label: "End Date", type: "text", placeholder: "2027-01-01" },
            {
              key: "unit",
              label: "Unit",
              type: "select",
              options: [
                { value: "days", label: "Days" },
                { value: "hours", label: "Hours" },
                { value: "minutes", label: "Minutes" },
              ],
            },
          ],
        },
      ],
    },
    {
      name: "Lists",
      items: [
        {
          type: "list",
          name: "List",
          icon: "☰",
          color: "#34c759",
          desc: "Create a list (one item per line)",
          defaults: { items: "Apple\nBanana\nCherry" },
          params: [{ key: "items", label: "Items", type: "textarea", placeholder: "One item per line" }],
        },
        {
          type: "random_item",
          name: "Get Random Item",
          icon: "🎲",
          color: "#34c759",
          desc: "Pick a random line/item from the input list",
          defaults: { input: "{{_last}}" },
          params: [{ key: "input", label: "List", type: "text", placeholder: "{{_last}}" }],
        },
        {
          type: "count_items",
          name: "Count Items",
          icon: "🔢",
          color: "#34c759",
          desc: "Count lines/items in a list",
          defaults: { input: "{{_last}}" },
          params: [{ key: "input", label: "List", type: "text", placeholder: "{{_last}}" }],
        },
        {
          type: "get_item",
          name: "Get Item from List",
          icon: "☝",
          color: "#34c759",
          desc: "Pick an item by position (starts at 1)",
          defaults: { input: "{{_last}}", index: "1" },
          params: [
            { key: "input", label: "List", type: "text", placeholder: "Previous result" },
            { key: "index", label: "Item Number", type: "number", placeholder: "1" },
          ],
        },
        {
          type: "join_list",
          name: "Combine Text",
          icon: "⊕",
          color: "#34c759",
          desc: "Join lines with a separator",
          defaults: { input: "{{_last}}", separator: ", " },
          params: [
            { key: "input", label: "List", type: "text", placeholder: "{{_last}}" },
            { key: "separator", label: "Separator", type: "text", placeholder: ", " },
          ],
        },
        {
          type: "filter_list",
          name: "Filter List",
          icon: "▽",
          color: "#34c759",
          desc: "Keep only the items that match a condition",
          defaults: { input: "{{_last}}", condition: "contains", value: "" },
          params: [
            { key: "input", label: "List", type: "textarea", placeholder: "Previous result" },
            {
              key: "condition",
              label: "Condition",
              type: "select",
              options: [
                { value: "contains", label: "Contains" },
                { value: "starts_with", label: "Starts with" },
                { value: "equals", label: "Equals" },
                { value: "not_empty", label: "Is not empty" },
              ],
            },
            { key: "value", label: "Value", type: "text", placeholder: "Text to match" },
          ],
        },
        {
          type: "sort_list",
          name: "Sort List",
          icon: "⇅",
          color: "#34c759",
          desc: "Sort items alphabetically or by number",
          defaults: { input: "{{_last}}", order: "az" },
          params: [
            { key: "input", label: "List", type: "textarea", placeholder: "Previous result" },
            {
              key: "order",
              label: "Order",
              type: "select",
              options: [
                { value: "az", label: "A to Z" },
                { value: "za", label: "Z to A" },
                { value: "num_asc", label: "Numbers low to high" },
                { value: "num_desc", label: "Numbers high to low" },
              ],
            },
          ],
        },
      ],
    },
    {
      name: "Web & Output",
      items: [
        {
          type: "show_result",
          name: "Show Result",
          icon: "▣",
          color: "#007aff",
          desc: "Display text in the run output & popup alert",
          defaults: { text: "{{_last}}", popup: "yes" },
          params: [
            { key: "text", label: "Content", type: "textarea", placeholder: "{{_last}}" },
            {
              key: "popup",
              label: "Show Popup",
              type: "select",
              options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "Log Only" },
              ],
            },
          ],
        },
        {
          type: "show_alert",
          name: "Show Alert",
          icon: "!",
          color: "#007aff",
          desc: "Show a message popup with an OK button",
          defaults: { title: "", message: "Done" },
          params: [
            { key: "title", label: "Title", type: "text", placeholder: "Shortcut name" },
            { key: "message", label: "Message", type: "textarea", placeholder: "Done" },
          ],
        },
        {
          type: "extract_urls",
          name: "Extract URLs",
          icon: "🔗",
          color: "#30b0c7",
          desc: "Find unique web addresses in text",
          defaults: { text: "{{_last}}" },
          params: [{ key: "text", label: "Text", type: "textarea", placeholder: "Previous result" }],
        },
        {
          type: "copy_clipboard",
          name: "Copy to Clipboard",
          icon: "📋",
          color: "#30b0c7",
          desc: "Copy text to your system clipboard",
          defaults: { text: "{{_last}}" },
          params: [{ key: "text", label: "Text", type: "text", placeholder: "{{_last}}" }],
        },
        {
          type: "url_encode",
          name: "URL Encode",
          icon: "%",
          color: "#30b0c7",
          desc: "Encode text safely for use inside URLs",
          defaults: { text: "{{_last}}" },
          params: [{ key: "text", label: "Text", type: "text", placeholder: "{{_last}}" }],
        },
        {
          type: "url_decode",
          name: "URL Decode",
          icon: "%",
          color: "#30b0c7",
          desc: "Decode URL-encoded text back to plain text",
          defaults: { text: "{{_last}}" },
          params: [{ key: "text", label: "Text", type: "text", placeholder: "Previous result" }],
        },
        {
          type: "open_url",
          name: "Open URL",
          icon: "🌐",
          color: "#30b0c7",
          desc: "Open a URL in a new browser tab",
          defaults: { url: "https://example.com" },
          params: [{ key: "url", label: "URL", type: "text", placeholder: "https://..." }],
        },
        {
          type: "fetch_url",
          name: "Get Contents of URL",
          icon: "⬇",
          color: "#30b0c7",
          desc: "Fetch text or JSON from an HTTP endpoint",
          defaults: { url: "https://jsonplaceholder.typicode.com/todos/1", method: "GET", headers: "", body: "" },
          params: [
            { key: "url", label: "URL", type: "text", placeholder: "https://..." },
            {
              key: "method",
              label: "Method",
              type: "select",
              options: [
                { value: "GET", label: "GET" },
                { value: "POST", label: "POST" },
              ],
            },
            { key: "headers", label: "Headers", type: "textarea", placeholder: "One Name: value per line" },
            { key: "body", label: "Body (optional)", type: "textarea", placeholder: "Request body for POST" },
          ],
        },
        {
          type: "fetch_headers",
          name: "Get Headers of URL",
          icon: "≡",
          color: "#30b0c7",
          desc: "Read response headers from a web address",
          defaults: { url: "https://jsonplaceholder.typicode.com/todos/1" },
          params: [{ key: "url", label: "URL", type: "text", placeholder: "https://..." }],
        },
        {
          type: "wait",
          name: "Wait",
          icon: "⏱",
          color: "#8e8e93",
          desc: "Pause execution for a number of seconds",
          defaults: { seconds: "1" },
          params: [{ key: "seconds", label: "Seconds", type: "number", placeholder: "1" }],
        },
      ],
    },
  ];

  const ACTION_MAP = {};
  ACTION_CATEGORIES.forEach((cat) => {
    cat.items.forEach((item) => {
      ACTION_MAP[item.type] = item;
    });
  });

  function uid() {
    return "id_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  function makeStep(type, params = {}) {
    const def = ACTION_MAP[type];
    return {
      id: uid(),
      type,
      params: Object.assign({}, def ? def.defaults : {}, params),
    };
  }

  const DEFAULT_SHORTCUTS = [
    {
      id: "sc_daily_greeting",
      name: "Daily Greeting",
      icon: "✨",
      color: "indigo",
      favorite: true,
      quick: true,
      actions: [
        makeStep("date_now", { format: "greeting" }),
        makeStep("set_var", { name: "partOfDay", value: "{{_last}}" }),
        makeStep("ask_input", { prompt: "What's your name?", defaultValue: "Alex" }),
        makeStep("set_var", { name: "name", value: "{{_last}}" }),
        makeStep("date_now", { format: "readable" }),
        makeStep("text", { value: "Good {{partOfDay}}, {{name}}!\nRight now it is {{_last}}." }),
        makeStep("show_result", { text: "{{_last}}", popup: "yes" }),
      ],
    },
    {
      id: "sc_password_gen",
      name: "Password Generator",
      icon: "🔐",
      color: "blue",
      favorite: true,
      quick: true,
      actions: [
        makeStep("ask_input", { prompt: "Password length?", defaultValue: "18" }),
        makeStep("gen_password", { length: "{{_last}}", symbols: "yes" }),
        makeStep("copy_clipboard", { text: "{{_last}}" }),
        makeStep("show_result", { text: "Generated & copied password:\n{{_last}}", popup: "yes" }),
      ],
    },
    {
      id: "sc_web_search",
      name: "Quick Web Search",
      icon: "🔍",
      color: "teal",
      favorite: false,
      quick: true,
      actions: [
        makeStep("ask_input", { prompt: "What do you want to search for?", defaultValue: "workflow automation" }),
        makeStep("url_encode", { text: "{{_last}}" }),
        makeStep("text", { value: "https://duckduckgo.com/?q={{_last}}" }),
        makeStep("open_url", { url: "{{_last}}" }),
        makeStep("show_result", { text: "Opened search URL:\n{{_last}}", popup: "no" }),
      ],
    },
    {
      id: "sc_dice_roller",
      name: "Roll & Decide",
      icon: "🎲",
      color: "orange",
      favorite: false,
      quick: false,
      actions: [
        makeStep("list", { items: "Deep work sprint (25 min)\nTake a 5 min walk\nInbox zero\nRefactor one helper function\nRead a technical article" }),
        makeStep("random_item", { input: "{{_last}}" }),
        makeStep("set_var", { name: "pick", value: "{{_last}}" }),
        makeStep("calculate", { a: "1", op: "random", b: "6" }),
        makeStep("show_result", { text: "Next up: {{pick}}\n(Bonus roll: {{_last}}/6)", popup: "yes" }),
      ],
    },
  ];

  const GALLERY_TEMPLATES = [
    {
      name: "Text Formatter",
      icon: "📝",
      color: "gold",
      description: "Ask for a sentence, uppercase it, count words, and show a summary.",
      actions: [
        makeStep("ask_input", { prompt: "Paste text to format:", defaultValue: "hello shortcuts studio" }),
        makeStep("set_var", { name: "raw", value: "{{_last}}" }),
        makeStep("transform_text", { input: "{{raw}}", mode: "title" }),
        makeStep("set_var", { name: "titled", value: "{{_last}}" }),
        makeStep("transform_text", { input: "{{raw}}", mode: "word_count" }),
        makeStep("show_result", { text: "Title Case: {{titled}}\nWord Count: {{_last}}", popup: "yes" }),
      ],
    },
    {
      name: "Repeat Counter",
      icon: "↻",
      color: "green",
      description: "Demonstrates a Repeat loop with {{_index}} and a conditional If/Otherwise check.",
      actions: [
        makeStep("repeat", { count: "3" }),
        makeStep("if", { left: "{{_index}}", op: "equals", right: "3" }),
        makeStep("show_result", { text: "Iteration {{_index}} — Final lap!", popup: "no" }),
        makeStep("else"),
        makeStep("show_result", { text: "Iteration {{_index}} — Running...", popup: "no" }),
        makeStep("end_if"),
        makeStep("wait", { seconds: "0.4" }),
        makeStep("end_repeat"),
        makeStep("show_result", { text: "Loop finished!", popup: "no" }),
      ],
    },
    {
      name: "Fetch JSON Demo",
      icon: "🌐",
      color: "pink",
      description: "Fetches a sample JSON todo from JSONPlaceholder and displays the result.",
      actions: [
        makeStep("fetch_url", { url: "https://jsonplaceholder.typicode.com/todos/1" }),
        makeStep("show_result", { text: "{{_last}}", popup: "no" }),
      ],
    },
    {
      name: "Tip Calculator",
      icon: "🧮",
      color: "indigo",
      description: "Calculates an 18% tip on a bill amount using math actions and variables.",
      actions: [
        makeStep("ask_input", { prompt: "Bill amount ($)?", defaultValue: "64.50" }),
        makeStep("set_var", { name: "bill", value: "{{_last}}" }),
        makeStep("calculate", { a: "{{bill}}", op: "mul", b: "0.18" }),
        makeStep("calculate", { a: "{{_last}}", op: "round", b: "2" }),
        makeStep("set_var", { name: "tip", value: "{{_last}}" }),
        makeStep("calculate", { a: "{{bill}}", op: "add", b: "{{tip}}" }),
        makeStep("show_result", { text: "Bill: ${{bill}}\nTip (18%): ${{tip}}\nTotal: ${{_last}}", popup: "yes" }),
      ],
    },
  ];

  const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

  function isSafeKey(key) {
    return typeof key === "string" && key.length > 0 && key.length <= 64 && !FORBIDDEN_KEYS.has(key);
  }

  function validateHttpUrl(raw) {
    const trimmed = String(raw ?? "").trim();
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch (_) {
      throw new Error("Invalid URL format");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Only http:// and https:// URLs are allowed");
    }
    if (parsed.username || parsed.password) {
      throw new Error("URLs with embedded credentials are not allowed");
    }
    return parsed.href;
  }

  function interpolate(template, vars, last) {
    if (template === undefined || template === null) return "";
    return String(template).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
      if (key === "_last") return last ?? "";
      if (!isSafeKey(key)) return "";
      return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : "";
    });
  }

  function evaluateCondition(left, op, right) {
    const l = String(left ?? "");
    const r = String(right ?? "");
    const nl = Number(l);
    const nr = Number(r);
    switch (op) {
      case "equals": return l.trim().toLowerCase() === r.trim().toLowerCase();
      case "not_equals": return l.trim().toLowerCase() !== r.trim().toLowerCase();
      case "contains": return l.toLowerCase().includes(r.toLowerCase());
      case "not_contains": return !l.toLowerCase().includes(r.toLowerCase());
      case "starts_with": return l.toLowerCase().startsWith(r.toLowerCase());
      case "gt": return !Number.isNaN(nl) && !Number.isNaN(nr) && nl > nr;
      case "lt": return !Number.isNaN(nl) && !Number.isNaN(nr) && nl < nr;
      case "empty": return l.trim() === "";
      case "not_empty": return l.trim() !== "";
      default: return false;
    }
  }

  function generatePassword(length, useSymbols) {
    const n = Math.max(4, Math.min(128, parseInt(length, 10) || 16));
    const base = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const chars = useSymbols === "yes" ? base + "!@#$%^&*()-_=+[]{}" : base;
    const arr = new Uint32Array(n);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < n; i++) arr[i] = Math.floor(Math.random() * 0xffffffff);
    }
    let out = "";
    for (let i = 0; i < n; i++) out += chars[arr[i] % chars.length];
    return out;
  }

  function formatDate(mode) {
    const now = new Date();
    switch (mode) {
      case "date": return now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      case "time": return now.toLocaleTimeString();
      case "iso": return now.toISOString();
      case "greeting": {
        const h = now.getHours();
        if (h < 12) return "Morning";
        if (h < 18) return "Afternoon";
        return "Evening";
      }
      case "readable":
      default:
        return now.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
    }
  }

  function transformText(input, mode) {
    const s = String(input ?? "");
    switch (mode) {
      case "uppercase": return s.toUpperCase();
      case "lowercase": return s.toLowerCase();
      case "title":
        return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      case "trim": return s.trim();
      case "reverse": return [...s].reverse().join("");
      case "length": return String(s.length);
      case "word_count": return String(s.trim() ? s.trim().split(/\s+/).length : 0);
      default: return s;
    }
  }

  function makeControlSignal(kind, message, value) {
    const err = new Error(message);
    err.isShortcutControl = true;
    err.kind = kind;
    if (value !== undefined) err.value = value;
    return err;
  }

  function parseValidNumber(raw, label) {
    const trimmed = String(raw ?? "").trim();
    if (trimmed === "") {
      throw new Error(`Invalid ${label}: value is empty`);
    }
    const n = Number(trimmed);
    if (!Number.isFinite(n)) {
      throw new Error(`Invalid ${label}: "${trimmed}" is not a valid number`);
    }
    return n;
  }

  function calculate(aRaw, op, bRaw) {
    const a = parseValidNumber(aRaw, "first number");
    if (op === "round") {
      const bTrimmed = String(bRaw ?? "").trim();
      const decimals = bTrimmed === ""
        ? 0
        : Math.max(0, Math.min(10, Math.floor(parseValidNumber(bTrimmed, "second number"))));
      return a.toFixed(decimals);
    }
    const b = parseValidNumber(bRaw, "second number");
    switch (op) {
      case "add": return String(a + b);
      case "sub": return String(a - b);
      case "mul": return String(a * b);
      case "div":
        if (b === 0) throw new Error("Cannot divide by zero");
        return String(a / b);
      case "mod":
        if (b === 0) throw new Error("Cannot divide by zero");
        return String(a % b);
      case "pow": return String(Math.pow(a, b));
      case "random": {
        const min = Math.ceil(Math.min(a, b));
        const max = Math.floor(Math.max(a, b));
        return String(Math.floor(Math.random() * (max - min + 1)) + min);
      }
      default: return String(a);
    }
  }

  function splitText(input, delimiter, custom) {
    const s = String(input ?? "");
    let sep = ",";
    switch (delimiter) {
      case "newline": sep = /\r?\n/; break;
      case "space": sep = /\s+/; break;
      case "tab": sep = "\t"; break;
      case "custom": sep = String(custom ?? ""); break;
      case "comma":
      default: sep = ","; break;
    }
    if (sep === "") return s.split("").join("\n");
    return s.split(sep).map((item) => item.trim()).filter((item) => item !== "").join("\n");
  }

  function getItemFromList(input, indexRaw) {
    const lines = String(input ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!lines.length) {
      throw new Error("List is empty");
    }
    const trimmed = String(indexRaw ?? "").trim();
    if (!/^-?\d+$/.test(trimmed)) {
      throw new Error(`Item number must be a whole number (got "${trimmed}")`);
    }
    const idx = parseInt(trimmed, 10);
    if (idx < 1 || idx > lines.length) {
      throw new Error(`Item number ${idx} is out of range (list has ${lines.length} item${lines.length === 1 ? "" : "s"})`);
    }
    return lines[idx - 1];
  }

  function findMatchingIfEnd(actions, startIdx) {
    let depth = 1;
    let elseIdx = -1;
    for (let i = startIdx + 1; i < actions.length; i++) {
      const t = actions[i].type;
      if (t === "if") depth++;
      else if (t === "else" && depth === 1 && elseIdx === -1) elseIdx = i;
      else if (t === "end_if") {
        depth--;
        if (depth === 0) return { elseIdx, endIdx: i };
      }
    }
    return { elseIdx, endIdx: actions.length };
  }

  function findMatchingRepeatEnd(actions, startIdx) {
    let depth = 1;
    for (let i = startIdx + 1; i < actions.length; i++) {
      const t = actions[i].type;
      if (t === "repeat" || t === "repeat_each") depth++;
      else if (t === "end_repeat") {
        depth--;
        if (depth === 0) return i;
      }
    }
    return actions.length;
  }

  function sleep(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) return reject(makeControlSignal("stop", "Shortcut stopped"));
      const timer = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(makeControlSignal("stop", "Shortcut stopped"));
        }, { once: true });
      }
    });
  }

  function parseDateValue(raw, label = "date") {
    const s = String(raw ?? "").trim();
    if (!s) throw new Error(`Invalid ${label}: value is empty`);
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) {
      throw new Error(`Invalid ${label}: "${s}" cannot be read as a date`);
    }
    return d;
  }

  function adjustDateValue(dateRaw, amountRaw, unit) {
    const d = parseDateValue(dateRaw, "date");
    const amount = parseValidNumber(amountRaw, "amount");
    const multipliers = {
      minutes: 60 * 1000,
      hours: 60 * 60 * 1000,
      days: 24 * 60 * 60 * 1000,
      weeks: 7 * 24 * 60 * 60 * 1000,
    };
    const ms = multipliers[unit] || multipliers.days;
    return new Date(d.getTime() + amount * ms).toISOString();
  }

  function formatDateValue(dateRaw, style) {
    const d = parseDateValue(dateRaw, "date");
    switch (style) {
      case "long":
        return d.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      case "iso":
        return d.toISOString();
      case "time":
        return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
      case "short":
      default:
        return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    }
  }

  function dateDiffValue(startRaw, endRaw, unit) {
    const start = parseDateValue(startRaw, "start date");
    const end = parseDateValue(endRaw, "end date");
    const divisors = {
      minutes: 60 * 1000,
      hours: 60 * 60 * 1000,
      days: 24 * 60 * 60 * 1000,
    };
    const div = divisors[unit] || divisors.days;
    return String(Math.floor((end.getTime() - start.getTime()) / div));
  }

  function matchTextValue(input, pattern, groupRaw) {
    const s = String(input ?? "");
    if (s.length > 20000) {
      throw new Error("Input text is too long (max 20,000 characters)");
    }
    const pat = String(pattern ?? "");
    if (!pat) {
      throw new Error("Pattern cannot be empty");
    }
    let re;
    try {
      re = new RegExp(pat);
    } catch (_) {
      throw new Error(`Invalid pattern: "${pat}"`);
    }
    const groupTrimmed = String(groupRaw ?? "0").trim();
    const groupIdx = groupTrimmed === "" ? 0 : parseInt(groupTrimmed, 10);
    if (Number.isNaN(groupIdx) || groupIdx < 0) {
      throw new Error("Capture group must be 0 or a positive whole number");
    }
    const m = s.match(re);
    if (!m) return "";
    if (groupIdx >= m.length) {
      throw new Error(`Capture group ${groupIdx} does not exist in this pattern`);
    }
    return m[groupIdx] ?? "";
  }

  function getJsonPathValue(rawJson, rawPath) {
    const text = String(rawJson ?? "").trim();
    if (!text) throw new Error("JSON text is empty");
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error("Invalid JSON text");
    }
    const path = String(rawPath ?? "").trim();
    if (!path) throw new Error("Key path cannot be empty");
    if (path.length > 200) throw new Error("Key path is too long (max 200 characters)");
    const parts = path.split(".").map((x) => x.trim()).filter(Boolean);
    if (parts.length > 10) throw new Error("Key path is too deep (max 10 levels)");

    let cur = data;
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      if (FORBIDDEN_KEYS.has(seg)) {
        throw new Error(`Forbidden key in path: "${seg}"`);
      }
      if (cur === null || cur === undefined || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, seg)) {
        throw new Error(`Path "${path}" was not found in the JSON`);
      }
      cur = cur[seg];
    }
    if (cur !== null && typeof cur === "object") return JSON.stringify(cur);
    return cur === null || cur === undefined ? "" : String(cur);
  }

  function parseRequestHeaders(rawHeaders, allowAuth = false) {
    const headers = {};
    const lines = String(rawHeaders ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const colon = lines[i].indexOf(":");
      if (colon <= 0) {
        throw new Error(`Invalid header line: "${lines[i]}" (use Name: value)`);
      }
      const name = lines[i].slice(0, colon).trim();
      const val = lines[i].slice(colon + 1).trim();
      if (name.toLowerCase() === "authorization" && !allowAuth) {
        throw new Error("Authorization header is blocked unless entered manually.");
      }
      headers[name] = val;
    }
    return headers;
  }

  function filterListValue(input, condition, value) {
    const lines = String(input ?? "").split(/\r?\n/).map((s) => s.trim());
    const needle = String(value ?? "").toLowerCase();
    return lines.filter((line) => {
      switch (condition) {
        case "starts_with":
          return line.toLowerCase().startsWith(needle);
        case "equals":
          return line.toLowerCase() === needle;
        case "not_empty":
          return line !== "";
        case "contains":
        default:
          return line !== "" && line.toLowerCase().includes(needle);
      }
    }).join("\n");
  }

  function sortListValue(input, order) {
    const lines = String(input ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (order === "num_asc" || order === "num_desc") {
      const nums = lines.map((s) => ({ raw: s, num: parseValidNumber(s, "list item") }));
      nums.sort((a, b) => (order === "num_asc" ? a.num - b.num : b.num - a.num));
      return nums.map((x) => x.raw).join("\n");
    }
    lines.sort((a, b) => a.localeCompare(b));
    if (order === "za") lines.reverse();
    return lines.join("\n");
  }

  function base64EncodeUtf8(input) {
    const bytes = new TextEncoder().encode(String(input ?? ""));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64DecodeUtf8(input) {
    const cleaned = String(input ?? "").trim().replace(/\s+/g, "");
    if (!cleaned) return "";
    let bin;
    try {
      bin = atob(cleaned);
    } catch (_) {
      throw new Error("Invalid Base64 text");
    }
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch (_) {
      throw new Error("Decoded Base64 bytes are not valid UTF-8 text");
    }
  }

  function urlDecodeSafe(input) {
    try {
      return decodeURIComponent(String(input ?? ""));
    } catch (_) {
      throw new Error("Invalid URL-encoded text");
    }
  }

  function assertSafeDictKey(rawKey) {
    const key = String(rawKey ?? "").trim();
    if (!key) throw new Error("Dictionary key cannot be empty");
    if (!/^[a-zA-Z0-9_]+$/.test(key) || !isSafeKey(key)) {
      throw new Error("Dictionary key must use only letters, numbers, or underscores");
    }
    return key;
  }

  function parseMenuOptions(rawOptions) {
    const lines = String(rawOptions ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 8);
    return lines.map((line) => {
      const pipe = line.indexOf("|");
      if (pipe === -1) return { label: line, value: line };
      const label = line.slice(0, pipe).trim() || line;
      const value = line.slice(pipe + 1).trim();
      return { label, value: value !== "" ? value : label };
    });
  }

  function extractUrlsValue(rawText) {
    const s = String(rawText ?? "");
    const matches = s.match(/https?:\/\/[^\s"'<>()]+/gi) || [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < matches.length; i++) {
      const cleaned = matches[i].replace(/[.,;:!?]+$/, "");
      if (!seen.has(cleaned)) {
        seen.add(cleaned);
        out.push(cleaned);
      }
    }
    return out.join("\n");
  }

  function matchTextInWorker(input, pattern, groupRaw, signal) {
    const s = String(input ?? "");
    if (s.length > 20000) {
      return Promise.reject(new Error("Input text is too long (max 20,000 characters)"));
    }
    const pat = String(pattern ?? "");
    if (!pat) {
      return Promise.reject(new Error("Pattern cannot be empty"));
    }
    const groupTrimmed = String(groupRaw ?? "0").trim();
    const groupIdx = groupTrimmed === "" ? 0 : parseInt(groupTrimmed, 10);
    if (Number.isNaN(groupIdx) || groupIdx < 0) {
      return Promise.reject(new Error("Capture group must be 0 or a positive whole number"));
    }

    return new Promise((resolve, reject) => {
      let worker;
      let settled = false;
      let timer = null;

      function finish(err, value) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        if (worker) {
          try { worker.terminate(); } catch (_) {}
        }
        if (signal) signal.removeEventListener("abort", onAbort);
        if (err) reject(err);
        else resolve(value);
      }

      function onAbort() {
        finish(makeControlSignal("stop", "Shortcut stopped"));
      }

      if (signal && signal.aborted) {
        return finish(makeControlSignal("stop", "Shortcut stopped"));
      }
      if (signal) signal.addEventListener("abort", onAbort, { once: true });

      try {
        worker = new Worker("match-worker.js");
      } catch (_) {
        return finish(new Error("Pattern matching worker could not start."));
      }

      timer = setTimeout(() => {
        finish(new Error("The pattern took too long to run. Try a simpler pattern."));
      }, 250);

      worker.addEventListener("message", (event) => {
        const res = event.data || {};
        if (res.ok) finish(null, res.value ?? "");
        else finish(new Error(res.error || "Pattern matching failed"));
      });

      worker.addEventListener("error", () => {
        finish(new Error("Pattern matching failed"));
      });

      worker.postMessage({ input: s, pattern: pat, groupIdx });
    });
  }

  async function runShortcut(shortcut, hooks) {
    const vars = {};
    const dict = Object.create(null);
    const outputs = [];
    const trace = [];
    let last = hooks.initialLast !== undefined ? String(hooks.initialLast) : "";
    let stopLogged = false;
    const depth = Number.isInteger(hooks.depth) ? hooks.depth : 0;
    const actions = shortcut.actions || [];
    const signal = hooks.signal;

    async function execRange(start, end) {
      let i = start;
      while (i < end) {
        if (signal && signal.aborted) throw makeControlSignal("stop", "Shortcut stopped");
        const step = actions[i];
        hooks.onStepStart && hooks.onStepStart(step.id, i);
        const p = step.params || {};

        try {
          if (step.type === "comment") {
            trace.push({ step: i + 1, name: "Comment", value: "(skipped)" });
            hooks.onStepDone && hooks.onStepDone(step.id, null);
            i++;
            continue;
          }

          if (step.type === "if") {
            const left = interpolate(p.left, vars, last);
            const right = interpolate(p.right, vars, last);
            const ok = evaluateCondition(left, p.op, right);
            const { elseIdx, endIdx } = findMatchingIfEnd(actions, i);
            trace.push({ step: i + 1, name: "If", value: `${ok ? "TRUE" : "FALSE"} (${left} ${p.op} ${right})` });
            hooks.onStepDone && hooks.onStepDone(step.id, ok ? "True branch" : "False branch");
            if (ok) {
              await execRange(i + 1, elseIdx !== -1 ? elseIdx : endIdx);
            } else if (elseIdx !== -1) {
              await execRange(elseIdx + 1, endIdx);
            }
            i = endIdx + 1;
            continue;
          }

          if (step.type === "else" || step.type === "end_if" || step.type === "end_repeat") {
            i++;
            continue;
          }

          if (step.type === "repeat") {
            const countRaw = interpolate(p.count, vars, last);
            const count = Math.max(0, Math.min(100, parseInt(countRaw, 10) || 0));
            const endIdx = findMatchingRepeatEnd(actions, i);
            trace.push({ step: i + 1, name: "Repeat", value: `${count}×` });
            hooks.onStepDone && hooks.onStepDone(step.id, `${count} iterations`);
            for (let r = 1; r <= count; r++) {
              if (signal && signal.aborted) throw makeControlSignal("stop", "Shortcut stopped");
              vars["_index"] = String(r);
              hooks.onVars && hooks.onVars(Object.assign({}, vars));
              await execRange(i + 1, endIdx);
            }
            i = endIdx + 1;
            continue;
          }

          if (step.type === "repeat_each") {
            const rawList = interpolate(p.input, vars, last);
            const items = rawList.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 100);
            const endIdx = findMatchingRepeatEnd(actions, i);
            trace.push({ step: i + 1, name: "Repeat with Each", value: `${items.length} item${items.length === 1 ? "" : "s"}` });
            hooks.onStepDone && hooks.onStepDone(step.id, `${items.length} item${items.length === 1 ? "" : "s"}`);
            for (let r = 0; r < items.length; r++) {
              if (signal && signal.aborted) throw makeControlSignal("stop", "Shortcut stopped");
              vars["_index"] = String(r + 1);
              vars["_item"] = items[r];
              last = items[r];
              hooks.onVars && hooks.onVars(Object.assign({}, vars));
              await execRange(i + 1, endIdx);
            }
            i = endIdx + 1;
            continue;
          }

          if (step.type === "stop_output") {
            const outVal = interpolate(p.value, vars, last);
            outputs.push({ text: outVal, isError: false });
            trace.push({ step: i + 1, name: "Stop and Output", value: outVal });
            hooks.onTrace && hooks.onTrace(trace);
            hooks.onOutput && hooks.onOutput(outVal, false);
            hooks.onStepDone && hooks.onStepDone(step.id, outVal);
            throw makeControlSignal("output", "Stopped with output", outVal);
          }

          switch (step.type) {
            case "text":
              last = interpolate(p.value, vars, last);
              break;
            case "ask_input": {
              const promptText = interpolate(p.prompt, vars, last);
              const defVal = interpolate(p.defaultValue, vars, last);
              const inputType = p.inputType || "text";
              const ans = await hooks.askInput(promptText, defVal, inputType);
              if (ans === null) throw makeControlSignal("cancel", "Cancelled by user");
              if (inputType === "number") parseValidNumber(ans, "answer");
              else if (inputType === "date") parseDateValue(ans, "date");
              else if (inputType === "time" && !/^\d{1,2}:\d{2}(:\d{2})?$/.test(String(ans).trim())) {
                throw new Error(`Invalid time: "${String(ans).trim()}" (use HH:MM)`);
              }
              last = ans;
              break;
            }
            case "match_text":
              last = await matchTextInWorker(
                interpolate(p.input, vars, last),
                interpolate(p.pattern, vars, last),
                interpolate(p.group, vars, last),
                signal
              );
              break;
            case "choose_menu": {
              const promptText = interpolate(p.prompt, vars, last) || "Choose an option";
              const options = parseMenuOptions(interpolate(p.options, vars, last));
              if (!options.length) throw new Error("Add at least one menu option.");
              if (!hooks.chooseOption) throw new Error("Menu chooser is unavailable.");
              const chosen = await hooks.chooseOption(promptText, options);
              if (chosen === null || chosen === undefined) {
                throw makeControlSignal("cancel", "Cancelled by user");
              }
              last = String(chosen);
              break;
            }
            case "choose_list": {
              const promptText = interpolate(p.prompt, vars, last) || "Choose an item";
              const items = interpolate(p.input, vars, last)
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 50);
              if (!items.length) throw new Error("List is empty.");
              if (!hooks.chooseOption) throw new Error("List chooser is unavailable.");
              const options = items.map((item) => ({ label: item, value: item }));
              const chosen = await hooks.chooseOption(promptText, options);
              if (chosen === null || chosen === undefined) {
                throw makeControlSignal("cancel", "Cancelled by user");
              }
              last = String(chosen);
              break;
            }
            case "show_alert": {
              const alertTitle = interpolate(p.title, vars, last).trim() || shortcut.name || "Alert";
              const alertMsg = interpolate(p.message, vars, last);
              if (hooks.showAlert) await hooks.showAlert(alertMsg, alertTitle);
              break;
            }
            case "extract_urls":
              last = extractUrlsValue(interpolate(p.text, vars, last));
              break;
            case "run_shortcut": {
              const targetName = interpolate(p.name, vars, last).trim();
              if (!targetName) throw new Error("Shortcut name cannot be empty.");
              if (depth >= 5) {
                throw new Error("Shortcut nesting is too deep (limit is 5).");
              }
              const target = hooks.findShortcut ? hooks.findShortcut(targetName) : null;
              if (!target) {
                throw new Error(`No shortcut named ${targetName} was found.`);
              }
              const startInput = p.input !== undefined && p.input !== "" ? interpolate(p.input, vars, last) : "";
              const nested = await runShortcut(target, {
                signal,
                depth: depth + 1,
                initialLast: startInput,
                findShortcut: hooks.findShortcut,
                askInput: hooks.askInput,
                chooseOption: hooks.chooseOption,
                showAlert: hooks.showAlert,
                allowAuthorization: hooks.allowAuthorization,
              });
              last = nested.last;
              break;
            }
            case "base64_encode":
              last = base64EncodeUtf8(interpolate(p.text, vars, last));
              break;
            case "base64_decode":
              last = base64DecodeUtf8(interpolate(p.text, vars, last));
              break;
            case "adjust_var": {
              const vName = (p.name || "").trim();
              if (!vName) throw new Error("Variable name cannot be empty");
              if (!/^[a-zA-Z0-9_]+$/.test(vName) || !isSafeKey(vName)) {
                throw new Error("Variable name must use only letters, numbers, or underscores");
              }
              if (!Object.prototype.hasOwnProperty.call(vars, vName)) {
                throw new Error(`Variable "${vName}" does not exist yet`);
              }
              const currentNum = parseValidNumber(vars[vName], `variable "${vName}"`);
              const delta = parseValidNumber(interpolate(p.amount, vars, last), "amount");
              const updated = p.op === "subtract" ? currentNum - delta : currentNum + delta;
              vars[vName] = String(updated);
              last = vars[vName];
              hooks.onVars && hooks.onVars(Object.assign({}, vars));
              break;
            }
            case "dict_set": {
              const key = assertSafeDictKey(interpolate(p.key, vars, last));
              const val = interpolate(p.value, vars, last);
              dict[key] = val;
              last = val;
              break;
            }
            case "dict_get": {
              const key = assertSafeDictKey(interpolate(p.key, vars, last));
              last = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : "";
              break;
            }
            case "json_get":
              last = getJsonPathValue(interpolate(p.input, vars, last), interpolate(p.path, vars, last));
              break;
            case "adjust_date":
              last = adjustDateValue(interpolate(p.date, vars, last), interpolate(p.amount, vars, last), p.unit);
              break;
            case "format_date":
              last = formatDateValue(interpolate(p.date, vars, last), p.style);
              break;
            case "date_diff":
              last = dateDiffValue(interpolate(p.start, vars, last), interpolate(p.end, vars, last), p.unit);
              break;
            case "filter_list":
              last = filterListValue(interpolate(p.input, vars, last), p.condition, interpolate(p.value, vars, last));
              break;
            case "sort_list":
              last = sortListValue(interpolate(p.input, vars, last), p.order);
              break;
            case "url_decode":
              last = urlDecodeSafe(interpolate(p.text, vars, last));
              break;
            case "split_text":
              last = splitText(interpolate(p.input, vars, last), p.delimiter, interpolate(p.custom, vars, last));
              break;
            case "transform_text":
              last = transformText(interpolate(p.input, vars, last), p.mode);
              break;
            case "replace_text": {
              const src = interpolate(p.input, vars, last);
              const find = interpolate(p.find, vars, last);
              const rep = interpolate(p.replace, vars, last);
              last = find ? src.split(find).join(rep) : src;
              break;
            }
            case "gen_password":
              last = generatePassword(interpolate(p.length, vars, last), p.symbols);
              break;
            case "set_var": {
              const vName = (p.name || "").trim();
              if (!vName) throw new Error("Variable name cannot be empty");
              if (!/^[a-zA-Z0-9_]+$/.test(vName) || !isSafeKey(vName)) {
                throw new Error("Variable name must use only letters, numbers, or underscores");
              }
              const val = interpolate(p.value, vars, last);
              vars[vName] = val;
              last = val;
              hooks.onVars && hooks.onVars(Object.assign({}, vars));
              break;
            }
            case "get_var": {
              const vName = (p.name || "").trim();
              if (!isSafeKey(vName)) {
                last = "";
                break;
              }
              last = Object.prototype.hasOwnProperty.call(vars, vName) ? vars[vName] : "";
              break;
            }
            case "calculate":
              last = calculate(
                interpolate(p.a, vars, last),
                p.op,
                interpolate(p.b, vars, last)
              );
              break;
            case "date_now":
              last = formatDate(p.format);
              break;
            case "list":
              last = interpolate(p.items, vars, last);
              break;
            case "random_item": {
              const lines = interpolate(p.input, vars, last).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
              last = lines.length ? lines[Math.floor(Math.random() * lines.length)] : "";
              break;
            }
            case "count_items": {
              const lines = interpolate(p.input, vars, last).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
              last = String(lines.length);
              break;
            }
            case "get_item":
              last = getItemFromList(interpolate(p.input, vars, last), interpolate(p.index, vars, last));
              break;
            case "join_list": {
              const lines = interpolate(p.input, vars, last).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
              last = lines.join(interpolate(p.separator, vars, last));
              break;
            }
            case "show_result": {
              const msg = interpolate(p.text, vars, last);
              outputs.push({ text: msg, isError: false });
              hooks.onOutput && hooks.onOutput(msg, false);
              if (p.popup === "yes") await hooks.showAlert(msg);
              last = msg;
              break;
            }
            case "copy_clipboard": {
              const txt = interpolate(p.text, vars, last);
              try {
                await navigator.clipboard.writeText(txt);
              } catch (_) {
                // Fallback when clipboard permission is unavailable
              }
              last = txt;
              break;
            }
            case "url_encode":
              last = encodeURIComponent(interpolate(p.text, vars, last));
              break;
            case "open_url": {
              const url = validateHttpUrl(interpolate(p.url, vars, last));
              window.open(url, "_blank", "noopener,noreferrer");
              last = url;
              break;
            }
            case "fetch_url": {
              const url = validateHttpUrl(interpolate(p.url, vars, last));
              const method = String(p.method || "GET").toUpperCase() === "POST" ? "POST" : "GET";
              const headers = parseRequestHeaders(interpolate(p.headers || "", vars, last), Boolean(hooks.allowAuthorization));
              const opts = { method, headers, signal, credentials: "omit", referrerPolicy: "no-referrer" };
              if (method === "POST" && p.body) {
                opts.body = interpolate(p.body, vars, last);
              }
              let res;
              try {
                res = await fetch(url, opts);
              } catch (fetchErr) {
                if (signal && signal.aborted) throw makeControlSignal("stop", "Shortcut stopped");
                throw new Error("Could not reach this site.");
              }
              if (!res.ok) throw new Error(`The site returned an error (HTTP ${res.status}).`);
              const text = await res.text();
              last = text.length > 200000 ? text.slice(0, 200000) : text;
              break;
            }
            case "fetch_headers": {
              const url = validateHttpUrl(interpolate(p.url, vars, last));
              let res;
              try {
                res = await fetch(url, { method: "HEAD", signal, credentials: "omit", referrerPolicy: "no-referrer" });
                if (res.status === 405 || res.status === 501 || res.status === 403) {
                  res = await fetch(url, { method: "GET", signal, credentials: "omit", referrerPolicy: "no-referrer" });
                }
              } catch (_) {
                if (signal && signal.aborted) throw makeControlSignal("stop", "Shortcut stopped");
                try {
                  res = await fetch(url, { method: "GET", signal, credentials: "omit", referrerPolicy: "no-referrer" });
                } catch (__) {
                  if (signal && signal.aborted) throw makeControlSignal("stop", "Shortcut stopped");
                  throw new Error("Could not reach this site.");
                }
              }
              if (!res.ok) throw new Error(`The site returned an error (HTTP ${res.status}).`);
              const lines = [];
              res.headers.forEach((v, k) => lines.push(`${k}: ${v}`));
              last = lines.join("\n");
              break;
            }
            case "wait": {
              const secs = Math.max(0, Math.min(30, Number(interpolate(p.seconds, vars, last)) || 0));
              await sleep(secs * 1000, signal);
              break;
            }
            default:
              throw new Error(`Unknown action type: ${step.type}`);
          }

          const def = ACTION_MAP[step.type];
          trace.push({ step: i + 1, name: def ? def.name : step.type, value: last });
          hooks.onTrace && hooks.onTrace(trace);
          hooks.onStepDone && hooks.onStepDone(step.id, last);
          i++;
        } catch (err) {
          if (err && err.isShortcutControl) {
            if ((err.kind === "stop" || err.kind === "cancel") && !stopLogged) {
              stopLogged = true;
              trace.push({ step: i + 1, name: "Stopped", value: err.message });
              hooks.onTrace && hooks.onTrace(trace);
            }
            throw err;
          }
          trace.push({ step: i + 1, name: "ERROR", value: err.message });
          hooks.onTrace && hooks.onTrace(trace);
          hooks.onStepError && hooks.onStepError(step.id, err.message);
          throw err;
        }
      }
    }

    try {
      await execRange(0, actions.length);
    } catch (err) {
      if (err && err.isShortcutControl && err.kind === "output") {
        return { last: err.value, vars, outputs, trace };
      }
      throw err;
    }
    return { last, vars, outputs, trace };
  }

  global.ShortcutsEngine = {
    GRADIENTS,
    ICONS,
    ACTION_CATEGORIES,
    ACTION_MAP,
    DEFAULT_SHORTCUTS,
    GALLERY_TEMPLATES,
    uid,
    makeStep,
    runShortcut,
  };
})(window);

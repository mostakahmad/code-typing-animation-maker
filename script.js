/* ─────────────────────────────────────────────────────────────
   Code Typing Animation Maker — script.js
   Author: Code Typing Animation Maker
   Description: Vanilla JS logic for the typing animation tool.
───────────────────────────────────────────────────────────── */

"use strict";

/* ── STATE ───────────────────────────────────────────────────── */
const state = {
  fullText:      "",      // the full code string to type
  charIndex:     0,       // current character position
  typedLines:    1,       // how many lines have been typed so far
  timerId:       null,    // setInterval / setTimeout ID
  isPaused:      false,
  isTyping:      false,
  isDone:        false,
};

/* ── DOM REFERENCES ──────────────────────────────────────────── */
const codeInput        = document.getElementById("codeInput");
const speedSlider      = document.getElementById("speedSlider");
const speedDisplay     = document.getElementById("speedDisplay");
const showCursorCheck  = document.getElementById("showCursor");
const fileLabel        = document.getElementById("fileLabel");

const btnStart  = document.getElementById("btnStart");
const btnPause  = document.getElementById("btnPause");
const btnResume = document.getElementById("btnResume");
const btnReset  = document.getElementById("btnReset");
const btnClear  = document.getElementById("btnClear");
const btnCopy   = document.getElementById("btnCopy");

const editorFilename  = document.getElementById("editorFilename");
const editorStatus    = document.getElementById("editorStatus");
const statusDot       = document.getElementById("statusDot");
const statusText      = document.getElementById("statusText");

const lineNumbers     = document.getElementById("lineNumbers");
const codeOutput      = document.getElementById("codeOutput");
const typingCursor    = document.getElementById("typingCursor");
const codeOutputWrapper = document.getElementById("codeOutputWrapper");

const charCountDisplay = document.getElementById("charCountDisplay");
const lineCountDisplay = document.getElementById("lineCountDisplay");
const langDisplay      = document.getElementById("langDisplay");

const progressBar      = document.getElementById("progressBar");
const progressLabel    = document.getElementById("progressLabel");
const charsTypedLabel  = document.getElementById("charsTypedLabel");

/* ── SAMPLE SNIPPETS ─────────────────────────────────────────── */
const samples = {
  python: `def fibonacci(n):
    """Return list of first n Fibonacci numbers."""
    sequence = []
    a, b = 0, 1
    for _ in range(n):
        sequence.append(a)
        a, b = b, a + b
    return sequence

# Generate and display the first 10
result = fibonacci(10)
print("Fibonacci sequence:", result)
`,

  js: `// Debounce utility function
function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      fn.apply(this, args);
    }, delay);
  };
}

const handleSearch = debounce((query) => {
  console.log("Searching for:", query);
}, 400);

document.querySelector("#search").addEventListener("input", (e) => {
  handleSearch(e.target.value);
});
`,

  html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>My Page</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <header>
    <h1>Welcome to My Page</h1>
    <nav>
      <a href="/">Home</a>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
    </nav>
  </header>
  <main>
    <p>Hello, world! This is a sample HTML page.</p>
  </main>
  <footer>
    <p>&copy; 2025 My Website</p>
  </footer>
  <script src="script.js"></script>
</body>
</html>
`,
};

/* ── LANGUAGE MAP (file label → display name) ────────────────── */
const langMap = {
  "main.py":    "Python",
  "app.js":     "JavaScript",
  "index.html": "HTML",
  "style.css":  "CSS",
  "script.js":  "JavaScript",
  "App.jsx":    "JSX / React",
  "main.go":    "Go",
  "Main.java":  "Java",
};

/* ── INIT ────────────────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
  updateSpeedDisplay(speedSlider.value);
  updateEditorFilename();
  syncSliderFill();

  fileLabel.addEventListener("change", updateEditorFilename);
  speedSlider.addEventListener("input", syncSliderFill);
  showCursorCheck.addEventListener("change", toggleCursorVisibility);
});

/* ─────────────────────────────────────────────────────────────
   HELPER UTILITIES
───────────────────────────────────────────────────────────── */

/**
 * Update the speed badge label and slider gradient fill.
 * @param {string|number} val - The raw slider value (ms per char).
 */
function updateSpeedDisplay(val) {
  speedDisplay.textContent = `${val} ms`;
  syncSliderFill();
}

/** Sync the filled portion of the range slider via a CSS gradient. */
function syncSliderFill() {
  const min  = parseInt(speedSlider.min);
  const max  = parseInt(speedSlider.max);
  const val  = parseInt(speedSlider.value);
  const pct  = ((val - min) / (max - min)) * 100;
  speedSlider.style.background =
    `linear-gradient(to right, var(--accent-blue) ${pct}%, rgba(255,255,255,0.12) ${pct}%)`;
}

/** Reflect the selected file label in the editor titlebar + footer. */
function updateEditorFilename() {
  const label = fileLabel.value;
  editorFilename.textContent = label;
  langDisplay.textContent = langMap[label] || "Text";
}

/** Insert a sample snippet into the textarea. */
function insertSample(type) {
  const snippet = samples[type];
  if (!snippet) return;
  codeInput.value = snippet;
  codeInput.focus();

  // Auto-select the matching file label if possible
  if (type === "python") fileLabel.value = "main.py";
  if (type === "js")     fileLabel.value = "app.js";
  if (type === "html")   fileLabel.value = "index.html";
  updateEditorFilename();
}

/**
 * Toggle the blinking cursor's visibility based on the checkbox.
 */
function toggleCursorVisibility() {
  if (showCursorCheck.checked) {
    typingCursor.classList.remove("hidden");
  } else {
    typingCursor.classList.add("hidden");
  }
}

/**
 * Build the line-numbers column from a given line count.
 * @param {number} count - Total number of lines.
 * @param {number} activeLine - The currently active (latest) line (1-based).
 */
function updateLineNumbers(count, activeLine) {
  // Only rebuild if line count changed
  const current = lineNumbers.querySelectorAll(".line-num").length;
  if (current === count) {
    // just update active class
    lineNumbers.querySelectorAll(".line-num").forEach((el, i) => {
      el.classList.toggle("active", i + 1 === activeLine);
    });
    return;
  }

  const fragment = document.createDocumentFragment();
  for (let i = 1; i <= count; i++) {
    const span = document.createElement("span");
    span.className = "line-num" + (i === activeLine ? " active" : "");
    span.textContent = i;
    fragment.appendChild(span);
  }
  lineNumbers.replaceChildren(fragment);
}

/**
 * Set the status indicator (typing | paused | done | ready).
 * @param {'typing'|'paused'|'done'|'ready'} s
 */
function setStatus(s) {
  const labels = { typing: "Typing…", paused: "Paused", done: "Done", ready: "Ready" };
  statusDot.className = "status-dot" + (s !== "ready" ? ` ${s}` : "");
  statusText.textContent = labels[s] || "Ready";
}

/** Update the progress bar and labels. */
function updateProgress() {
  const total  = state.fullText.length;
  const done   = state.charIndex;
  const pct    = total > 0 ? Math.round((done / total) * 100) : 0;
  progressBar.style.width     = `${pct}%`;
  progressLabel.textContent   = `${pct}%`;
  charsTypedLabel.textContent = `${done} / ${total}`;
}

/**
 * Scroll the code output wrapper to the bottom smoothly.
 */
function autoScroll() {
  codeOutputWrapper.scrollTop = codeOutputWrapper.scrollHeight;
}

/* ─────────────────────────────────────────────────────────────
   BUTTON STATE MANAGEMENT
───────────────────────────────────────────────────────────── */
function setButtonStates({ typing = false, paused = false, done = false } = {}) {
  btnStart.disabled  = typing || paused;
  btnPause.disabled  = !typing || paused;
  btnResume.disabled = !paused;
  btnCopy.disabled   = !done;
}

/* ─────────────────────────────────────────────────────────────
   CORE ANIMATION FUNCTIONS
───────────────────────────────────────────────────────────── */

/**
 * startTyping()
 * Reads the textarea, resets the preview, then begins the animation.
 */
function startTyping() {
  const raw = codeInput.value;
  if (!raw.trim()) {
    shakeTextarea();
    return;
  }

  // Stop any running animation
  stopTimer();

  // Initialise state
  state.fullText  = raw;
  state.charIndex = 0;
  state.typedLines = 1;
  state.isPaused  = false;
  state.isTyping  = true;
  state.isDone    = false;

  // Clear preview
  codeOutput.textContent = "";
  codeOutput.appendChild(typingCursor);

  // Reset line numbers
  lineNumbers.innerHTML = '<span class="line-num active">1</span>';

  // Update footer stats
  charCountDisplay.textContent = `${raw.length} chars`;
  lineCountDisplay.textContent = `${raw.split("\n").length} lines`;

  setStatus("typing");
  setButtonStates({ typing: true });
  updateProgress();
  toggleCursorVisibility();

  scheduleNext();
}

/**
 * pauseTyping()
 * Pauses the animation at the current character position.
 */
function pauseTyping() {
  if (!state.isTyping || state.isPaused) return;
  stopTimer();
  state.isPaused = true;
  state.isTyping = false;
  setStatus("paused");
  setButtonStates({ paused: true });
}

/**
 * resumeTyping()
 * Resumes the animation from where it was paused.
 */
function resumeTyping() {
  if (!state.isPaused) return;
  state.isPaused = false;
  state.isTyping = true;
  setStatus("typing");
  setButtonStates({ typing: true });
  scheduleNext();
}

/**
 * resetTyping()
 * Clears the preview but keeps the input text intact.
 */
function resetTyping() {
  stopTimer();
  Object.assign(state, {
    charIndex: 0, typedLines: 1,
    isPaused: false, isTyping: false, isDone: false,
  });

  codeOutput.textContent = "";
  codeOutput.appendChild(typingCursor);
  lineNumbers.innerHTML = '<span class="line-num active">1</span>';

  progressBar.style.width     = "0%";
  progressLabel.textContent   = "0%";
  charsTypedLabel.textContent = "0 / 0";

  setStatus("ready");
  setButtonStates({});
}

/**
 * clearAll()
 * Clears both the input and the preview, fully resets state.
 */
function clearAll() {
  resetTyping();
  codeInput.value = "";
  state.fullText  = "";
  charCountDisplay.textContent = "0 chars";
  lineCountDisplay.textContent = "1 line";
  charsTypedLabel.textContent  = "0 / 0";
}

/**
 * copyOutput()
 * Copies the fully typed text to the clipboard.
 */
function copyOutput() {
  if (!state.isDone && state.charIndex === 0) return;
  const text = state.fullText.substring(0, state.charIndex);
  navigator.clipboard.writeText(text).then(showCopyToast).catch(() => {
    // Fallback for browsers without clipboard API
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity  = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showCopyToast();
  });
}

/* ─────────────────────────────────────────────────────────────
   INTERNAL ANIMATION ENGINE
───────────────────────────────────────────────────────────── */

/** Clear any pending timer. */
function stopTimer() {
  clearTimeout(state.timerId);
  state.timerId = null;
}

/**
 * Schedule the next character insertion after the configured delay.
 */
function scheduleNext() {
  const delay = parseInt(speedSlider.value, 10);
  state.timerId = setTimeout(typeNextChar, delay);
}

/**
 * typeNextChar()
 * Core function: inserts the next character into the preview.
 */
function typeNextChar() {
  if (!state.isTyping) return;

  const { fullText, charIndex } = state;

  if (charIndex >= fullText.length) {
    // Animation complete
    finishTyping();
    return;
  }

  const ch = fullText[charIndex];

  // Insert character as a text node BEFORE the cursor span
  if (ch === "\n") {
    // Insert a newline text node
    const br = document.createTextNode("\n");
    codeOutput.insertBefore(br, typingCursor);
    state.typedLines++;
    updateLineNumbers(state.typedLines, state.typedLines);
  } else {
    const textNode = document.createTextNode(ch);
    codeOutput.insertBefore(textNode, typingCursor);
  }

  state.charIndex++;
  updateProgress();
  autoScroll();

  scheduleNext();
}

/** Called when the last character has been typed. */
function finishTyping() {
  stopTimer();
  state.isTyping = false;
  state.isDone   = true;

  // Remove cursor after idle delay (it stays visible if checkbox is on)
  // But keep it during animation for realism
  setStatus("done");
  setButtonStates({ done: true });
  updateProgress();
}

/* ─────────────────────────────────────────────────────────────
   UI FEEDBACK
───────────────────────────────────────────────────────────── */

/** Shake the textarea briefly when the user tries to start with empty input. */
function shakeTextarea() {
  codeInput.style.transition   = "none";
  codeInput.style.borderColor  = "var(--accent-red)";
  codeInput.style.boxShadow    = "0 0 0 3px rgba(248,113,113,0.2)";
  setTimeout(() => {
    codeInput.style.transition  = "";
    codeInput.style.borderColor = "";
    codeInput.style.boxShadow   = "";
  }, 900);
  codeInput.focus();
}

/** Show a brief toast message when text is copied. */
function showCopyToast() {
  let toast = document.querySelector(".copy-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "copy-toast";
    toast.innerHTML = '<i class="bi bi-check-circle-fill"></i> Copied to clipboard!';
    document.body.appendChild(toast);
  }
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

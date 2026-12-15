import {
  MathExpressionError, evaluateExpression, parseExpression, formatExpression,
  differentiateExpression, integrateExpression, definiteIntegral, derivativeAt,
  findRoots, findStationaryPoints, solveQuadratic, solveLinearSystem2x2,
  calculateStatistics, sumExpression, calculateSequence
} from "./engine.js";
import {
  evaluateCalculatorExpression, makeFractionTemplate, formatComplex, calculateComplex,
  parseMatrix, calculateMatrix, solvePolynomial, estimateLimit
} from "./calculator.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const input = $("#expression-input");
const resultOutput = $("#result-output");
const errorOutput = $("#calc-error");
const STORAGE = { history: "orbit.history", memory: "orbit.memory", variables: "orbit.variables", theme: "orbit.theme", angle: "orbit.angle" };
let angleMode = localStorage.getItem(STORAGE.angle) || "DEG";
let answer = 0;
let memory = Number(localStorage.getItem(STORAGE.memory));
if (!Number.isFinite(memory)) memory = null;
let variables = readJSON(STORAGE.variables, {});
let history = readJSON(STORAGE.history, []);
answer = Number(history[0]?.value) || 0;
let currentResult = 0;
let integralMode = "definite";

function readJSON(key, fallback) {
  try { const parsed = JSON.parse(localStorage.getItem(key)); return parsed ?? fallback; }
  catch { return fallback; }
}
function options(extra = {}) { return { angleMode, variables: { ...variables, ans: answer }, ...extra }; }
function evaluate(source, additionalVariables = {}) {
  return evaluateCalculatorExpression(source, { angleMode, variables: { ...variables, ...additionalVariables }, answer }).value;
}
function displayNumber(value) {
  if (!Number.isFinite(value)) return "Undefined";
  if (Object.is(value, -0)) value = 0;
  if (Math.abs(value) !== 0 && (Math.abs(value) >= 1e12 || Math.abs(value) < 1e-8)) return value.toExponential(7).replace(/\.?0+e/, "e").replace("e+", "e");
  return Number(value.toPrecision(11)).toLocaleString("en-US", { useGrouping: false, maximumSignificantDigits: 11 });
}
function showError(message) {
  errorOutput.textContent = message;
  input.setAttribute("aria-invalid", "true");
}
function clearError() {
  errorOutput.textContent = "";
  input.removeAttribute("aria-invalid");
}
function saveHistory(expression, value) {
  history.unshift({ expression, value, time: Date.now() });
  history = history.slice(0, 30);
  localStorage.setItem(STORAGE.history, JSON.stringify(history));
  renderHistory();
}
function renderHistory() {
  const list = $("#history-list");
  if (!history.length) {
    list.innerHTML = '<p class="history-empty">Your calculations<br>will appear here.</p>';
    return;
  }
  list.replaceChildren(...history.map((item, index) => {
    const row = document.createElement("div");
    row.className = "history-entry";
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    row.setAttribute("aria-label", `Reuse ${item.expression} equals ${displayNumber(item.value)}`);
    const expression = document.createElement("div");
    expression.className = "history-expression";
    expression.textContent = item.expression;
    const answerLine = document.createElement("div");
    answerLine.className = "history-answer";
    const value = document.createElement("span");
    value.textContent = `= ${displayNumber(item.value)}`;
    const copy = document.createElement("button");
    copy.className = "history-copy";
    copy.title = "Copy result";
    copy.setAttribute("aria-label", "Copy this result");
    copy.textContent = "▢";
    copy.addEventListener("click", event => { event.stopPropagation(); copyText(displayNumber(item.value)); });
    answerLine.append(value, copy);
    row.append(expression, answerLine);
    const reuse = () => { input.value = item.expression; calculate(); };
    row.addEventListener("click", reuse);
    row.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); reuse(); } });
    return row;
  }));
}
function calculate() {
  clearError();
  const expression = input.value.trim();
  if (!expression) { showError("Enter an expression to calculate."); return; }
  try {
    let calculated;
    try {
      calculated = evaluateCalculatorExpression(expression, { angleMode, variables, answer });
    } catch (error) {
      const missing = error instanceof MathExpressionError && error.message.match(/^Variable “([a-z_]\w*)” has no value\.$/);
      if (!missing) throw error;
      const raw = window.prompt(`Enter a value for ${missing[1]}:`);
      if (raw === null || raw.trim() === "") throw new MathExpressionError(`Variable “${missing[1]}” has no value.`);
      const entered = evaluateCalculatorExpression(raw, { angleMode, variables, answer });
      variables = { ...entered.variables, [missing[1]]: entered.value };
      calculated = evaluateCalculatorExpression(expression, { angleMode, variables, answer });
    }
    const value = calculated.value;
    if (calculated.assigned) {
      variables = calculated.variables;
      localStorage.setItem(STORAGE.variables, JSON.stringify(variables));
      $("#variable-indicator").textContent = Object.keys(variables).length ? `Variables: ${Object.keys(variables).join(", ")}` : "";
      currentResult = value;
      answer = value;
      resultOutput.textContent = displayNumber(value);
      $("#expression-preview").textContent = `${calculated.assigned} stored`;
      saveHistory(expression, value);
      return;
    }
    variables = calculated.variables;
    currentResult = value;
    answer = value;
    resultOutput.textContent = displayNumber(value);
    $("#expression-preview").textContent = "Expression";
    saveHistory(expression, value);
    renderGraph();
  } catch (error) {
    showError(error instanceof Error ? error.message : "Unable to evaluate this expression.");
  }
}
function insertAtCursor(text) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.setRangeText(text, start, end, "end");
  input.focus();
  clearError();
}
function handleInsert(value) {
  if (value === "±") {
    const current = input.value.trim();
    input.value = current.startsWith("-(") && current.endsWith(")") ? current.slice(2, -1) : `-(${current || "0"})`;
    input.focus(); input.setSelectionRange(input.value.length, input.value.length);
    return;
  }
  if (value === "fraction") {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const selected = input.value.slice(start, end);
    const { text, cursorOffset } = makeFractionTemplate(selected);
    input.setRangeText(text, start, end, "end");
    const cursor = start + cursorOffset;
    input.setSelectionRange(cursor, cursor);
    input.focus();
    clearError();
    return;
  }
  const marker = value.indexOf("|");
  if (marker >= 0) {
    const position = (input.selectionStart ?? input.value.length) + marker;
    insertAtCursor(value.replace("|", ""));
    input.setSelectionRange(position, position);
    return;
  }
  insertAtCursor(value);
}
function copyText(text) {
  if (!navigator.clipboard?.writeText) { showError("Clipboard access is unavailable in this browser."); return; }
  navigator.clipboard.writeText(text).then(() => {
    const button = $("#copy-result");
    button.textContent = "✓";
    setTimeout(() => { button.textContent = "▢"; }, 1200);
  }).catch(() => showError("Could not copy to clipboard."));
}

$$("[data-view]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
$$("[data-switch]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.switch)));
function switchView(name) {
  $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === name));
  $$(".view-panel").forEach(panel => panel.classList.toggle("active", panel.id === `${name}-view`));
  $("#page-title").textContent = name === "calculator" ? "Calculator" : name === "graph" ? "Graphing" : "Analysis";
  if (name === "graph") { resizeCanvas(); renderGraph(); }
}
$$("[data-insert]").forEach(button => button.addEventListener("click", () => handleInsert(button.dataset.insert)));
$$("[data-insert-main]").forEach(button => button.addEventListener("click", () => { switchView("calculator"); handleInsert(button.dataset.insertMain); }));
$$("[data-action='calculate']").forEach(button => button.addEventListener("click", calculate));
$$("[data-action='clear']").forEach(button => button.addEventListener("click", () => {
  input.value = ""; resultOutput.textContent = "0"; $("#expression-preview").textContent = "Expression"; clearError(); input.focus();
}));
$$("[data-action='backspace']").forEach(button => button.addEventListener("click", () => {
  const start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? start;
  if (start !== end) input.setRangeText("", start, end, "end");
  else if (start > 0) input.setRangeText("", start - 1, start, "end");
  input.focus();
}));
$("#scientific-toggle").addEventListener("click", () => {
  const expanded = $("#scientific-toggle").getAttribute("aria-expanded") === "true";
  $("#scientific-toggle").setAttribute("aria-expanded", String(!expanded));
  $("#scientific-panel").hidden = expanded;
  $("#scientific-toggle").querySelector("span").textContent = expanded ? "+" : "−";
  $("#scientific-toggle .toggle-chevron").textContent = expanded ? "⌄" : "⌃";
});
input.addEventListener("keydown", event => {
  if (event.key === "Enter") { event.preventDefault(); calculate(); }
  else if (event.key === "Escape") { input.value = ""; resultOutput.textContent = "0"; clearError(); }
  else if (event.key === "ArrowRight" && input.selectionStart === input.selectionEnd
    && input.value.slice(input.selectionStart, input.selectionStart + 3) === ")/(") {
    event.preventDefault();
    input.setSelectionRange(input.selectionStart + 3, input.selectionStart + 3);
  }
});
$("#copy-result").addEventListener("click", () => copyText(displayNumber(currentResult)));
$("#angle-toggle").addEventListener("click", () => {
  angleMode = angleMode === "DEG" ? "RAD" : "DEG";
  $("#angle-label").textContent = angleMode;
  localStorage.setItem(STORAGE.angle, angleMode);
});
$("#theme-toggle").addEventListener("click", () => {
  document.documentElement.classList.toggle("light-theme");
  const light = document.documentElement.classList.contains("light-theme");
  $("#theme-toggle .theme-state").textContent = light ? "Light" : "Dark";
  localStorage.setItem(STORAGE.theme, light ? "light" : "dark");
  renderGraph();
});
if (localStorage.getItem(STORAGE.theme) === "light") {
  document.documentElement.classList.add("light-theme");
  $("#theme-toggle .theme-state").textContent = "Light";
}
if (angleMode !== "DEG") $("#angle-label").textContent = "RAD";
$("#memory-value").textContent = memory === null ? "No value stored" : displayNumber(memory);
$("#memory-store").addEventListener("click", () => { memory = currentResult; localStorage.setItem(STORAGE.memory, memory); $("#memory-value").textContent = displayNumber(memory); });
$("#memory-add").addEventListener("click", () => { memory = (memory ?? 0) + currentResult; localStorage.setItem(STORAGE.memory, memory); $("#memory-value").textContent = displayNumber(memory); });
$("#memory-clear").addEventListener("click", () => { memory = null; localStorage.removeItem(STORAGE.memory); $("#memory-value").textContent = "No value stored"; });
$("#memory-recall").addEventListener("click", () => {
  if (memory === null) { showError("Memory is empty. Store a value first."); input.focus(); return; }
  handleInsert(String(memory));
});
renderHistory();
$("#clear-history").addEventListener("click", () => {
  history = [];
  localStorage.removeItem(STORAGE.history);
  renderHistory();
});
$("#variable-indicator").textContent = Object.keys(variables).length ? `Variables: ${Object.keys(variables).join(", ")}` : "";

function updateQuickDerivative() {
  try { $("#quick-derivative").textContent = formatExpression(differentiateExpression($("#quick-function").value, "x", options())); }
  catch { $("#quick-derivative").textContent = "Unsupported expression"; }
}
$("#quick-function").addEventListener("input", updateQuickDerivative);
$("#quick-function").addEventListener("change", updateQuickDerivative);
$("#quick-function").addEventListener("keydown", event => { if (event.key === "Enter") runQuickAnalysis("differentiate"); });
$("#quick-lower").addEventListener("input", () => { $("#quick-integral").textContent = ""; });
$("#quick-upper").addEventListener("input", () => { $("#quick-integral").textContent = ""; });
$$("[data-quick]").forEach(button => button.addEventListener("click", () => runQuickAnalysis(button.dataset.quick)));
function runQuickAnalysis(type) {
  try {
    if (type === "differentiate") {
      const derivative = differentiateExpression($("#quick-function").value, "x", options());
      $("#quick-derivative").textContent = formatExpression(derivative);
      switchView("analysis");
      $("#diff-expression").value = $("#quick-function").value;
      $("#diff-output").querySelector("b").textContent = formatExpression(derivative);
    } else {
      const value = definiteIntegral($("#quick-function").value, $("#quick-lower").value, $("#quick-upper").value, options());
      $("#quick-integral").textContent = displayNumber(value);
    }
  } catch (error) {
    if (type === "differentiate") $("#quick-derivative").textContent = error.message;
    else $("#quick-integral").textContent = error.message;
  }
}

$("#differentiate-button").addEventListener("click", () => {
  try {
    const derivative = differentiateExpression($("#diff-expression").value, "x", options());
    const text = formatExpression(derivative);
    const at = Number($("#diff-point").value);
    const value = evaluateExpression(text, { ...variables, x: at, ans: answer }, options());
    $("#diff-output").innerHTML = "";
    const label = document.createElement("span"); label.textContent = "f′(x)";
    const result = document.createElement("b"); result.textContent = `${text}  ·  f′(${displayNumber(at)}) = ${displayNumber(value)}`;
    $("#diff-output").append(label, result);
  } catch (error) { setToolError("#diff-output", error.message); }
});
$$("[data-integral-mode]").forEach(button => button.addEventListener("click", () => {
  integralMode = button.dataset.integralMode;
  $$("[data-integral-mode]").forEach(item => item.classList.toggle("active", item === button));
  $("#integral-bounds").style.display = integralMode === "definite" ? "flex" : "none";
  $("#integrate-button").textContent = integralMode === "definite" ? "Evaluate integral   ↗" : "Find antiderivative   ↗";
  $("#integral-output").querySelector("b").textContent = "Enter a function to begin";
}));
$("#integrate-button").addEventListener("click", () => {
  try {
    let text;
    if (integralMode === "definite") {
      const value = definiteIntegral($("#integral-expression").value, $("#integral-lower").value, $("#integral-upper").value, options());
      text = displayNumber(value);
    } else {
      text = `${formatExpression(integrateExpression($("#integral-expression").value, "x", options()))} + C`;
    }
    setToolOutput("#integral-output", integralMode === "definite" ? "Definite integral" : "Antiderivative", text);
  } catch (error) { setToolError("#integral-output", error.message); }
});
$("#solve-roots").addEventListener("click", () => {
  try {
    const roots = findRoots($("#root-expression").value, $("#root-lower").value, $("#root-upper").value, options());
    setToolOutput("#root-output", "Real roots", roots.length ? roots.map(value => `x = ${displayNumber(value)}`).join(", ") : "No sign-changing roots found in this interval.");
  } catch (error) { setToolError("#root-output", error.message); }
});
$("#solve-quadratic").addEventListener("click", () => {
  try {
    const result = solveQuadratic($("#quad-a").value, $("#quad-b").value, $("#quad-c").value);
    const text = result.type === "all" ? "Every real number is a solution."
      : result.type === "none" ? "No solution."
        : result.type === "singular" ? "No unique solution."
          : result.type === "complex" ? result.roots.map(root => `${displayNumber(root.real)} ${root.imaginary < 0 ? "−" : "+"} ${displayNumber(Math.abs(root.imaginary))}i`).join(", ")
            : result.roots.map(root => `x = ${displayNumber(root)}`).join(", ");
    setToolOutput("#quadratic-output", result.type === "complex" ? "Complex roots" : "Roots", text);
  } catch (error) { setToolError("#quadratic-output", error.message); }
});
$("#solve-polynomial").addEventListener("click", () => {
  try {
    const coefficients = $("#polynomial-coefficients").value.split(/[,\s]+/).filter(Boolean).map(Number);
    const roots = solvePolynomial(coefficients);
    setToolOutput("#polynomial-output", `${roots.length} roots`, roots.map((root, index) => `x${index + 1} = ${formatComplex(root)}`).join("; "));
  } catch (error) { setToolError("#polynomial-output", error.message); }
});
$("#estimate-limit").addEventListener("click", () => {
  try {
    const value = estimateLimit($("#limit-expression").value, $("#limit-point").value, $("#limit-direction").value, options());
    setToolOutput("#limit-output", "Estimated limit", value === Infinity ? "+∞" : value === -Infinity ? "−∞" : displayNumber(value));
  } catch (error) { setToolError("#limit-output", error.message); }
});
$("#solve-system").addEventListener("click", () => {
  try {
    const solution = solveLinearSystem2x2(...["sys-a", "sys-b", "sys-c", "sys-d", "sys-e", "sys-f"].map(id => $(`#${id}`).value));
    setToolOutput("#system-output", solution.type === "unique" ? "Unique solution" : "No unique solution",
      solution.type === "unique" ? `x = ${displayNumber(solution.x)}, y = ${displayNumber(solution.y)}` : "The equations are dependent or inconsistent.");
  } catch (error) { setToolError("#system-output", error.message); }
});
function matrixResultText(value) {
  return Array.isArray(value) ? value.map(row => `[ ${row.map(displayNumber).join(", ")} ]`).join("   ") : displayNumber(value);
}
function updateMatrixControls() {
  const operation = $("#matrix-operation").value;
  $(".matrix-b-label").style.display = ["add", "subtract", "multiply"].includes(operation) ? "" : "none";
  $("#matrix-b").style.display = ["add", "subtract", "multiply"].includes(operation) ? "" : "none";
}
$("#matrix-operation").addEventListener("change", updateMatrixControls);
$("#calculate-matrix").addEventListener("click", () => {
  try {
    const operation = $("#matrix-operation").value;
    const matrixA = parseMatrix($("#matrix-a").value);
    const matrixB = ["add", "subtract", "multiply"].includes(operation) ? parseMatrix($("#matrix-b").value) : null;
    const result = calculateMatrix(matrixA, operation, matrixB);
    setToolOutput("#matrix-output", operation === "determinant" ? "det(A)" : "Result", matrixResultText(result));
  } catch (error) { setToolError("#matrix-output", error.message); }
});
function updateComplexControls() {
  const unary = ["sqrt", "exp", "log", "sin", "cos", "conjugate", "magnitude"].includes($("#complex-operation").value);
  $(".complex-b-row").style.display = unary ? "none" : "flex";
  $("#complex-operation").querySelector('[value="sin"]').textContent = "Sine of z₁ (radians)";
  $("#complex-operation").querySelector('[value="cos"]').textContent = "Cosine of z₁ (radians)";
}
$("#complex-operation").addEventListener("change", updateComplexControls);
$("#calculate-complex").addEventListener("click", () => {
  try {
    const result = calculateComplex(
      $("#complex-a-real").value, $("#complex-a-imag").value, $("#complex-operation").value,
      $("#complex-b-real").value, $("#complex-b-imag").value
    );
    setToolOutput("#complex-output", "Complex result", formatComplex(result));
  } catch (error) { setToolError("#complex-output", error.message); }
});
$("#calculate-statistics").addEventListener("click", () => {
  try {
    const values = $("#statistics-data").value.split(",").map(value => value.trim()).filter(Boolean).map(Number);
    const summary = calculateStatistics(values);
    const sample = summary.sampleSD === null ? "—" : displayNumber(summary.sampleSD);
    setToolOutput("#statistics-output", `${summary.count} values · μ / median`, `${displayNumber(summary.mean)} / ${displayNumber(summary.median)} · σ ${displayNumber(summary.populationSD)} · s ${sample}`);
  } catch (error) { setToolError("#statistics-output", error.message); }
});
$("#calculate-sum").addEventListener("click", () => {
  try {
    const value = sumExpression($("#sum-expression").value, $("#sum-lower").value, $("#sum-upper").value, options());
    setToolOutput("#sum-output", "Finite sum", displayNumber(value));
  } catch (error) { setToolError("#sum-output", error.message); }
});
function updateSequenceParameter() {
  $("#sequence-parameter-label").querySelector("span").textContent =
    $("#sequence-type").value === "arithmetic" ? "Difference d" : "Common ratio r";
}
$("#sequence-type").addEventListener("change", updateSequenceParameter);
$("#calculate-sequence").addEventListener("click", () => {
  try {
    const sequence = calculateSequence($("#sequence-type").value, $("#sequence-first").value, $("#sequence-parameter").value, $("#sequence-count").value);
    setToolOutput("#sequence-output", "nth term · sum", `${displayNumber(sequence.nthTerm)} · ${displayNumber(sequence.sum)}`);
  } catch (error) { setToolError("#sequence-output", error.message); }
});
updateMatrixControls();
updateComplexControls();
updateSequenceParameter();
function setToolOutput(selector, label, value) {
  const output = $(selector);
  output.innerHTML = "";
  const caption = document.createElement("span"); caption.textContent = label;
  const result = document.createElement("b"); result.textContent = value;
  output.append(caption, result);
}
function setToolError(selector, message) { setToolOutput(selector, "Error", message); }

const palette = ["#a994ff", "#64d3b1", "#f0b86f", "#75adff", "#f28caa"];
let graphFunctions = [{ id: 1, expression: "x^3 - 3x", color: palette[0], visible: true }];
let nextFunctionId = 2;
let graphBounds = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };
let dragging = null;
const canvas = $("#graph-canvas");
const context = canvas.getContext("2d");
function renderFunctionRows() {
  const list = $("#function-list");
  list.replaceChildren(...graphFunctions.map((fn, index) => {
    const row = document.createElement("div"); row.className = "function-row";
    const swatch = document.createElement("i"); swatch.className = "function-swatch"; swatch.style.background = fn.color;
    const label = document.createElement("span"); label.textContent = `f${index + 1}(x)`;
    const field = document.createElement("input"); field.value = fn.expression; field.setAttribute("aria-label", `Function ${index + 1}`); field.spellcheck = false;
    field.addEventListener("input", () => { fn.expression = field.value; $("#graph-status").textContent = "Function edited · plot to update"; });
    field.addEventListener("keydown", event => { if (event.key === "Enter") plotFunctions(); });
    const remove = document.createElement("button"); remove.className = "remove-function"; remove.textContent = "×"; remove.title = "Remove function"; remove.setAttribute("aria-label", `Remove function ${index + 1}`);
    remove.addEventListener("click", () => { graphFunctions = graphFunctions.filter(item => item !== fn); renderFunctionRows(); renderGraph(); });
    row.append(swatch, label, field, remove);
    return row;
  }));
}
function readBounds() {
  const newBounds = { xMin: Number($("#x-min").value), xMax: Number($("#x-max").value), yMin: Number($("#y-min").value), yMax: Number($("#y-max").value) };
  if (Object.values(newBounds).some(value => !Number.isFinite(value)) || newBounds.xMin >= newBounds.xMax || newBounds.yMin >= newBounds.yMax) {
    throw new MathExpressionError("Graph ranges must be finite, with each minimum less than its maximum.");
  }
  return newBounds;
}
function syncBoundsInputs() {
  $("#x-min").value = displayNumber(graphBounds.xMin);
  $("#x-max").value = displayNumber(graphBounds.xMax);
  $("#y-min").value = displayNumber(graphBounds.yMin);
  $("#y-max").value = displayNumber(graphBounds.yMax);
}
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * ratio); canvas.height = Math.round(rect.height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}
function drawGraph() {
  const rect = canvas.getBoundingClientRect();
  const width = rect.width, height = rect.height;
  if (!width || !height) return;
  graphBounds = readBounds();
  const { xMin, xMax, yMin, yMax } = graphBounds;
  const xPixel = x => (x - xMin) / (xMax - xMin) * width;
  const yPixel = y => height - (y - yMin) / (yMax - yMin) * height;
  const light = document.documentElement.classList.contains("light-theme");
  context.clearRect(0, 0, width, height);
  context.fillStyle = light ? "#fbfbfd" : "#15191f"; context.fillRect(0, 0, width, height);
  const xStep = niceStep((xMax - xMin) / 8), yStep = niceStep((yMax - yMin) / 8);
  context.lineWidth = 1;
  context.font = "9px 'DM Mono', monospace";
  for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
    const px = xPixel(x);
    context.strokeStyle = Math.abs(x) < xStep / 1000 ? (light ? "#bec2ca" : "#515660") : (light ? "#e9eaee" : "#252a32");
    context.beginPath(); context.moveTo(px, 0); context.lineTo(px, height); context.stroke();
    if (Math.abs(x) > xStep / 1000) { context.fillStyle = light ? "#8c929c" : "#717986"; context.fillText(displayNumber(x), px + 3, Math.max(12, Math.min(height - 4, yPixel(0) + 13))); }
  }
  for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
    const py = yPixel(y);
    context.strokeStyle = Math.abs(y) < yStep / 1000 ? (light ? "#bec2ca" : "#515660") : (light ? "#e9eaee" : "#252a32");
    context.beginPath(); context.moveTo(0, py); context.lineTo(width, py); context.stroke();
    if (Math.abs(y) > yStep / 1000) { context.fillStyle = light ? "#8c929c" : "#717986"; context.fillText(displayNumber(y), Math.max(3, Math.min(width - 28, xPixel(0) + 5)), py - 3); }
  }
  graphFunctions.forEach((fn, index) => {
    if (!fn.visible || !fn.expression.trim()) return;
    let tree;
    try { tree = parseExpression(fn.expression); } catch { return; }
    const derivative = $("#show-derivative").checked;
    drawCurve(x => evaluateExpression(fn.expression, { ...variables, x, ans: answer }, options()), fn.color, false);
    if (derivative) {
      try {
        const derivativeText = formatExpression(differentiateExpression(fn.expression, "x", options()));
        drawCurve(x => evaluateExpression(derivativeText, { ...variables, x, ans: answer }, options()), index % 2 === 0 ? "#65d1ae" : "#5fb9a9", true);
      } catch { /* An unsupported derivative does not prevent plotting the original function. */ }
    }
  });
  function drawCurve(fn, color, dashed) {
    context.beginPath(); context.strokeStyle = color; context.lineWidth = dashed ? 1.5 : 2;
    context.setLineDash(dashed ? [5, 5] : []);
    let started = false, previousY = null;
    for (let px = 0; px <= width; px += 1.5) {
      const x = xMin + px / width * (xMax - xMin);
      let y;
      try { y = fn(x); } catch { started = false; previousY = null; continue; }
      const py = yPixel(y);
      if (!Number.isFinite(py) || py < -height * 8 || py > height * 9 || (previousY !== null && Math.abs(py - previousY) > height * 1.5)) {
        started = false; previousY = py; continue;
      }
      if (!started) { context.moveTo(px, py); started = true; }
      else context.lineTo(px, py);
      previousY = py;
    }
    context.stroke(); context.setLineDash([]);
  }
}
function niceStep(raw) {
  const power = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-12)));
  const fraction = raw / power;
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * power;
}
function renderGraph() {
  try { drawGraph(); }
  catch (error) { $("#graph-status").textContent = error.message; }
}
function plotFunctions() {
  try {
    graphBounds = readBounds();
    for (const fn of graphFunctions) {
      if (fn.expression.trim()) parseExpression(fn.expression);
    }
    drawGraph();
    $("#graph-status").textContent = `${graphFunctions.length} function${graphFunctions.length === 1 ? "" : "s"} plotted`;
    $("#graph-findings").textContent = "Use the analysis buttons to find key features.";
  } catch (error) { $("#graph-status").textContent = error.message; }
}
renderFunctionRows();
$("#add-function").addEventListener("click", () => {
  graphFunctions.push({ id: nextFunctionId++, expression: "cos(x)", color: palette[(graphFunctions.length) % palette.length], visible: true });
  renderFunctionRows();
});
$("#plot-functions").addEventListener("click", plotFunctions);
["x-min", "x-max", "y-min", "y-max"].forEach(id => $(`#${id}`).addEventListener("change", () => { try { graphBounds = readBounds(); drawGraph(); } catch (error) { $("#graph-status").textContent = error.message; } }));
$("#show-derivative").addEventListener("change", () => drawGraph());
$("#graph-zoom-in").addEventListener("click", () => zoomGraph(.75));
$("#graph-zoom-out").addEventListener("click", () => zoomGraph(1.33));
$("#graph-reset").addEventListener("click", () => { graphBounds = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 }; syncBoundsInputs(); drawGraph(); });
function zoomGraph(factor, centerX = (graphBounds.xMin + graphBounds.xMax) / 2, centerY = (graphBounds.yMin + graphBounds.yMax) / 2) {
  const halfX = (graphBounds.xMax - graphBounds.xMin) * factor / 2;
  const halfY = (graphBounds.yMax - graphBounds.yMin) * factor / 2;
  graphBounds = { xMin: centerX - halfX, xMax: centerX + halfX, yMin: centerY - halfY, yMax: centerY + halfY };
  syncBoundsInputs(); drawGraph();
}
canvas.addEventListener("wheel", event => {
  event.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const x = graphBounds.xMin + (event.clientX - rect.left) / rect.width * (graphBounds.xMax - graphBounds.xMin);
  const y = graphBounds.yMax - (event.clientY - rect.top) / rect.height * (graphBounds.yMax - graphBounds.yMin);
  zoomGraph(event.deltaY < 0 ? .88 : 1.14, x, y);
}, { passive: false });
canvas.addEventListener("pointerdown", event => { dragging = { x: event.clientX, y: event.clientY, bounds: { ...graphBounds } }; canvas.setPointerCapture(event.pointerId); });
canvas.addEventListener("pointermove", event => {
  const rect = canvas.getBoundingClientRect();
  const x = graphBounds.xMin + (event.clientX - rect.left) / rect.width * (graphBounds.xMax - graphBounds.xMin);
  const y = graphBounds.yMax - (event.clientY - rect.top) / rect.height * (graphBounds.yMax - graphBounds.yMin);
  $("#graph-coordinate").textContent = `x: ${displayNumber(x)}   y: ${displayNumber(y)}`;
  if (dragging) {
    const dx = (event.clientX - dragging.x) / rect.width * (dragging.bounds.xMax - dragging.bounds.xMin);
    const dy = (event.clientY - dragging.y) / rect.height * (dragging.bounds.yMax - dragging.bounds.yMin);
    graphBounds = { xMin: dragging.bounds.xMin - dx, xMax: dragging.bounds.xMax - dx, yMin: dragging.bounds.yMin + dy, yMax: dragging.bounds.yMax + dy };
    syncBoundsInputs(); drawGraph(); return;
  }
  const tooltip = $("#graph-tooltip");
  const nearest = graphFunctions.map((fn, index) => {
    try { return { index, y: evaluateExpression(fn.expression, { ...variables, x, ans: answer }, options()) }; } catch { return null; }
  }).filter(item => item && Number.isFinite(item.y));
  tooltip.style.display = nearest.length ? "block" : "none";
  tooltip.style.left = `${Math.min(event.clientX - rect.left + 12, rect.width - 130)}px`;
  tooltip.style.top = `${Math.max(4, event.clientY - rect.top - 25)}px`;
  tooltip.textContent = nearest.map(item => `f${item.index + 1}(${displayNumber(x)}) = ${displayNumber(item.y)}`).join("   ·   ");
});
canvas.addEventListener("pointerup", () => { dragging = null; });
canvas.addEventListener("pointercancel", () => { dragging = null; });
$("#find-stationary").addEventListener("click", () => {
  try {
    graphBounds = readBounds();
    const points = graphFunctions.flatMap((fn, index) => findStationaryPoints(fn.expression, graphBounds.xMin, graphBounds.xMax, options()).map(point => ({ ...point, index })));
    if (!points.length) { $("#graph-findings").textContent = "No stationary points found in the visible x-range."; return; }
    $("#graph-findings").replaceChildren(...points.map(point => {
      const line = document.createElement("span"); line.className = "finding";
      const name = document.createElement("strong"); name.textContent = `f${point.index + 1} ${point.type}`;
      line.append(name, document.createTextNode(` at (${displayNumber(point.x)}, ${displayNumber(point.y)})`));
      return line;
    }));
    drawGraph();
    const rect = canvas.getBoundingClientRect();
    points.forEach(point => {
      const px = (point.x - graphBounds.xMin) / (graphBounds.xMax - graphBounds.xMin) * rect.width;
      const py = rect.height - (point.y - graphBounds.yMin) / (graphBounds.yMax - graphBounds.yMin) * rect.height;
      context.beginPath(); context.fillStyle = "#f3c66e"; context.strokeStyle = "#15191f"; context.lineWidth = 2;
      context.arc(px, py, 4.5, 0, Math.PI * 2); context.fill(); context.stroke();
    });
  } catch (error) { $("#graph-findings").textContent = error.message; }
});
$("#find-intercepts").addEventListener("click", () => {
  try {
    graphBounds = readBounds();
    const findings = graphFunctions.map((fn, index) => {
      const roots = findRoots(fn.expression, graphBounds.xMin, graphBounds.xMax, options());
      let yIntercept = "undefined";
      try { yIntercept = displayNumber(evaluateExpression(fn.expression, { ...variables, x: 0, ans: answer }, options())); } catch { /* zero may be outside the domain */ }
      return `f${index + 1}: x-intercepts ${roots.length ? roots.map(root => displayNumber(root)).join(", ") : "none found"} · y-intercept ${yIntercept}`;
    });
    $("#graph-findings").textContent = findings.join("   |   ");
  } catch (error) { $("#graph-findings").textContent = error.message; }
});
window.addEventListener("resize", () => { resizeCanvas(); drawGraph(); });
if ("ResizeObserver" in window) new ResizeObserver(() => { resizeCanvas(); drawGraph(); }).observe($("#graph-view"));
$("#graph-canvas").addEventListener("pointerleave", () => { if (!dragging) $("#graph-tooltip").style.display = "none"; });
updateQuickDerivative();
try {
  const derivative = formatExpression(differentiateExpression($("#diff-expression").value, "x", options()));
  $("#diff-output").querySelector("b").textContent = derivative;
} catch { /* The initial tool output remains instructional if the expression is invalid. */ }
renderGraph();

import { createProgramStepper } from "./interpreter.mjs";

const examples = {
  variables: `Algoritmo Variables
  Definir precio, cantidad Como Real
  precio <- 12.5
  cantidad <- 4
  Escribir "Total:", precio * cantidad
FinAlgoritmo`,
  condicional: `Algoritmo ClasificarNumero
  Definir numero Como Entero
  Leer numero
  Si numero MOD 2 = 0 Entonces
    Escribir numero, "es par"
  Sino
    Escribir numero, "es impar"
  FinSi
FinAlgoritmo`,
  bucles: `Algoritmo TablaDeMultiplicar
  Definir numero, i Como Entero
  Leer numero
  Para i <- 1 Hasta 10 Hacer
    Escribir numero, "x", i, "=", numero * i
  FinPara
FinAlgoritmo`,
  arreglos: `Algoritmo PromedioDeNotas
  Definir i, suma Como Entero
  Dimension notas[5]
  suma <- 0
  Para i <- 1 Hasta 5 Hacer
    Leer notas[i]
    suma <- suma + notas[i]
  FinPara
  Escribir "Promedio:", suma / 5
FinAlgoritmo`
};

const code = document.querySelector("#code");
const codeHighlight = document.querySelector("#code-highlight");
const commandSnippets = {
  escribir: { text: 'Escribir ""', cursorOffset: 10 },
  leer: { text: "Leer variable", placeholder: "variable" },
  asignar: { text: "variable <- valor", placeholder: "variable" },
  si: { text: "Si condicion Entonces\n    \nFinSi\n", placeholder: "condicion" },
  segun: { text: "Segun variable Hacer\n    valor:\n        \n    De Otro Modo:\n        \nFinSegun\n", placeholder: "variable" },
  mientras: { text: "Mientras condicion Hacer\n    \nFinMientras\n", placeholder: "condicion" },
  repetir: { text: "Repetir\n    \nHasta Que condicion\n", placeholder: "condicion" },
  para: { text: "Para i <- 1 Hasta 10 Hacer\n    \nFinPara\n", placeholder: "i" },
  funcion: { text: "Funcion resultado <- nombre(parametros)\n    \nFinFuncion\n", placeholder: "nombre" }
};
const runButton = document.querySelector("#run");
const status = document.querySelector("#status");
const statusIndicator = document.querySelector("#status-indicator");
const fileName = document.querySelector("#file-name");
const lineNumbers = document.querySelector("#line-numbers");
const saveStatus = document.querySelector("#save-status");
const workArea = document.querySelector(".work-area");
const stepPanel = document.querySelector("#step-panel");
const stepToggle = document.querySelector("#step-toggle");
const commandsToggle = document.querySelector("#commands-toggle");
const commandsPanel = document.querySelector("#commands-panel");
const editorColumn = document.querySelector(".editor-column");
const editorTitlebar = document.querySelector("#editor-titlebar");
const editorFloatToggle = document.querySelector("#editor-float-toggle");
const toolbarStepRun = document.querySelector("#toolbar-step-run");
const firstStepButton = document.querySelector("#first-step");
const evaluateButton = document.querySelector("#evaluate");
const speedInput = document.querySelector("#speed");
const speedValue = document.querySelector("#speed-value");
const executionConsole = document.querySelector("#execution-console");
const consoleTitlebar = document.querySelector("#console-titlebar");
const consoleFloatToggle = document.querySelector("#console-float-toggle");
const showTrace = document.querySelector("#show-trace");
const stepOutput = document.querySelector("#step-output");
const stepResult = document.querySelector("#step-result");
const stepVariables = document.querySelector("#step-variables");
const currentLine = document.querySelector("#current-line");
const stepDescription = document.querySelector("#step-description");
const consoleInputForm = document.querySelector("#console-input-form");
const inputPrompt = document.querySelector("#input-prompt");
const readValue = document.querySelector("#read-value");
let saveTimer;
let programStepper;
let pendingStep;
let autoEvaluating = false;
let autoEvaluationId = 0;
let pendingInputResolve;
let traceCurrentRun = true;
let startingRun = false;
let consoleTranscript = "";
let renderedOutputLength = 0;
const syntaxTokenPattern = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|\b(?:Verdadero|Falso)\b|\b(?:Entero|Real|Logico|Caracter|Cadena)\b|\b(?:Escribir\s+Sin\s+Saltar|Limpiar\s+Pantalla|Borrar\s+Pantalla|De\s+Otro\s+Modo|Hasta\s+Que|Con\s+Paso|Algoritmo|FinAlgoritmo|Proceso|FinProceso|SubProceso|FinSubProceso|Funcion|FinFuncion|Definir|Dimension|Como|Escribir|Leer|Si|Entonces|Sino|FinSi|Segun|Caso|FinSegun|Para|Hasta|Hacer|FinPara|Mientras|FinMientras|Repetir|Esperar|MOD|Y|O|NO)\b|\b(?:Abs|Redon|Trunc|RC|Sen|Cos|Tan|Asen|Acos|Atan|Ln|Log|Exp|Azar|Longitud|Subcadena|Mayusculas|Minusculas|ConvertirANumero|ConvertirATexto|Concatenar)(?=\s*\()|\b\d+(?:[.,]\d+)?\b|<-|<=|>=|<>|!=|==|[=+\-*\/%^<>]/gi;

function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
  return text.replace(/[&<>"']/g, (character) => entities[character]);
}

function renderCodeHighlight() {
  let html = "";
  let lastIndex = 0;
  for (const match of code.value.matchAll(syntaxTokenPattern)) {
    const token = match[0];
    const escapedToken = escapeHtml(token);
    let tokenClass = "keyword";
    if (token.startsWith("//")) tokenClass = "comment";
    else if (token.startsWith("\"") || token.startsWith("'")) tokenClass = "string";
    else if (/^(Verdadero|Falso)$/i.test(token)) tokenClass = "boolean";
    else if (/^(Entero|Real|Logico|Caracter|Cadena)$/i.test(token)) tokenClass = "type";
    else if (/^\d/.test(token)) tokenClass = "number";
    else if (/^(Abs|Redon|Trunc|RC|Sen|Cos|Tan|Asen|Acos|Atan|Ln|Log|Exp|Azar|Longitud|Subcadena|Mayusculas|Minusculas|ConvertirANumero|ConvertirATexto|Concatenar)$/i.test(token)) tokenClass = "function";
    else if (/^(<-|<=|>=|<>|!=|==|[=+\-*\/%^<>])$/.test(token)) tokenClass = "operator";
    html += escapeHtml(code.value.slice(lastIndex, match.index));
    html += `<span class="syntax-${tokenClass}">${escapedToken}</span>`;
    lastIndex = match.index + token.length;
  }
  html += escapeHtml(code.value.slice(lastIndex));
  codeHighlight.innerHTML = html;
}

function updateLineNumbers() {
  const count = code.value.split("\n").length;
  lineNumbers.innerHTML = Array.from({ length: count }, (_, index) => `<span data-line="${index + 1}">${index + 1}</span>`).join("");
  lineNumbers.scrollTop = code.scrollTop;
  renderCodeHighlight();
}

function insertCommandSnippet(command) {
  const snippet = commandSnippets[command];
  if (!snippet) return;
  const start = code.selectionStart;
  const end = code.selectionEnd;
  code.setRangeText(snippet.text, start, end, "end");
  if (snippet.placeholder) {
    const placeholderStart = start + snippet.text.indexOf(snippet.placeholder);
    code.setSelectionRange(placeholderStart, placeholderStart + snippet.placeholder.length);
  } else {
    const cursor = start + snippet.cursorOffset;
    code.setSelectionRange(cursor, cursor);
  }
  code.focus();
  code.dispatchEvent(new Event("input", { bubbles: true }));
}

function setSidePanel(panel) {
  const showSteps = panel === "steps";
  const showCommands = panel === "commands";
  stepPanel.hidden = !showSteps;
  commandsPanel.hidden = !showCommands;
  stepToggle.hidden = showSteps;
  commandsToggle.hidden = showCommands;
  stepToggle.setAttribute("aria-expanded", String(showSteps));
  commandsToggle.setAttribute("aria-expanded", String(showCommands));
  workArea.classList.toggle("has-commands-panel", showCommands);
}

setSidePanel("steps");

function markCurrentLine(line) {
  lineNumbers.querySelectorAll(".is-active").forEach((number) => number.classList.remove("is-active"));
  const activeNumber = lineNumbers.querySelector(`[data-line="${line}"]`);
  if (!activeNumber) return;
  activeNumber.classList.add("is-active");
  const lineHeight = Number.parseFloat(getComputedStyle(code).lineHeight);
  const lineTop = (line - 1) * lineHeight;
  codeHighlight.classList.add("has-active-line");
  codeHighlight.style.setProperty("--active-line-top", `${7 + lineTop}px`);
  if (lineTop < code.scrollTop || lineTop + lineHeight > code.scrollTop + code.clientHeight) {
    code.scrollTop = Math.max(0, lineTop - lineHeight * 2);
  }
  lineNumbers.scrollTop = code.scrollTop;
}

function clearCurrentLine() {
  clearLineMarker();
  currentLine.textContent = "Línea —";
}

function clearLineMarker() {
  lineNumbers.querySelectorAll(".is-active").forEach((number) => number.classList.remove("is-active"));
  codeHighlight.classList.remove("has-active-line");
  codeHighlight.style.removeProperty("--active-line-top");
}

function constrainFloatingWindow(element) {
  if (!element.classList.contains("is-floating")) return;
  const rect = element.getBoundingClientRect();
  element.style.right = "auto";
  element.style.bottom = "auto";
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
  element.style.left = `${Math.max(0, Math.min(rect.left, window.innerWidth - rect.width))}px`;
  element.style.top = `${Math.max(30, Math.min(rect.top, window.innerHeight - rect.height))}px`;
}

function makeWindowDraggable(element, titlebar) {
  let drag;
  titlebar.addEventListener("pointerdown", (event) => {
    if (!element.classList.contains("is-floating") || event.button !== 0 || event.target.closest("button")) return;
    const rect = element.getBoundingClientRect();
    element.style.right = "auto";
    element.style.bottom = "auto";
    element.style.width = `${rect.width}px`;
    element.style.height = `${rect.height}px`;
    element.style.left = `${rect.left}px`;
    element.style.top = `${rect.top}px`;
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
    titlebar.setPointerCapture(event.pointerId);
  });
  titlebar.addEventListener("pointermove", (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const rect = element.getBoundingClientRect();
    element.style.left = `${Math.max(0, Math.min(window.innerWidth - rect.width, drag.left + event.clientX - drag.x))}px`;
    element.style.top = `${Math.max(30, Math.min(window.innerHeight - rect.height, drag.top + event.clientY - drag.y))}px`;
  });
  titlebar.addEventListener("pointerup", (event) => {
    if (drag?.pointerId === event.pointerId) drag = undefined;
  });
  titlebar.addEventListener("pointercancel", () => { drag = undefined; });
  window.addEventListener("resize", () => constrainFloatingWindow(element));
}

function toggleFloatingWindow(element, button, dockLabel, floatLabel) {
  const floating = element.classList.toggle("is-floating");
  element.style.left = "";
  element.style.top = "";
  element.style.right = "";
  element.style.bottom = "";
  element.style.width = "";
  element.style.height = "";
  button.textContent = floating ? "▱" : "□";
  button.setAttribute("aria-label", floating ? dockLabel : floatLabel);
  button.title = floating ? dockLabel : floatLabel;
  if (floating) constrainFloatingWindow(element);
}

function setStatus(message, failed = false) {
  status.textContent = message;
  statusIndicator.classList.toggle("error", failed);
}

function setEvaluateLabel(label) {
  evaluateButton.querySelector(".button-label").textContent = label;
}

function updateConsoleOutput(emptyMessage = "La consola está lista.") {
  const output = programStepper?.state.output || "";
  if (output.length > renderedOutputLength) {
    consoleTranscript += output.slice(renderedOutputLength);
    renderedOutputLength = output.length;
  }
  stepResult.textContent = consoleTranscript || emptyMessage;
  stepResult.scrollTop = stepResult.scrollHeight;
}

async function runNormally() {
  traceCurrentRun = false;
  runButton.disabled = true;
  runButton.innerHTML = '<span aria-hidden="true">▶</span><span class="button-label">Ejecutando...</span>';
  try {
    await startStepSession(false);
    let executedSteps = 0;
    while (programStepper) {
      const state = programStepper.state;
      const previousOutput = state.output;
      await advanceOneStep();
      executedSteps += 1;
      if (!programStepper || state.output !== previousOutput || executedSteps % 200 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
  } finally {
    runButton.disabled = false;
    runButton.innerHTML = '<span aria-hidden="true">▶</span><span class="button-label">Comenzar</span>';
  }
}

function renderStepState(event) {
  const state = programStepper.state;
  stepOutput.hidden = false;
  stepResult.classList.remove("console-error");
  updateConsoleOutput();
  const variables = Array.from(state.variables.entries()).map(([name, value]) => {
    const formattedValue = value === null ? "Sin asignar" : typeof value === "boolean" ? (value ? "Verdadero" : "Falso") : Array.isArray(value) ? JSON.stringify(value) : String(value);
    return `${name} = ${formattedValue}`;
  });
  stepVariables.textContent = variables.length ? variables.join("\n") : "Todavía no hay variables.";
  currentLine.textContent = `Línea ${event.line}`;
  stepDescription.textContent = event.type === "read" ? `Esperando dato para ${event.target}` : ({
    noop: "Inicio del algoritmo",
    end: "Fin del algoritmo",
    define: "Definir variables",
    dimension: "Dimensionar arreglo",
    assign: "Asignar valor",
    write: "Escribir salida",
    if: "Evaluar condición Si",
    while: "Evaluar condición Mientras",
    repeat: "Iniciar repetición",
    "repeat-condition": "Evaluar Hasta Que",
    for: "Avanzar ciclo Para"
  })[event.action] || "Ejecutar instrucción";
  if (traceCurrentRun && showTrace.checked) markCurrentLine(event.line);
  else clearCurrentLine();
  currentLine.textContent = `Línea ${event.line}`;
  setStatus(event.type === "read"
    ? `Esperando dato para ${event.target}`
    : `${traceCurrentRun ? "Paso a paso" : "Ejecutando"} · línea ${event.line}`);
}

function renderStepSnapshot() {
  if (!programStepper) return;
  updateConsoleOutput("El algoritmo terminó sin generar salida.");
  const state = programStepper.state;
  const variables = Array.from(state.variables.entries()).map(([name, value]) => {
    const formattedValue = value === null ? "Sin asignar" : typeof value === "boolean" ? (value ? "Verdadero" : "Falso") : Array.isArray(value) ? JSON.stringify(value) : String(value);
    return `${name} = ${formattedValue}`;
  });
  stepVariables.textContent = variables.length ? variables.join("\n") : "Todavía no hay variables.";
}

function finishStepSession() {
  renderStepSnapshot();
  const finalLine = programStepper?.state.line;
  currentLine.textContent = finalLine ? `Finalizado · línea ${finalLine}` : "Finalizado";
  stepDescription.textContent = "Algoritmo completado";
  programStepper = undefined;
  pendingStep = undefined;
  autoEvaluating = false;
  firstStepButton.disabled = false;
  evaluateButton.disabled = true;
  setEvaluateLabel("Continuar");
  consoleInputForm.hidden = true;
  setStatus(traceCurrentRun ? "Ejecución paso a paso finalizada" : "Ejecución finalizada correctamente");
}

function failStepSession(error) {
  const message = error instanceof Error ? error.message : String(error);
  const line = message.match(/Línea\s+(\d+)/i)?.[1];
  stepOutput.hidden = false;
  stepResult.textContent = consoleTranscript ? `${consoleTranscript}\n${message}` : message;
  stepResult.scrollTop = stepResult.scrollHeight;
  stepResult.classList.add("console-error");
  consoleInputForm.hidden = true;
  stepDescription.textContent = "Error de ejecución";
  currentLine.textContent = line ? `Error · línea ${line}` : "Error";
  if (line && traceCurrentRun && showTrace.checked) markCurrentLine(Number(line));
  programStepper = undefined;
  pendingStep = undefined;
  autoEvaluating = false;
  firstStepButton.disabled = false;
  evaluateButton.disabled = true;
  setEvaluateLabel("Continuar");
  setStatus(message, true);
}

function requestReadValue(event) {
  inputPrompt.textContent = `Línea ${event.line}: ingresa un valor para "${event.target}".`;
  readValue.value = "";
  consoleInputForm.hidden = false;
  readValue.focus();
  return new Promise((resolve) => {
    pendingInputResolve = resolve;
  });
}

function resolveReadValue(value) {
  if (!pendingInputResolve) return;
  const resolve = pendingInputResolve;
  pendingInputResolve = undefined;
  consoleInputForm.hidden = true;
  if (value !== null) {
    consoleTranscript += `> ${value}\n`;
    stepResult.textContent = consoleTranscript;
    stepResult.scrollTop = stepResult.scrollHeight;
  }
  resolve(value);
}

async function showStepResult(result) {
  if (!programStepper) return;
  if (result.done) {
    finishStepSession();
    return;
  }
  pendingStep = result.value;
  renderStepState(pendingStep);
  if (pendingStep.type === "read") {
    const value = await requestReadValue(pendingStep);
    if (!programStepper) return;
    if (value === null) {
      discardStepSession();
      setStatus(traceCurrentRun ? "Ejecución paso a paso cancelada" : "Ejecución cancelada");
      return;
    }
    await showStepResult(programStepper.iterator.next(value));
  }
}

function discardStepSession() {
  autoEvaluating = false;
  autoEvaluationId += 1;
  firstStepButton.disabled = false;
  evaluateButton.disabled = true;
  setEvaluateLabel("Continuar");
  programStepper = undefined;
  pendingStep = undefined;
  stepOutput.hidden = true;
  clearCurrentLine();
  if (pendingInputResolve) resolveReadValue(null);
}

async function startStepSession(trace = true) {
  setSidePanel("steps");
  discardStepSession();
  traceCurrentRun = trace;
  firstStepButton.disabled = !trace;
  evaluateButton.disabled = !trace;
  workArea.classList.add("is-stepping");
  stepOutput.hidden = false;
  consoleTranscript = "";
  renderedOutputLength = 0;
  stepResult.textContent = "Ejecutando...";
  stepResult.classList.remove("console-error");
  stepVariables.textContent = "Todavía no hay variables.";
  consoleInputForm.hidden = true;
  try {
    programStepper = createProgramStepper(code.value);
    await showStepResult(programStepper.iterator.next());
    if (programStepper && traceCurrentRun) {
      setStatus(`Listo en la línea ${pendingStep?.line ?? 1}. Usa Siguiente paso o Continuar.`);
    }
  } catch (error) {
    failStepSession(error);
  }
}

async function advanceOneStep() {
  if (!programStepper) {
    await startStepSession();
    return;
  }
  if (pendingStep?.type !== "step") return;
  try {
    await showStepResult(programStepper.iterator.next());
  } catch (error) {
    failStepSession(error);
  }
}

async function evaluateSteps() {
  if (autoEvaluating) {
    autoEvaluating = false;
    autoEvaluationId += 1;
    firstStepButton.disabled = false;
    setEvaluateLabel("Continuar");
    setStatus("Pausado. Puedes avanzar con Siguiente paso o continuar.");
    return;
  }
  if (!programStepper) await startStepSession();
  if (!programStepper) return;
  const evaluationId = ++autoEvaluationId;
  autoEvaluating = true;
  firstStepButton.disabled = true;
  setEvaluateLabel("Pausar");
  const delays = [1500, 700, 160];
  try {
    while (autoEvaluating && evaluationId === autoEvaluationId && programStepper) {
      await new Promise((resolve) => setTimeout(resolve, delays[Number(speedInput.value) - 1]));
      if (autoEvaluating && evaluationId === autoEvaluationId && programStepper) await advanceOneStep();
    }
  } finally {
    if (evaluationId === autoEvaluationId) {
      autoEvaluating = false;
      firstStepButton.disabled = false;
      setEvaluateLabel("Continuar");
    }
  }
}

async function startAutomaticStepping() {
  if (startingRun || autoEvaluating) return;
  startingRun = true;
  try {
    await startStepSession(true);
    if (programStepper) {
      setStatus("Recorriendo automáticamente; usa Continuar para pausar o reanudar.");
      await evaluateSteps();
    }
  } finally {
    startingRun = false;
  }
}

async function runFromControls() {
  if (startingRun || autoEvaluating) return;
  startingRun = true;
  try {
    await runNormally();
  } finally {
    startingRun = false;
  }
}

function newFile() {
  code.value = "Algoritmo sin_titulo\n\nFinAlgoritmo";
  fileName.textContent = "sin_titulo.psc";
  updateLineNumbers();
  save();
  setStatus("Nuevo algoritmo");
  code.focus();
}

function save() {
  try {
    localStorage.setItem("pseint-web-code", code.value);
    saveStatus.textContent = "Cambios guardados";
  } catch {
    saveStatus.textContent = "No se pudo guardar en este dispositivo";
  }
}

try {
  code.value = localStorage.getItem("pseint-web-code") || "Algoritmo sin_titulo\n\nFinAlgoritmo";
} catch {
  code.value = "Algoritmo sin_titulo\n\nFinAlgoritmo";
  saveStatus.textContent = "El almacenamiento local no está disponible";
}
updateLineNumbers();

code.addEventListener("input", () => {
  updateLineNumbers();
  if (programStepper) {
    discardStepSession();
    if (traceCurrentRun) setStatus("Código modificado; inicia una nueva ejecución.");
  }
  saveStatus.textContent = "Guardando…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
});
code.addEventListener("scroll", () => {
  lineNumbers.scrollTop = code.scrollTop;
  codeHighlight.scrollTop = code.scrollTop;
  codeHighlight.scrollLeft = code.scrollLeft;
});
code.addEventListener("keydown", (event) => {
  if (event.key === "Tab") {
    event.preventDefault();
    const start = code.selectionStart;
    const end = code.selectionEnd;
    code.setRangeText("  ", start, end, "end");
    code.dispatchEvent(new Event("input"));
  }
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runFromControls();
  }
});
runButton.addEventListener("click", runFromControls);
document.querySelector("#toolbar-run").addEventListener("click", runFromControls);
document.querySelector("#menu-run").addEventListener("click", runFromControls);
firstStepButton.addEventListener("click", advanceOneStep);
evaluateButton.addEventListener("click", evaluateSteps);
toolbarStepRun.addEventListener("click", startAutomaticStepping);
editorFloatToggle.addEventListener("click", () => toggleFloatingWindow(editorColumn, editorFloatToggle, "Acoplar editor", "Hacer flotante el editor"));
consoleFloatToggle.addEventListener("click", () => toggleFloatingWindow(executionConsole, consoleFloatToggle, "Acoplar consola", "Hacer flotante la consola"));
makeWindowDraggable(editorColumn, editorTitlebar);
makeWindowDraggable(executionConsole, consoleTitlebar);
showTrace.addEventListener("change", () => {
  if (showTrace.checked && pendingStep) markCurrentLine(pendingStep.line);
  else clearLineMarker();
});
speedInput.addEventListener("input", () => {
  speedValue.textContent = ["Lenta", "Media", "Rápida"][Number(speedInput.value) - 1];
});
document.querySelector("#new-file").addEventListener("click", newFile);
document.querySelector("#toolbar-new").addEventListener("click", newFile);
document.querySelector("#close-tab").addEventListener("click", newFile);
document.querySelector("#menu-open").addEventListener("click", () => document.querySelector("#open-file").click());
document.querySelector("#menu-save").addEventListener("click", () => document.querySelector("#download").click());
document.querySelector("#select-all").addEventListener("click", () => {
  code.focus();
  code.select();
});
document.querySelector("#font-size").addEventListener("input", (event) => {
  code.style.fontSize = `${event.target.value}px`;
  codeHighlight.style.fontSize = `${event.target.value}px`;
});
commandsToggle.addEventListener("click", () => {
  setSidePanel("commands");
  commandsPanel.querySelector(".command-item").focus();
});
stepToggle.addEventListener("click", () => {
  setSidePanel("steps");
  runButton.focus();
});
document.querySelector("#step-panel-close").addEventListener("click", () => {
  setSidePanel(null);
  stepToggle.focus();
});
document.querySelector("#commands-close").addEventListener("click", () => {
  setSidePanel("steps");
  runButton.focus();
});
document.querySelectorAll(".command-item").forEach((button) => {
  button.addEventListener("click", () => insertCommandSnippet(button.dataset.command));
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !commandsPanel.hidden) {
    setSidePanel("steps");
    runButton.focus();
  }
});
function showHelp(event) {
  event.preventDefault();
  const help = document.querySelector("#ayuda");
  help.hidden = false;
  help.scrollIntoView({ behavior: "smooth" });
}
document.querySelector("#help-button").addEventListener("click", showHelp);
document.querySelectorAll('a[href="#ayuda"]').forEach((link) => link.addEventListener("click", showHelp));
document.querySelector("#close-help").addEventListener("click", () => {
  document.querySelector("#ayuda").hidden = true;
});
document.querySelector("#console-input-form").addEventListener("submit", (event) => {
  event.preventDefault();
  resolveReadValue(readValue.value);
});
document.querySelector("#cancel-console-input").addEventListener("click", () => resolveReadValue(null));
document.querySelector("#examples").addEventListener("change", (event) => {
  if (!event.target.value) return;
  code.value = examples[event.target.value];
  fileName.textContent = `${event.target.value}.psc`;
  updateLineNumbers();
  save();
  setStatus("Ejemplo cargado");
  event.target.value = "";
});
document.querySelector("#download").addEventListener("click", () => {
  const blob = new Blob([code.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName.textContent.endsWith(".psc") ? fileName.textContent : "mi_algoritmo.psc";
  link.click();
  URL.revokeObjectURL(url);
});
const fileInput = document.querySelector("#file-input");
document.querySelector("#open-file").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    code.value = await file.text();
    fileName.textContent = file.name;
    updateLineNumbers();
    save();
    setStatus("Archivo cargado");
  } catch (error) {
    setStatus(`No se pudo abrir el archivo: ${error.message}`, true);
  } finally {
    fileInput.value = "";
  }
});
workArea.classList.add("is-stepping");

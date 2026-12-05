import { createProgramStepper, runProgram } from "./interpreter.mjs";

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
const input = document.querySelector("#program-input");
const output = document.querySelector("#output");
const outputModal = document.querySelector("#output-modal");
const inputModal = document.querySelector("#input-modal");
const runButton = document.querySelector("#run");
const status = document.querySelector("#status");
const statusIndicator = document.querySelector("#status-indicator");
const fileName = document.querySelector("#file-name");
const lineNumbers = document.querySelector("#line-numbers");
const saveStatus = document.querySelector("#save-status");
const workArea = document.querySelector(".work-area");
const stepMode = document.querySelector("#step-mode");
const firstStepButton = document.querySelector("#first-step");
const evaluateButton = document.querySelector("#evaluate");
const speedInput = document.querySelector("#speed");
const speedValue = document.querySelector("#speed-value");
const showTrace = document.querySelector("#show-trace");
const stepOutput = document.querySelector("#step-output");
const stepResult = document.querySelector("#step-result");
const stepVariables = document.querySelector("#step-variables");
const currentLine = document.querySelector("#current-line");
const stepDescription = document.querySelector("#step-description");
const inputPrompt = document.querySelector("#input-prompt");
const readValue = document.querySelector("#read-value");
let saveTimer;
let programStepper;
let pendingStep;
let autoEvaluating = false;
let autoEvaluationId = 0;
let pendingInputResolve;

function updateLineNumbers() {
  const count = code.value.split("\n").length;
  lineNumbers.innerHTML = Array.from({ length: count }, (_, index) => `<span data-line="${index + 1}">${index + 1}</span>`).join("");
  lineNumbers.scrollTop = code.scrollTop;
}

function markCurrentLine(line) {
  lineNumbers.querySelectorAll(".is-active").forEach((number) => number.classList.remove("is-active"));
  const activeNumber = lineNumbers.querySelector(`[data-line="${line}"]`);
  if (!activeNumber) return;
  activeNumber.classList.add("is-active");
  const lineHeight = Number.parseFloat(getComputedStyle(code).lineHeight);
  const lineTop = (line - 1) * lineHeight;
  code.classList.add("has-active-line");
  code.style.setProperty("--active-line-top", `${7 + lineTop}px`);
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
  code.classList.remove("has-active-line");
  code.style.removeProperty("--active-line-top");
}

function setStatus(message, failed = false) {
  status.textContent = message;
  statusIndicator.classList.toggle("error", failed);
}

function setEvaluateLabel(label) {
  evaluateButton.querySelector(".button-label").textContent = label;
}

function runNormally() {
  runButton.disabled = true;
  runButton.textContent = "Ejecutando...";
  output.classList.remove("console-error");
  try {
    const result = runProgram(code.value, input.value);
    output.textContent = result.output || "El algoritmo terminó sin generar salida.";
    setStatus("Ejecución finalizada correctamente");
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : String(error);
    output.classList.add("console-error");
    setStatus("Revisa el código o los datos de entrada", true);
  } finally {
    runButton.disabled = false;
    runButton.innerHTML = '<span aria-hidden="true">▶</span><span class="button-label">Comenzar</span>';
  }
  if (!outputModal.open) outputModal.showModal();
}

function renderStepState(event) {
  const state = programStepper.state;
  stepOutput.hidden = false;
  stepResult.classList.remove("console-error");
  stepResult.textContent = state.output || "Todavía no hay salida.";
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
  if (showTrace.checked) markCurrentLine(event.line);
  else clearCurrentLine();
  currentLine.textContent = `Línea ${event.line}`;
  setStatus(event.type === "read" ? `Esperando dato en la línea ${event.line}` : `Paso a paso · línea ${event.line}`);
}

function renderStepSnapshot() {
  if (!programStepper) return;
  const state = programStepper.state;
  stepResult.textContent = state.output || "Todavía no hay salida.";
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
  setEvaluateLabel("Continuar");
  setStatus("Ejecución paso a paso finalizada");
}

function failStepSession(error) {
  const message = error instanceof Error ? error.message : String(error);
  const line = message.match(/Línea\s+(\d+)/i)?.[1];
  stepOutput.hidden = false;
  stepResult.textContent = message;
  stepResult.classList.add("console-error");
  stepDescription.textContent = "Error de ejecución";
  currentLine.textContent = line ? `Error · línea ${line}` : "Error";
  if (line && showTrace.checked) markCurrentLine(Number(line));
  programStepper = undefined;
  pendingStep = undefined;
  autoEvaluating = false;
  setEvaluateLabel("Continuar");
  setStatus(message, true);
}

function requestReadValue(event) {
  inputPrompt.textContent = `Línea ${event.line}: ingresa un valor para "${event.target}".`;
  readValue.value = "";
  inputModal.showModal();
  readValue.focus();
  return new Promise((resolve) => {
    pendingInputResolve = resolve;
  });
}

function resolveReadValue(value) {
  if (!pendingInputResolve) return;
  const resolve = pendingInputResolve;
  pendingInputResolve = undefined;
  inputModal.close();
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
      setStatus("Ejecución paso a paso cancelada");
      return;
    }
    await showStepResult(programStepper.iterator.next(value));
  }
}

function discardStepSession() {
  autoEvaluating = false;
  autoEvaluationId += 1;
  setEvaluateLabel("Continuar");
  programStepper = undefined;
  pendingStep = undefined;
  stepOutput.hidden = true;
  clearCurrentLine();
  if (pendingInputResolve) resolveReadValue(null);
}

async function startStepSession() {
  discardStepSession();
  workArea.classList.add("is-stepping");
  stepOutput.hidden = false;
  stepResult.textContent = "";
  stepVariables.textContent = "Todavía no hay variables.";
  try {
    programStepper = createProgramStepper(code.value);
    await showStepResult(programStepper.iterator.next());
    if (programStepper) setStatus(`Pausado en la línea ${pendingStep?.line ?? 1}. Pulsa Primer Paso o Continuar.`);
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
    setEvaluateLabel("Continuar");
    return;
  }
  if (!programStepper) await startStepSession();
  if (!programStepper) return;
  const evaluationId = ++autoEvaluationId;
  autoEvaluating = true;
  setEvaluateLabel("Pausar");
  const delays = [1000, 500, 150];
  try {
    while (autoEvaluating && evaluationId === autoEvaluationId && programStepper) {
      await new Promise((resolve) => setTimeout(resolve, delays[Number(speedInput.value) - 1]));
      if (autoEvaluating && evaluationId === autoEvaluationId && programStepper) await advanceOneStep();
    }
  } finally {
    if (evaluationId === autoEvaluationId) {
      autoEvaluating = false;
      setEvaluateLabel("Continuar");
    }
  }
}

async function runFromControls() {
  if (stepMode.checked) {
    await startStepSession();
    if (programStepper) await evaluateSteps();
  } else {
    runNormally();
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
input.value = "8\n6\n9\n7\n10";
updateLineNumbers();

code.addEventListener("input", () => {
  updateLineNumbers();
  if (programStepper) {
    discardStepSession();
    if (stepMode.checked) setStatus("Código modificado; inicia una nueva ejecución.");
  }
  saveStatus.textContent = "Guardando…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
});
code.addEventListener("scroll", () => { lineNumbers.scrollTop = code.scrollTop; });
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
stepMode.addEventListener("change", () => {
  const enabled = stepMode.checked;
  firstStepButton.disabled = !enabled;
  evaluateButton.disabled = !enabled;
  speedInput.disabled = !enabled;
  showTrace.disabled = !enabled;
  discardStepSession();
  workArea.classList.toggle("is-stepping", enabled);
  if (enabled) {
    stepOutput.hidden = false;
    setStatus("Modo paso a paso activado. Pulsa Comenzar para recorrer el algoritmo automáticamente.");
  } else {
    setStatus("Modo de ejecución normal");
  }
});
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
document.querySelector("#clear-output").addEventListener("click", () => {
  output.textContent = "";
  output.classList.remove("console-error");
  setStatus("Salida limpiada");
});
document.querySelector("#close-output").addEventListener("click", () => outputModal.close());
document.querySelector("#dismiss-output").addEventListener("click", () => outputModal.close());
outputModal.addEventListener("click", (event) => {
  if (event.target === outputModal) outputModal.close();
});
document.querySelector("#input-form").addEventListener("submit", (event) => {
  event.preventDefault();
  resolveReadValue(readValue.value);
});
document.querySelector("#cancel-input").addEventListener("click", () => resolveReadValue(null));
inputModal.addEventListener("cancel", (event) => {
  event.preventDefault();
  resolveReadValue(null);
});
inputModal.addEventListener("click", (event) => {
  if (event.target === inputModal) resolveReadValue(null);
});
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

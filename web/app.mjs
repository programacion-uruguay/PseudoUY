import { createProgramStepper, checkSyntax, parseProgram } from "./interpreter.mjs?v=20261206e";
import { autoIndentCode, buildFlowchartSvg } from "./editor-tools.mjs?v=20261206e";
import {
  LANGUAGE_OPTION_DEFINITIONS,
  DEFAULT_LANGUAGE_OPTIONS,
  STRICT_LANGUAGE_OPTIONS,
  normalizeLanguageOptions,
  detectProfileName
} from "./language-options.mjs?v=20261206e";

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

const DEFAULT_HINT = "Pseudocódigo en español · se guarda automáticamente en este dispositivo";
const MAX_HISTORY = 200;

const application = document.querySelector(".application");
const code = document.querySelector("#code");
const codeHighlight = document.querySelector("#code-highlight");
const editorHint = document.querySelector("#editor-hint");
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
const profileStatus = document.querySelector("#profile-status");
const fileName = document.querySelector("#file-name");
const lineNumbers = document.querySelector("#line-numbers");
const saveStatus = document.querySelector("#save-status");
const workArea = document.querySelector(".work-area");
const stepPanel = document.querySelector("#step-panel");
const stepToggle = document.querySelector("#step-toggle");
const commandsToggle = document.querySelector("#commands-toggle");
const commandsPanel = document.querySelector("#commands-panel");
const variablesToggle = document.querySelector("#variables-toggle");
const operatorsToggle = document.querySelector("#operators-toggle");
const leftDrawer = document.querySelector("#left-drawer");
const leftDrawerTitle = document.querySelector("#left-drawer-title");
const leftDrawerBody = document.querySelector("#left-drawer-body");
const leftDrawerClose = document.querySelector("#left-drawer-close");
const editorColumn = document.querySelector(".editor-column");
const editorTitlebar = document.querySelector("#editor-titlebar");
const editorFloatToggle = document.querySelector("#editor-float-toggle");
const toolbarUndo = document.querySelector("#toolbar-undo");
const toolbarRedo = document.querySelector("#toolbar-redo");
const menuUndo = document.querySelector("#menu-undo");
const menuRedo = document.querySelector("#menu-redo");
const toolbarErrors = document.querySelector("#toolbar-errors");
const menuErrors = document.querySelector("#menu-errors");
const menuProfileBadge = document.querySelector("#menu-profile-badge");
const menuProfileFlexible = document.querySelector("#menu-profile-flexible");
const menuProfileStrict = document.querySelector("#menu-profile-strict");
const toolbarProfileBtn = document.querySelector("#toolbar-profile-btn");
const toolbarStepRun = document.querySelector("#toolbar-step-run");
const findBar = document.querySelector("#find-bar");
const findQuery = document.querySelector("#find-query");
const findCount = document.querySelector("#find-count");
const flowchartModal = document.querySelector("#flowchart-modal");
const flowchartTitle = document.querySelector("#flowchart-title");
const flowchartCanvas = document.querySelector("#flowchart-canvas");
const languageOptionsModal = document.querySelector("#language-options-modal");
const languageOptionsList = document.querySelector("#language-options-list");
const profileFileInput = document.querySelector("#profile-file-input");
const predefinedInputModal = document.querySelector("#predefined-input-modal");
const predefinedInputText = document.querySelector("#predefined-input-text");
const predefinedInputEnabled = document.querySelector("#predefined-input-enabled");
const predefinedInputDot = document.querySelector("#predefined-input-dot");
const menuExportSubmenu = document.querySelector("#menu-export-submenu");
const menuExportTrigger = document.querySelector("#menu-export-trigger");
const recentFilesList = document.querySelector("#recent-files-list");
const explainSteps = document.querySelector("#explain-steps");
const stepExplanation = document.querySelector("#step-explanation");
const firstStepButton = document.querySelector("#first-step");
const evaluateButton = document.querySelector("#evaluate");
const speedInput = document.querySelector("#speed");
const speedValue = document.querySelector("#speed-value");
const consoleDockAnchor = document.querySelector("#console-dock-anchor");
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
const menus = Array.from(document.querySelectorAll(".menubar details.menu"));
const splashScreen = document.querySelector("#splash-screen");
const splashStatus = document.querySelector("#splash-status");
const splashSkip = document.querySelector("#splash-skip");
const menuAbout = document.querySelector("#menu-about");
const MAX_RECENT_FILES = 5;
const RECENT_FILES_KEY = "pseint-web-recent";
const PREDEFINED_INPUT_KEY = "pseint-web-predefined-input";
let saveTimer;
let syntaxTimer;
let programStepper;
let pendingStep;
let autoEvaluating = false;
let autoEvaluationId = 0;
let pendingInputResolve;
let traceCurrentRun = true;
let startingRun = false;
let consoleTranscript = "";
let renderedOutputLength = 0;
let activeLeftDrawer = null;
let showSyntaxErrors = true;
let undoStack = [];
let redoStack = [];
let currentSnapshot = null;
let languageOptions = loadLanguageOptions();
let recentFiles = loadRecentFiles();
let predefinedInputConfig = loadPredefinedInputConfig();
let predefinedInputQueue = [];
let splashTimers = [];
let splashHideTimer;

function clearSplashTimers() {
  splashTimers.forEach((timerId) => clearTimeout(timerId));
  splashTimers = [];
  if (splashHideTimer) {
    clearTimeout(splashHideTimer);
    splashHideTimer = undefined;
  }
}

function closeSplash() {
  if (!splashScreen || splashScreen.hidden || splashScreen.classList.contains("is-hiding")) return;
  clearSplashTimers();
  splashScreen.classList.add("is-hiding");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const finishHide = () => {
    splashHideTimer = undefined;
    splashScreen.hidden = true;
    splashScreen.classList.remove("is-hiding", "is-about");
    code.focus();
  };
  if (reducedMotion) {
    finishHide();
  } else {
    splashHideTimer = setTimeout(finishHide, 260);
  }
}

function openSplash(autoClose = true) {
  if (!splashScreen) return;
  clearSplashTimers();
  splashScreen.classList.remove("is-hiding");
  splashScreen.classList.toggle("is-about", !autoClose);
  splashScreen.hidden = false;
  if (autoClose) {
    if (splashStatus) splashStatus.textContent = "Iniciando PseudoUY...";
    if (splashSkip) splashSkip.textContent = "Omitir";
    splashTimers.push(
      setTimeout(() => {
        if (splashStatus && !splashScreen.hidden) splashStatus.textContent = "Cargando intérprete...";
      }, 900),
      setTimeout(() => {
        if (splashStatus && !splashScreen.hidden) splashStatus.textContent = "¡Listo!";
      }, 1800),
      setTimeout(() => {
        closeSplash();
      }, 2400)
    );
  } else {
    if (splashStatus) splashStatus.textContent = "PseudoUY · Intérprete educativo de pseudocódigo";
    if (splashSkip) {
      splashSkip.textContent = "Cerrar";
      splashSkip.focus();
    }
  }
}

function loadLanguageOptions() {
  try {
    const saved = localStorage.getItem("pseint-web-options");
    if (!saved) return normalizeLanguageOptions(DEFAULT_LANGUAGE_OPTIONS);
    return normalizeLanguageOptions(JSON.parse(saved));
  } catch {
    return normalizeLanguageOptions(DEFAULT_LANGUAGE_OPTIONS);
  }
}

function loadRecentFiles() {
  try {
    const raw = localStorage.getItem(RECENT_FILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => entry && typeof entry.name === "string" && typeof entry.content === "string")
      .slice(0, MAX_RECENT_FILES);
  } catch {
    return [];
  }
}

function saveRecentFiles() {
  try {
    localStorage.setItem(RECENT_FILES_KEY, JSON.stringify(recentFiles));
  } catch {
    // Ignorar error de almacenamiento local
  }
}

function recordRecentFile(name, content) {
  if (!name || typeof content !== "string") return;
  recentFiles = [{ name, content }, ...recentFiles.filter((entry) => entry.name !== name)].slice(0, MAX_RECENT_FILES);
  saveRecentFiles();
  renderRecentFiles();
}

function openRecentFile(entry) {
  discardStepSession();
  code.value = entry.content;
  fileName.textContent = entry.name;
  updateLineNumbers(true);
  resetHistory();
  if (activeLeftDrawer === "variables") renderLeftDrawer();
  recordRecentFile(entry.name, entry.content);
  save();
  menus.forEach((menu) => { menu.open = false; });
  setStatus(`Archivo reciente cargado (${entry.name})`);
  code.focus();
}

function renderRecentFiles() {
  if (!recentFilesList) return;
  recentFilesList.innerHTML = "";
  if (!recentFiles.length) {
    const empty = document.createElement("div");
    empty.className = "menu-empty";
    empty.textContent = "Sin archivos recientes";
    recentFilesList.appendChild(empty);
    return;
  }
  for (const entry of recentFiles) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "recent-file-item";
    btn.title = entry.name;
    const spacer = document.createElement("span");
    spacer.className = "menu-icon-spacer";
    spacer.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.className = "menu-label";
    label.textContent = entry.name;
    btn.append(spacer, label);
    btn.addEventListener("click", () => openRecentFile(entry));
    recentFilesList.appendChild(btn);
  }
}

function loadPredefinedInputConfig() {
  try {
    const raw = localStorage.getItem(PREDEFINED_INPUT_KEY);
    if (!raw) return { enabled: false, text: "" };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      text: typeof parsed?.text === "string" ? parsed.text : ""
    };
  } catch {
    return { enabled: false, text: "" };
  }
}

function savePredefinedInputConfig(nextConfig) {
  predefinedInputConfig = {
    enabled: Boolean(nextConfig?.enabled),
    text: typeof nextConfig?.text === "string" ? nextConfig.text : ""
  };
  try {
    localStorage.setItem(PREDEFINED_INPUT_KEY, JSON.stringify(predefinedInputConfig));
  } catch {
    // Ignorar error de almacenamiento local
  }
  syncPredefinedInputIndicator();
}

function syncPredefinedInputIndicator() {
  if (!predefinedInputDot) return;
  predefinedInputDot.classList.toggle(
    "is-active",
    Boolean(predefinedInputConfig.enabled && predefinedInputConfig.text.length > 0)
  );
}

function buildPredefinedInputQueue() {
  if (!predefinedInputConfig.enabled || !predefinedInputConfig.text) return [];
  return predefinedInputConfig.text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
}

const BOOLEAN_WORDS = new Set(["VERDADERO", "FALSO"]);
const TYPE_WORDS = new Set(["ENTERO", "REAL", "LOGICO", "CARACTER", "CADENA"]);
const KEYWORD_WORDS = new Set([
  "ALGORITMO", "FINALGORITMO", "PROCESO", "FINPROCESO", "SUBPROCESO", "FINSUBPROCESO",
  "FUNCION", "FINFUNCION", "DEFINIR", "DIMENSION", "REDIMENSIONAR", "COMO",
  "ESCRIBIR", "IMPRIMIR", "MOSTRAR", "LEER",
  "SI", "ENTONCES", "SINO", "FINSI", "SEGUN", "CASO", "FINSEGUN",
  "PARA", "CADA", "DESDE", "HASTA", "CON", "PASO", "HACER", "FINPARA",
  "MIENTRAS", "FINMIENTRAS", "REPETIR", "QUE", "FINREPETIR",
  "ESPERAR", "LIMPIAR", "BORRAR", "PANTALLA", "MOD", "Y", "O", "NO", "SIN", "SALTAR"
]);
const FUNCTION_WORDS = new Set([
  "ABS", "RAIZ", "REDON", "TRUNC", "RC", "SEN", "COS", "TAN", "ASEN", "ACOS", "ATAN",
  "LN", "LOG", "EXP", "AZAR", "LONGITUD", "SUBCADENA", "MAYUSCULAS", "MINUSCULAS",
  "CONVERTIRANUMERO", "CONVERTIRATEXTO", "CONCATENAR"
]);

const syntaxTokenPattern = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|(?<![\p{L}\p{N}_])(?:Escribir\s+Sin\s+Saltar|Limpiar\s+Pantalla|Borrar\s+Pantalla|De\s+Otro\s+Modo|Mientras\s+Que|Hasta\s+Que|Para\s+Cada|Con\s+Paso|Sin\s+Saltar)(?![\p{L}\p{N}_])|[\p{L}_][\p{L}\p{N}_]*|(?<![\p{L}\p{N}_])\d+(?:\.\d+)?(?![\p{L}\p{N}_])|<-|←|<=|>=|<>|!=|==|&&|\|\||[=+\-*/%^<>&|~]/giu;

const operatorCatalog = [
  { symbol: "<-", label: "Asignar" },
  { symbol: "+", label: "Suma" },
  { symbol: "-", label: "Resta" },
  { symbol: "*", label: "Multiplicación" },
  { symbol: "/", label: "División" },
  { symbol: "^", label: "Potencia" },
  { symbol: "MOD", label: "Módulo (resto)" },
  { symbol: "=", label: "Igual" },
  { symbol: "<>", label: "Distinto" },
  { symbol: "<", label: "Menor que" },
  { symbol: "<=", label: "Menor o igual" },
  { symbol: ">", label: "Mayor que" },
  { symbol: ">=", label: "Mayor o igual" },
  { symbol: "Y", label: "Conjunción" },
  { symbol: "O", label: "Disyunción" },
  { symbol: "NO", label: "Negación" }
];

const functionCatalog = [
  { name: "Abs()", label: "Valor absoluto" },
  { name: "Raiz()", label: "Raíz cuadrada" },
  { name: "RC()", label: "Raíz cuadrada" },
  { name: "Trunc()", label: "Parte entera" },
  { name: "Redon()", label: "Redondear" },
  { name: "Azar()", label: "Entero aleatorio" },
  { name: "Longitud()", label: "Largo de texto" },
  { name: "Subcadena()", label: "Extraer subcadena" },
  { name: "Concatenar()", label: "Unir textos" },
  { name: "Mayusculas()", label: "A mayúsculas" },
  { name: "Minusculas()", label: "A minúsculas" },
  { name: "ConvertirANumero()", label: "Texto a número" },
  { name: "ConvertirATexto()", label: "Valor a texto" }
];

function normalizeWord(text) {
  return text
    .replace(/[áàäâÁÀÄÂ]/g, "A")
    .replace(/[éèëêÉÈËÊ]/g, "E")
    .replace(/[íìïîÍÌÏÎ]/g, "I")
    .replace(/[óòöôÓÒÖÔ]/g, "O")
    .replace(/[úùüûÚÙÜÛ]/g, "U")
    .toUpperCase();
}

function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
  return text.replace(/[&<>"']/g, (character) => entities[character]);
}

function classifySyntaxToken(token, source, endIndex) {
  if (token.startsWith("//")) return "comment";
  if (token.startsWith("\"") || token.startsWith("'")) return "string";
  if (/^(?:<-|←|<=|>=|<>|!=|==|&&|\|\||[=+\-*/%^<>&|~])$/.test(token)) return "operator";
  if (/^\d/.test(token)) return "number";
  if (/\s/.test(token)) return "keyword";
  const normalized = normalizeWord(token);
  if (BOOLEAN_WORDS.has(normalized)) return "boolean";
  if (TYPE_WORDS.has(normalized)) return "type";
  if (FUNCTION_WORDS.has(normalized) && /^\s*\(/.test(source.slice(endIndex))) return "function";
  if (KEYWORD_WORDS.has(normalized)) return "keyword";
  return null;
}

function renderCodeHighlight() {
  const source = code.value;
  let html = "";
  let lastIndex = 0;
  for (const match of source.matchAll(syntaxTokenPattern)) {
    const token = match[0];
    const escapedToken = escapeHtml(token);
    const tokenClass = classifySyntaxToken(token, source, match.index + token.length);
    html += escapeHtml(source.slice(lastIndex, match.index));
    html += tokenClass ? `<span class="syntax-${tokenClass}">${escapedToken}</span>` : escapedToken;
    lastIndex = match.index + token.length;
  }
  html += escapeHtml(source.slice(lastIndex));
  if (source.endsWith("\n")) html += "\n";
  codeHighlight.innerHTML = html;
}

function updateSyntaxFeedback(reportToStatus = false) {
  lineNumbers.querySelectorAll(".has-error").forEach((el) => el.classList.remove("has-error"));
  editorHint.classList.remove("has-error");
  if (!showSyntaxErrors) {
    editorHint.textContent = DEFAULT_HINT;
    return null;
  }
  const error = checkSyntax(code.value, languageOptions);
  if (error) {
    const errorLine = lineNumbers.querySelector(`[data-line="${error.line}"]`);
    if (errorLine) errorLine.classList.add("has-error");
    editorHint.textContent = error.message;
    editorHint.classList.add("has-error");
    if (reportToStatus) setStatus(error.message, true);
    return error;
  }
  editorHint.textContent = DEFAULT_HINT;
  if (reportToStatus) setStatus("Sin errores de sintaxis");
  return null;
}

function scrollToLine(lineNumber) {
  const lineHeight = Number.parseFloat(getComputedStyle(code).lineHeight) || 22;
  const lineTop = Math.max(0, (lineNumber - 1) * lineHeight);
  if (lineTop < code.scrollTop || lineTop + lineHeight > code.scrollTop + code.clientHeight) {
    code.scrollTop = Math.max(0, lineTop - lineHeight * 2);
  }
  lineNumbers.scrollTop = code.scrollTop;
  codeHighlight.scrollTop = code.scrollTop;
}

function verifySyntaxNow() {
  lineNumbers.querySelectorAll(".has-error").forEach((el) => el.classList.remove("has-error"));
  editorHint.classList.remove("has-error");
  const error = checkSyntax(code.value, languageOptions);
  if (error) {
    const errorLine = lineNumbers.querySelector(`[data-line="${error.line}"]`);
    if (errorLine) errorLine.classList.add("has-error");
    scrollToLine(error.line);
    editorHint.textContent = error.message;
    editorHint.classList.add("has-error");
    stepResult.textContent = error.message;
    stepResult.classList.add("console-error");
    setStatus(error.message, true);
    return error;
  }
  editorHint.textContent = DEFAULT_HINT;
  if (stepResult.classList.contains("console-error")) {
    stepResult.classList.remove("console-error");
    stepResult.textContent = consoleTranscript || "Sintaxis correcta: no se encontraron errores.";
  }
  setStatus("Sintaxis correcta: no se encontraron errores.");
  return null;
}

function scheduleSyntaxCheck() {
  clearTimeout(syntaxTimer);
  syntaxTimer = setTimeout(() => updateSyntaxFeedback(false), 180);
}

function updateLineNumbers(immediateSyntax = false) {
  const count = code.value.split("\n").length;
  lineNumbers.innerHTML = Array.from({ length: count }, (_, index) => `<span data-line="${index + 1}">${index + 1}</span>`).join("");
  lineNumbers.scrollTop = code.scrollTop;
  renderCodeHighlight();
  if (immediateSyntax) {
    clearTimeout(syntaxTimer);
    updateSyntaxFeedback(false);
  } else {
    scheduleSyntaxCheck();
  }
}

function insertTextAtCursor(text, cursorOffset = text.length) {
  const start = code.selectionStart;
  const end = code.selectionEnd;
  code.setRangeText(text, start, end, "end");
  const cursor = start + cursorOffset;
  code.setSelectionRange(cursor, cursor);
  code.focus();
  code.dispatchEvent(new Event("input", { bubbles: true }));
}

function smartInsertOperator(symbol) {
  const start = code.selectionStart;
  const end = code.selectionEnd;
  const before = start > 0 ? code.value[start - 1] : "";
  const after = end < code.value.length ? code.value[end] : "";
  const needSpaceBefore = before !== "" && !/[\s(\[]/.test(before);
  const needSpaceAfter = after !== "" && !/[\s)\],;]/.test(after);
  const text = `${needSpaceBefore ? " " : ""}${symbol}${needSpaceAfter ? " " : ""}`;
  insertTextAtCursor(text, text.length);
}

function formatVariableValue(value) {
  if (value === null || value === undefined) return "Sin asignar";
  if (typeof value === "boolean") return value ? "Verdadero" : "Falso";
  if (Array.isArray(value)) return JSON.stringify(value);
  return String(value);
}

function extractDeclaredVariables(source) {
  const cleaned = source.replace(/\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, " ");
  const variables = new Map();
  const register = (name, hint) => {
    if (!name) return;
    const normalized = normalizeWord(name);
    if (KEYWORD_WORDS.has(normalized) || TYPE_WORDS.has(normalized) || BOOLEAN_WORDS.has(normalized)) return;
    const key = name.toLocaleUpperCase("es");
    const existing = variables.get(key);
    if (!existing) {
      variables.set(key, { name, hint });
    } else if (hint && (!existing.hint || existing.hint === "En el código")) {
      existing.hint = hint;
    }
  };

  for (const line of cleaned.split("\n")) {
    const defineMatch = line.match(/^\s*Definir\s+(.+?)\s+Como\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ_]+)\b/iu);
    if (defineMatch) {
      defineMatch[1].split(",").forEach((part) => {
        const cleanName = part.trim();
        if (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(cleanName)) register(cleanName, defineMatch[2]);
      });
      continue;
    }

    const dimensionMatch = line.match(/^\s*Dimensi[oó]n\s+(.+)$/iu);
    if (dimensionMatch) {
      for (const arrayMatch of dimensionMatch[1].matchAll(/([\p{L}_][\p{L}\p{N}_]*)\s*\[/gu)) {
        register(arrayMatch[1], "Arreglo");
      }
      continue;
    }

    const readMatch = line.match(/^\s*Leer\s+(.+)$/iu);
    if (readMatch) {
      readMatch[1].split(",").forEach((part) => {
        const targetMatch = part.trim().match(/^([\p{L}_][\p{L}\p{N}_]*)/u);
        if (targetMatch) register(targetMatch[1], "Entrada (Leer)");
      });
      continue;
    }

    const forMatch = line.match(/^\s*Para\s+([\p{L}_][\p{L}\p{N}_]*)\s*(?:<-|←|Desde\b)/iu);
    if (forMatch) {
      register(forMatch[1], "Contador Para");
      continue;
    }

    const assignMatch = line.match(/^\s*([\p{L}_][\p{L}\p{N}_]*)(?:\s*\[[^\]]*\])?\s*(?:<-|←)/u);
    if (assignMatch) {
      register(assignMatch[1], "En el código");
    }
  }

  return variables;
}

function renderLeftDrawer() {
  if (!activeLeftDrawer) return;
  leftDrawerBody.innerHTML = "";

  if (activeLeftDrawer === "variables") {
    leftDrawerTitle.textContent = "Lista de Variables";
    const section = document.createElement("div");
    section.className = "drawer-section";

    const extracted = extractDeclaredVariables(code.value);
    const runtimeVars = programStepper?.state.variables;
    if (runtimeVars) {
      for (const [varKey, value] of runtimeVars.entries()) {
        const runtimeHint = formatVariableValue(value);
        if (extracted.has(varKey)) {
          extracted.get(varKey).hint = runtimeHint;
        } else {
          extracted.set(varKey, { name: varKey.toLowerCase(), hint: runtimeHint });
        }
      }
    }

    if (!extracted.size) {
      const empty = document.createElement("p");
      empty.className = "drawer-empty";
      empty.textContent = "No se detectaron variables todavía. Decláralas con Definir o asígnales un valor.";
      leftDrawerBody.appendChild(empty);
      return;
    }

    const heading = document.createElement("h3");
    heading.textContent = "Haz clic para insertar";
    section.appendChild(heading);

    for (const entry of extracted.values()) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "drawer-item";
      const codeEl = document.createElement("code");
      codeEl.textContent = entry.name;
      const hintEl = document.createElement("span");
      hintEl.textContent = entry.hint;
      button.append(codeEl, hintEl);
      button.addEventListener("click", () => insertTextAtCursor(entry.name));
      section.appendChild(button);
    }
    leftDrawerBody.appendChild(section);
    return;
  }

  if (activeLeftDrawer === "operators") {
    leftDrawerTitle.textContent = "Operadores y Funciones";

    const opSection = document.createElement("div");
    opSection.className = "drawer-section";
    const opHeading = document.createElement("h3");
    opHeading.textContent = "Operadores";
    opSection.appendChild(opHeading);
    for (const item of operatorCatalog) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "drawer-item";
      const codeEl = document.createElement("code");
      codeEl.textContent = item.symbol;
      const labelEl = document.createElement("span");
      labelEl.textContent = item.label;
      button.append(codeEl, labelEl);
      button.addEventListener("click", () => smartInsertOperator(item.symbol));
      opSection.appendChild(button);
    }

    const fnSection = document.createElement("div");
    fnSection.className = "drawer-section";
    const fnHeading = document.createElement("h3");
    fnHeading.textContent = "Funciones";
    fnSection.appendChild(fnHeading);
    for (const item of functionCatalog) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "drawer-item";
      const codeEl = document.createElement("code");
      codeEl.textContent = item.name;
      const labelEl = document.createElement("span");
      labelEl.textContent = item.label;
      button.append(codeEl, labelEl);
      button.addEventListener("click", () => insertTextAtCursor(item.name, item.name.length - 1));
      fnSection.appendChild(button);
    }

    leftDrawerBody.append(opSection, fnSection);
  }
}

function closeLeftDrawer() {
  activeLeftDrawer = null;
  leftDrawer.hidden = true;
  variablesToggle.classList.remove("is-active");
  operatorsToggle.classList.remove("is-active");
  variablesToggle.setAttribute("aria-expanded", "false");
  operatorsToggle.setAttribute("aria-expanded", "false");
}

function openLeftDrawer(mode) {
  if (activeLeftDrawer === mode) {
    closeLeftDrawer();
    return;
  }
  activeLeftDrawer = mode;
  leftDrawer.hidden = false;
  variablesToggle.classList.toggle("is-active", mode === "variables");
  operatorsToggle.classList.toggle("is-active", mode === "operators");
  variablesToggle.setAttribute("aria-expanded", String(mode === "variables"));
  operatorsToggle.setAttribute("aria-expanded", String(mode === "operators"));
  renderLeftDrawer();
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
  workArea.classList.toggle("side-panel-closed", !showSteps && !showCommands);
}

function syncConsoleMount() {
  if (executionConsole.classList.contains("is-floating")) {
    if (executionConsole.parentElement !== application) {
      application.appendChild(executionConsole);
    }
  } else if (consoleDockAnchor.parentElement && executionConsole.previousElementSibling !== consoleDockAnchor) {
    consoleDockAnchor.after(executionConsole);
  }
}

setSidePanel("steps");
syncConsoleMount();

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
  if (element === executionConsole) syncConsoleMount();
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

function buildStepExplanation(event) {
  if (!event) return "";
  const sourceLine = code.value.split("\n")[event.line - 1]?.trim() || "";
  const snippet = sourceLine ? ` (${sourceLine})` : "";
  if (event.type === "read") {
    if (predefinedInputQueue.length > 0) {
      return `Lee el siguiente dato de la entrada predefinida y lo guarda en "${event.target}".`;
    }
    return `Solicita un dato al usuario y lo guarda en "${event.target}".`;
  }
  switch (event.action) {
    case "noop":
      return `Comienza la ejecución del algoritmo${snippet}.`;
    case "end":
      return `Alcanza el final del bloque principal${snippet}.`;
    case "define":
      return `Declara variables y reserva su tipo de dato${snippet}.`;
    case "dimension":
      return `Crea e inicializa las dimensiones del arreglo${snippet}.`;
    case "redimension":
      return `Cambia el tamaño del arreglo existente${snippet}.`;
    case "assign":
      return `Calcula la expresión de la derecha y guarda el resultado en la variable${snippet}.`;
    case "callStatement":
      return `Evalúa los argumentos y entra a ejecutar el subproceso${snippet}.`;
    case "write":
      return `Evalúa las expresiones y muestra su resultado en la consola${snippet}.`;
    case "if":
      return `Evalúa la condición lógica; si es Verdadero ejecuta la rama Entonces, y si es Falso toma Sino${snippet}.`;
    case "switch":
      return `Evalúa la expresión de control y busca la rama coincidente en Según${snippet}.`;
    case "while":
      return `Evalúa la condición del ciclo Mientras; repite el bloque solo mientras sea Verdadero${snippet}.`;
    case "repeat":
      return "Inicia una nueva iteración del bloque Repetir.";
    case "repeat-condition":
      return `Evalúa la condición de salida al final del ciclo Repetir${snippet}.`;
    case "for":
      return `Actualiza el contador del ciclo Para y comprueba si continúa dentro del rango${snippet}.`;
    case "foreach":
      return `Toma el siguiente elemento de la colección en Para Cada${snippet}.`;
    default:
      return `Ejecuta la instrucción de esta línea${snippet}.`;
  }
}

function renderStepState(event) {
  const state = programStepper.state;
  stepOutput.hidden = false;
  stepResult.classList.remove("console-error");
  updateConsoleOutput();
  const variables = Array.from(state.variables.entries()).map(([name, value]) => {
    return `${name} = ${formatVariableValue(value)}`;
  });
  stepVariables.textContent = variables.length ? variables.join("\n") : "Todavía no hay variables.";
  currentLine.textContent = `Línea ${event.line}`;
  stepDescription.textContent = event.type === "read" ? `Esperando dato para ${event.target}` : ({
    noop: "Inicio del algoritmo",
    end: "Fin del algoritmo",
    define: "Definir variables",
    dimension: "Dimensionar arreglo",
    redimension: "Redimensionar arreglo",
    assign: "Asignar valor",
    callStatement: "Llamar subproceso",
    write: "Escribir salida",
    if: "Evaluar condición Si",
    switch: "Evaluar estructura Según",
    while: "Evaluar condición Mientras",
    repeat: "Iniciar repetición",
    "repeat-condition": "Evaluar condición Repetir",
    for: "Avanzar ciclo Para",
    foreach: "Recorrer Para Cada"
  })[event.action] || "Ejecutar instrucción";
  if (stepExplanation) {
    if (traceCurrentRun && explainSteps?.checked) {
      stepExplanation.textContent = buildStepExplanation(event);
      stepExplanation.hidden = false;
    } else {
      stepExplanation.hidden = true;
    }
  }
  if (traceCurrentRun) {
    if (event.type === "read") {
      if (!autoEvaluating) {
        firstStepButton.disabled = true;
        evaluateButton.disabled = true;
      }
    } else {
      firstStepButton.disabled = autoEvaluating;
      evaluateButton.disabled = false;
    }
  }
  if (traceCurrentRun && showTrace.checked) markCurrentLine(event.line);
  else clearLineMarker();
  setStatus(event.type === "read"
    ? `Esperando dato para ${event.target}`
    : `${traceCurrentRun ? "Paso a paso" : "Ejecutando"} · línea ${event.line}`);
  if (activeLeftDrawer === "variables") renderLeftDrawer();
}

function renderStepSnapshot() {
  if (!programStepper) return;
  updateConsoleOutput("El algoritmo terminó sin generar salida.");
  const state = programStepper.state;
  const variables = Array.from(state.variables.entries()).map(([name, value]) => {
    return `${name} = ${formatVariableValue(value)}`;
  });
  stepVariables.textContent = variables.length ? variables.join("\n") : "Todavía no hay variables.";
  if (activeLeftDrawer === "variables") renderLeftDrawer();
}

function finishStepSession() {
  renderStepSnapshot();
  const finalLine = programStepper?.state.line;
  currentLine.textContent = finalLine ? `Finalizado · línea ${finalLine}` : "Finalizado";
  stepDescription.textContent = "Algoritmo completado";
  if (stepExplanation) {
    if (traceCurrentRun && explainSteps?.checked) {
      stepExplanation.textContent = "El algoritmo finalizó correctamente.";
      stepExplanation.hidden = false;
    } else {
      stepExplanation.hidden = true;
    }
  }
  programStepper = undefined;
  pendingStep = undefined;
  autoEvaluating = false;
  firstStepButton.disabled = false;
  evaluateButton.disabled = true;
  setEvaluateLabel("Continuar");
  consoleInputForm.hidden = true;
  setStatus(traceCurrentRun ? "Ejecución paso a paso finalizada" : "Ejecución finalizada correctamente");
  if (activeLeftDrawer === "variables") renderLeftDrawer();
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
  if (stepExplanation) {
    stepExplanation.hidden = true;
    stepExplanation.textContent = "";
  }
  currentLine.textContent = line ? `Error · línea ${line}` : "Error";
  if (line && traceCurrentRun && showTrace.checked) markCurrentLine(Number(line));
  programStepper = undefined;
  pendingStep = undefined;
  autoEvaluating = false;
  firstStepButton.disabled = false;
  evaluateButton.disabled = true;
  setEvaluateLabel("Continuar");
  setStatus(message, true);
  if (activeLeftDrawer === "variables") renderLeftDrawer();
}

function requestReadValue(event) {
  if (!executionConsole.classList.contains("is-floating") && stepPanel.hidden) {
    setSidePanel("steps");
  }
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
    let value;
    if (predefinedInputQueue.length > 0) {
      value = predefinedInputQueue.shift();
      consoleTranscript += `> ${value}\n`;
      stepResult.textContent = consoleTranscript;
      stepResult.scrollTop = stepResult.scrollHeight;
    } else {
      value = await requestReadValue(pendingStep);
    }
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
  predefinedInputQueue = [];
  stepOutput.hidden = true;
  if (stepExplanation) {
    stepExplanation.hidden = true;
    stepExplanation.textContent = "";
  }
  clearCurrentLine();
  if (pendingInputResolve) resolveReadValue(null);
  if (activeLeftDrawer === "variables") renderLeftDrawer();
}

async function startStepSession(trace = true) {
  setSidePanel("steps");
  discardStepSession();
  traceCurrentRun = trace;
  predefinedInputQueue = buildPredefinedInputQueue();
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
    programStepper = createProgramStepper(code.value, languageOptions);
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
    const waitingInput = pendingStep?.type === "read";
    firstStepButton.disabled = waitingInput;
    if (waitingInput) evaluateButton.disabled = true;
    setEvaluateLabel("Continuar");
    setStatus(waitingInput
      ? `Esperando dato para ${pendingStep.target}`
      : "Pausado. Puedes avanzar con Siguiente paso o continuar.");
    return;
  }
  if (pendingStep?.type === "read") return;
  if (!programStepper) await startStepSession();
  if (!programStepper || pendingStep?.type === "read") return;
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
      const waitingInput = pendingStep?.type === "read";
      firstStepButton.disabled = waitingInput;
      if (waitingInput) evaluateButton.disabled = true;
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

async function startExplainedStepping() {
  if (startingRun || autoEvaluating) return;
  startingRun = true;
  try {
    if (explainSteps) explainSteps.checked = true;
    showTrace.checked = true;
    await startStepSession(true);
    if (programStepper) {
      setStatus(`Ejecución explicada · línea ${pendingStep?.line ?? 1}. Usa Siguiente paso o Continuar.`);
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

function captureSnapshot() {
  return {
    value: code.value,
    start: code.selectionStart ?? 0,
    end: code.selectionEnd ?? 0
  };
}

function syncUndoRedoButtons() {
  const canUndo = undoStack.length > 0;
  const canRedo = redoStack.length > 0;
  toolbarUndo.disabled = !canUndo;
  menuUndo.disabled = !canUndo;
  toolbarRedo.disabled = !canRedo;
  menuRedo.disabled = !canRedo;
}

function resetHistory() {
  undoStack = [];
  redoStack = [];
  currentSnapshot = captureSnapshot();
  syncUndoRedoButtons();
}

function recordHistoryChange() {
  if (currentSnapshot && code.value !== currentSnapshot.value) {
    undoStack.push(currentSnapshot);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
  }
  currentSnapshot = captureSnapshot();
  syncUndoRedoButtons();
}

function onCodeModified({ recordHistory = true, immediateSyntax = false } = {}) {
  if (recordHistory) recordHistoryChange();
  updateLineNumbers(immediateSyntax);
  if (programStepper) {
    discardStepSession();
    if (traceCurrentRun) setStatus("Código modificado; inicia una nueva ejecución.");
  }
  if (activeLeftDrawer === "variables") renderLeftDrawer();
  if (!findBar.hidden) updateFindStatus();
  saveStatus.textContent = "Guardando…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
}

function applySnapshot(snapshot) {
  code.value = snapshot.value;
  code.focus();
  code.setSelectionRange(snapshot.start, snapshot.end);
  currentSnapshot = captureSnapshot();
  onCodeModified({ recordHistory: false, immediateSyntax: true });
  syncUndoRedoButtons();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(currentSnapshot ?? captureSnapshot());
  applySnapshot(undoStack.pop());
  setStatus("Deshacer aplicado");
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(currentSnapshot ?? captureSnapshot());
  applySnapshot(redoStack.pop());
  setStatus("Rehacer aplicado");
}

function getBaseFileName() {
  const raw = (fileName.textContent || "sin_titulo.psc").trim();
  const base = raw.replace(/\.psc$/i, "");
  return base || "sin_titulo";
}

function downloadBlob(content, filename, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadCode(name = fileName.textContent) {
  const normalized = /\.psc$/i.test(name) ? name : `${name}.psc`;
  downloadBlob(code.value, normalized, "text/plain;charset=utf-8");
}

function saveAndDownload() {
  save();
  recordRecentFile(fileName.textContent || "sin_titulo.psc", code.value);
  downloadCode(fileName.textContent);
  setStatus(`Archivo guardado (${fileName.textContent})`);
}

function saveAs() {
  const suggested = fileName.textContent || "mi_algoritmo.psc";
  const entered = window.prompt("Guardar algoritmo como (.psc):", suggested);
  if (!entered || !entered.trim()) return;
  const trimmed = entered.trim();
  const finalName = /\.psc$/i.test(trimmed) ? trimmed : `${trimmed}.psc`;
  fileName.textContent = finalName;
  save();
  recordRecentFile(finalName, code.value);
  downloadCode(finalName);
  setStatus(`Archivo guardado como ${finalName}`);
}

function printAlgorithm() {
  renderCodeHighlight();
  setStatus("Preparando impresión...");
  window.print();
}

function exportAsHtml() {
  renderCodeHighlight();
  const base = getBaseFileName();
  const htmlDocument = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(base)} - PseudoUY</title>
  <style>
    body { margin: 24px; font-family: Consolas, "Cascadia Code", monospace; background: #fff; color: #26364d; }
    h1 { margin: 0 0 12px; font: 600 16px/1.3 "Segoe UI", Tahoma, sans-serif; color: #1e293b; }
    pre { margin: 0; padding: 14px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; font: 600 14px/1.55 Consolas, "Cascadia Code", monospace; overflow-x: auto; white-space: pre; }
    .syntax-keyword { color: #743bb5; font-weight: 700; }
    .syntax-type { color: #087c86; font-weight: 700; }
    .syntax-function { color: #2364a0; font-weight: 700; }
    .syntax-string { color: #26753d; }
    .syntax-number { color: #bd5a19; }
    .syntax-boolean { color: #b03978; font-weight: 700; }
    .syntax-operator { color: #a44a20; font-weight: 700; }
    .syntax-comment { color: #7d8794; font-style: italic; font-weight: 400; }
  </style>
</head>
<body>
  <h1>${escapeHtml(base)}</h1>
  <pre>${codeHighlight.innerHTML}</pre>
</body>
</html>\n`;
  downloadBlob(htmlDocument, `${base}.html`, "text/html;charset=utf-8");
  setStatus(`Exportado a ${base}.html`);
}

function exportAsSvg() {
  try {
    const ast = parseProgram(code.value, languageOptions);
    const titleMatch = code.value.match(/^\s*(?:Algoritmo|Proceso)\s+([^\s;]+)/im);
    const title = titleMatch?.[1] || getBaseFileName();
    const svg = buildFlowchartSvg(ast, title, languageOptions);
    const base = getBaseFileName();
    downloadBlob(svg, `${base}.svg`, "image/svg+xml;charset=utf-8");
    setStatus(`Diagrama exportado a ${base}.svg`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`No se pudo exportar el diagrama: ${message}`, true);
    updateSyntaxFeedback(false);
  }
}

async function copySelection() {
  const start = code.selectionStart;
  const end = code.selectionEnd;
  if (start === end) {
    setStatus("Selecciona texto para copiar.");
    code.focus();
    return;
  }
  const selected = code.value.slice(start, end);
  try {
    await navigator.clipboard.writeText(selected);
    setStatus("Texto copiado");
  } catch {
    setStatus("El navegador bloqueó el portapapeles; usa Ctrl+C.", true);
  }
  code.focus();
}

async function cutSelection() {
  const start = code.selectionStart;
  const end = code.selectionEnd;
  if (start === end) {
    setStatus("Selecciona texto para cortar.");
    code.focus();
    return;
  }
  const selected = code.value.slice(start, end);
  try {
    await navigator.clipboard.writeText(selected);
    code.setRangeText("", start, end, "end");
    code.focus();
    onCodeModified({ recordHistory: true, immediateSyntax: true });
    setStatus("Texto cortado");
  } catch {
    setStatus("El navegador bloqueó el portapapeles; usa Ctrl+X.", true);
  }
}

async function pasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    if (!text) return;
    const start = code.selectionStart;
    const end = code.selectionEnd;
    code.setRangeText(text, start, end, "end");
    code.focus();
    onCodeModified({ recordHistory: true, immediateSyntax: true });
    setStatus("Texto pegado");
  } catch {
    setStatus("El navegador bloqueó el portapapeles; usa Ctrl+V.", true);
  }
}

function applyAutoIndent() {
  const indented = autoIndentCode(code.value);
  if (indented === code.value) {
    setStatus("El indentado ya es correcto");
    code.focus();
    return;
  }
  code.value = indented;
  code.focus();
  code.setSelectionRange(0, 0);
  onCodeModified({ recordHistory: true, immediateSyntax: true });
  setStatus("Indentado corregido");
}

function toggleSyntaxErrors() {
  showSyntaxErrors = !showSyntaxErrors;
  toolbarErrors.classList.toggle("is-active", showSyntaxErrors);
  toolbarErrors.setAttribute("aria-pressed", String(showSyntaxErrors));
  menuErrors.setAttribute("aria-pressed", String(showSyntaxErrors));
  if (showSyntaxErrors) {
    updateSyntaxFeedback(true);
  } else {
    updateSyntaxFeedback(false);
    setStatus("Mensajes de error ocultos");
  }
}

function findMatches(query) {
  if (!query) return [];
  const haystack = code.value.toLocaleLowerCase("es");
  const needle = query.toLocaleLowerCase("es");
  const matches = [];
  let fromIndex = 0;
  while (fromIndex <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, fromIndex);
    if (index === -1) break;
    matches.push(index);
    fromIndex = index + Math.max(1, needle.length);
  }
  return matches;
}

function scrollToPosition(index) {
  const line = code.value.slice(0, index).split("\n").length;
  const lineHeight = Number.parseFloat(getComputedStyle(code).lineHeight);
  const lineTop = (line - 1) * lineHeight;
  if (lineTop < code.scrollTop || lineTop + lineHeight > code.scrollTop + code.clientHeight) {
    code.scrollTop = Math.max(0, lineTop - lineHeight * 2);
  }
  lineNumbers.scrollTop = code.scrollTop;
  codeHighlight.scrollTop = code.scrollTop;
}

function selectMatchAt(index, length, focusEditor = true) {
  code.setSelectionRange(index, index + length);
  scrollToPosition(index);
  if (focusEditor) code.focus();
}

function updateFindStatus() {
  const query = findQuery.value;
  if (!query) {
    findCount.textContent = "0 / 0";
    return [];
  }
  const matches = findMatches(query);
  const currentPos = matches.indexOf(code.selectionStart);
  findCount.textContent = matches.length
    ? `${currentPos >= 0 ? currentPos + 1 : 0} / ${matches.length}`
    : "0 / 0";
  return matches;
}

function openFindBar() {
  findBar.hidden = false;
  const selected = code.value.slice(code.selectionStart, code.selectionEnd);
  if (selected && !selected.includes("\n")) {
    findQuery.value = selected;
  }
  updateFindStatus();
  findQuery.focus();
  findQuery.select();
}

function closeFindBar() {
  if (findBar.hidden) return;
  findBar.hidden = true;
  code.focus();
}

function findStep(direction = 1) {
  const query = findQuery.value;
  if (!query) {
    openFindBar();
    return;
  }
  if (findBar.hidden) findBar.hidden = false;
  const matches = findMatches(query);
  if (!matches.length) {
    findCount.textContent = "0 / 0";
    setStatus(`No se encontró "${query}"`);
    return;
  }
  const selStart = code.selectionStart ?? 0;
  const selEnd = code.selectionEnd ?? 0;
  let matchIndex;
  if (direction > 0) {
    matchIndex = matches.findIndex((pos) => pos > selStart);
    if (matchIndex === -1) matchIndex = 0;
  } else {
    matchIndex = -1;
    for (let i = matches.length - 1; i >= 0; i--) {
      if (matches[i] < selStart || (matches[i] === selStart && selEnd === selStart)) {
        matchIndex = i;
        break;
      }
    }
    if (matchIndex === -1) matchIndex = matches.length - 1;
  }
  selectMatchAt(matches[matchIndex], query.length, true);
  findCount.textContent = `${matchIndex + 1} / ${matches.length}`;
}

function openFlowchartModal() {
  try {
    const ast = parseProgram(code.value, languageOptions);
    const titleMatch = code.value.match(/^\s*(?:Algoritmo|Proceso)\s+([^\s;]+)/im);
    const title = titleMatch?.[1] || fileName.textContent.replace(/\.psc$/i, "") || "Algoritmo";
    flowchartTitle.textContent = `${languageOptions.useNassiShneiderman ? "Diagrama Nassi-Shneiderman" : "Diagrama de flujo"} · ${title}`;
    flowchartCanvas.innerHTML = buildFlowchartSvg(ast, title, languageOptions);
    flowchartModal.hidden = false;
    document.querySelector("#close-flowchart").focus();
    setStatus(languageOptions.useNassiShneiderman ? "Diagrama Nassi-Shneiderman generado" : "Diagrama de flujo generado");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`No se pudo generar el diagrama: ${message}`, true);
    updateSyntaxFeedback(false);
  }
}

function closeFlowchartModal() {
  if (flowchartModal.hidden) return;
  flowchartModal.hidden = true;
  code.focus();
}

function getEmptyProgramTemplate() {
  return languageOptions.preferAlgoritmo
    ? "Algoritmo sin_titulo\n\nFinAlgoritmo"
    : "Proceso sin_titulo\n\nFinProceso";
}

function applyEditorOptionPreferences() {
  const fnLabel = document.querySelector('.command-item[data-command="funcion"] span:last-child');
  if (languageOptions.preferFuncion) {
    commandSnippets.funcion = { text: "Funcion resultado <- nombre(parametros)\n    \nFinFuncion\n", placeholder: "nombre" };
    if (fnLabel) fnLabel.textContent = "Función";
  } else {
    commandSnippets.funcion = { text: "SubProceso resultado <- nombre(parametros)\n    \nFinSubProceso\n", placeholder: "nombre" };
    if (fnLabel) fnLabel.textContent = "SubProceso";
  }

  if (languageOptions.allowRepeatWhile && languageOptions.preferRepeatWhile) {
    commandSnippets.repetir = { text: "Repetir\n    \nMientras Que condicion\n", placeholder: "condicion" };
  } else {
    commandSnippets.repetir = { text: "Repetir\n    \nHasta Que condicion\n", placeholder: "condicion" };
  }

  const profileName = detectProfileName(languageOptions);
  const isStrict = profileName === "Estricto";
  const isCustom = profileName === "Personalizado";
  profileStatus.textContent = `Perfil: ${profileName}`;
  profileStatus.classList.toggle("is-strict", isStrict);
  profileStatus.classList.toggle("is-custom", isCustom);
  if (toolbarProfileBtn) {
    toolbarProfileBtn.textContent = `Perfil: ${profileName}`;
    toolbarProfileBtn.classList.toggle("is-strict", isStrict);
    toolbarProfileBtn.classList.toggle("is-custom", isCustom);
  }
  if (menuProfileBadge) menuProfileBadge.textContent = profileName;
  if (menuProfileFlexible) menuProfileFlexible.setAttribute("aria-pressed", String(profileName === "Flexible"));
  if (menuProfileStrict) menuProfileStrict.setAttribute("aria-pressed", String(isStrict));
}

function renderLanguageOptionsList(options) {
  languageOptionsList.innerHTML = "";
  const normalized = normalizeLanguageOptions(options);
  const checkboxByKey = new Map();

  for (const def of LANGUAGE_OPTION_DEFINITIONS) {
    const row = document.createElement("label");
    row.className = "option-row";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.dataset.optionKey = def.key;
    checkbox.checked = normalized[def.key];

    const text = document.createElement("span");
    text.textContent = def.label;
    row.append(checkbox, text);
    languageOptionsList.appendChild(row);
    checkboxByKey.set(def.key, { checkbox, row });
  }

  const syncRepeatWhileDependency = () => {
    const allowBox = checkboxByKey.get("allowRepeatWhile")?.checkbox;
    const preferEntry = checkboxByKey.get("preferRepeatWhile");
    if (!allowBox || !preferEntry) return;
    const allowed = allowBox.checked;
    if (!allowed) preferEntry.checkbox.checked = false;
    preferEntry.checkbox.disabled = !allowed;
    preferEntry.row.classList.toggle("is-disabled", !allowed);
  };

  checkboxByKey.get("allowRepeatWhile")?.checkbox.addEventListener("change", syncRepeatWhileDependency);
  syncRepeatWhileDependency();
}

function collectDraftOptions() {
  const raw = {};
  languageOptionsList.querySelectorAll('input[type="checkbox"][data-option-key]').forEach((input) => {
    raw[input.dataset.optionKey] = input.checked;
  });
  return normalizeLanguageOptions(raw);
}

function saveLanguageOptions(nextOptions, message) {
  if (programStepper) discardStepSession();
  languageOptions = normalizeLanguageOptions(nextOptions);
  try {
    localStorage.setItem("pseint-web-options", JSON.stringify(languageOptions));
  } catch {
    // Ignorar error de almacenamiento local
  }
  applyEditorOptionPreferences();
  updateSyntaxFeedback(false);
  if (message) setStatus(message);
}

function openLanguageOptionsModal() {
  renderLanguageOptionsList(languageOptions);
  languageOptionsModal.hidden = false;
  languageOptionsList.querySelector('input[type="checkbox"]')?.focus();
}

function closeLanguageOptionsModal() {
  if (languageOptionsModal.hidden) return;
  languageOptionsModal.hidden = true;
  code.focus();
}

function openPredefinedInputModal() {
  if (!predefinedInputModal) return;
  predefinedInputText.value = predefinedInputConfig.text;
  predefinedInputEnabled.checked = predefinedInputConfig.text
    ? predefinedInputConfig.enabled
    : true;
  predefinedInputModal.hidden = false;
  predefinedInputText.focus();
}

function closePredefinedInputModal() {
  if (!predefinedInputModal || predefinedInputModal.hidden) return;
  predefinedInputModal.hidden = true;
  code.focus();
}

function saveDraftProfileToFile() {
  const current = collectDraftOptions();
  downloadBlob(`${JSON.stringify(current, null, 2)}\n`, "perfil_pseudouy.json", "application/json;charset=utf-8");
  setStatus("Perfil guardado en perfil_pseudouy.json");
}

function newFile() {
  discardStepSession();
  code.value = getEmptyProgramTemplate();
  fileName.textContent = "sin_titulo.psc";
  updateLineNumbers(true);
  resetHistory();
  if (activeLeftDrawer === "variables") renderLeftDrawer();
  save();
  setStatus("Nuevo algoritmo");
  code.focus();
}

function closeCurrentFile() {
  const currentContent = code.value;
  if (currentContent.trim() && currentContent.trim() !== getEmptyProgramTemplate().trim()) {
    recordRecentFile(fileName.textContent || "sin_titulo.psc", currentContent);
  }
  newFile();
  setStatus("Archivo cerrado");
}

function exitSession() {
  save();
  discardStepSession();
  closeFindBar();
  closeLeftDrawer();
  closeFlowchartModal();
  closeLanguageOptionsModal();
  closePredefinedInputModal();
  document.querySelector("#ayuda").hidden = true;
  setStatus("Sesión guardada. Puedes cerrar esta pestaña del navegador.");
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
  code.value = localStorage.getItem("pseint-web-code") || getEmptyProgramTemplate();
} catch {
  code.value = getEmptyProgramTemplate();
  saveStatus.textContent = "El almacenamiento local no está disponible";
}
applyEditorOptionPreferences();
renderRecentFiles();
syncPredefinedInputIndicator();
updateLineNumbers(true);
resetHistory();
setStatus(`Bienvenido a PseudoUY (perfil ${detectProfileName(languageOptions)})`);

code.addEventListener("input", () => onCodeModified({ recordHistory: true, immediateSyntax: false }));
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
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runFromControls();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    const lower = event.key.toLowerCase();
    if (lower === "z" && !event.shiftKey) {
      event.preventDefault();
      undo();
    } else if (lower === "y" || (lower === "z" && event.shiftKey)) {
      event.preventDefault();
      redo();
    }
  }
});

runButton.addEventListener("click", runFromControls);
document.querySelector("#toolbar-run").addEventListener("click", runFromControls);
document.querySelector("#menu-run").addEventListener("click", runFromControls);
firstStepButton.addEventListener("click", advanceOneStep);
evaluateButton.addEventListener("click", evaluateSteps);
toolbarStepRun.addEventListener("click", startAutomaticStepping);
document.querySelector("#menu-step-run").addEventListener("click", startAutomaticStepping);
document.querySelector("#menu-explained-run").addEventListener("click", startExplainedStepping);
document.querySelector("#menu-check-syntax").addEventListener("click", verifySyntaxNow);
document.querySelector("#menu-predefine-input").addEventListener("click", openPredefinedInputModal);
explainSteps?.addEventListener("change", () => {
  if (!stepExplanation) return;
  if (traceCurrentRun && explainSteps.checked && pendingStep) {
    stepExplanation.textContent = buildStepExplanation(pendingStep);
    stepExplanation.hidden = false;
  } else {
    stepExplanation.hidden = true;
  }
});
document.querySelector("#toolbar-flowchart").addEventListener("click", openFlowchartModal);
document.querySelector("#menu-flowchart").addEventListener("click", openFlowchartModal);
document.querySelector("#close-flowchart").addEventListener("click", closeFlowchartModal);
flowchartModal.addEventListener("click", (event) => {
  if (event.target === flowchartModal) closeFlowchartModal();
});
document.querySelector("#menu-language-options").addEventListener("click", openLanguageOptionsModal);
toolbarProfileBtn?.addEventListener("click", openLanguageOptionsModal);
profileStatus?.addEventListener("click", openLanguageOptionsModal);
document.querySelector("#menu-profile-flexible").addEventListener("click", () => {
  saveLanguageOptions(DEFAULT_LANGUAGE_OPTIONS, "Perfil Flexible activado");
});
document.querySelector("#menu-profile-strict").addEventListener("click", () => {
  saveLanguageOptions(STRICT_LANGUAGE_OPTIONS, "Perfil Estricto activado");
});
document.querySelector("#close-language-options").addEventListener("click", closeLanguageOptionsModal);
document.querySelector("#cancel-language-options").addEventListener("click", closeLanguageOptionsModal);
document.querySelector("#accept-language-options").addEventListener("click", () => {
  const next = collectDraftOptions();
  saveLanguageOptions(next, `Opciones guardadas (perfil ${detectProfileName(next)})`);
  closeLanguageOptionsModal();
});
languageOptionsModal.addEventListener("click", (event) => {
  if (event.target === languageOptionsModal) closeLanguageOptionsModal();
});
document.querySelector("#close-predefined-input").addEventListener("click", closePredefinedInputModal);
document.querySelector("#cancel-predefined-input").addEventListener("click", closePredefinedInputModal);
document.querySelector("#clear-predefined-input").addEventListener("click", () => {
  predefinedInputText.value = "";
  predefinedInputEnabled.checked = false;
  predefinedInputText.focus();
});
document.querySelector("#accept-predefined-input").addEventListener("click", () => {
  const nextText = predefinedInputText.value;
  const nextEnabled = predefinedInputEnabled.checked && nextText.length > 0;
  savePredefinedInputConfig({ enabled: nextEnabled, text: nextText });
  closePredefinedInputModal();
  setStatus(nextEnabled ? "Entrada predefinida activada" : "Entrada predefinida desactivada");
});
predefinedInputModal?.addEventListener("click", (event) => {
  if (event.target === predefinedInputModal) closePredefinedInputModal();
});
document.querySelector("#load-profile-btn").addEventListener("click", () => profileFileInput.click());
document.querySelector("#save-profile-btn").addEventListener("click", saveDraftProfileToFile);
profileFileInput.addEventListener("change", async () => {
  const file = profileFileInput.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    renderLanguageOptionsList(normalizeLanguageOptions(parsed));
    setStatus("Perfil cargado en el diálogo; pulsa Aceptar para aplicar.");
  } catch (error) {
    setStatus(`No se pudo cargar el perfil: ${error.message}`, true);
  } finally {
    profileFileInput.value = "";
  }
});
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

const fileInput = document.querySelector("#file-input");
document.querySelector("#new-file").addEventListener("click", newFile);
document.querySelector("#toolbar-new").addEventListener("click", newFile);
document.querySelector("#close-tab").addEventListener("click", closeCurrentFile);
document.querySelector("#menu-close").addEventListener("click", closeCurrentFile);
document.querySelector("#menu-exit").addEventListener("click", exitSession);
document.querySelector("#menu-print").addEventListener("click", printAlgorithm);
menuExportTrigger?.addEventListener("click", (event) => {
  event.stopPropagation();
  const isOpen = menuExportSubmenu.classList.toggle("is-open");
  menuExportTrigger.setAttribute("aria-expanded", String(isOpen));
});
document.querySelector("#menu-export-psc").addEventListener("click", () => {
  const target = `${getBaseFileName()}.psc`;
  downloadBlob(code.value, target, "text/plain;charset=utf-8");
  setStatus(`Exportado a ${target}`);
});
document.querySelector("#menu-export-txt").addEventListener("click", () => {
  const target = `${getBaseFileName()}.txt`;
  downloadBlob(code.value, target, "text/plain;charset=utf-8");
  setStatus(`Exportado a ${target}`);
});
document.querySelector("#menu-export-html").addEventListener("click", exportAsHtml);
document.querySelector("#menu-export-svg").addEventListener("click", exportAsSvg);
document.querySelector("#open-file").addEventListener("click", () => fileInput.click());
document.querySelector("#menu-open").addEventListener("click", () => fileInput.click());
document.querySelector("#download").addEventListener("click", saveAndDownload);
document.querySelector("#menu-save").addEventListener("click", saveAndDownload);
document.querySelector("#toolbar-save-as").addEventListener("click", saveAs);
document.querySelector("#menu-save-as").addEventListener("click", saveAs);

toolbarUndo.addEventListener("click", undo);
menuUndo.addEventListener("click", undo);
toolbarRedo.addEventListener("click", redo);
menuRedo.addEventListener("click", redo);
document.querySelector("#toolbar-cut").addEventListener("click", cutSelection);
document.querySelector("#menu-cut").addEventListener("click", cutSelection);
document.querySelector("#toolbar-copy").addEventListener("click", copySelection);
document.querySelector("#menu-copy").addEventListener("click", copySelection);
document.querySelector("#toolbar-paste").addEventListener("click", pasteFromClipboard);
document.querySelector("#menu-paste").addEventListener("click", pasteFromClipboard);
document.querySelector("#select-all").addEventListener("click", () => {
  code.focus();
  code.select();
});
document.querySelector("#toolbar-indent").addEventListener("click", applyAutoIndent);
document.querySelector("#menu-indent").addEventListener("click", applyAutoIndent);
toolbarErrors.addEventListener("click", toggleSyntaxErrors);
menuErrors.addEventListener("click", toggleSyntaxErrors);

document.querySelector("#toolbar-find").addEventListener("click", openFindBar);
document.querySelector("#menu-find").addEventListener("click", openFindBar);
document.querySelector("#toolbar-find-next").addEventListener("click", () => findStep(1));
document.querySelector("#menu-find-next").addEventListener("click", () => findStep(1));
document.querySelector("#find-next-btn").addEventListener("click", () => findStep(1));
document.querySelector("#toolbar-find-prev").addEventListener("click", () => findStep(-1));
document.querySelector("#menu-find-prev").addEventListener("click", () => findStep(-1));
document.querySelector("#find-prev-btn").addEventListener("click", () => findStep(-1));
document.querySelector("#find-close").addEventListener("click", closeFindBar);
findQuery.addEventListener("input", () => {
  const matches = updateFindStatus();
  if (matches.length) {
    selectMatchAt(matches[0], findQuery.value.length, false);
    findCount.textContent = `1 / ${matches.length}`;
  }
});
findBar.addEventListener("submit", (event) => {
  event.preventDefault();
  findStep(1);
});

document.querySelector("#font-size").addEventListener("input", (event) => {
  code.style.fontSize = `${event.target.value}px`;
  codeHighlight.style.fontSize = `${event.target.value}px`;
});
variablesToggle.addEventListener("click", () => openLeftDrawer("variables"));
operatorsToggle.addEventListener("click", () => openLeftDrawer("operators"));
leftDrawerClose.addEventListener("click", closeLeftDrawer);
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
menus.forEach((menu) => {
  menu.addEventListener("toggle", () => {
    if (!menu.open) {
      if (menuExportSubmenu) {
        menuExportSubmenu.classList.remove("is-open");
        menuExportTrigger?.setAttribute("aria-expanded", "false");
      }
      return;
    }
    menus.forEach((other) => {
      if (other !== menu) other.open = false;
    });
  });
  menu.querySelector(".menu-items")?.addEventListener("click", (event) => {
    if (event.target.closest("#menu-export-trigger")) return;
    if (event.target.closest("button, a")) {
      menu.open = false;
      if (menuExportSubmenu) {
        menuExportSubmenu.classList.remove("is-open");
        menuExportTrigger?.setAttribute("aria-expanded", "false");
      }
    }
  });
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".menubar details.menu")) {
    menus.forEach((menu) => { menu.open = false; });
  }
});
document.addEventListener("keydown", (event) => {
  if (splashScreen && !splashScreen.hidden && (event.key === "Escape" || event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    closeSplash();
    return;
  }
  if (event.key === "Escape") {
    menus.forEach((menu) => { menu.open = false; });
    if (predefinedInputModal && !predefinedInputModal.hidden) {
      closePredefinedInputModal();
      return;
    }
    if (!languageOptionsModal.hidden) {
      closeLanguageOptionsModal();
      return;
    }
    if (!flowchartModal.hidden) {
      closeFlowchartModal();
      return;
    }
    if (!findBar.hidden) closeFindBar();
    if (!leftDrawer.hidden) closeLeftDrawer();
    if (!commandsPanel.hidden) {
      setSidePanel("steps");
      runButton.focus();
    }
    return;
  }
  if (event.key === "F1") {
    showHelp(event);
    return;
  }
  if (event.key === "F3") {
    event.preventDefault();
    findStep(event.shiftKey ? -1 : 1);
    return;
  }
  if (event.key === "F5" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
    event.preventDefault();
    startAutomaticStepping();
    return;
  }
  if (event.key === "F7" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
    event.preventDefault();
    openFlowchartModal();
    return;
  }
  if (event.key === "F9") {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) openPredefinedInputModal();
    else if (event.shiftKey) verifySyntaxNow();
    else runFromControls();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey) {
    const lower = event.key.toLowerCase();
    if (lower === "s" && event.shiftKey) {
      event.preventDefault();
      saveAs();
    } else if (lower === "s") {
      event.preventDefault();
      saveAndDownload();
    } else if (lower === "p") {
      event.preventDefault();
      printAlgorithm();
    } else if (lower === "w") {
      event.preventDefault();
      closeCurrentFile();
    } else if (lower === "o") {
      event.preventDefault();
      fileInput.click();
    } else if (lower === "n") {
      event.preventDefault();
      newFile();
    } else if (lower === "f") {
      event.preventDefault();
      openFindBar();
    } else if (lower === "i") {
      event.preventDefault();
      applyAutoIndent();
    }
  }
});
function showHelp(event) {
  event.preventDefault();
  const help = document.querySelector("#ayuda");
  help.hidden = false;
  help.scrollIntoView({ behavior: "smooth" });
}
document.querySelector("#help-button").addEventListener("click", showHelp);
document.querySelector("#toolbar-help").addEventListener("click", showHelp);
document.querySelectorAll('a[href="#ayuda"]').forEach((link) => link.addEventListener("click", showHelp));
menuAbout?.addEventListener("click", () => openSplash(false));
splashSkip?.addEventListener("click", (event) => {
  event.stopPropagation();
  closeSplash();
});
splashScreen?.addEventListener("click", closeSplash);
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
  discardStepSession();
  code.value = examples[event.target.value];
  fileName.textContent = `${event.target.value}.psc`;
  updateLineNumbers(true);
  resetHistory();
  if (activeLeftDrawer === "variables") renderLeftDrawer();
  recordRecentFile(fileName.textContent, code.value);
  save();
  setStatus("Ejemplo cargado");
  event.target.value = "";
});
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const content = await file.text();
    discardStepSession();
    code.value = content;
    fileName.textContent = file.name;
    updateLineNumbers(true);
    resetHistory();
    if (activeLeftDrawer === "variables") renderLeftDrawer();
    recordRecentFile(file.name, content);
    save();
    setStatus("Archivo cargado");
  } catch (error) {
    setStatus(`No se pudo abrir el archivo: ${error.message}`, true);
  } finally {
    fileInput.value = "";
  }
});
workArea.classList.add("is-stepping");
openSplash(true);

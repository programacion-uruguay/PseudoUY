import { createProgramStepper, checkSyntax, parseProgram } from "./interpreter.mjs?v=20261220g";
import {
  autoIndentCode,
  buildFlowchartSvg,
  toggleBlockComment,
  computeAutoCloseEdit,
  getAutocompleteSuggestions
} from "./editor-tools.mjs?v=20261220g";
import {
  LANGUAGE_OPTION_DEFINITIONS,
  DEFAULT_LANGUAGE_OPTIONS,
  STRICT_LANGUAGE_OPTIONS,
  SECUNDARIA_UTU_LANGUAGE_OPTIONS,
  FACULTAD_LANGUAGE_OPTIONS,
  INSTITUTIONAL_PROFILES,
  normalizeLanguageOptions,
  detectProfileName
} from "./language-options.mjs?v=20261220g";
import { EXPORT_LANGUAGES, transpileProgram } from "./transpiler.mjs?v=20261220g";
import { encodeSharePayload, decodeSharePayload, generateQrSvg } from "./qr.mjs?v=20261220g";
import { EXAMPLE_LEVELS, EXAMPLES_BY_ID } from "./examples.mjs?v=20261220g";
import { evaluateTestCases, DEFAULT_TEST_SUITES } from "./grader.mjs?v=20261220g";
import {
  getSupabaseConfig,
  saveSupabaseConfig,
  clearSupabaseConfig
} from "./supabase-config.mjs?v=20261220g";
import { DEFAULT_EXERCISES, EXERCISE_LEVELS } from "./exercises-catalog.mjs?v=20261220g";
import { createWorkspaceStore, buildAttemptsCsv } from "./workspace-store.mjs?v=20261220g";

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
const offlineStatus = document.querySelector("#offline-status");
const tabStrip = document.querySelector("#tab-strip");
const newTabBtn = document.querySelector("#new-tab-btn");
const autocompletePopup = document.querySelector("#autocomplete-popup");
const examplesSelect = document.querySelector("#examples");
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
const menuProfileSecundaria = document.querySelector("#menu-profile-secundaria");
const menuProfileFacultad = document.querySelector("#menu-profile-facultad");
const menuProfileStrict = document.querySelector("#menu-profile-strict");
const profilePresetSelect = document.querySelector("#profile-preset-select");
const toolbarProfileBtn = document.querySelector("#toolbar-profile-btn");
const toolbarExercisesBtn = document.querySelector("#toolbar-exercises-btn");
const toolbarAccountBtn = document.querySelector("#toolbar-account-btn");
const menuAccount = document.querySelector("#menu-account");
const menuLibrary = document.querySelector("#menu-library");
const menuExercises = document.querySelector("#menu-exercises");
const menuAttempts = document.querySelector("#menu-attempts");
const menuSaveCloud = document.querySelector("#menu-save-cloud");
const menuTeacher = document.querySelector("#menu-teacher");
const menuCloudConfig = document.querySelector("#menu-cloud-config");
const menuLogoutSep = document.querySelector("#menu-logout-sep");
const menuLogout = document.querySelector("#menu-logout");
const activeExerciseBar = document.querySelector("#active-exercise-bar");
const activeExerciseLevel = document.querySelector("#active-exercise-level");
const activeExerciseTitle = document.querySelector("#active-exercise-title");
const activeExerciseScore = document.querySelector("#active-exercise-score");
const activeExerciseDesc = document.querySelector("#active-exercise-desc");
const exerciseToggleDescBtn = document.querySelector("#exercise-toggle-desc-btn");
const exerciseSubmitBtn = document.querySelector("#exercise-submit-btn");
const exerciseSendBtn = document.querySelector("#exercise-send-btn");
const exerciseBarClose = document.querySelector("#exercise-bar-close");
const exercisePromptWindow = document.querySelector("#exercise-prompt-window");
const exerciseWindowTitlebar = document.querySelector("#exercise-window-titlebar");
const exerciseWindowHeaderTitle = document.querySelector("#exercise-window-header-title");
const exerciseWindowSendBtn = document.querySelector("#exercise-window-send-btn");
const exerciseWindowClose = document.querySelector("#exercise-window-close");
const exSheetTopic = document.querySelector("#ex-sheet-topic");
const exSheetTitle = document.querySelector("#ex-sheet-title");
const exSheetDesc = document.querySelector("#ex-sheet-desc");
const exSheetVisual = document.querySelector("#ex-sheet-visual");
const sendConfirmModal = document.querySelector("#send-confirm-modal");
const sendConfirmSubtitle = document.querySelector("#send-confirm-subtitle");
const sendConfirmDetail = document.querySelector("#send-confirm-detail");
const sendConfirmMailto = document.querySelector("#send-confirm-mailto");
const sendConfirmCloseBtn = document.querySelector("#send-confirm-close-btn");
const closeSendConfirmBtn = document.querySelector("#close-send-confirm");
const sendConfirmNextBtn = document.querySelector("#send-confirm-next-btn");
const workspaceModal = document.querySelector("#workspace-modal");
const workspaceCloudBadge = document.querySelector("#workspace-cloud-badge");
const workspaceFeedback = document.querySelector("#workspace-feedback");
const workspaceTabs = Array.from(document.querySelectorAll("[data-ws-tab]"));
const workspacePanels = Array.from(document.querySelectorAll("[data-ws-panel]"));
const wsTabLibrary = document.querySelector("#ws-tab-library");
const wsTabExercises = document.querySelector("#ws-tab-exercises");
const wsTabAttempts = document.querySelector("#ws-tab-attempts");
const wsTabTeacher = document.querySelector("#ws-tab-teacher");
const menuAulaSep = document.querySelector("#menu-aula-sep");
const wsAuthGuest = document.querySelector("#ws-auth-guest");
const wsAuthProfile = document.querySelector("#ws-auth-profile");
const wsModeLoginBtn = document.querySelector("#ws-mode-login");
const wsModeSignupBtn = document.querySelector("#ws-mode-signup");
const wsAuthGoogleBtn = document.querySelector("#ws-auth-google-btn");
const wsAuthForm = document.querySelector("#ws-auth-form");
const wsAuthEmail = document.querySelector("#ws-auth-email");
const wsAuthPassword = document.querySelector("#ws-auth-password");
const wsSignupFields = document.querySelector("#ws-signup-fields");
const wsAuthName = document.querySelector("#ws-auth-name");
const wsAuthGroup = document.querySelector("#ws-auth-group");
const wsLocalTeacherWrap = document.querySelector("#ws-local-teacher-wrap");
const wsAuthLocalTeacher = document.querySelector("#ws-auth-local-teacher");
const wsAuthSubmitBtn = document.querySelector("#ws-auth-submit");
const wsProfileAvatar = document.querySelector("#ws-profile-avatar");
const wsProfileHeading = document.querySelector("#ws-profile-heading");
const wsProfileEmail = document.querySelector("#ws-profile-email");
const wsProfileRoleBadge = document.querySelector("#ws-profile-role-badge");
const wsProfileForm = document.querySelector("#ws-profile-form");
const wsProfileName = document.querySelector("#ws-profile-name");
const wsProfileGroup = document.querySelector("#ws-profile-group");
const wsAuthLogoutBtn = document.querySelector("#ws-auth-logout");
const wsQuickTeacherBtn = document.querySelector("#ws-quick-teacher");
const wsLibrarySearch = document.querySelector("#ws-library-search");
const wsLibrarySaveBtn = document.querySelector("#ws-library-save-btn");
const wsLibraryNote = document.querySelector("#ws-library-note");
const wsLibraryList = document.querySelector("#ws-library-list");
const wsExercisesLevel = document.querySelector("#ws-exercises-level");
const wsExercisesRefreshBtn = document.querySelector("#ws-exercises-refresh");
const wsExercisesNewBtn = document.querySelector("#ws-exercises-new-btn");
const wsExercisesNote = document.querySelector("#ws-exercises-note");
const wsExercisesList = document.querySelector("#ws-exercises-list");
const wsAttemptsKind = document.querySelector("#ws-attempts-kind");
const wsAttemptsRefreshBtn = document.querySelector("#ws-attempts-refresh");
const wsAttemptsNote = document.querySelector("#ws-attempts-note");
const wsAttemptsList = document.querySelector("#ws-attempts-list");
const teacherSubtabAttempts = document.querySelector("#teacher-subtab-attempts");
const teacherSubtabWorks = document.querySelector("#teacher-subtab-works");
const teacherSubtabExercises = document.querySelector("#teacher-subtab-exercises");
const teacherRefreshBtn = document.querySelector("#teacher-refresh-btn");
const teacherStats = document.querySelector("#teacher-stats");
const teacherFilterStudent = document.querySelector("#teacher-filter-student");
const teacherFilterExercise = document.querySelector("#teacher-filter-exercise");
const teacherFilterStatus = document.querySelector("#teacher-filter-status");
const teacherExportCsvBtn = document.querySelector("#teacher-export-csv");
const teacherNewExerciseBtn = document.querySelector("#teacher-new-exercise");
const teacherList = document.querySelector("#teacher-list");
const wsCloudStatus = document.querySelector("#ws-cloud-status");
const wsCloudForm = document.querySelector("#ws-cloud-form");
const wsCloudUrl = document.querySelector("#ws-cloud-url");
const wsCloudKey = document.querySelector("#ws-cloud-key");
const wsCloudClearBtn = document.querySelector("#ws-cloud-clear-btn");
const attemptInspectModal = document.querySelector("#attempt-inspect-modal");
const attemptInspectTitle = document.querySelector("#attempt-inspect-title");
const attemptInspectMeta = document.querySelector("#attempt-inspect-meta");
const attemptInspectCode = document.querySelector("#attempt-inspect-code");
const attemptInspectExtra = document.querySelector("#attempt-inspect-extra");
const loadAttemptIntoEditorBtn = document.querySelector("#load-attempt-into-editor");
const exerciseEditorModal = document.querySelector("#exercise-editor-modal");
const exerciseEditorTitle = document.querySelector("#exercise-editor-title");
const exEdId = document.querySelector("#ex-ed-id");
const exEdTitle = document.querySelector("#ex-ed-title");
const exEdLevel = document.querySelector("#ex-ed-level");
const exEdProfile = document.querySelector("#ex-ed-profile");
const exEdOrder = document.querySelector("#ex-ed-order");
const exEdPublished = document.querySelector("#ex-ed-published");
const exEdIgnoreCase = document.querySelector("#ex-ed-ignore-case");
const exEdDescription = document.querySelector("#ex-ed-description");
const exEdStarter = document.querySelector("#ex-ed-starter");
const exEdCasesList = document.querySelector("#ex-ed-cases-list");
const toolbarInstallPwa = document.querySelector("#toolbar-install-pwa");
const menuInstallPwa = document.querySelector("#menu-install-pwa");
const installPwaSeparator = document.querySelector("#install-pwa-separator");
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
const shareModal = document.querySelector("#share-modal");
const shareQrContainer = document.querySelector("#share-qr-container");
const shareQrNote = document.querySelector("#share-qr-note");
const shareUrlInput = document.querySelector("#share-url-input");
const downloadShareQrBtn = document.querySelector("#download-share-qr");
const graderModal = document.querySelector("#grader-modal");
const graderTemplateSelect = document.querySelector("#grader-template-select");
const graderFileInput = document.querySelector("#grader-file-input");
const graderIgnoreCase = document.querySelector("#grader-ignore-case");
const graderCasesList = document.querySelector("#grader-cases-list");
const graderSummary = document.querySelector("#grader-summary");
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
const TABS_STORAGE_KEY = "pseint-web-tabs";
const GRADER_STORAGE_KEY = "pseint-web-grader-cases";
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
let tabCounter = 0;
let tabs = [];
let activeTabId = "";
let acItems = [];
let acIndex = 0;
let lastShareSvg = "";
let graderCases = loadGraderCases();
let deferredInstallPrompt = null;
let workspaceStore = createWorkspaceStore({ config: getSupabaseConfig() });
let currentWorkspaceSession = null;
let activeWorkspaceTab = "account";
let openExerciseTopics = null;
let authFormMode = "login";
let myWorksCache = [];
let exercisesCatalogCache = DEFAULT_EXERCISES.slice();
let exercisesFromFallback = false;
let myAttemptsCache = [];
let teacherSubtab = "attempts";
let teacherAttemptsCache = [];
let teacherWorksCache = [];
let teacherStudentsCache = [];
let inspectedAttemptPayload = null;
let editingExerciseCases = [];
let lastRecordedAttemptSig = "";
let lastRecordedAttemptAt = 0;

function loadGraderCases() {
  try {
    const raw = localStorage.getItem(GRADER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        return parsed.map((tc, i) => ({
          name: String(tc?.name || `Caso ${i + 1}`),
          input: String(tc?.input ?? ""),
          expected: String(tc?.expected ?? "")
        }));
      }
    }
  } catch {
    // Ignorar error de lectura
  }
  return DEFAULT_TEST_SUITES.condicional.cases.map((tc) => ({ ...tc }));
}

function createTabObject(name = "sin_titulo.psc", content = getEmptyProgramTemplate(), breakpoints = [], meta = {}) {
  return {
    id: `tab-${++tabCounter}`,
    name: String(name || "sin_titulo.psc"),
    content: String(content ?? ""),
    undoStack: [],
    redoStack: [],
    currentSnapshot: null,
    breakpoints: new Set((breakpoints || []).filter((n) => Number.isInteger(n) && n > 0)),
    cloudWorkId: meta?.cloudWorkId ? String(meta.cloudWorkId) : null,
    exerciseId: meta?.exerciseId ? String(meta.exerciseId) : null
  };
}

function getActiveTab() {
  return tabs.find((tab) => tab.id === activeTabId) || tabs[0];
}

function getActiveFileName() {
  return getActiveTab()?.name || "sin_titulo.psc";
}

function setActiveFileName(nextName) {
  const tab = getActiveTab();
  if (!tab) return;
  tab.name = String(nextName || "sin_titulo.psc");
  renderTabStrip();
}

function syncActiveTabFromEditor() {
  const tab = getActiveTab();
  if (!tab) return;
  tab.content = code.value;
  tab.undoStack = undoStack;
  tab.redoStack = redoStack;
  tab.currentSnapshot = currentSnapshot;
}

function renderTabStrip() {
  if (!tabStrip) return;
  tabStrip.innerHTML = "";
  for (const tab of tabs) {
    const isActive = tab.id === activeTabId;
    const item = document.createElement("div");
    item.className = `editor-tab${isActive ? " is-active" : ""}`;
    item.setAttribute("role", "tab");
    item.setAttribute("aria-selected", String(isActive));
    item.dataset.tabId = tab.id;
    item.tabIndex = isActive ? 0 : -1;

    const dot = document.createElement("span");
    dot.className = "document-dot";
    dot.setAttribute("aria-hidden", "true");

    const nameSpan = document.createElement("span");
    nameSpan.className = "tab-name";
    nameSpan.textContent = tab.name;
    nameSpan.title = tab.name;
    if (isActive) nameSpan.id = "file-name";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "tab-close";
    closeBtn.textContent = "×";
    closeBtn.title = `Cerrar ${tab.name}`;
    closeBtn.setAttribute("aria-label", `Cerrar ${tab.name}`);
    closeBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      closeTabById(tab.id);
    });

    item.addEventListener("click", () => {
      if (tab.id !== activeTabId) switchToTab(tab.id);
    });
    item.append(dot, nameSpan, closeBtn);
    tabStrip.appendChild(item);
  }
}

function applyTabToEditor(tab) {
  activeTabId = tab.id;
  code.value = tab.content;
  undoStack = tab.undoStack;
  redoStack = tab.redoStack;
  currentSnapshot = tab.currentSnapshot || captureSnapshot();
  tab.currentSnapshot = currentSnapshot;
  renderTabStrip();
  updateLineNumbers(true);
  syncUndoRedoButtons();
  syncActiveExerciseBar();
  if (activeLeftDrawer === "variables") renderLeftDrawer();
}

function switchToTab(tabId) {
  const next = tabs.find((tab) => tab.id === tabId);
  if (!next) return;
  syncActiveTabFromEditor();
  discardStepSession();
  closeAutocomplete();
  applyTabToEditor(next);
  save();
  setStatus(`Pestaña activa: ${next.name}`);
  code.focus();
}

function openNewTab(name = null, initialContent = null, statusMsg = "Nueva pestaña", meta = {}) {
  syncActiveTabFromEditor();
  discardStepSession();
  closeAutocomplete();
  let finalName = name;
  if (!finalName) {
    const existing = new Set(tabs.map((t) => t.name));
    if (!existing.has("sin_titulo.psc")) {
      finalName = "sin_titulo.psc";
    } else {
      let n = 2;
      while (existing.has(`sin_titulo_${n}.psc`)) n += 1;
      finalName = `sin_titulo_${n}.psc`;
    }
  }
  const content = initialContent ?? getEmptyProgramTemplate();
  const nextTab = createTabObject(finalName, content, [], meta);
  tabs.push(nextTab);
  applyTabToEditor(nextTab);
  save();
  setStatus(statusMsg);
  code.focus();
  return nextTab;
}

function openContentInTab(name, content, statusMsg = "Archivo cargado", meta = {}) {
  syncActiveTabFromEditor();
  const matching = tabs.find((t) => t.name === name && t.content === content);
  if (matching) {
    if (meta?.cloudWorkId && !matching.cloudWorkId) matching.cloudWorkId = String(meta.cloudWorkId);
    if (meta?.exerciseId && !matching.exerciseId) matching.exerciseId = String(meta.exerciseId);
    switchToTab(matching.id);
    recordRecentFile(name, content);
    setStatus(statusMsg);
    return matching;
  }
  const active = getActiveTab();
  const isCleanBlank = active &&
    active.name === "sin_titulo.psc" &&
    active.content.trim() === getEmptyProgramTemplate().trim() &&
    active.undoStack.length === 0 &&
    !active.cloudWorkId &&
    !active.exerciseId;
  let targetTab;
  if (isCleanBlank) {
    discardStepSession();
    closeAutocomplete();
    active.name = name;
    active.content = content;
    active.undoStack = [];
    active.redoStack = [];
    active.currentSnapshot = null;
    active.breakpoints = new Set();
    active.cloudWorkId = meta?.cloudWorkId ? String(meta.cloudWorkId) : null;
    active.exerciseId = meta?.exerciseId ? String(meta.exerciseId) : null;
    applyTabToEditor(active);
    save();
    setStatus(statusMsg);
    code.focus();
    targetTab = active;
  } else {
    targetTab = openNewTab(name, content, statusMsg, meta);
  }
  recordRecentFile(name, content);
  return targetTab;
}

function closeTabById(tabId) {
  const index = tabs.findIndex((t) => t.id === tabId);
  if (index === -1) return;
  syncActiveTabFromEditor();
  const closing = tabs[index];
  if (closing.content.trim() && closing.content.trim() !== getEmptyProgramTemplate().trim()) {
    recordRecentFile(closing.name || "sin_titulo.psc", closing.content);
  }
  if (tabs.length === 1) {
    discardStepSession();
    closeAutocomplete();
    const fresh = createTabObject("sin_titulo.psc", getEmptyProgramTemplate());
    tabs = [fresh];
    applyTabToEditor(fresh);
    save();
    setStatus("Archivo cerrado");
    code.focus();
    return;
  }
  tabs.splice(index, 1);
  if (tabId === activeTabId) {
    discardStepSession();
    closeAutocomplete();
    const fallback = tabs[Math.min(index, tabs.length - 1)];
    applyTabToEditor(fallback);
  } else {
    renderTabStrip();
  }
  save();
  setStatus(`Cerrado: ${closing.name}`);
}

function clearActiveBreakpoints() {
  const tab = getActiveTab();
  if (!tab) return;
  tab.breakpoints.clear();
  syncLineBreakpoints();
  save();
  setStatus("Puntos de interrupción eliminados");
}

function loadTabsState() {
  let loadedTabs = [];
  let savedActiveId = "";
  try {
    const raw = localStorage.getItem(TABS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.tabs) && parsed.tabs.length) {
        loadedTabs = parsed.tabs.map((entry) => createTabObject(
          entry?.name || "sin_titulo.psc",
          typeof entry?.content === "string" ? entry.content : getEmptyProgramTemplate(),
          Array.isArray(entry?.breakpoints) ? entry.breakpoints : [],
          { cloudWorkId: entry?.cloudWorkId || null, exerciseId: entry?.exerciseId || null }
        ));
        const activeIdx = parsed.tabs.findIndex((t) => t.id === parsed.activeTabId);
        savedActiveId = loadedTabs[Math.max(0, activeIdx)]?.id || "";
      }
    }
  } catch {
    // Ignorar error de almacenamiento local
  }
  if (!loadedTabs.length) {
    let fallbackCode = getEmptyProgramTemplate();
    try {
      fallbackCode = localStorage.getItem("pseint-web-code") || fallbackCode;
    } catch {
      saveStatus.textContent = "El almacenamiento local no está disponible";
    }
    const single = createTabObject("sin_titulo.psc", fallbackCode);
    loadedTabs = [single];
    savedActiveId = single.id;
  }
  tabs = loadedTabs;
  const active = tabs.find((t) => t.id === savedActiveId) || tabs[0];
  applyTabToEditor(active);
}

function loadSharedHashIfPresent() {
  const shared = decodeSharePayload(window.location.hash);
  if (!shared) return;
  openContentInTab(shared.name, shared.content, `Algoritmo compartido cargado (${shared.name})`);
}

function populateExamplesSelect() {
  if (!examplesSelect) return;
  examplesSelect.innerHTML = '<option value="">Seleccionar...</option>';
  for (const group of EXAMPLE_LEVELS) {
    const optGroup = document.createElement("optgroup");
    optGroup.label = group.level;
    for (const item of group.items) {
      const opt = document.createElement("option");
      opt.value = item.id;
      opt.textContent = item.label;
      optGroup.appendChild(opt);
    }
    examplesSelect.appendChild(optGroup);
  }
}

function populateGraderTemplates() {
  if (!graderTemplateSelect) return;
  graderTemplateSelect.innerHTML = '<option value="">Cargar plantilla...</option>';
  for (const [id, suite] of Object.entries(DEFAULT_TEST_SUITES)) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = suite.label;
    graderTemplateSelect.appendChild(opt);
  }
}

function closeAutocomplete() {
  if (!autocompletePopup) return;
  autocompletePopup.hidden = true;
  autocompletePopup.innerHTML = "";
  acItems = [];
  acIndex = 0;
}

function positionAutocompletePopup() {
  if (!autocompletePopup) return;
  const before = code.value.slice(0, code.selectionStart ?? 0);
  const lines = before.split("\n");
  const row = lines.length - 1;
  const col = lines.at(-1).length;
  const style = getComputedStyle(code);
  const lineH = Number.parseFloat(style.lineHeight) || 22;
  const charW = (Number.parseFloat(style.fontSize) || 15) * 0.6;
  const top = Math.min(Math.max(12, code.clientHeight - 48), Math.max(8, 7 + (row + 1) * lineH - code.scrollTop));
  const left = Math.min(Math.max(10, code.clientWidth - 235), Math.max(10, 10 + col * charW - code.scrollLeft));
  autocompletePopup.style.top = `${top}px`;
  autocompletePopup.style.left = `${left}px`;
}

function applyAutocompleteItem(item) {
  if (!item) return;
  const cursorPos = code.selectionStart ?? 0;
  const start = Math.max(0, cursorPos - (item.prefixLength || 0));
  const end = code.selectionEnd ?? cursorPos;
  code.setRangeText(item.insertText, start, end, "end");
  const nextCursor = Math.max(start, start + item.insertText.length - (item.cursorBack || 0));
  code.setSelectionRange(nextCursor, nextCursor);
  closeAutocomplete();
  onCodeModified({ recordHistory: true, immediateSyntax: false });
  code.focus();
}

function renderAutocompletePopup() {
  if (!autocompletePopup || !acItems.length) {
    closeAutocomplete();
    return;
  }
  const kindLabels = { var: "Var", keyword: "Cmd", type: "Tipo", func: "Fn" };
  autocompletePopup.innerHTML = "";
  acItems.forEach((item, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `autocomplete-item${index === acIndex ? " is-selected" : ""}`;
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(index === acIndex));

    const kindSpan = document.createElement("span");
    kindSpan.className = `ac-kind is-${item.kind}`;
    kindSpan.textContent = kindLabels[item.kind] || item.kind;

    const labelSpan = document.createElement("span");
    labelSpan.className = "ac-label";
    labelSpan.textContent = item.label;

    const detailSpan = document.createElement("span");
    detailSpan.className = "ac-detail";
    detailSpan.textContent = item.detail || "";

    btn.append(kindSpan, labelSpan, detailSpan);
    btn.addEventListener("mousedown", (event) => {
      event.preventDefault();
      applyAutocompleteItem(item);
    });
    autocompletePopup.appendChild(btn);
  });
  positionAutocompletePopup();
  autocompletePopup.hidden = false;
  autocompletePopup.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
}

function triggerAutocomplete(force = false) {
  const vars = Array.from(extractDeclaredVariables(code.value).values()).map((entry) => entry.name);
  acItems = getAutocompleteSuggestions(code.value, code.selectionStart ?? 0, vars, { force });
  acIndex = 0;
  renderAutocompletePopup();
}

function maybeAutoTriggerAutocomplete() {
  const before = code.value.slice(0, code.selectionStart ?? 0);
  if (/[\p{L}_][\p{L}\p{N}_]{1,}$/u.test(before)) {
    triggerAutocomplete(false);
  } else {
    closeAutocomplete();
  }
}

function handleToggleComment() {
  const res = toggleBlockComment(code.value, code.selectionStart ?? 0, code.selectionEnd ?? 0);
  code.value = res.value;
  code.focus();
  code.setSelectionRange(res.selectionStart, res.selectionEnd);
  onCodeModified({ recordHistory: true, immediateSyntax: true });
  setStatus("Comentario alternado");
}

function updateOfflineIndicator() {
  if (!offlineStatus) return;
  const online = navigator.onLine !== false;
  offlineStatus.textContent = online ? "En línea" : "Sin conexión";
  offlineStatus.classList.toggle("is-offline", !online);
}

async function promptInstallPwa() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  try {
    await deferredInstallPrompt.userChoice;
  } catch {
    // Ignorar cancelación del usuario
  }
  deferredInstallPrompt = null;
  toolbarInstallPwa?.setAttribute("hidden", "");
  menuInstallPwa?.setAttribute("hidden", "");
  installPwaSeparator?.setAttribute("hidden", "");
}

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
  openContentInTab(entry.name, entry.content, `Archivo reciente cargado (${entry.name})`);
  menus.forEach((menu) => { menu.open = false; });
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

function syncLineBreakpoints() {
  const tab = getActiveTab();
  const spans = lineNumbers.querySelectorAll("span[data-line]");
  const maxLine = spans.length;
  if (tab) {
    for (const line of Array.from(tab.breakpoints)) {
      if (line > maxLine) tab.breakpoints.delete(line);
    }
  }
  spans.forEach((span) => {
    const line = Number(span.dataset.line);
    span.classList.toggle("has-breakpoint", Boolean(tab?.breakpoints?.has(line)));
  });
}

function updateLineNumbers(immediateSyntax = false) {
  const count = code.value.split("\n").length;
  const activeBreakpoints = getActiveTab()?.breakpoints;
  lineNumbers.innerHTML = Array.from({ length: count }, (_, index) => {
    const line = index + 1;
    const bpClass = activeBreakpoints?.has(line) ? ' class="has-breakpoint"' : "";
    return `<span data-line="${line}"${bpClass}>${line}</span>`;
  }).join("");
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
    if (!element.classList.contains("is-floating") || event.button !== 0 || event.target.closest("button, .editor-tab")) return;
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

function shouldPauseAtBreakpoint(event) {
  if (!event || event.type === "read") return false;
  const tab = getActiveTab();
  return Boolean(tab?.breakpoints?.has(event.line));
}

function pauseOnBreakpoint(line) {
  autoEvaluating = false;
  autoEvaluationId += 1;
  traceCurrentRun = true;
  if (pendingStep) renderStepState(pendingStep);
  firstStepButton.disabled = false;
  evaluateButton.disabled = pendingStep?.type === "read";
  setEvaluateLabel("Continuar");
  setStatus(`Pausado en punto de interrupción · línea ${line}`);
}

async function runNormally() {
  traceCurrentRun = false;
  runButton.disabled = true;
  runButton.innerHTML = '<span aria-hidden="true">▶</span><span class="button-label">Ejecutando...</span>';
  try {
    await startStepSession(false);
    if (programStepper && shouldPauseAtBreakpoint(pendingStep)) {
      pauseOnBreakpoint(pendingStep.line);
      return;
    }
    let executedSteps = 0;
    while (programStepper) {
      const state = programStepper.state;
      const previousOutput = state.output;
      await advanceOneStep();
      if (programStepper && shouldPauseAtBreakpoint(pendingStep)) {
        pauseOnBreakpoint(pendingStep.line);
        break;
      }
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
  const outputSnapshot = consoleTranscript;
  programStepper = undefined;
  pendingStep = undefined;
  autoEvaluating = false;
  firstStepButton.disabled = false;
  evaluateButton.disabled = true;
  setEvaluateLabel("Continuar");
  consoleInputForm.hidden = true;
  setStatus(traceCurrentRun ? "Ejecución paso a paso finalizada" : "Ejecución finalizada correctamente");
  if (activeLeftDrawer === "variables") renderLeftDrawer();
  recordAutomaticAttempt("run", "completed", { outputPreview: outputSnapshot });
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
  const outputSnapshot = consoleTranscript;
  programStepper = undefined;
  pendingStep = undefined;
  autoEvaluating = false;
  firstStepButton.disabled = false;
  evaluateButton.disabled = true;
  setEvaluateLabel("Continuar");
  setStatus(message, true);
  if (activeLeftDrawer === "variables") renderLeftDrawer();
  recordAutomaticAttempt("run", "error", { outputPreview: outputSnapshot, errorMessage: message });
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
      if (autoEvaluating && evaluationId === autoEvaluationId && programStepper) {
        await advanceOneStep();
        if (programStepper && shouldPauseAtBreakpoint(pendingStep)) {
          pauseOnBreakpoint(pendingStep.line);
          break;
        }
      }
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
  const raw = (getActiveFileName() || "sin_titulo.psc").trim();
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

function downloadCode(name = getActiveFileName()) {
  const normalized = /\.psc$/i.test(name) ? name : `${name}.psc`;
  downloadBlob(code.value, normalized, "text/plain;charset=utf-8");
}

function saveAndDownload() {
  save();
  const activeName = getActiveFileName() || "sin_titulo.psc";
  recordRecentFile(activeName, code.value);
  downloadCode(activeName);
  syncLinkedCloudWorkInBackground();
  setStatus(`Archivo guardado (${activeName})`);
}

function saveAs() {
  const suggested = getActiveFileName() || "mi_algoritmo.psc";
  const entered = window.prompt("Guardar algoritmo como (.psc):", suggested);
  if (!entered || !entered.trim()) return;
  const trimmed = entered.trim();
  const finalName = /\.psc$/i.test(trimmed) ? trimmed : `${trimmed}.psc`;
  setActiveFileName(finalName);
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
    const title = getAlgorithmTitle();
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

function exportToLanguage(langId) {
  const meta = EXPORT_LANGUAGES.find((entry) => entry.id === langId);
  if (!meta) return;
  try {
    const ast = parseProgram(code.value, languageOptions);
    const title = getAlgorithmTitle();
    const translated = transpileProgram(ast, langId, { title, options: languageOptions });
    const base = getBaseFileName();
    const outName = langId === "java"
      ? `${title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_]/g, "") || "Programa"}.${meta.ext}`
      : `${base}.${meta.ext}`;
    downloadBlob(translated, outName, meta.mime);
    setStatus(`Exportado a ${meta.label} (${outName})`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(`No se pudo exportar a ${meta.label}: ${message}`, true);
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

function getAlgorithmTitle() {
  const titleMatch = code.value.match(/^\s*(?:Algoritmo|Proceso)\s+([^\s;]+)/im);
  return titleMatch?.[1] || getActiveFileName().replace(/\.psc$/i, "") || "Algoritmo";
}

function openFlowchartModal() {
  try {
    const ast = parseProgram(code.value, languageOptions);
    const title = getAlgorithmTitle();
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
  const isUtu = profileName === "Secundaria / UTU";
  const isFacultad = profileName === "Facultad";
  const isCustom = profileName === "Personalizado";
  for (const el of [profileStatus, toolbarProfileBtn].filter(Boolean)) {
    el.textContent = `Perfil: ${profileName}`;
    el.classList.toggle("is-strict", isStrict);
    el.classList.toggle("is-utu", isUtu);
    el.classList.toggle("is-facultad", isFacultad);
    el.classList.toggle("is-custom", isCustom);
  }
  if (menuProfileBadge) menuProfileBadge.textContent = profileName;
  menuProfileFlexible?.setAttribute("aria-pressed", String(profileName === "Flexible"));
  menuProfileSecundaria?.setAttribute("aria-pressed", String(isUtu));
  menuProfileFacultad?.setAttribute("aria-pressed", String(isFacultad));
  menuProfileStrict?.setAttribute("aria-pressed", String(isStrict));
}

function populateProfilePresetSelect() {
  if (!profilePresetSelect) return;
  profilePresetSelect.innerHTML = "";
  const customOpt = document.createElement("option");
  customOpt.value = "";
  customOpt.textContent = "Personalizado (manual)";
  profilePresetSelect.appendChild(customOpt);
  for (const preset of INSTITUTIONAL_PROFILES) {
    const opt = document.createElement("option");
    opt.value = preset.id;
    opt.textContent = preset.name;
    opt.title = preset.description;
    profilePresetSelect.appendChild(opt);
  }
}

function syncPresetSelectFromDraft() {
  if (!profilePresetSelect) return;
  const draftName = detectProfileName(collectDraftOptions());
  const matched = INSTITUTIONAL_PROFILES.find((p) => p.name === draftName);
  profilePresetSelect.value = matched ? matched.id : "";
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

  checkboxByKey.forEach(({ checkbox }) => {
    checkbox.addEventListener("change", () => {
      syncRepeatWhileDependency();
      syncPresetSelectFromDraft();
    });
  });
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
  populateProfilePresetSelect();
  renderLanguageOptionsList(languageOptions);
  syncPresetSelectFromDraft();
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

function openShareModal() {
  if (!shareModal) return;
  const activeName = getActiveFileName();
  const hash = encodeSharePayload(activeName, code.value);
  const baseHref = window.location.href.split("#")[0];
  const shareUrl = `${baseHref}${hash}`;
  shareUrlInput.value = shareUrl;
  shareQrContainer.innerHTML = "";
  shareQrNote.hidden = true;
  lastShareSvg = "";
  if (downloadShareQrBtn) downloadShareQrBtn.disabled = false;
  try {
    lastShareSvg = generateQrSvg(shareUrl, { size: 220, margin: 4 });
    shareQrContainer.innerHTML = lastShareSvg;
  } catch (error) {
    if (downloadShareQrBtn) downloadShareQrBtn.disabled = true;
    shareQrNote.textContent = error instanceof Error ? error.message : String(error);
    shareQrNote.hidden = false;
  }
  shareModal.hidden = false;
  shareUrlInput.select();
}

function closeShareModal() {
  if (!shareModal || shareModal.hidden) return;
  shareModal.hidden = true;
  code.focus();
}

async function copyShareUrl() {
  const url = shareUrlInput?.value || "";
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    setStatus("Enlace compartible copiado al portapapeles");
  } catch {
    shareUrlInput.select();
    setStatus("Enlace seleccionado; usa Ctrl+C para copiarlo.");
  }
}

function downloadShareQrSvg() {
  if (!lastShareSvg) return;
  const target = `qr_${getBaseFileName()}.svg`;
  downloadBlob(lastShareSvg, target, "image/svg+xml;charset=utf-8");
  setStatus(`Código QR descargado (${target})`);
}

function saveGraderCases() {
  try {
    localStorage.setItem(GRADER_STORAGE_KEY, JSON.stringify(graderCases));
  } catch {
    // Ignorar error de almacenamiento local
  }
}

function renderGraderCases(lastResults = null) {
  if (!graderCasesList) return;
  graderCasesList.innerHTML = "";
  if (!graderCases.length) {
    const empty = document.createElement("p");
    empty.className = "drawer-empty";
    empty.textContent = 'No hay casos configurados. Pulsa "+ Agregar caso" o carga una plantilla.';
    graderCasesList.appendChild(empty);
    return;
  }

  graderCases.forEach((tc, index) => {
    const card = document.createElement("div");
    card.className = "grader-case";

    const head = document.createElement("div");
    head.className = "grader-case-head";
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = tc.name || `Caso ${index + 1}`;
    nameInput.setAttribute("aria-label", `Nombre del caso ${index + 1}`);
    nameInput.addEventListener("input", () => {
      graderCases[index].name = nameInput.value;
      saveGraderCases();
    });
    head.appendChild(nameInput);

    const result = lastResults?.[index];
    if (result) {
      const badge = document.createElement("span");
      badge.className = `grader-badge ${result.passed ? "is-pass" : "is-fail"}`;
      badge.textContent = result.passed ? "Pasa" : "Falla";
      head.appendChild(badge);
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "grader-case-remove";
    removeBtn.textContent = "Quitar";
    removeBtn.addEventListener("click", () => {
      graderCases.splice(index, 1);
      saveGraderCases();
      renderGraderCases();
    });
    head.appendChild(removeBtn);

    const grid = document.createElement("div");
    grid.className = "grader-case-grid";

    const inLabel = document.createElement("label");
    inLabel.textContent = "Entradas (una por línea)";
    const inArea = document.createElement("textarea");
    inArea.value = tc.input;
    inArea.spellcheck = false;
    inArea.addEventListener("input", () => {
      graderCases[index].input = inArea.value;
      saveGraderCases();
    });
    inLabel.appendChild(inArea);

    const expLabel = document.createElement("label");
    expLabel.textContent = "Salida esperada";
    const expArea = document.createElement("textarea");
    expArea.value = tc.expected;
    expArea.spellcheck = false;
    expArea.addEventListener("input", () => {
      graderCases[index].expected = expArea.value;
      saveGraderCases();
    });
    expLabel.appendChild(expArea);

    grid.append(inLabel, expLabel);
    card.append(head, grid);

    if (result && !result.passed) {
      const diff = document.createElement("pre");
      diff.className = "grader-diff";
      diff.textContent = result.error
        ? `Error: ${result.error}`
        : `Esperado:\n${result.expected || "(vacío)"}\n\nObtenido:\n${result.actual || "(vacío)"}`;
      card.appendChild(diff);
    }

    graderCasesList.appendChild(card);
  });
}

function openGraderModal() {
  if (!graderModal) return;
  renderGraderCases();
  graderSummary.className = "grader-summary";
  graderSummary.textContent = "Configura casos de prueba y pulsa Ejecutar pruebas.";
  graderModal.hidden = false;
  document.querySelector("#run-grader-btn")?.focus();
}

function closeGraderModal() {
  if (!graderModal || graderModal.hidden) return;
  graderModal.hidden = true;
  code.focus();
}

async function runGrader() {
  const evaluation = evaluateTestCases(code.value, graderCases, languageOptions, {
    trimLines: true,
    ignoreCase: Boolean(graderIgnoreCase?.checked)
  });
  renderGraderCases(evaluation.results);
  const allPass = evaluation.totalCount > 0 && evaluation.passedCount === evaluation.totalCount;
  graderSummary.className = `grader-summary ${allPass ? "is-pass" : "is-fail"}`;
  graderSummary.textContent = evaluation.totalCount
    ? `Resultado: ${evaluation.passedCount} / ${evaluation.totalCount} pruebas aprobadas (${evaluation.scorePercent}%)`
    : "Agrega al menos un caso de prueba para evaluar.";
  setStatus(graderSummary.textContent, !allPass && evaluation.totalCount > 0);

  if (evaluation.totalCount > 0) {
    const activeEx = getActiveExerciseForTab();
    if (activeEx && activeExerciseScore) {
      activeExerciseScore.hidden = false;
      activeExerciseScore.textContent = allPass
        ? "Aprobado 100% ✓"
        : `${evaluation.passedCount}/${evaluation.totalCount} (${evaluation.scorePercent}%)`;
      activeExerciseScore.className = `active-exercise-score ${allPass ? "is-pass" : "is-fail"}`;
    }
    await recordAutomaticAttempt(activeEx ? "submission" : "grader", allPass ? "passed" : "failed", {
      passedCases: evaluation.passedCount,
      totalCases: evaluation.totalCount,
      scorePercent: evaluation.scorePercent,
      details: evaluation.results.map((r) => ({
        name: r.name,
        passed: r.passed,
        expected: r.expected,
        actual: r.actual,
        error: r.error
      }))
    });
  }
  return evaluation;
}

function saveDraftProfileToFile() {
  const current = collectDraftOptions();
  downloadBlob(`${JSON.stringify(current, null, 2)}\n`, "perfil_pseudouy.json", "application/json;charset=utf-8");
  setStatus("Perfil guardado en perfil_pseudouy.json");
}

function newFile() {
  openNewTab();
}

function closeCurrentFile() {
  closeTabById(activeTabId);
}

function exitSession() {
  save();
  discardStepSession();
  closeFindBar();
  closeLeftDrawer();
  closeFlowchartModal();
  closeLanguageOptionsModal();
  closePredefinedInputModal();
  closeShareModal();
  closeGraderModal();
  closeExerciseEditorModal();
  closeAttemptInspectModal();
  closeWorkspaceModal();
  document.querySelector("#ayuda").hidden = true;
  setStatus("Sesión guardada. Puedes cerrar esta pestaña del navegador.");
}

function save() {
  syncActiveTabFromEditor();
  try {
    localStorage.setItem("pseint-web-code", code.value);
    const serialized = {
      activeTabId,
      tabs: tabs.map((tab) => ({
        id: tab.id,
        name: tab.name,
        content: tab.content,
        breakpoints: Array.from(tab.breakpoints).sort((a, b) => a - b),
        cloudWorkId: tab.cloudWorkId || null,
        exerciseId: tab.exerciseId || null
      }))
    };
    localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(serialized));
    saveStatus.textContent = "Cambios guardados";
  } catch {
    saveStatus.textContent = "No se pudo guardar en este dispositivo";
  }
}

function formatShortDateTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("es-UY", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return String(iso);
  }
}

function showWorkspaceFeedback(message, tone = "info") {
  if (!workspaceFeedback) return;
  if (!message) {
    workspaceFeedback.hidden = true;
    workspaceFeedback.textContent = "";
    workspaceFeedback.className = "workspace-feedback";
    return;
  }
  workspaceFeedback.hidden = false;
  workspaceFeedback.textContent = message;
  workspaceFeedback.className = `workspace-feedback${tone === "error" ? " is-error" : tone === "ok" ? " is-ok" : ""}`;
}

function normalizeMatchText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function stripPscExtension(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\.psc$/i, "");
}

function findExerciseByFileName(fileName) {
  const base = stripPscExtension(fileName);
  if (!base) return null;
  const normBase = normalizeMatchText(base);
  return exercisesCatalogCache.find((ex) => {
    const slugBase = stripPscExtension(ex.slug || "");
    if (slugBase && slugBase === base) return true;
    if (ex.id && String(ex.id).toLowerCase() === base) return true;
    const normTitle = normalizeMatchText(ex.title || "");
    return Boolean(normTitle && normTitle === normBase);
  }) || null;
}

function doesAttemptMatchExercise(att, ex) {
  if (!att || !ex) return false;
  if (att.exercise_id && ex.id && att.exercise_id === ex.id) return true;
  const exTitle = normalizeMatchText(ex.title || "");
  if (exTitle && att.exercise_title && normalizeMatchText(att.exercise_title) === exTitle) return true;
  const exSlug = stripPscExtension(ex.slug || "");
  if (exSlug && att.work_title && stripPscExtension(att.work_title) === exSlug) return true;
  return false;
}

function doesWorkMatchExercise(work, ex) {
  if (!work || !ex) return false;
  const workBase = stripPscExtension(work.title || "");
  if (!workBase) return false;
  const exSlug = stripPscExtension(ex.slug || "");
  if (exSlug && workBase === exSlug) return true;
  const exTitle = normalizeMatchText(ex.title || "");
  return Boolean(exTitle && normalizeMatchText(workBase) === exTitle);
}

function hasLocalSubmissionForExercise(ex) {
  if (!ex) return false;
  let list = [];
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_SUBMISSIONS_KEY) || "[]");
    if (Array.isArray(raw)) list = raw;
  } catch {
    return false;
  }
  const currentEmail = String(currentWorkspaceSession?.profile?.email || "").trim().toLowerCase();
  const exSlug = stripPscExtension(ex.slug || "");
  const exTitle = normalizeMatchText(ex.title || "");
  return list.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const entryEmail = String(entry.userEmail || "").trim().toLowerCase();
    if (entryEmail && currentEmail && entryEmail !== currentEmail) return false;
    if (entry.exerciseId && ex.id && entry.exerciseId === ex.id) return true;
    if (exSlug && entry.exerciseSlug && stripPscExtension(entry.exerciseSlug) === exSlug) return true;
    if (exSlug && entry.workTitle && stripPscExtension(entry.workTitle) === exSlug) return true;
    if (exTitle && entry.exerciseTitle && normalizeMatchText(entry.exerciseTitle) === exTitle) return true;
    if (exTitle && entry.exercise && normalizeMatchText(entry.exercise).includes(exTitle)) return true;
    return false;
  });
}

function getActiveExerciseForTab() {
  const tab = getActiveTab();
  if (!tab) return null;
  if (tab.exerciseId) {
    const byId = exercisesCatalogCache.find((ex) => ex.id === tab.exerciseId);
    if (byId) return byId;
  }
  return findExerciseByFileName(tab.name);
}

function getBestAttemptScoreForExercise(exerciseOrId) {
  const ex = typeof exerciseOrId === "object" && exerciseOrId !== null
    ? exerciseOrId
    : exercisesCatalogCache.find((item) => item.id === exerciseOrId) || { id: exerciseOrId };
  let best = null;
  for (const att of myAttemptsCache) {
    if (!doesAttemptMatchExercise(att, ex)) continue;
    if (att.kind !== "submission" && att.kind !== "grader") continue;
    if (Number(att.total_cases || 0) <= 0) continue;
    if (!best || att.score_percent > best.score_percent) {
      best = att;
    }
  }
  return best;
}

function getExerciseProgressStatus(ex) {
  if (!ex) return { state: "pending", label: "Pendiente", badgeClass: "" };
  const matchingAttempts = myAttemptsCache.filter((att) => doesAttemptMatchExercise(att, ex));
  const bestGraded = getBestAttemptScoreForExercise(ex);

  if (bestGraded && Number(bestGraded.score_percent) === 100) {
    return { state: "passed", label: "Aprobado 100% ✓", badgeClass: "is-pass" };
  }
  const hasCloudSubmission = matchingAttempts.some(
    (att) => att.kind === "submission" && (att.status === "passed" || att.status === "completed")
  );
  if (hasCloudSubmission) {
    return { state: "submitted", label: "Enviado ✓", badgeClass: "is-pass" };
  }
  if (bestGraded) {
    return { state: "partial", label: `Mejor: ${bestGraded.score_percent}%`, badgeClass: "is-fail" };
  }
  if (hasLocalSubmissionForExercise(ex)) {
    return { state: "submitted", label: "Enviado ✓", badgeClass: "is-pass" };
  }
  if (myWorksCache.some((w) => doesWorkMatchExercise(w, ex))) {
    return { state: "saved", label: "Guardado ✓", badgeClass: "is-pass" };
  }
  if (matchingAttempts.some((att) => att.kind === "run" && att.status === "completed")) {
    return { state: "run", label: "Realizado ✓", badgeClass: "is-run" };
  }
  return { state: "pending", label: "Pendiente", badgeClass: "" };
}

function syncActiveExerciseBar() {
  if (!activeExerciseBar) return;
  if (!currentWorkspaceSession?.profile) {
    activeExerciseBar.hidden = true;
    if (activeExerciseDesc) activeExerciseDesc.hidden = true;
    if (exercisePromptWindow) exercisePromptWindow.hidden = true;
    return;
  }
  const ex = getActiveExerciseForTab();
  if (!ex) {
    activeExerciseBar.hidden = true;
    if (activeExerciseDesc) activeExerciseDesc.hidden = true;
    return;
  }
  activeExerciseBar.hidden = false;
  if (activeExerciseLevel) activeExerciseLevel.textContent = ex.level;
  if (activeExerciseTitle) activeExerciseTitle.textContent = ex.title;
  if (activeExerciseDesc) activeExerciseDesc.textContent = ex.description || "Sin descripción adicional.";
  if (activeExerciseScore) {
    const progress = getExerciseProgressStatus(ex);
    if (progress.state !== "pending") {
      activeExerciseScore.hidden = false;
      activeExerciseScore.textContent = progress.label;
      activeExerciseScore.className = progress.badgeClass
        ? `active-exercise-score ${progress.badgeClass}`
        : "active-exercise-score";
    } else {
      activeExerciseScore.hidden = true;
    }
  }
}

function updateAccountUi() {
  const profile = currentWorkspaceSession?.profile || null;
  const isLogged = Boolean(profile);
  const isTeacher = profile?.role === "teacher";
  const shortName = profile ? (profile.display_name || profile.email || "Usuario").split(/\s+/)[0] : "";

  if (toolbarAccountBtn) {
    toolbarAccountBtn.className = `account-pill${isLogged ? " is-logged" : ""}${isTeacher ? " is-teacher" : ""}`;
    toolbarAccountBtn.textContent = profile
      ? (isTeacher ? `Docente: ${shortName}` : shortName)
      : "Ingresar";
    toolbarAccountBtn.title = profile
      ? `Conectado como ${profile.display_name} (${workspaceStore.isCloud ? "Supabase" : "Modo local"})`
      : "Iniciar sesión o crear cuenta para guardar trabajos e intentos";
  }

  if (workspaceCloudBadge) {
    workspaceCloudBadge.textContent = workspaceStore.isCloud ? "Nube Supabase" : "Modo local";
    workspaceCloudBadge.classList.toggle("is-cloud", workspaceStore.isCloud);
  }

  wsTabLibrary?.toggleAttribute("hidden", !isLogged);
  wsTabExercises?.toggleAttribute("hidden", !isLogged);
  wsTabAttempts?.toggleAttribute("hidden", !isLogged);
  wsTabTeacher?.toggleAttribute("hidden", !isTeacher);
  toolbarExercisesBtn?.toggleAttribute("hidden", !isLogged);
  menuLibrary?.toggleAttribute("hidden", !isLogged);
  menuExercises?.toggleAttribute("hidden", !isLogged);
  menuAttempts?.toggleAttribute("hidden", !isLogged);
  menuSaveCloud?.toggleAttribute("hidden", !isLogged);
  menuAulaSep?.toggleAttribute("hidden", !isTeacher);
  menuTeacher?.toggleAttribute("hidden", !isTeacher);
  wsQuickTeacherBtn?.toggleAttribute("hidden", !isTeacher);
  menuLogout?.toggleAttribute("hidden", !isLogged);
  menuLogoutSep?.toggleAttribute("hidden", !isLogged);
  wsExercisesNewBtn?.toggleAttribute("hidden", !isTeacher);
  if (wsLocalTeacherWrap) {
    wsLocalTeacherWrap.hidden = workspaceStore.isCloud;
  }

  if (editorHint) {
    editorHint.textContent = profile
      ? `Cuenta activa: ${profile.display_name} (${workspaceStore.isCloud ? "Nube Supabase" : "Guardado local"})`
      : DEFAULT_HINT;
  }
}

async function recordAutomaticAttempt(kind, statusValue, extra = {}) {
  if (!currentWorkspaceSession?.profile) return null;
  const tab = getActiveTab();
  const activeEx = getActiveExerciseForTab();
  const workTitle = getActiveFileName();
  const profileName = detectProfileName(languageOptions);
  const codeText = code.value;
  const scorePercent = Number(extra.scorePercent || 0);
  const sig = `${kind}|${statusValue}|${activeEx?.id || ""}|${workTitle}|${scorePercent}|${codeText}`;
  const now = Date.now();
  if (sig === lastRecordedAttemptSig && now - lastRecordedAttemptAt < 1500) {
    return null;
  }
  lastRecordedAttemptSig = sig;
  lastRecordedAttemptAt = now;
  try {
    const saved = await workspaceStore.recordAttempt({
      exerciseId: activeEx?.id || null,
      exerciseTitle: activeEx?.title || "",
      workTitle,
      code: codeText,
      kind,
      status: statusValue,
      passedCases: extra.passedCases || 0,
      totalCases: extra.totalCases || 0,
      scorePercent,
      outputPreview: extra.outputPreview || "",
      errorMessage: extra.errorMessage || "",
      profileName,
      details: extra.details || []
    });
    myAttemptsCache = [saved, ...myAttemptsCache.filter((a) => a.id !== saved.id)].slice(0, 120);
    syncActiveExerciseBar();
    if (workspaceModal && !workspaceModal.hidden && activeWorkspaceTab === "attempts") {
      renderAttemptsPanel();
    } else if (workspaceModal && !workspaceModal.hidden && activeWorkspaceTab === "exercises") {
      renderExercisesPanel();
    }
    return saved;
  } catch {
    return null;
  }
}

async function syncLinkedCloudWorkInBackground() {
  if (!currentWorkspaceSession?.profile) return;
  const tab = getActiveTab();
  if (!tab?.cloudWorkId) return;
  try {
    const saved = await workspaceStore.saveWork({
      id: tab.cloudWorkId,
      title: tab.name || "sin_titulo.psc",
      code: code.value,
      profileName: detectProfileName(languageOptions)
    });
    const idx = myWorksCache.findIndex((w) => w.id === saved.id);
    if (idx !== -1) myWorksCache[idx] = saved;
    else myWorksCache.unshift(saved);
  } catch {
    // No interrumpir flujo local al fallar red
  }
}

async function saveCurrentTabToLibrary() {
  if (!currentWorkspaceSession?.profile) {
    openWorkspaceModal("account");
    showWorkspaceFeedback("Inicia sesión o crea una cuenta para guardar trabajos en Mi Biblioteca.");
    return;
  }
  syncActiveTabFromEditor();
  const tab = getActiveTab();
  try {
    const saved = await workspaceStore.saveWork({
      id: tab?.cloudWorkId || null,
      title: tab?.name || "sin_titulo.psc",
      code: code.value,
      profileName: detectProfileName(languageOptions)
    });
    if (tab) {
      tab.cloudWorkId = saved.id;
      save();
    }
    myWorksCache = [saved, ...myWorksCache.filter((w) => w.id !== saved.id)];
    syncActiveExerciseBar();
    setStatus(`Trabajo guardado en Mi Biblioteca (${saved.title})`);
    if (workspaceModal && !workspaceModal.hidden && activeWorkspaceTab === "library") {
      showWorkspaceFeedback(`Trabajo "${saved.title}" guardado en tu biblioteca.`, "ok");
      renderLibraryPanel();
    } else if (workspaceModal && !workspaceModal.hidden && activeWorkspaceTab === "exercises") {
      renderExercisesPanel();
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    setStatus(msg, true);
    if (workspaceModal && !workspaceModal.hidden) showWorkspaceFeedback(msg, "error");
  }
}

async function refreshExercisesCatalog() {
  try {
    const includeUnpublished = currentWorkspaceSession?.profile?.role === "teacher";
    const result = await workspaceStore.listExercises({ includeUnpublished });
    if (Array.isArray(result?.items) && result.items.length) {
      const hasTopics = result.items.some((item) => String(item?.level || "").startsWith("Tema "));
      exercisesCatalogCache = hasTopics ? result.items : DEFAULT_EXERCISES.slice();
    } else {
      exercisesCatalogCache = DEFAULT_EXERCISES.slice();
    }
    exercisesFromFallback = Boolean(result?.fromFallback);
  } catch {
    exercisesCatalogCache = DEFAULT_EXERCISES.slice();
    exercisesFromFallback = true;
  }
  syncActiveExerciseBar();
}

async function refreshMyWorks() {
  if (!currentWorkspaceSession?.profile) {
    myWorksCache = [];
    return;
  }
  myWorksCache = await workspaceStore.listMyWorks();
}

async function refreshMyAttempts() {
  if (!currentWorkspaceSession?.profile) {
    myAttemptsCache = [];
    return;
  }
  myAttemptsCache = await workspaceStore.listMyAttempts({ limit: 120 });
  syncActiveExerciseBar();
}

async function refreshTeacherData() {
  if (currentWorkspaceSession?.profile?.role !== "teacher") return;
  const [students, attempts, works, exercisesRes] = await Promise.all([
    workspaceStore.listStudents(),
    workspaceStore.listAllAttempts({ limit: 300 }),
    workspaceStore.listAllWorks({ limit: 200 }),
    workspaceStore.listExercises({ includeUnpublished: true })
  ]);
  teacherStudentsCache = Array.isArray(students) ? students : [];
  teacherAttemptsCache = Array.isArray(attempts) ? attempts : [];
  teacherWorksCache = Array.isArray(works) ? works : [];
  if (Array.isArray(exercisesRes?.items)) {
    exercisesCatalogCache = exercisesRes.items;
  }
}

const EXERCISE_ANIME_IMAGES = Object.freeze({
  "ex-t1-01": { src: "./assets/exercises/anime_velocidad.jpg", alt: "Auto pasando por control de velocidad" },
  "ex-t1-02": { src: "./assets/exercises/anime_pulgadas.jpg", alt: "Regla en pulgadas y centímetros" },
  "ex-t1-03": { src: "./assets/exercises/anime_salario.jpg", alt: "Trabajador celebrando incremento salarial" },
  "ex-t1-04": { src: "./assets/exercises/anime_dias_vividos.jpg", alt: "Estudiante mirando el calendario" },
  "ex-t1-05": { src: "./assets/exercises/anime_pulsaciones.jpg", alt: "Corredor midiendo pulsaciones" },
  "ex-t2-01": { src: "./assets/exercises/anime_montevideo.jpg", alt: "Rambla de Montevideo con límite de 45 km/h" },
  "ex-t2-03": { src: "./assets/exercises/anime_pulsaciones.jpg", alt: "Corredor midiendo pulsaciones" },
  "ex-t2-04": { src: "./assets/exercises/anime_etapas.jpg", alt: "Etapas de la vida" },
  "ex-t2-05": { src: "./assets/exercises/anime_alibaba.jpg", alt: "Tienda Ali Baba con bolsas de compras" },
  "ex-t2-06": { src: "./assets/exercises/anime_fiesta.jpg", alt: "Control de invitación en la fiesta" },
  "ex-t2-07": { src: "./assets/exercises/anime_dias_vividos.jpg", alt: "Calendario de fechas" },
  "ex-t2-08": { src: "./assets/exercises/anime_dias_vividos.jpg", alt: "Calendario de meses" },
  "ex-t3-02": { src: "./assets/exercises/anime_balanza.jpg", alt: "Balanza de dos platillos con pesas" },
  "ex-t3-04": { src: "./assets/exercises/anime_montevideo.jpg", alt: "Control de velocidad en Montevideo" },
  "ex-t3-05": { src: "./assets/exercises/anime_salario.jpg", alt: "Sueldos de empleados" },
  "ex-t3-07": { src: "./assets/exercises/anime_adivinar.jpg", alt: "Estudiante adivinando el número secreto" },
  "ex-t4-01": { src: "./assets/exercises/anime_transito.jpg", alt: "Inspector de tránsito y radar" },
  "ex-t4-02": { src: "./assets/exercises/anime_transito.jpg", alt: "Control de velocidades en la rambla" },
  "ex-t4-03": { src: "./assets/exercises/anime_dias_vividos.jpg", alt: "Calendario de meses" },
  "ex-t4-04": { src: "./assets/exercises/anime_salario.jpg", alt: "Sueldos de tesorería" },
  "ex-t4-05": { src: "./assets/exercises/anime_transito.jpg", alt: "Matrículas multadas" }
});

function getExerciseOriginalVisualHtml(exercise) {
  const id = String(exercise?.id || "");
  const imgMeta = EXERCISE_ANIME_IMAGES[id];
  const imgHtml = imgMeta
    ? `<img class="ex-anime-img" src="${imgMeta.src}" alt="${imgMeta.alt}" loading="lazy">`
    : "";

  if (id === "ex-t1-02") {
    return `${imgHtml}<div class="ex-visual-row"><strong>Equivalencia:</strong> <span>1 pulgada = <code>2.54 cm</code></span></div>`;
  }
  if (id === "ex-t1-05") {
    return `${imgHtml}<div><strong>Fórmula:</strong> <code>Números de pulsaciones = (220 - edad) / 10</code></div>`;
  }
  if (id === "ex-t2-01" || id === "ex-t3-04") {
    return `${imgHtml}<div class="ex-visual-row"><div class="ex-speed-sign">45<br><small>Km/h</small></div><div><strong>Montevideo</strong><div class="ws-muted">Velocidad máxima permitida</div></div></div>`;
  }
  if (id === "ex-t2-03") {
    return `${imgHtml}<div><div><strong>Femenino:</strong> <code>(220 - edad) / 10</code></div><div><strong>Masculino:</strong> <code>(210 - edad) / 10</code></div></div>`;
  }
  if (id === "ex-t2-04") {
    return `${imgHtml}<table class="ex-visual-table"><thead><tr><th>Edad</th><th>Etapa de la vida</th></tr></thead><tbody><tr><td>0 años</td><td>Recién nacido</td></tr><tr><td>1 a 5 años</td><td>Primera Infancia</td></tr><tr><td>6 a 12 años</td><td>Niñez Escolar</td></tr><tr><td>13 a 35 años</td><td>Adolescencia</td></tr><tr><td>36 a 64 años</td><td>Madurez</td></tr><tr><td>65 o más</td><td>Tercera edad</td></tr></tbody></table>`;
  }
  if (id === "ex-t2-05") {
    return `${imgHtml}<table class="ex-visual-table"><thead><tr><th colspan="2">Tienda "Ali Baba" · Descuentos</th></tr></thead><tbody><tr><td>Comprando mayor de $u 1000</td><td><strong>5% DTO.</strong></td></tr><tr><td>Comprando entre $u 500 y $u 1000</td><td><strong>10% DTO.</strong></td></tr><tr><td>Comprando menor a $u 500</td><td><strong>15% DTO.</strong></td></tr></tbody></table>`;
  }
  if (id === "ex-t2-06") {
    return `${imgHtml}<div class="ex-invite-card"><strong>Tarjeta de invitación · ¡Te EspeRo!</strong><div>Clave 1: <code>Tiene</code></div><div>Clave 2: <code>Que ser</code></div><div>Clave 3: <code>Invitado</code></div></div>`;
  }
  return imgHtml;
}

function openExercisePromptWindow(exercise) {
  if (!exercisePromptWindow || !exercise) return;
  if (exerciseWindowHeaderTitle) {
    exerciseWindowHeaderTitle.textContent = `Práctico · ${exercise.level || "Ejercicio"}`;
  }
  if (exSheetTopic) exSheetTopic.textContent = exercise.level || "General";
  if (exSheetTitle) exSheetTitle.textContent = exercise.title || "Ejercicio";
  if (exSheetDesc) exSheetDesc.textContent = exercise.description || "Sin descripción.";
  if (exSheetVisual) {
    const visualHtml = getExerciseOriginalVisualHtml(exercise);
    exSheetVisual.innerHTML = visualHtml;
    exSheetVisual.hidden = !visualHtml;
  }
  exercisePromptWindow.hidden = false;
}

function startExerciseInTab(exercise) {
  if (!exercise) return;
  if (!currentWorkspaceSession?.profile) {
    openWorkspaceModal("account");
    showWorkspaceFeedback("Inicia sesión para ver y resolver ejercicios.");
    return;
  }
  const existing = tabs.find((t) => t.exerciseId === exercise.id);
  if (existing) {
    switchToTab(existing.id);
  } else {
    let initialCode = exercise.starter_code || getEmptyProgramTemplate();
    let resumedNote = "";
    if (currentWorkspaceSession?.profile) {
      const latestForEx = myAttemptsCache.find((a) => doesAttemptMatchExercise(a, exercise) && a.code);
      if (latestForEx) {
        initialCode = latestForEx.code;
        resumedNote = " (último intento restaurado)";
      } else {
        const savedWork = myWorksCache.find((w) => doesWorkMatchExercise(w, exercise) && w.code);
        if (savedWork) {
          initialCode = savedWork.code;
          resumedNote = " (guardado en Mi Biblioteca restaurado)";
        }
      }
    }
    const fname = `${exercise.slug || exercise.id}.psc`;
    openContentInTab(fname, initialCode, `Ejercicio cargado: ${exercise.title}${resumedNote}`, {
      exerciseId: exercise.id
    });
  }
  graderCases = (exercise.test_cases || []).map((tc, i) => ({
    name: String(tc?.name || `Caso ${i + 1}`),
    input: String(tc?.input ?? ""),
    expected: String(tc?.expected ?? "")
  }));
  if (graderIgnoreCase) graderIgnoreCase.checked = Boolean(exercise.ignore_case);
  saveGraderCases();
  syncActiveExerciseBar();
  closeWorkspaceModal();
  openExercisePromptWindow(exercise);
}

const TEACHER_EMAIL_RECIPIENT = "carlosalesanchez@gmail.com";
const LOCAL_SUBMISSIONS_KEY = "pseint-local-submissions-v1";
const STUDENT_NAME_STORAGE_KEY = "pseint-student-name";

function resolveStudentNameForSubmission() {
  const profileName = String(currentWorkspaceSession?.profile?.display_name || "").trim();
  if (profileName) return profileName;
  let savedName = "";
  try {
    savedName = String(localStorage.getItem(STUDENT_NAME_STORAGE_KEY) || "").trim();
  } catch {
    savedName = "";
  }
  const entered = window.prompt("Ingresa tu nombre y apellido para enviar tu entrega:", savedName);
  const clean = String(entered || "").trim();
  if (!clean) return "";
  try {
    localStorage.setItem(STUDENT_NAME_STORAGE_KEY, clean);
  } catch {
    // Ignorar error de almacenamiento
  }
  return clean;
}

function getOrderedExercises() {
  return exercisesCatalogCache.slice().sort((a, b) => {
    const idxA = EXERCISE_LEVELS.indexOf(a.level);
    const idxB = EXERCISE_LEVELS.indexOf(b.level);
    const normA = idxA === -1 ? 999 : idxA;
    const normB = idxB === -1 ? 999 : idxB;
    if (normA !== normB) return normA - normB;
    return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
  });
}

function getNextExercise(currentEx) {
  const ordered = getOrderedExercises();
  if (!ordered.length) return null;
  if (!currentEx) return ordered[0];
  const idx = ordered.findIndex((item) => item.id === currentEx.id);
  if (idx === -1 || idx + 1 >= ordered.length) return null;
  return ordered[idx + 1];
}

let pendingNextExercise = null;

function closeSendConfirmModal() {
  if (sendConfirmModal) sendConfirmModal.hidden = true;
}

function openSendConfirmModal({ studentName, exerciseLabel, nextExercise, emailSent, mailtoUrl, activationMessage, savedCloud }) {
  pendingNextExercise = nextExercise || null;
  if (!sendConfirmModal) return;
  if (sendConfirmSubtitle) {
    sendConfirmSubtitle.textContent = `${studentName} · ${exerciseLabel}`;
  }
  if (sendConfirmDetail) {
    const saveText = savedCloud ? "Tu código quedó guardado en la nube y en este dispositivo." : "Tu código quedó guardado en este dispositivo.";
    let mailText = "";
    if (emailSent) {
      mailText = `Se envió el correo a ${TEACHER_EMAIL_RECIPIENT} con tu nombre y tu código.`;
    } else if (activationMessage && activationMessage.toLowerCase().includes("activ")) {
      mailText = `FormSubmit pidió activación única en ${TEACHER_EMAIL_RECIPIENT} (revisa Recibidos o Spam para activar). También puedes enviarlo ahora con el botón de abajo.`;
    } else {
      mailText = `Se abrió tu aplicación de correo para enviar la entrega a ${TEACHER_EMAIL_RECIPIENT} (o usa el botón de abajo).`;
    }
    sendConfirmDetail.textContent = `${saveText} ${mailText}`;
  }
  if (sendConfirmMailto) {
    sendConfirmMailto.href = mailtoUrl;
    sendConfirmMailto.hidden = Boolean(emailSent);
  }
  if (sendConfirmNextBtn) {
    sendConfirmNextBtn.hidden = !pendingNextExercise;
    if (pendingNextExercise) {
      const nextLabel = `Próximo ejercicio (${pendingNextExercise.title}) →`;
      const nextSpan = sendConfirmNextBtn.querySelector("span");
      if (nextSpan) nextSpan.textContent = nextLabel;
      else sendConfirmNextBtn.textContent = nextLabel;
    }
  }
  sendConfirmModal.hidden = false;
}

async function sendExerciseByEmailAndSave() {
  const studentName = resolveStudentNameForSubmission();
  if (!studentName) {
    setStatus("Envío cancelado: se requiere el nombre del alumno.");
    return;
  }
  const ex = getActiveExerciseForTab();
  const activeTab = getActiveTab();
  const sourceCode = code?.value || "";
  const exerciseLabel = ex ? `${ex.level} · ${ex.title}` : (activeTab?.name || "Algoritmo libre");
  const subject = `Entrega PseudoUY - ${studentName} - ${ex ? ex.title : (activeTab?.name || "Algoritmo")}`;
  const emailBody = [
    `Alumno: ${studentName}`,
    `Ejercicio: ${exerciseLabel}`,
    "",
    "Código:",
    sourceCode
  ].join("\n");

  if (exerciseSendBtn) exerciseSendBtn.disabled = true;
  if (exerciseWindowSendBtn) exerciseWindowSendBtn.disabled = true;
  setStatus("Guardando y enviando entrega...");

  let savedCloud = false;
  try {
    if (currentWorkspaceSession?.profile && typeof workspaceStore.recordAttempt === "function") {
      const saved = await workspaceStore.recordAttempt({
        exerciseId: ex?.id || null,
        exerciseTitle: ex?.title || activeTab?.name || "Algoritmo libre",
        workTitle: activeTab?.name || "sin_titulo.psc",
        code: sourceCode,
        kind: "submission",
        status: "completed",
        passedCases: 0,
        totalCases: 0,
        scorePercent: 100,
        outputPreview: consoleTranscript.slice(0, 1500),
        profileName: detectProfileName(languageOptions)
      });
      if (saved) {
        myAttemptsCache = [saved, ...myAttemptsCache.filter((a) => a.id !== saved.id)].slice(0, 120);
      }
      try {
        await refreshMyAttempts();
      } catch {
        // Mantener registro optimista si falla la recarga de red
      }
      savedCloud = true;
    }
  } catch {
    savedCloud = false;
  }

  try {
    const prev = JSON.parse(localStorage.getItem(LOCAL_SUBMISSIONS_KEY) || "[]");
    const list = Array.isArray(prev) ? prev : [];
    list.unshift({
      studentName,
      userEmail: currentWorkspaceSession?.profile?.email || "",
      exerciseId: ex?.id || null,
      exerciseSlug: ex?.slug || "",
      exerciseTitle: ex?.title || "",
      workTitle: activeTab?.name || "",
      exercise: exerciseLabel,
      code: sourceCode,
      sentAt: new Date().toISOString()
    });
    localStorage.setItem(LOCAL_SUBMISSIONS_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // Ignorar error de cuota
  }

  syncActiveExerciseBar();
  if (workspaceModal && !workspaceModal.hidden) {
    if (activeWorkspaceTab === "exercises") renderExercisesPanel();
    else if (activeWorkspaceTab === "attempts") renderAttemptsPanel();
  }

  let emailSent = false;
  let activationMessage = "";
  try {
    const resp = await fetch(`https://formsubmit.co/ajax/${TEACHER_EMAIL_RECIPIENT}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        name: studentName,
        alumno: studentName,
        ejercicio: exerciseLabel,
        message: emailBody,
        _subject: subject,
        _captcha: "false"
      })
    });
    const data = await resp.json().catch(() => ({}));
    emailSent = data?.success === "true" || data?.success === true;
    if (!emailSent && data?.message) {
      activationMessage = String(data.message);
    }
  } catch {
    emailSent = false;
  }

  const mailtoUrl = `mailto:${TEACHER_EMAIL_RECIPIENT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailBody)}`;
  if (!emailSent) {
    window.open(mailtoUrl, "_blank", "noopener");
  }

  const saveNote = savedCloud ? "Guardado en la nube y en este dispositivo" : "Guardado en este dispositivo";
  const mailNote = emailSent
    ? `Correo enviado a ${TEACHER_EMAIL_RECIPIENT}`
    : `Abre tu correo para enviar a ${TEACHER_EMAIL_RECIPIENT}`;
  setStatus(`✓ ${saveNote}. ${mailNote} (Alumno: ${studentName}).`);

  const nextExercise = getNextExercise(ex);
  openSendConfirmModal({
    studentName,
    exerciseLabel,
    nextExercise,
    emailSent,
    mailtoUrl,
    activationMessage,
    savedCloud
  });

  if (exerciseSendBtn) exerciseSendBtn.disabled = false;
  if (exerciseWindowSendBtn) exerciseWindowSendBtn.disabled = false;
}

async function evaluateActiveExercise() {
  const ex = getActiveExerciseForTab();
  if (!ex) return;
  graderCases = (ex.test_cases || []).map((tc, i) => ({
    name: String(tc?.name || `Caso ${i + 1}`),
    input: String(tc?.input ?? ""),
    expected: String(tc?.expected ?? "")
  }));
  if (graderIgnoreCase) graderIgnoreCase.checked = Boolean(ex.ignore_case);
  saveGraderCases();
  openGraderModal();
  const evaluation = await runGrader();
  if (!currentWorkspaceSession?.profile && evaluation?.totalCount > 0) {
    setStatus(`${graderSummary.textContent} · Inicia sesión para guardar tu entrega`);
  }
}

function setAuthMode(mode) {
  authFormMode = mode === "signup" ? "signup" : "login";
  const isSignup = authFormMode === "signup";
  wsModeLoginBtn?.classList.toggle("is-default", !isSignup);
  wsModeSignupBtn?.classList.toggle("is-default", isSignup);
  if (wsSignupFields) wsSignupFields.hidden = !isSignup;
  if (wsAuthSubmitBtn) {
    const submitLabel = isSignup ? "Crear cuenta" : "Entrar";
    const submitSpan = wsAuthSubmitBtn.querySelector("span");
    if (submitSpan) submitSpan.textContent = submitLabel;
    else wsAuthSubmitBtn.textContent = submitLabel;
  }
  if (wsAuthPassword) {
    wsAuthPassword.setAttribute("autocomplete", isSignup ? "new-password" : "current-password");
  }
}

function renderAccountPanel() {
  const profile = currentWorkspaceSession?.profile || null;
  if (wsAuthGuest) wsAuthGuest.hidden = Boolean(profile);
  if (wsAuthProfile) wsAuthProfile.hidden = !profile;
  if (!profile) {
    setAuthMode(authFormMode);
    return;
  }
  const displayName = profile.display_name || "Usuario";
  if (wsProfileAvatar) {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    const initials = parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`
      : displayName.slice(0, 2);
    wsProfileAvatar.textContent = (initials || "U").toUpperCase();
  }
  if (wsProfileHeading) wsProfileHeading.textContent = displayName;
  if (wsProfileEmail) wsProfileEmail.textContent = profile.email || "";
  if (wsProfileRoleBadge) {
    const isTeacher = profile.role === "teacher";
    wsProfileRoleBadge.textContent = isTeacher ? "Docente" : "Estudiante";
    wsProfileRoleBadge.classList.toggle("is-teacher", isTeacher);
  }
  if (wsProfileName) wsProfileName.value = profile.display_name || "";
  if (wsProfileGroup) wsProfileGroup.value = profile.group_name || "";
}

const WS_BTN_ICONS = Object.freeze({
  open: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3.5" width="18" height="17" rx="2.5" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.5"/><polyline points="9.5 9 6 12 9.5 15" fill="none" stroke="#1d4ed8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="14.5 9 18 12 14.5 15" fill="none" stroke="#16a34a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  refresh: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 0 1 13-5.1" fill="none" stroke="#2563eb" stroke-width="2.4" stroke-linecap="round"/><path d="M18.2 3.2v4.6h-4.6" fill="#dbeafe" stroke="#2563eb" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M19.5 12a7.5 7.5 0 0 1-13 5.1" fill="none" stroke="#16a34a" stroke-width="2.4" stroke-linecap="round"/><path d="M5.8 20.8v-4.6h4.6" fill="#dcfce7" stroke="#16a34a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  continue: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.8c0-1 1.1-1.6 2-1.1l11 7.2c.8.5.8 1.7 0 2.2l-11 7.2c-.9.5-2-.1-2-1.1V4.8z" fill="#19b926" stroke="#117d1a" stroke-width="1.3"/></svg>',
  edit: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4.5l5 5L8.2 20.8H3.2v-5z" fill="#fde047" stroke="#a16207" stroke-width="1.4" stroke-linejoin="round"/><path d="M16.5 2.5l5 5-2 2-5-5z" fill="#fb7185" stroke="#9f1239" stroke-width="1.2" stroke-linejoin="round"/><path d="M3.2 15.8l5 5" stroke="#a16207" stroke-width="1.3"/></svg>',
  code: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12c2.4-4.2 6-6.5 10-6.5S19.6 7.8 22 12c-2.4 4.2-6 6.5-10 6.5S4.4 16.2 2 12z" fill="#ffffff" stroke="#334155" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.6" fill="#3b82f6" stroke="#1d4ed8" stroke-width="1.2"/><circle cx="12" cy="12" r="1.4" fill="#0f172a"/></svg>',
  restore: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 6L3.5 11.8l7 5.8v-3.5c4.5 0 7.6 1.3 10 4.6-.8-5.1-3.6-8.7-10-9.3V6z" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  trash: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 7h13l-1 13.5a1.5 1.5 0 0 1-1.5 1.4H8a1.5 1.5 0 0 1-1.5-1.4L5.5 7z" fill="#fca5a5" stroke="#991b1b" stroke-width="1.4" stroke-linejoin="round"/><path d="M3.5 6.8h17" stroke="#991b1b" stroke-width="1.8" stroke-linecap="round"/><path d="M9 6.8V4.6a1.1 1.1 0 0 1 1.1-1.1h3.8A1.1 1.1 0 0 1 15 4.6v2.2" fill="#ef4444" stroke="#991b1b" stroke-width="1.3"/><path d="M10 11v6M14 11v6" stroke="#991b1b" stroke-width="1.6" stroke-linecap="round"/></svg>',
  filePsc: '<svg class="ws-color-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2.5h9.5l5 5V21.5H5z" fill="#fff6a1" stroke="#9e8f3a" stroke-width="1.4" stroke-linejoin="round"/><path d="M14.5 2.5v5h5" fill="#e8dc74" stroke="#9e8f3a" stroke-width="1.2" stroke-linejoin="round"/><path d="M8.5 12h7M8.5 15.3h7M8.5 18.4h4.5" stroke="#1d4ed8" stroke-width="1.6" stroke-linecap="round"/></svg>',
  chevron: '<svg class="ws-topic-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
  topic: '<svg class="ws-topic-icon" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h6l2 2h9v11H3z" fill="#e5b32e" stroke="#9a7215" stroke-width="1.3"/><path d="M9 5h7l2 3v4H9z" fill="#ef4444" stroke="#8f241e" stroke-width="1"/><path d="M3 10h15l3 9H3z" fill="#ffd95e" stroke="#9a7215" stroke-width="1.3"/></svg>'
});

function setButtonWithIcon(btn, iconSvg, labelText) {
  btn.innerHTML = `${iconSvg}<span></span>`;
  const span = btn.querySelector("span");
  if (span) span.textContent = labelText;
}

function renderLibraryPanel() {
  if (!wsLibraryList) return;
  wsLibraryList.innerHTML = "";
  const profile = currentWorkspaceSession?.profile || null;
  if (!profile) {
    if (wsLibraryNote) {
      wsLibraryNote.textContent = "Inicia sesión en la pestaña Cuenta para guardar y consultar tu biblioteca personal de trabajos.";
    }
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = "Sesión no iniciada. Tus pestañas locales siguen guardándose en este navegador.";
    wsLibraryList.appendChild(empty);
    return;
  }
  if (wsLibraryNote) {
    wsLibraryNote.textContent = `Trabajos guardados en ${workspaceStore.isCloud ? "la nube (Supabase)" : "este dispositivo"} para ${profile.display_name}.`;
  }
  const query = String(wsLibrarySearch?.value || "").trim().toLowerCase();
  const items = myWorksCache.filter((w) => !query || w.title.toLowerCase().includes(query) || w.code.toLowerCase().includes(query));
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = query ? "No hay trabajos que coincidan con la búsqueda." : "Todavía no guardaste trabajos en Mi Biblioteca. Pulsa \"Guardar archivo actual\".";
    wsLibraryList.appendChild(empty);
    return;
  }
  for (const work of items) {
    const card = document.createElement("article");
    card.className = "ws-card";

    const head = document.createElement("div");
    head.className = "ws-card-head";
    const titleWrap = document.createElement("span");
    titleWrap.className = "ws-card-title-row";
    titleWrap.innerHTML = WS_BTN_ICONS.filePsc;
    const title = document.createElement("strong");
    title.className = "ws-card-title";
    title.textContent = work.title;
    titleWrap.appendChild(title);
    const meta = document.createElement("span");
    meta.className = "ws-card-meta";
    meta.textContent = `${work.profile_name || "Flexible"} · ${formatShortDateTime(work.updated_at)}`;
    head.append(titleWrap, meta);

    const actions = document.createElement("div");
    actions.className = "ws-card-actions";

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "dialog-btn is-default ws-btn-icon";
    setButtonWithIcon(openBtn, WS_BTN_ICONS.open, "Abrir en editor");
    openBtn.addEventListener("click", () => {
      const matchedEx = findExerciseByFileName(work.title);
      openContentInTab(work.title, work.code, `Trabajo cargado: ${work.title}`, {
        cloudWorkId: work.id,
        exerciseId: matchedEx?.id || null
      });
      closeWorkspaceModal();
    });

    const updateBtn = document.createElement("button");
    updateBtn.type = "button";
    updateBtn.className = "dialog-btn ws-btn-icon";
    setButtonWithIcon(updateBtn, WS_BTN_ICONS.refresh, "Actualizar con código actual");
    updateBtn.addEventListener("click", async () => {
      try {
        const updated = await workspaceStore.saveWork({
          id: work.id,
          title: work.title,
          code: code.value,
          profileName: detectProfileName(languageOptions)
        });
        const idx = myWorksCache.findIndex((w) => w.id === updated.id);
        if (idx !== -1) myWorksCache[idx] = updated;
        const tab = getActiveTab();
        if (tab) {
          tab.cloudWorkId = updated.id;
          save();
        }
        showWorkspaceFeedback(`"${work.title}" actualizado con el código del editor.`, "ok");
        renderLibraryPanel();
      } catch (error) {
        showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
      }
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "grader-case-remove ws-btn-icon";
    setButtonWithIcon(delBtn, WS_BTN_ICONS.trash, "Eliminar");
    delBtn.addEventListener("click", async () => {
      try {
        await workspaceStore.deleteWork(work.id);
        myWorksCache = myWorksCache.filter((w) => w.id !== work.id);
        tabs.forEach((t) => {
          if (t.cloudWorkId === work.id) t.cloudWorkId = null;
        });
        save();
        showWorkspaceFeedback(`Trabajo "${work.title}" eliminado.`);
        renderLibraryPanel();
      } catch (error) {
        showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
      }
    });

    actions.append(openBtn, updateBtn, delBtn);
    card.append(head, actions);
    wsLibraryList.appendChild(card);
  }
}

function populateLevelSelectOptions(selectEl) {
  if (!selectEl) return;
  const currentVal = selectEl.value;
  const levels = new Set(EXERCISE_LEVELS);
  for (const ex of exercisesCatalogCache) {
    if (ex.level) levels.add(ex.level);
  }
  selectEl.innerHTML = '<option value="">Todos los niveles</option>';
  for (const lvl of levels) {
    const opt = document.createElement("option");
    opt.value = lvl;
    opt.textContent = lvl;
    selectEl.appendChild(opt);
  }
  if (Array.from(selectEl.options).some((o) => o.value === currentVal)) {
    selectEl.value = currentVal;
  }
}

function renderExercisesPanel() {
  if (!wsExercisesList) return;
  wsExercisesList.innerHTML = "";
  const isLogged = Boolean(currentWorkspaceSession?.profile);
  if (!isLogged) {
    if (wsExercisesNote) {
      wsExercisesNote.textContent = "Inicia sesión en la pestaña Cuenta para ver y resolver los ejercicios.";
    }
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = "Sesión no iniciada.";
    wsExercisesList.appendChild(empty);
    return;
  }
  populateLevelSelectOptions(wsExercisesLevel);
  if (wsExercisesNote) {
    if (exercisesFromFallback) {
      wsExercisesNote.textContent = "Mostrando ejercicios integrados sin conexión. Conéctate a internet para sincronizar ejercicios de Supabase.";
    } else {
      wsExercisesNote.textContent = "Elige un ejercicio, complétalo en el editor y pulsa \"Evaluar y guardar intento\" para registrar tu entrega.";
    }
  }

  const levelFilter = String(wsExercisesLevel?.value || "");
  const items = exercisesCatalogCache.filter((ex) => !levelFilter || ex.level === levelFilter);
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = "No hay ejercicios disponibles en este nivel.";
    wsExercisesList.appendChild(empty);
    return;
  }
  const groupsMap = new Map();
  for (const level of EXERCISE_LEVELS) {
    groupsMap.set(level, []);
  }
  for (const ex of items) {
    const topic = ex.level || "Otros ejercicios";
    if (!groupsMap.has(topic)) groupsMap.set(topic, []);
    groupsMap.get(topic).push(ex);
  }

  const nonEmptyGroups = Array.from(groupsMap.entries()).filter(([, topicItems]) => topicItems.length > 0);
  if (openExerciseTopics === null) {
    openExerciseTopics = new Set();
    const activeEx = getActiveExerciseForTab();
    const preferredTopic = activeEx?.level && nonEmptyGroups.some(([t]) => t === activeEx.level)
      ? activeEx.level
      : (nonEmptyGroups[0]?.[0] || "");
    if (preferredTopic) openExerciseTopics.add(preferredTopic);
  }

  for (const [topic, topicItems] of nonEmptyGroups) {
    topicItems.sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
    const doneCount = isLogged
      ? topicItems.filter((ex) => getExerciseProgressStatus(ex).state !== "pending").length
      : 0;

    const groupSection = document.createElement("details");
    groupSection.className = "ws-topic-group ws-topic-accordion";
    groupSection.dataset.topic = topic;
    groupSection.open = Boolean(levelFilter) || openExerciseTopics.has(topic);
    groupSection.addEventListener("toggle", () => {
      if (levelFilter) return;
      if (groupSection.open) openExerciseTopics.add(topic);
      else openExerciseTopics.delete(topic);
    });

    const groupHeader = document.createElement("summary");
    groupHeader.className = "ws-topic-header";

    const headerLeft = document.createElement("span");
    headerLeft.className = "ws-topic-header-left";
    headerLeft.innerHTML = `${WS_BTN_ICONS.chevron}${WS_BTN_ICONS.topic}`;
    const groupTitle = document.createElement("span");
    groupTitle.className = "ws-topic-title";
    groupTitle.textContent = topic;
    headerLeft.appendChild(groupTitle);

    const headerRight = document.createElement("span");
    headerRight.className = "ws-topic-header-right";
    if (isLogged && doneCount > 0) {
      const doneBadge = document.createElement("span");
      doneBadge.className = `ws-badge ${doneCount === topicItems.length ? "is-pass" : "is-run"}`;
      doneBadge.textContent = `${doneCount}/${topicItems.length} hechos`;
      headerRight.appendChild(doneBadge);
    }
    const groupCount = document.createElement("span");
    groupCount.className = "ws-badge";
    groupCount.textContent = `${topicItems.length} ${topicItems.length === 1 ? "ejercicio" : "ejercicios"}`;
    headerRight.appendChild(groupCount);

    groupHeader.append(headerLeft, headerRight);
    groupSection.appendChild(groupHeader);

    const groupBody = document.createElement("div");
    groupBody.className = "ws-topic-body";

    topicItems.forEach((ex, idx) => {
      const card = document.createElement("article");
      card.className = "ws-card";

      const head = document.createElement("div");
      head.className = "ws-card-head";

      const leftTitle = document.createElement("div");
      const title = document.createElement("strong");
      title.className = "ws-card-title";
      const hasNumber = /^\d+\.\s/.test(String(ex.title || ""));
      title.textContent = hasNumber ? ex.title : `${idx + 1}. ${ex.title}`;
      const meta = document.createElement("div");
      meta.className = "ws-card-meta";
      const casesCount = (ex.test_cases || []).length;
      meta.textContent = `${ex.level}${casesCount ? ` · ${casesCount} casos` : ""} · Perfil: ${ex.profile_name || "Flexible"}`;
      leftTitle.append(title, meta);

      const badge = document.createElement("span");
      const progress = isLogged ? getExerciseProgressStatus(ex) : { state: "free", label: "Práctica libre", badgeClass: "" };
      if (!ex.published) {
        badge.className = "ws-badge";
        badge.textContent = "Borrador oculto";
      } else {
        badge.className = progress.badgeClass ? `ws-badge ${progress.badgeClass}` : "ws-badge";
        badge.textContent = progress.label;
      }

      head.append(leftTitle, badge);

      const desc = document.createElement("p");
      desc.className = "ws-card-desc";
      desc.textContent = ex.description || "Sin descripción.";

      const actions = document.createElement("div");
      actions.className = "ws-card-actions";
      const solveBtn = document.createElement("button");
      solveBtn.type = "button";
      solveBtn.className = "dialog-btn is-default ws-btn-icon";
      const isStarted = progress.state !== "pending" && progress.state !== "free";
      setButtonWithIcon(
        solveBtn,
        isStarted ? WS_BTN_ICONS.continue : WS_BTN_ICONS.open,
        isStarted ? "Seguir resolviendo" : "Abrir ejercicio"
      );
      solveBtn.addEventListener("click", () => startExerciseInTab(ex));
      actions.appendChild(solveBtn);

      if (currentWorkspaceSession?.profile?.role === "teacher") {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "dialog-btn ws-btn-icon";
        setButtonWithIcon(editBtn, WS_BTN_ICONS.edit, "Editar");
        editBtn.addEventListener("click", () => openExerciseEditorModal(ex));
        actions.appendChild(editBtn);
      }

      card.append(head, desc, actions);
      groupBody.appendChild(card);
    });

    groupSection.appendChild(groupBody);
    wsExercisesList.appendChild(groupSection);
  }
}

function buildAttemptStatusBadge(attempt) {
  const span = document.createElement("span");
  if (
    attempt.kind === "submission"
    && Number(attempt.total_cases || 0) === 0
    && (attempt.status === "completed" || attempt.status === "passed")
  ) {
    span.className = "ws-badge is-pass";
    span.textContent = "Entregado ✓";
  } else if (attempt.kind === "submission" || attempt.kind === "grader") {
    const pass = attempt.status === "passed";
    span.className = `ws-badge ${pass ? "is-pass" : "is-fail"}`;
    const prefix = attempt.kind === "submission" ? "Entrega" : "Autocorrector";
    span.textContent = `${prefix}: ${attempt.passed_cases}/${attempt.total_cases} (${attempt.score_percent}%)`;
  } else if (attempt.status === "error") {
    span.className = "ws-badge is-fail";
    span.textContent = "Ejecución con error";
  } else {
    span.className = "ws-badge is-run";
    span.textContent = "Ejecución correcta";
  }
  return span;
}

function renderAttemptsPanel() {
  if (!wsAttemptsList) return;
  wsAttemptsList.innerHTML = "";
  const profile = currentWorkspaceSession?.profile || null;
  if (!profile) {
    if (wsAttemptsNote) {
      wsAttemptsNote.textContent = "Inicia sesión para guardar automáticamente tus ejecuciones, evaluaciones y entregas.";
    }
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = "Sin sesión activa.";
    wsAttemptsList.appendChild(empty);
    return;
  }
  if (wsAttemptsNote) {
    wsAttemptsNote.textContent = "Cada ejecución y evaluación queda registrada para que puedas restaurar versiones anteriores o que tu docente revise tu progreso.";
  }
  const kindFilter = String(wsAttemptsKind?.value || "");
  const items = myAttemptsCache.filter((a) => !kindFilter || a.kind === kindFilter);
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = "Todavía no hay intentos registrados en esta categoría.";
    wsAttemptsList.appendChild(empty);
    return;
  }
  for (const att of items) {
    const card = document.createElement("article");
    card.className = "ws-card";
    const head = document.createElement("div");
    head.className = "ws-card-head";

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.className = "ws-card-title";
    title.textContent = att.exercise_title ? `${att.exercise_title} (${att.work_title})` : att.work_title;
    const meta = document.createElement("div");
    meta.className = "ws-card-meta";
    meta.textContent = `${formatShortDateTime(att.created_at)} · Perfil ${att.profile_name || "Flexible"}`;
    info.append(title, meta);

    head.append(info, buildAttemptStatusBadge(att));
    card.appendChild(head);

    if (att.error_message || att.output_preview) {
      const preview = document.createElement("p");
      preview.className = "ws-card-desc";
      preview.textContent = att.error_message
        ? `Error: ${att.error_message}`
        : `Salida: ${att.output_preview.replace(/\s+/g, " ").slice(0, 140)}`;
      card.appendChild(preview);
    }

    const actions = document.createElement("div");
    actions.className = "ws-card-actions";
    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "dialog-btn ws-btn-icon";
    setButtonWithIcon(viewBtn, WS_BTN_ICONS.code, "Ver código");
    viewBtn.addEventListener("click", () => openAttemptInspectModal(att));

    const restoreBtn = document.createElement("button");
    restoreBtn.type = "button";
    restoreBtn.className = "dialog-btn is-default ws-btn-icon";
    setButtonWithIcon(restoreBtn, WS_BTN_ICONS.restore, "Restaurar en editor");
    restoreBtn.addEventListener("click", () => {
      const matchedEx = att.exercise_id
        ? exercisesCatalogCache.find((ex) => ex.id === att.exercise_id)
        : (att.exercise_title
            ? exercisesCatalogCache.find((ex) => normalizeMatchText(ex.title) === normalizeMatchText(att.exercise_title))
            : null) || findExerciseByFileName(att.work_title || "");
      openContentInTab(att.work_title || "intento.psc", att.code, "Versión restaurada desde Historial", {
        exerciseId: matchedEx?.id || att.exercise_id || null
      });
      closeWorkspaceModal();
    });

    actions.append(viewBtn, restoreBtn);
    card.appendChild(actions);
    wsAttemptsList.appendChild(card);
  }
}

function getFilteredTeacherAttempts() {
  const sFilter = String(teacherFilterStudent?.value || "");
  const eFilter = String(teacherFilterExercise?.value || "");
  const stFilter = String(teacherFilterStatus?.value || "");
  const filterEx = eFilter ? exercisesCatalogCache.find((ex) => ex.id === eFilter) : null;
  return teacherAttemptsCache.filter((att) => {
    if (sFilter && att.user_id !== sFilter) return false;
    if (eFilter) {
      if (filterEx ? !doesAttemptMatchExercise(att, filterEx) : att.exercise_id !== eFilter) return false;
    }
    if (stFilter && att.status !== stFilter) return false;
    return true;
  });
}

function syncTeacherFilterSelects() {
  if (teacherFilterStudent) {
    const prev = teacherFilterStudent.value;
    teacherFilterStudent.innerHTML = '<option value="">Todos los estudiantes</option>';
    const seen = new Map();
    for (const st of teacherStudentsCache) {
      seen.set(st.id, `${st.display_name || st.email}${st.group_name ? ` (${st.group_name})` : ""}`);
    }
    for (const att of teacherAttemptsCache) {
      if (att.user_id && !seen.has(att.user_id)) {
        seen.set(att.user_id, att.student_name || att.student_email || att.user_id);
      }
    }
    for (const [id, label] of seen.entries()) {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = label;
      teacherFilterStudent.appendChild(opt);
    }
    if (Array.from(teacherFilterStudent.options).some((o) => o.value === prev)) {
      teacherFilterStudent.value = prev;
    }
  }

  if (teacherFilterExercise) {
    const prevEx = teacherFilterExercise.value;
    teacherFilterExercise.innerHTML = '<option value="">Todos los ejercicios</option>';
    for (const ex of exercisesCatalogCache) {
      const opt = document.createElement("option");
      opt.value = ex.id;
      opt.textContent = ex.title;
      teacherFilterExercise.appendChild(opt);
    }
    if (Array.from(teacherFilterExercise.options).some((o) => o.value === prevEx)) {
      teacherFilterExercise.value = prevEx;
    }
  }
}

function renderTeacherPanel() {
  if (!teacherList) return;
  teacherSubtabAttempts?.classList.toggle("is-default", teacherSubtab === "attempts");
  teacherSubtabWorks?.classList.toggle("is-default", teacherSubtab === "works");
  teacherSubtabExercises?.classList.toggle("is-default", teacherSubtab === "exercises");

  if (teacherFilterExercise) teacherFilterExercise.hidden = teacherSubtab !== "attempts";
  if (teacherFilterStatus) teacherFilterStatus.hidden = teacherSubtab !== "attempts";
  if (teacherFilterStudent) teacherFilterStudent.hidden = teacherSubtab === "exercises";
  if (teacherExportCsvBtn) teacherExportCsvBtn.hidden = teacherSubtab !== "attempts";
  if (teacherNewExerciseBtn) teacherNewExerciseBtn.hidden = teacherSubtab !== "exercises";

  syncTeacherFilterSelects();

  if (teacherStats) {
    teacherStats.innerHTML = "";
    const submissions = teacherAttemptsCache.filter((a) => a.kind === "submission" || a.kind === "grader");
    const passedSubs = submissions.filter((a) => a.status === "passed");
    const cards = [
      { label: "Cuentas registradas", value: String(teacherStudentsCache.length) },
      { label: "Intentos totales", value: String(teacherAttemptsCache.length) },
      { label: "Entregas aprobadas", value: String(passedSubs.length) },
      { label: "Trabajos guardados", value: String(teacherWorksCache.length) }
    ];
    for (const c of cards) {
      const box = document.createElement("div");
      box.className = "teacher-stat-card";
      const sp = document.createElement("span");
      sp.textContent = c.label;
      const st = document.createElement("strong");
      st.textContent = c.value;
      box.append(sp, st);
      teacherStats.appendChild(box);
    }
  }

  teacherList.innerHTML = "";
  if (teacherSubtab === "attempts") {
    const items = getFilteredTeacherAttempts();
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "ws-empty";
      empty.textContent = "No hay entregas o intentos que coincidan con los filtros seleccionados.";
      teacherList.appendChild(empty);
      return;
    }
    for (const att of items) {
      const card = document.createElement("article");
      card.className = "ws-card";
      const head = document.createElement("div");
      head.className = "ws-card-head";

      const info = document.createElement("div");
      const title = document.createElement("strong");
      title.className = "ws-card-title";
      const groupPart = att.student_group ? ` · ${att.student_group}` : "";
      title.textContent = `${att.student_name}${groupPart} — ${att.exercise_title || att.work_title}`;
      const meta = document.createElement("div");
      meta.className = "ws-card-meta";
      meta.textContent = `${att.student_email || ""} · ${formatShortDateTime(att.created_at)} · ${att.work_title}`;
      info.append(title, meta);

      head.append(info, buildAttemptStatusBadge(att));
      card.appendChild(head);

      const actions = document.createElement("div");
      actions.className = "ws-card-actions";
      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "dialog-btn is-default ws-btn-icon";
      setButtonWithIcon(viewBtn, WS_BTN_ICONS.code, "Ver código");
      viewBtn.addEventListener("click", () => openAttemptInspectModal(att));

      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "dialog-btn ws-btn-icon";
      setButtonWithIcon(loadBtn, WS_BTN_ICONS.open, "Abrir en editor");
      loadBtn.addEventListener("click", () => {
        openContentInTab(att.work_title || "entrega.psc", att.code, `Cargado intento de ${att.student_name}`, {
          exerciseId: att.exercise_id || null
        });
        closeWorkspaceModal();
      });

      actions.append(viewBtn, loadBtn);
      card.appendChild(actions);
      teacherList.appendChild(card);
    }
    return;
  }

  if (teacherSubtab === "works") {
    const sFilter = String(teacherFilterStudent?.value || "");
    const items = teacherWorksCache.filter((w) => !sFilter || w.user_id === sFilter);
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "ws-empty";
      empty.textContent = "Aún no hay trabajos guardados en bibliotecas de estudiantes.";
      teacherList.appendChild(empty);
      return;
    }
    for (const work of items) {
      const card = document.createElement("article");
      card.className = "ws-card";
      const head = document.createElement("div");
      head.className = "ws-card-head";

      const info = document.createElement("div");
      const title = document.createElement("strong");
      title.className = "ws-card-title";
      title.textContent = `${work.student_name}${work.student_group ? ` · ${work.student_group}` : ""} — ${work.title}`;
      const meta = document.createElement("div");
      meta.className = "ws-card-meta";
      meta.textContent = `${work.student_email || ""} · ${work.profile_name || "Flexible"} · ${formatShortDateTime(work.updated_at)}`;
      info.append(title, meta);

      head.append(info);
      card.appendChild(head);

      const actions = document.createElement("div");
      actions.className = "ws-card-actions";
      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "dialog-btn ws-btn-icon";
      setButtonWithIcon(viewBtn, WS_BTN_ICONS.code, "Ver código");
      viewBtn.addEventListener("click", () => openAttemptInspectModal({
        work_title: work.title,
        student_name: work.student_name,
        student_email: work.student_email,
        code: work.code,
        kind: "run",
        status: "completed",
        created_at: work.updated_at,
        profile_name: work.profile_name
      }));

      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "dialog-btn is-default ws-btn-icon";
      setButtonWithIcon(loadBtn, WS_BTN_ICONS.open, "Abrir en editor");
      loadBtn.addEventListener("click", () => {
        openContentInTab(work.title, work.code, `Trabajo de ${work.student_name} abierto`);
        closeWorkspaceModal();
      });

      actions.append(viewBtn, loadBtn);
      card.appendChild(actions);
      teacherList.appendChild(card);
    }
    return;
  }

  // Subtab: exercises CRUD
  if (!exercisesCatalogCache.length) {
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = "No hay ejercicios en la colección. Pulsa \"+ Nuevo ejercicio\" para crear uno.";
    teacherList.appendChild(empty);
    return;
  }
  for (const ex of exercisesCatalogCache) {
    const card = document.createElement("article");
    card.className = "ws-card";
    const head = document.createElement("div");
    head.className = "ws-card-head";
    const title = document.createElement("strong");
    title.className = "ws-card-title";
    title.textContent = ex.title;
    const badge = document.createElement("span");
    badge.className = `ws-badge ${ex.published ? "is-pass" : ""}`;
    badge.textContent = ex.published ? "Publicado" : "Borrador";
    head.append(title, badge);

    const meta = document.createElement("div");
    meta.className = "ws-card-meta";
    meta.textContent = `${ex.level} · ${(ex.test_cases || []).length} casos · Orden ${ex.sort_order}`;

    const actions = document.createElement("div");
    actions.className = "ws-card-actions";
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "dialog-btn is-default ws-btn-icon";
    setButtonWithIcon(editBtn, WS_BTN_ICONS.edit, "Editar");
    editBtn.addEventListener("click", () => openExerciseEditorModal(ex));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "grader-case-remove ws-btn-icon";
    setButtonWithIcon(delBtn, WS_BTN_ICONS.trash, "Eliminar");
    delBtn.addEventListener("click", async () => {
      try {
        await workspaceStore.deleteExercise(ex.id);
        exercisesCatalogCache = exercisesCatalogCache.filter((item) => item.id !== ex.id);
        showWorkspaceFeedback(`Ejercicio "${ex.title}" eliminado.`);
        renderTeacherPanel();
        renderExercisesPanel();
        syncActiveExerciseBar();
      } catch (error) {
        showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
      }
    });

    actions.append(editBtn, delBtn);
    card.append(head, meta, actions);
    teacherList.appendChild(card);
  }
}

function renderCloudPanel() {
  const cfg = getSupabaseConfig();
  if (wsCloudUrl) wsCloudUrl.value = cfg.url || "";
  if (wsCloudKey) wsCloudKey.value = cfg.anonKey || "";
  if (wsCloudStatus) {
    wsCloudStatus.className = `cloud-banner${workspaceStore.isCloud ? " is-cloud" : ""}`;
    wsCloudStatus.textContent = workspaceStore.isCloud
      ? `Conectado en la nube a Supabase (${cfg.url}). Los usuarios, bibliotecas, ejercicios e intentos se sincronizan entre dispositivos.`
      : "Actualmente PseudoUY funciona en Modo Local (navegador). Todo anda sin servidores, y puedes conectar un proyecto gratuito de Supabase en cualquier momento para sincronizar entre dispositivos.";
  }
  if (wsCloudClearBtn) wsCloudClearBtn.disabled = cfg.source !== "localStorage";
}

function openWorkspaceModal(initialTab = "account") {
  if (!workspaceModal) return;
  showWorkspaceFeedback("");
  workspaceModal.hidden = false;
  switchWorkspaceTab(initialTab);
}

function closeWorkspaceModal() {
  if (!workspaceModal) return;
  workspaceModal.hidden = true;
}

async function switchWorkspaceTab(tabName) {
  const isLogged = Boolean(currentWorkspaceSession?.profile);
  const isTeacher = currentWorkspaceSession?.profile?.role === "teacher";
  let nextTab = tabName || "account";
  if (!isLogged && nextTab !== "account") {
    nextTab = "account";
  } else if (nextTab === "teacher" && !isTeacher) {
    nextTab = "account";
  }
  activeWorkspaceTab = nextTab;
  workspaceTabs.forEach((btn) => {
    const active = btn.dataset.wsTab === activeWorkspaceTab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  workspacePanels.forEach((panel) => {
    panel.hidden = panel.dataset.wsPanel !== activeWorkspaceTab;
  });
  try {
    if (activeWorkspaceTab === "account") {
      renderAccountPanel();
    } else if (activeWorkspaceTab === "library") {
      await refreshMyWorks();
      renderLibraryPanel();
    } else if (activeWorkspaceTab === "exercises") {
      if (currentWorkspaceSession?.profile) {
        await Promise.allSettled([refreshExercisesCatalog(), refreshMyAttempts(), refreshMyWorks()]);
      } else {
        await refreshExercisesCatalog();
      }
      renderExercisesPanel();
    } else if (activeWorkspaceTab === "attempts") {
      await refreshMyAttempts();
      renderAttemptsPanel();
    } else if (activeWorkspaceTab === "teacher") {
      await refreshTeacherData();
      renderTeacherPanel();
    } else if (activeWorkspaceTab === "cloud") {
      renderCloudPanel();
    }
  } catch (error) {
    showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
  }
}

function openAttemptInspectModal(payload) {
  if (!attemptInspectModal || !payload) return;
  inspectedAttemptPayload = payload;
  if (attemptInspectTitle) {
    attemptInspectTitle.textContent = payload.exercise_title
      ? `Entrega: ${payload.exercise_title}`
      : `Código: ${payload.work_title || "sin_titulo.psc"}`;
  }
  if (attemptInspectMeta) {
    attemptInspectMeta.innerHTML = "";
    const left = document.createElement("span");
    left.textContent = `${payload.student_name || "Estudiante"}${payload.student_email ? ` (${payload.student_email})` : ""} · ${formatShortDateTime(payload.created_at)}`;
    attemptInspectMeta.append(left, buildAttemptStatusBadge(payload));
  }
  if (attemptInspectCode) {
    attemptInspectCode.textContent = payload.code || "";
  }
  if (attemptInspectExtra) {
    attemptInspectExtra.innerHTML = "";
    if (payload.error_message) {
      const errBox = document.createElement("pre");
      errBox.className = "grader-diff";
      errBox.textContent = payload.error_message;
      attemptInspectExtra.appendChild(errBox);
    } else if (payload.output_preview) {
      const outBox = document.createElement("div");
      outBox.className = "ws-card-desc";
      outBox.textContent = `Salida capturada:\n${payload.output_preview}`;
      attemptInspectExtra.appendChild(outBox);
    }
    if (Array.isArray(payload.details) && payload.details.length) {
      for (const tc of payload.details) {
        const row = document.createElement("div");
        row.className = `ws-badge ${tc.passed ? "is-pass" : "is-fail"}`;
        row.textContent = `${tc.name}: ${tc.passed ? "Pasa" : `Falla (esperado: ${tc.expected} | obtenido: ${tc.actual || tc.error || ""})`}`;
        attemptInspectExtra.appendChild(row);
      }
    }
  }
  attemptInspectModal.hidden = false;
}

function closeAttemptInspectModal() {
  if (!attemptInspectModal) return;
  attemptInspectModal.hidden = true;
  inspectedAttemptPayload = null;
}

function renderExerciseEditorCases() {
  if (!exEdCasesList) return;
  exEdCasesList.innerHTML = "";
  if (!editingExerciseCases.length) {
    const empty = document.createElement("div");
    empty.className = "ws-empty";
    empty.textContent = "Agrega al menos un caso de prueba para que el autocorrector evalúe el ejercicio.";
    exEdCasesList.appendChild(empty);
    return;
  }
  editingExerciseCases.forEach((tc, index) => {
    const card = document.createElement("div");
    card.className = "grader-case";

    const head = document.createElement("div");
    head.className = "grader-case-head";
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = tc.name || `Caso ${index + 1}`;
    nameInput.placeholder = `Caso ${index + 1}`;
    nameInput.addEventListener("input", () => {
      tc.name = nameInput.value;
    });
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "grader-case-remove";
    removeBtn.textContent = "Quitar";
    removeBtn.addEventListener("click", () => {
      editingExerciseCases.splice(index, 1);
      renderExerciseEditorCases();
    });
    head.append(nameInput, removeBtn);

    const grid = document.createElement("div");
    grid.className = "grader-case-grid";
    const inLabel = document.createElement("label");
    inLabel.textContent = "Entradas (una por línea)";
    const inTa = document.createElement("textarea");
    inTa.value = tc.input ?? "";
    inTa.addEventListener("input", () => {
      tc.input = inTa.value;
    });
    inLabel.appendChild(inTa);

    const outLabel = document.createElement("label");
    outLabel.textContent = "Salida esperada";
    const outTa = document.createElement("textarea");
    outTa.value = tc.expected ?? "";
    outTa.addEventListener("input", () => {
      tc.expected = outTa.value;
    });
    outLabel.appendChild(outTa);

    grid.append(inLabel, outLabel);
    card.append(head, grid);
    exEdCasesList.appendChild(card);
  });
}

function openExerciseEditorModal(exercise = null) {
  if (!exerciseEditorModal) return;
  const isNew = !exercise;
  if (exerciseEditorTitle) {
    exerciseEditorTitle.textContent = isNew ? "Nuevo ejercicio" : `Editar ejercicio: ${exercise.title}`;
  }
  if (exEdId) exEdId.value = exercise?.id || "";
  if (exEdTitle) exEdTitle.value = exercise?.title || "";
  if (exEdLevel) exEdLevel.value = exercise?.level || "Nivel 1 · Básico";
  if (exEdProfile) exEdProfile.value = exercise?.profile_name || "Flexible";
  if (exEdOrder) exEdOrder.value = String(exercise?.sort_order ?? 100);
  if (exEdPublished) exEdPublished.checked = exercise ? exercise.published !== false : true;
  if (exEdIgnoreCase) exEdIgnoreCase.checked = Boolean(exercise?.ignore_case);
  if (exEdDescription) exEdDescription.value = exercise?.description || "";
  if (exEdStarter) exEdStarter.value = exercise?.starter_code || getEmptyProgramTemplate();
  editingExerciseCases = (exercise?.test_cases || [{ name: "Caso 1", input: "", expected: "" }]).map((tc, i) => ({
    name: String(tc?.name || `Caso ${i + 1}`),
    input: String(tc?.input ?? ""),
    expected: String(tc?.expected ?? "")
  }));
  renderExerciseEditorCases();
  exerciseEditorModal.hidden = false;
  exEdTitle?.focus();
}

function closeExerciseEditorModal() {
  if (!exerciseEditorModal) return;
  exerciseEditorModal.hidden = true;
}

async function saveExerciseFromModal() {
  try {
    const saved = await workspaceStore.saveExercise({
      id: exEdId?.value || "",
      title: exEdTitle?.value || "",
      level: exEdLevel?.value || "Nivel 1 · Básico",
      profile_name: exEdProfile?.value || "Flexible",
      sort_order: Number(exEdOrder?.value || 100),
      published: Boolean(exEdPublished?.checked),
      ignore_case: Boolean(exEdIgnoreCase?.checked),
      description: exEdDescription?.value || "",
      starter_code: exEdStarter?.value || "",
      test_cases: editingExerciseCases
    });
    const idx = exercisesCatalogCache.findIndex((ex) => ex.id === saved.id);
    if (idx !== -1) exercisesCatalogCache[idx] = saved;
    else exercisesCatalogCache.push(saved);
    exercisesCatalogCache.sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title, "es"));
    closeExerciseEditorModal();
    syncActiveExerciseBar();
    showWorkspaceFeedback(`Ejercicio "${saved.title}" guardado correctamente.`, "ok");
    if (activeWorkspaceTab === "teacher") renderTeacherPanel();
    if (activeWorkspaceTab === "exercises") renderExercisesPanel();
  } catch (error) {
    showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
  }
}

async function handleSignOutWorkspace() {
  await workspaceStore.signOut();
  currentWorkspaceSession = null;
  myWorksCache = [];
  myAttemptsCache = [];
  exercisesCatalogCache = [];
  openExerciseTopics = null;
  teacherAttemptsCache = [];
  teacherWorksCache = [];
  teacherStudentsCache = [];
  teacherSubtab = "attempts";
  tabs.forEach((t) => {
    t.cloudWorkId = null;
    t.exerciseId = null;
  });
  save();
  if (exercisePromptWindow) exercisePromptWindow.hidden = true;
  if (typeof closeSendConfirmModal === "function") closeSendConfirmModal();
  updateAccountUi();
  syncActiveExerciseBar();
  renderAccountPanel();
  showWorkspaceFeedback("Sesión cerrada.");
  if (activeWorkspaceTab !== "account") {
    switchWorkspaceTab("account");
  }
}

function cleanOAuthCallbackUrl() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("code");
    url.searchParams.delete("state");
    url.searchParams.delete("error");
    url.searchParams.delete("error_description");
    url.searchParams.delete("error_code");
    const hashRaw = url.hash.replace(/^#/, "");
    if (hashRaw) {
      const hashParams = new URLSearchParams(hashRaw);
      if (hashParams.has("access_token") || hashParams.has("error") || hashParams.has("error_description")) {
        url.hash = "";
      }
    }
    window.history.replaceState(null, "", url.toString());
  } catch {
    // Ignorar si history.replaceState no está disponible
  }
}

async function initWorkspace() {
  let oauthError = "";
  let oauthConnected = false;
  const searchStr = window.location.search || "";
  const hashStr = window.location.hash || "";
  const hasOAuthParams =
    /[?&](code|error|error_description)=/.test(searchStr) ||
    /(^#|&)(access_token|error|error_description)=/.test(hashStr);

  if (hasOAuthParams && workspaceStore.isCloud && typeof workspaceStore.handleOAuthCallback === "function") {
    try {
      const oauthRes = await workspaceStore.handleOAuthCallback({ search: searchStr, hash: hashStr });
      if (oauthRes?.handled) {
        currentWorkspaceSession = { user: oauthRes.user, profile: oauthRes.profile };
        oauthConnected = true;
      }
    } catch (error) {
      oauthError = error instanceof Error ? error.message : String(error);
    } finally {
      cleanOAuthCallbackUrl();
    }
  }

  if (!oauthConnected) {
    try {
      currentWorkspaceSession = await workspaceStore.restoreSession();
    } catch {
      currentWorkspaceSession = null;
    }
  }
  updateAccountUi();
  if (currentWorkspaceSession?.profile) {
    try {
      await Promise.all([refreshExercisesCatalog(), refreshMyWorks(), refreshMyAttempts()]);
    } catch {
      // Ignorar fallo inicial de red si está offline
    }
  } else {
    exercisesCatalogCache = [];
  }
  syncActiveExerciseBar();
  if (oauthConnected && currentWorkspaceSession?.profile) {
    const name = currentWorkspaceSession.profile.display_name || currentWorkspaceSession.profile.email || "Google";
    setStatus(`Conectado con Google como ${name}`);
    showWorkspaceFeedback(`Sesión iniciada con Google como ${name}.`, "ok");
  } else if (oauthError) {
    openWorkspaceModal("account");
    showWorkspaceFeedback(oauthError, "error");
  }
}

populateExamplesSelect();
populateGraderTemplates();
loadTabsState();
applyEditorOptionPreferences();
loadSharedHashIfPresent();
renderRecentFiles();
syncPredefinedInputIndicator();
updateOfflineIndicator();
setStatus(`Bienvenido a PseudoUY (perfil ${detectProfileName(languageOptions)})`);

code.addEventListener("input", () => {
  onCodeModified({ recordHistory: true, immediateSyntax: false });
  maybeAutoTriggerAutocomplete();
});
code.addEventListener("scroll", () => {
  lineNumbers.scrollTop = code.scrollTop;
  codeHighlight.scrollTop = code.scrollTop;
  codeHighlight.scrollLeft = code.scrollLeft;
  if (autocompletePopup && !autocompletePopup.hidden) closeAutocomplete();
});
code.addEventListener("blur", () => {
  setTimeout(() => {
    if (document.activeElement && autocompletePopup?.contains(document.activeElement)) return;
    closeAutocomplete();
  }, 120);
});
code.addEventListener("keydown", (event) => {
  if (autocompletePopup && !autocompletePopup.hidden && acItems.length) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      acIndex = (acIndex + 1) % acItems.length;
      renderAutocompletePopup();
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      acIndex = (acIndex - 1 + acItems.length) % acItems.length;
      renderAutocompletePopup();
      return;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      applyAutocompleteItem(acItems[acIndex]);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeAutocomplete();
      return;
    }
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === "Space" || event.key === " ")) {
    event.preventDefault();
    triggerAutocomplete(true);
    return;
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.key === "/" || event.code === "Slash")) {
    event.preventDefault();
    handleToggleComment();
    return;
  }
  if (event.key === "Tab") {
    event.preventDefault();
    const start = code.selectionStart;
    const end = code.selectionEnd;
    code.setRangeText("  ", start, end, "end");
    onCodeModified({ recordHistory: true, immediateSyntax: false });
    return;
  }
  if (event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
    if (code.selectionStart === code.selectionEnd) {
      const edit = computeAutoCloseEdit(code.value, code.selectionStart ?? 0, languageOptions);
      if (edit) {
        event.preventDefault();
        code.value = edit.value;
        code.setSelectionRange(edit.cursor, edit.cursor);
        onCodeModified({ recordHistory: true, immediateSyntax: false });
        return;
      }
    }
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

lineNumbers.addEventListener("click", (event) => {
  const span = event.target.closest("span[data-line]");
  if (!span) return;
  const line = Number(span.dataset.line);
  const tab = getActiveTab();
  if (!tab || !Number.isFinite(line)) return;
  if (tab.breakpoints.has(line)) {
    tab.breakpoints.delete(line);
    span.classList.remove("has-breakpoint");
    setStatus(`Punto de interrupción quitado en línea ${line}`);
  } else {
    tab.breakpoints.add(line);
    span.classList.add("has-breakpoint");
    setStatus(`Punto de interrupción agregado en línea ${line}`);
  }
  save();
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
document.querySelector("#menu-grader")?.addEventListener("click", openGraderModal);
document.querySelector("#menu-clear-breakpoints")?.addEventListener("click", clearActiveBreakpoints);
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
menuProfileFlexible?.addEventListener("click", () => {
  saveLanguageOptions(DEFAULT_LANGUAGE_OPTIONS, "Perfil Flexible activado");
});
menuProfileSecundaria?.addEventListener("click", () => {
  saveLanguageOptions(SECUNDARIA_UTU_LANGUAGE_OPTIONS, "Perfil Secundaria / UTU activado");
});
menuProfileFacultad?.addEventListener("click", () => {
  saveLanguageOptions(FACULTAD_LANGUAGE_OPTIONS, "Perfil Facultad activado");
});
menuProfileStrict?.addEventListener("click", () => {
  saveLanguageOptions(STRICT_LANGUAGE_OPTIONS, "Perfil Estricto activado");
});
profilePresetSelect?.addEventListener("change", () => {
  const preset = INSTITUTIONAL_PROFILES.find((p) => p.id === profilePresetSelect.value);
  if (!preset) return;
  renderLanguageOptionsList(preset.options);
  setStatus(`Vista previa de perfil ${preset.name}; pulsa Aceptar para aplicar.`);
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

document.querySelector("#close-share-modal")?.addEventListener("click", closeShareModal);
document.querySelector("#done-share-modal")?.addEventListener("click", closeShareModal);
shareModal?.addEventListener("click", (event) => {
  if (event.target === shareModal) closeShareModal();
});
document.querySelector("#copy-share-url")?.addEventListener("click", copyShareUrl);
downloadShareQrBtn?.addEventListener("click", downloadShareQrSvg);

document.querySelector("#close-grader-modal")?.addEventListener("click", closeGraderModal);
document.querySelector("#cancel-grader-modal")?.addEventListener("click", closeGraderModal);
graderModal?.addEventListener("click", (event) => {
  if (event.target === graderModal) closeGraderModal();
});
document.querySelector("#grader-add-case")?.addEventListener("click", () => {
  graderCases.push({
    name: `Caso ${graderCases.length + 1}`,
    input: "",
    expected: ""
  });
  saveGraderCases();
  renderGraderCases();
});
graderTemplateSelect?.addEventListener("change", () => {
  const suite = DEFAULT_TEST_SUITES[graderTemplateSelect.value];
  if (!suite) return;
  graderCases = suite.cases.map((tc) => ({ ...tc }));
  saveGraderCases();
  renderGraderCases();
  graderSummary.className = "grader-summary";
  graderSummary.textContent = `Plantilla cargada: ${suite.label}`;
  graderTemplateSelect.value = "";
});
document.querySelector("#grader-import-btn")?.addEventListener("click", () => graderFileInput?.click());
graderFileInput?.addEventListener("change", async () => {
  const file = graderFileInput.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed)) throw new Error("El archivo debe ser una lista JSON de casos.");
    graderCases = parsed.map((tc, i) => ({
      name: String(tc?.name || `Caso ${i + 1}`),
      input: String(tc?.input ?? ""),
      expected: String(tc?.expected ?? "")
    }));
    saveGraderCases();
    renderGraderCases();
    setStatus(`Importados ${graderCases.length} casos de prueba`);
  } catch (error) {
    setStatus(`No se pudieron importar los casos: ${error.message}`, true);
  } finally {
    graderFileInput.value = "";
  }
});
document.querySelector("#grader-export-btn")?.addEventListener("click", () => {
  downloadBlob(`${JSON.stringify(graderCases, null, 2)}\n`, `pruebas_${getBaseFileName()}.json`, "application/json;charset=utf-8");
  setStatus("Casos de prueba exportados en JSON");
});
document.querySelector("#run-grader-btn")?.addEventListener("click", runGrader);

document.querySelector("#load-profile-btn").addEventListener("click", () => profileFileInput.click());
document.querySelector("#save-profile-btn").addEventListener("click", saveDraftProfileToFile);
profileFileInput.addEventListener("change", async () => {
  const file = profileFileInput.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    renderLanguageOptionsList(normalizeLanguageOptions(parsed));
    if (profilePresetSelect) {
      const matched = INSTITUTIONAL_PROFILES.find((p) => p.name === detectProfileName(parsed));
      profilePresetSelect.value = matched ? matched.id : "";
    }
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
newTabBtn?.addEventListener("click", () => openNewTab());
document.querySelector("#menu-close").addEventListener("click", closeCurrentFile);
document.querySelector("#menu-exit").addEventListener("click", exitSession);
document.querySelector("#menu-print").addEventListener("click", printAlgorithm);
document.querySelector("#menu-share")?.addEventListener("click", openShareModal);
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
document.querySelector("#menu-export-py")?.addEventListener("click", () => exportToLanguage("python"));
document.querySelector("#menu-export-js")?.addEventListener("click", () => exportToLanguage("javascript"));
document.querySelector("#menu-export-c")?.addEventListener("click", () => exportToLanguage("c"));
document.querySelector("#menu-export-cpp")?.addEventListener("click", () => exportToLanguage("cpp"));
document.querySelector("#menu-export-java")?.addEventListener("click", () => exportToLanguage("java"));
document.querySelector("#menu-export-cs")?.addEventListener("click", () => exportToLanguage("csharp"));
document.querySelector("#open-file").addEventListener("click", () => fileInput.click());
document.querySelector("#menu-open").addEventListener("click", () => fileInput.click());
document.querySelector("#download").addEventListener("click", saveCurrentTabToLibrary);
document.querySelector("#menu-save").addEventListener("click", saveAndDownload);
document.querySelector("#toolbar-save-as").addEventListener("click", saveAndDownload);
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
document.querySelector("#menu-toggle-comment")?.addEventListener("click", handleToggleComment);
document.querySelector("#menu-autocomplete")?.addEventListener("click", () => {
  code.focus();
  triggerAutocomplete(true);
});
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
    closeAutocomplete();
    if (exerciseEditorModal && !exerciseEditorModal.hidden) {
      closeExerciseEditorModal();
      return;
    }
    if (attemptInspectModal && !attemptInspectModal.hidden) {
      closeAttemptInspectModal();
      return;
    }
    if (workspaceModal && !workspaceModal.hidden) {
      closeWorkspaceModal();
      return;
    }
    if (shareModal && !shareModal.hidden) {
      closeShareModal();
      return;
    }
    if (graderModal && !graderModal.hidden) {
      closeGraderModal();
      return;
    }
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
    if ((event.ctrlKey || event.metaKey) && event.shiftKey) openGraderModal();
    else if (event.ctrlKey || event.metaKey) openPredefinedInputModal();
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
examplesSelect.addEventListener("change", (event) => {
  const id = event.target.value;
  if (!id || !EXAMPLES_BY_ID[id]) return;
  openContentInTab(`${id}.psc`, EXAMPLES_BY_ID[id].code, `Ejemplo cargado: ${EXAMPLES_BY_ID[id].label}`);
  event.target.value = "";
});
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const content = await file.text();
    openContentInTab(file.name, content, "Archivo cargado");
  } catch (error) {
    setStatus(`No se pudo abrir el archivo: ${error.message}`, true);
  } finally {
    fileInput.value = "";
  }
});

toolbarExercisesBtn?.addEventListener("click", () => openWorkspaceModal("exercises"));
toolbarAccountBtn?.addEventListener("click", () => openWorkspaceModal("account"));
menuAccount?.addEventListener("click", () => openWorkspaceModal("account"));
menuLibrary?.addEventListener("click", () => openWorkspaceModal("library"));
menuExercises?.addEventListener("click", () => openWorkspaceModal("exercises"));
menuAttempts?.addEventListener("click", () => openWorkspaceModal("attempts"));
menuSaveCloud?.addEventListener("click", saveCurrentTabToLibrary);
menuTeacher?.addEventListener("click", () => openWorkspaceModal("teacher"));
menuCloudConfig?.addEventListener("click", () => openWorkspaceModal("cloud"));
menuLogout?.addEventListener("click", handleSignOutWorkspace);

exerciseToggleDescBtn?.addEventListener("click", () => {
  const ex = getActiveExerciseForTab();
  if (ex && exercisePromptWindow) {
    if (exercisePromptWindow.hidden) openExercisePromptWindow(ex);
    else exercisePromptWindow.hidden = true;
    return;
  }
  if (activeExerciseDesc) activeExerciseDesc.hidden = !activeExerciseDesc.hidden;
});
exerciseSubmitBtn?.addEventListener("click", evaluateActiveExercise);
exerciseSendBtn?.addEventListener("click", sendExerciseByEmailAndSave);
exerciseWindowSendBtn?.addEventListener("click", sendExerciseByEmailAndSave);
exerciseWindowClose?.addEventListener("click", () => {
  if (exercisePromptWindow) exercisePromptWindow.hidden = true;
});
if (exercisePromptWindow && exerciseWindowTitlebar) {
  makeWindowDraggable(exercisePromptWindow, exerciseWindowTitlebar);
}
closeSendConfirmBtn?.addEventListener("click", closeSendConfirmModal);
sendConfirmCloseBtn?.addEventListener("click", closeSendConfirmModal);
sendConfirmModal?.addEventListener("click", (event) => {
  if (event.target === sendConfirmModal) closeSendConfirmModal();
});
sendConfirmNextBtn?.addEventListener("click", () => {
  const nextEx = pendingNextExercise;
  closeSendConfirmModal();
  if (nextEx) startExerciseInTab(nextEx);
});
exerciseBarClose?.addEventListener("click", () => {
  const tab = getActiveTab();
  if (tab) {
    tab.exerciseId = null;
    save();
  }
  syncActiveExerciseBar();
});

document.querySelector("#close-workspace-modal")?.addEventListener("click", closeWorkspaceModal);
document.querySelector("#done-workspace-modal")?.addEventListener("click", closeWorkspaceModal);
workspaceModal?.addEventListener("click", (event) => {
  if (event.target === workspaceModal) closeWorkspaceModal();
});
workspaceTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    showWorkspaceFeedback("");
    switchWorkspaceTab(btn.dataset.wsTab);
  });
});

wsModeLoginBtn?.addEventListener("click", () => {
  showWorkspaceFeedback("");
  setAuthMode("login");
});
wsModeSignupBtn?.addEventListener("click", () => {
  showWorkspaceFeedback("");
  setAuthMode("signup");
});

wsAuthGoogleBtn?.addEventListener("click", async () => {
  showWorkspaceFeedback("");
  if (!workspaceStore.isCloud) {
    showWorkspaceFeedback(
      "El inicio de sesión con Google requiere conexión con Supabase.",
      "error"
    );
    return;
  }
  wsAuthGoogleBtn.disabled = true;
  try {
    const redirectTo = new URL("./", window.location.href).href;
    const authUrl = await workspaceStore.getOAuthUrl({ provider: "google", redirectTo });
    window.location.assign(authUrl);
  } catch (error) {
    showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
    wsAuthGoogleBtn.disabled = false;
  }
});

wsAuthForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showWorkspaceFeedback("");
  const email = String(wsAuthEmail?.value || "").trim();
  const password = String(wsAuthPassword?.value || "");
  if (wsAuthSubmitBtn) wsAuthSubmitBtn.disabled = true;
  try {
    if (authFormMode === "signup") {
      const displayName = String(wsAuthName?.value || "").trim();
      const groupName = String(wsAuthGroup?.value || "").trim();
      const role = (!workspaceStore.isCloud && wsAuthLocalTeacher?.checked) ? "teacher" : "student";
      const res = await workspaceStore.signUp({ email, password, displayName, groupName, role });
      if (res.needsEmailConfirmation) {
        showWorkspaceFeedback("Cuenta creada. Revisa tu correo para confirmar antes de iniciar sesión.", "ok");
        setAuthMode("login");
        return;
      }
      currentWorkspaceSession = { user: res.user, profile: res.profile };
    } else {
      currentWorkspaceSession = await workspaceStore.signIn({ email, password });
    }
    if (wsAuthPassword) wsAuthPassword.value = "";
    updateAccountUi();
    await refreshExercisesCatalog();
    await Promise.all([refreshMyWorks(), refreshMyAttempts()]);
    syncActiveExerciseBar();
    renderAccountPanel();
    showWorkspaceFeedback(`Sesión iniciada como ${currentWorkspaceSession?.profile?.display_name || email}.`, "ok");
    setStatus(`Conectado como ${currentWorkspaceSession?.profile?.display_name || email}`);
  } catch (error) {
    showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
  } finally {
    if (wsAuthSubmitBtn) wsAuthSubmitBtn.disabled = false;
  }
});

wsProfileForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showWorkspaceFeedback("");
  try {
    const updated = await workspaceStore.updateProfile({
      displayName: wsProfileName?.value || "",
      groupName: wsProfileGroup?.value || ""
    });
    if (currentWorkspaceSession) currentWorkspaceSession.profile = updated;
    updateAccountUi();
    renderAccountPanel();
    showWorkspaceFeedback("Perfil actualizado correctamente.", "ok");
  } catch (error) {
    showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
  }
});

wsAuthLogoutBtn?.addEventListener("click", handleSignOutWorkspace);
document.querySelector("#ws-quick-library")?.addEventListener("click", () => switchWorkspaceTab("library"));
document.querySelector("#ws-quick-exercises")?.addEventListener("click", () => switchWorkspaceTab("exercises"));
wsQuickTeacherBtn?.addEventListener("click", () => switchWorkspaceTab("teacher"));

wsLibrarySearch?.addEventListener("input", renderLibraryPanel);
wsLibrarySaveBtn?.addEventListener("click", saveCurrentTabToLibrary);

wsExercisesLevel?.addEventListener("change", renderExercisesPanel);
wsExercisesRefreshBtn?.addEventListener("click", async () => {
  if (currentWorkspaceSession?.profile) {
    await Promise.allSettled([refreshExercisesCatalog(), refreshMyAttempts(), refreshMyWorks()]);
  } else {
    await refreshExercisesCatalog();
  }
  renderExercisesPanel();
  showWorkspaceFeedback("Colección de ejercicios actualizada.", "ok");
});
wsExercisesNewBtn?.addEventListener("click", () => openExerciseEditorModal(null));

wsAttemptsKind?.addEventListener("change", renderAttemptsPanel);
wsAttemptsRefreshBtn?.addEventListener("click", async () => {
  await refreshMyAttempts();
  renderAttemptsPanel();
});

teacherSubtabAttempts?.addEventListener("click", () => {
  teacherSubtab = "attempts";
  renderTeacherPanel();
});
teacherSubtabWorks?.addEventListener("click", () => {
  teacherSubtab = "works";
  renderTeacherPanel();
});
teacherSubtabExercises?.addEventListener("click", () => {
  teacherSubtab = "exercises";
  renderTeacherPanel();
});
teacherRefreshBtn?.addEventListener("click", async () => {
  try {
    await refreshTeacherData();
    renderTeacherPanel();
    showWorkspaceFeedback("Datos del aula actualizados.", "ok");
  } catch (error) {
    showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
  }
});
teacherFilterStudent?.addEventListener("change", renderTeacherPanel);
teacherFilterExercise?.addEventListener("change", renderTeacherPanel);
teacherFilterStatus?.addEventListener("change", renderTeacherPanel);
teacherExportCsvBtn?.addEventListener("click", () => {
  const rows = getFilteredTeacherAttempts();
  const csv = buildAttemptsCsv(rows);
  downloadBlob(csv, "entregas_pseudouy.csv", "text/csv;charset=utf-8");
  setStatus(`Exportadas ${rows.length} entregas en entregas_pseudouy.csv`);
});
teacherNewExerciseBtn?.addEventListener("click", () => openExerciseEditorModal(null));

wsCloudForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  showWorkspaceFeedback("");
  const candidate = {
    url: String(wsCloudUrl?.value || "").trim().replace(/\/+$/g, ""),
    anonKey: String(wsCloudKey?.value || "").trim()
  };
  try {
    if (!candidate.url || !candidate.anonKey) {
      throw new Error("Completa ambos campos: Supabase Project URL y Anon Key.");
    }
    const probeStore = createWorkspaceStore({ config: candidate });
    if (!probeStore.isCloud) {
      throw new Error("URL de Supabase inválida. Usa https://tuproyecto.supabase.co");
    }
    await probeStore.testConnection();
    saveSupabaseConfig(candidate);
    workspaceStore = probeStore;
    currentWorkspaceSession = null;
    myWorksCache = [];
    myAttemptsCache = [];
    teacherAttemptsCache = [];
    teacherWorksCache = [];
    teacherStudentsCache = [];
    teacherSubtab = "attempts";
    await initWorkspace();
    renderCloudPanel();
    showWorkspaceFeedback("Conexión con Supabase verificada y activada.", "ok");
  } catch (error) {
    showWorkspaceFeedback(error instanceof Error ? error.message : String(error), "error");
  }
});

wsCloudClearBtn?.addEventListener("click", async () => {
  clearSupabaseConfig();
  workspaceStore = createWorkspaceStore({ config: getSupabaseConfig() });
  currentWorkspaceSession = null;
  myWorksCache = [];
  myAttemptsCache = [];
  teacherAttemptsCache = [];
  teacherWorksCache = [];
  teacherStudentsCache = [];
  teacherSubtab = "attempts";
  await initWorkspace();
  renderCloudPanel();
  showWorkspaceFeedback("Modo local restaurado.");
});

document.querySelector("#close-attempt-inspect")?.addEventListener("click", closeAttemptInspectModal);
document.querySelector("#cancel-attempt-inspect")?.addEventListener("click", closeAttemptInspectModal);
attemptInspectModal?.addEventListener("click", (event) => {
  if (event.target === attemptInspectModal) closeAttemptInspectModal();
});
loadAttemptIntoEditorBtn?.addEventListener("click", () => {
  if (!inspectedAttemptPayload) return;
  const payload = inspectedAttemptPayload;
  openContentInTab(
    payload.work_title || "revision.psc",
    payload.code || "",
    `Código cargado desde inspección (${payload.student_name || "Estudiante"})`,
    { exerciseId: payload.exercise_id || null }
  );
  closeAttemptInspectModal();
  closeWorkspaceModal();
});

document.querySelector("#close-exercise-editor")?.addEventListener("click", closeExerciseEditorModal);
document.querySelector("#cancel-exercise-editor")?.addEventListener("click", closeExerciseEditorModal);
exerciseEditorModal?.addEventListener("click", (event) => {
  if (event.target === exerciseEditorModal) closeExerciseEditorModal();
});
document.querySelector("#ex-ed-use-current")?.addEventListener("click", () => {
  if (exEdStarter) exEdStarter.value = code.value;
});
document.querySelector("#ex-ed-add-case")?.addEventListener("click", () => {
  editingExerciseCases.push({ name: `Caso ${editingExerciseCases.length + 1}`, input: "", expected: "" });
  renderExerciseEditorCases();
});
document.querySelector("#save-exercise-btn")?.addEventListener("click", saveExerciseFromModal);
document.querySelector("#exercise-editor-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  saveExerciseFromModal();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  toolbarInstallPwa?.removeAttribute("hidden");
  menuInstallPwa?.removeAttribute("hidden");
  installPwaSeparator?.removeAttribute("hidden");
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  toolbarInstallPwa?.setAttribute("hidden", "");
  menuInstallPwa?.setAttribute("hidden", "");
  installPwaSeparator?.setAttribute("hidden", "");
  setStatus("PseudoUY instalado como aplicación offline");
});
toolbarInstallPwa?.addEventListener("click", promptInstallPwa);
menuInstallPwa?.addEventListener("click", promptInstallPwa);
window.addEventListener("online", updateOfflineIndicator);
window.addEventListener("offline", updateOfflineIndicator);
window.addEventListener("hashchange", loadSharedHashIfPresent);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {
    // Ignorar si el contexto no permite registrar Service Worker
  });
}

workArea.classList.add("is-stepping");
openSplash(true);
initWorkspace();


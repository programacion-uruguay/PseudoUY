export const LANGUAGE_OPTION_DEFINITIONS = Object.freeze([
  {
    key: "forbidUninitialized",
    label: "No permitir utilizar variables o posiciones de arreglos sin inicializar",
    defaultValue: false
  },
  {
    key: "requireVariableDefinitions",
    label: "Obligar a definir los tipos de variables",
    defaultValue: false
  },
  {
    key: "requireSemicolon",
    label: "Controlar el uso de ; al final de sentencias secuenciales",
    defaultValue: false
  },
  {
    key: "allowStringConcatPlus",
    label: "Permitir concatenar variables de texto con el operador +",
    defaultValue: true
  },
  {
    key: "enableStringFunctions",
    label: "Habilitar funciones para el manejo de cadenas",
    defaultValue: true
  },
  {
    key: "allowWordOperators",
    label: "Permitir las palabras Y, O, NO y MOD para los operadores &&, |, ~ y %",
    defaultValue: true
  },
  {
    key: "zeroBasedIndex",
    label: "Utilizar indices en arreglos y cadenas en base 0",
    defaultValue: false
  },
  {
    key: "allowVarDimensions",
    label: "Permitir utilizar variables para dimensionar arreglos",
    defaultValue: true
  },
  {
    key: "allowRedimension",
    label: "Permitir redimensionar arreglos",
    defaultValue: true
  },
  {
    key: "allowEqualsAssignment",
    label: "Permitir asignar con el signo igual (=)",
    defaultValue: true
  },
  {
    key: "allowFunctions",
    label: "Permitir definir funciones/subprocesos",
    defaultValue: true
  },
  {
    key: "flexibleSyntax",
    label: "Utilizar sintaxis flexible",
    defaultValue: true
  },
  {
    key: "allowColloquialConditions",
    label: "Permitir condiciones en lenguaje coloquial",
    defaultValue: true
  },
  {
    key: "limitSwitchToNumbers",
    label: "Limitar la estructura Según a variables de control numéricas",
    defaultValue: false
  },
  {
    key: "allowImplicitNegativeStep",
    label: "Permitir omitir el paso -1 en ciclos Para",
    defaultValue: true
  },
  {
    key: "useNassiShneiderman",
    label: "Usar diagramas de Nassi-Shneiderman",
    defaultValue: false
  },
  {
    key: "useAltIoShapes",
    label: "Usar formas alternativas para Leer y Escribir en el diagrama",
    defaultValue: false
  },
  {
    key: "allowAccentsInIdentifiers",
    label: "Permitir utilizar acentos en nombres de variables",
    defaultValue: true
  },
  {
    key: "preferAlgoritmo",
    label: 'Preferir las palabras clave "Algoritmo" y "FinAlgoritmo"',
    defaultValue: true
  },
  {
    key: "preferFuncion",
    label: 'Preferir las palabras clave "Función" y "FinFunción"',
    defaultValue: true
  },
  {
    key: "allowRepeatWhile",
    label: 'Permitir la variación "Repetir ... Mientras Que..."',
    defaultValue: true
  },
  {
    key: "enableForEach",
    label: 'Habilitar estructura "Para Cada..."',
    defaultValue: true
  },
  {
    key: "preferRepeatWhile",
    label: 'Preferir "Repetir ... Mientras Que..."',
    defaultValue: false
  },
  {
    key: "protectForCounter",
    label: "Proteger contador del Para",
    defaultValue: true
  }
]);

export const DEFAULT_LANGUAGE_OPTIONS = Object.freeze(
  Object.fromEntries(LANGUAGE_OPTION_DEFINITIONS.map((def) => [def.key, def.defaultValue]))
);

export const STRICT_LANGUAGE_OPTIONS = Object.freeze({
  ...DEFAULT_LANGUAGE_OPTIONS,
  forbidUninitialized: true,
  requireVariableDefinitions: true,
  requireSemicolon: true,
  allowStringConcatPlus: false,
  allowWordOperators: false,
  allowVarDimensions: false,
  allowRedimension: false,
  allowEqualsAssignment: false,
  flexibleSyntax: false,
  allowColloquialConditions: false,
  limitSwitchToNumbers: true,
  allowImplicitNegativeStep: false,
  allowAccentsInIdentifiers: false,
  allowRepeatWhile: false,
  enableForEach: false,
  preferRepeatWhile: false,
  protectForCounter: true
});

export const SECUNDARIA_UTU_LANGUAGE_OPTIONS = Object.freeze({
  ...DEFAULT_LANGUAGE_OPTIONS,
  forbidUninitialized: true,
  requireVariableDefinitions: true,
  allowEqualsAssignment: false,
  requireSemicolon: false,
  zeroBasedIndex: false,
  allowWordOperators: true,
  allowAccentsInIdentifiers: true,
  flexibleSyntax: true,
  allowColloquialConditions: false
});

export const FACULTAD_LANGUAGE_OPTIONS = Object.freeze({
  ...DEFAULT_LANGUAGE_OPTIONS,
  forbidUninitialized: true,
  requireVariableDefinitions: true,
  requireSemicolon: true,
  zeroBasedIndex: true,
  allowEqualsAssignment: false,
  allowRedimension: false,
  flexibleSyntax: false,
  allowColloquialConditions: false,
  allowAccentsInIdentifiers: false,
  allowImplicitNegativeStep: false,
  allowRepeatWhile: false,
  enableForEach: false,
  allowWordOperators: true,
  allowFunctions: true
});

export const INSTITUTIONAL_PROFILES = Object.freeze([
  {
    id: "flexible",
    name: "Flexible",
    description: "Perfil educativo flexible ideal para dar los primeros pasos.",
    options: DEFAULT_LANGUAGE_OPTIONS
  },
  {
    id: "secundaria-utu",
    name: "Secundaria / UTU",
    description: "Exige Definir variables, inicializar antes de usar y asignar con <- (índices desde 1).",
    options: SECUNDARIA_UTU_LANGUAGE_OPTIONS
  },
  {
    id: "facultad",
    name: "Facultad",
    description: "Sintaxis estricta universitaria: punto y coma (;), índices base 0, tipos obligatorios y sin tildes.",
    options: FACULTAD_LANGUAGE_OPTIONS
  },
  {
    id: "estricto",
    name: "Estricto",
    description: "Perfil clásico estricto de PseudoUY (sin palabras clave flexibles, con ; y símbolos &&, |, ~).",
    options: STRICT_LANGUAGE_OPTIONS
  }
]);

export function normalizeLanguageOptions(raw = {}) {
  const source = raw && typeof raw === "object" ? raw : {};
  const result = {};
  for (const def of LANGUAGE_OPTION_DEFINITIONS) {
    result[def.key] = typeof source[def.key] === "boolean" ? source[def.key] : def.defaultValue;
  }
  if (!result.allowRepeatWhile) {
    result.preferRepeatWhile = false;
  }
  return result;
}

export function detectProfileName(options) {
  const normalized = normalizeLanguageOptions(options);
  const matches = (preset) => LANGUAGE_OPTION_DEFINITIONS.every((def) => normalized[def.key] === preset[def.key]);
  if (matches(DEFAULT_LANGUAGE_OPTIONS)) return "Flexible";
  if (matches(STRICT_LANGUAGE_OPTIONS)) return "Estricto";
  if (matches(SECUNDARIA_UTU_LANGUAGE_OPTIONS)) return "Secundaria / UTU";
  if (matches(FACULTAD_LANGUAGE_OPTIONS)) return "Facultad";
  return "Personalizado";
}

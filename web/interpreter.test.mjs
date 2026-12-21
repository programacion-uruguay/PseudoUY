import test from "node:test";
import assert from "node:assert/strict";
import {
  checkSyntax,
  createProgramStepper,
  parseProgram,
  runProgram
} from "./interpreter.mjs";
import {
  autoIndentCode,
  buildFlowchartSvg,
  computeAutoCloseEdit,
  getAutocompleteSuggestions,
  toggleBlockComment
} from "./editor-tools.mjs";
import {
  DEFAULT_LANGUAGE_OPTIONS,
  FACULTAD_LANGUAGE_OPTIONS,
  INSTITUTIONAL_PROFILES,
  LANGUAGE_OPTION_DEFINITIONS,
  SECUNDARIA_UTU_LANGUAGE_OPTIONS,
  STRICT_LANGUAGE_OPTIONS,
  detectProfileName,
  normalizeLanguageOptions
} from "./language-options.mjs";
import { EXPORT_LANGUAGES, transpileProgram } from "./transpiler.mjs";
import { decodeSharePayload, encodeSharePayload, generateQrMatrix, generateQrSvg } from "./qr.mjs";
import { EXAMPLE_LEVELS } from "./examples.mjs";
import { DEFAULT_TEST_SUITES, evaluateTestCases } from "./grader.mjs";
import { DEFAULT_EXERCISES, EXERCISE_LEVELS } from "./exercises-catalog.mjs";
import {
  DEFAULT_SUPABASE_CONFIG,
  clearSupabaseConfig,
  getSupabaseConfig,
  isSupabaseConfigured,
  normalizeSupabaseConfig,
  saveSupabaseConfig
} from "./supabase-config.mjs";
import { createSupabaseClient } from "./supabase-client.mjs";
import { buildAttemptsCsv, createWorkspaceStore, normalizeExerciseInput } from "./workspace-store.mjs";

test("ejecuta variables, operaciones y condicionales", () => {
  const result = runProgram(`Algoritmo prueba
Definir x Como Entero
x <- 8
Si x MOD 2 = 0 Entonces
  Escribir "par"
Sino
  Escribir "impar"
FinSi
FinAlgoritmo`);
  assert.equal(result.output, "par\n");
  assert.equal(result.variables.X, 8);
});

test("ejecuta Para con paso descendente y arreglos indexados desde uno", () => {
  const result = runProgram(`Proceso prueba
Dimension numeros[3]
Para i <- 3 Hasta 1 Con Paso -1 Hacer
  numeros[i] <- i * 2
FinPara
Escribir numeros[1], numeros[2], numeros[3]
FinProceso`);
  assert.equal(result.output, "2 4 6\n");
});

test("ejecuta Mientras y Repetir Hasta Que, leyendo entradas", () => {
  const result = runProgram(`Proceso prueba
Leer meta
i <- 0
Mientras i < meta Hacer
  i <- i + 1
FinMientras
Repetir
  i <- i - 1
Hasta Que i = 0
Escribir i
FinProceso`, "4");
  assert.equal(result.output, "0\n");
});

test("acepta Para con Desde y paso antes de Hasta", () => {
  const result = runProgram(`Proceso prueba
Para i Desde 1 Con Paso 2 Hasta 5 Hacer
  Escribir i
FinPara
FinProceso`);
  assert.equal(result.output, "1\n3\n5\n");
});

test("admite arreglos bidimensionales y entradas lógicas sin distinguir mayúsculas", () => {
  const result = runProgram(`Proceso prueba
Dimension matriz[2,2]
Leer matriz[2,1], activo
Si activo Entonces
  Escribir matriz[2,1]
FinSi
FinProceso`, "17\nverdadero");
  assert.equal(result.output, "17\n");
});

test("informa los errores de entrada y los índices fuera de rango", () => {
  assert.throws(() => runProgram("Leer dato"), /faltan datos en la entrada/);
  assert.throws(() => runProgram("Dimension datos[2]\nEscribir datos[3]"), /índice fuera de los límites/);
});

test("detiene los ciclos que no terminan", () => {
  assert.throws(() => runProgram("Mientras Verdadero Hacer\nFinMientras"), /se superó el límite/);
});

test("avanza por líneas y solicita cada dato de Leer durante la ejecución", () => {
  const { iterator, state } = createProgramStepper(`Algoritmo paso
Definir valor Como Entero
Leer valor
Escribir valor * 2
FinAlgoritmo`);

  assert.equal(iterator.next().value.line, 1);
  assert.equal(iterator.next().value.line, 2);
  assert.deepEqual(iterator.next().value, { type: "read", line: 3, target: "valor" });
  assert.equal(iterator.next("6").value.line, 4);
  assert.equal(state.variables.get("VALOR"), 6);
  assert.equal(iterator.next().value.line, 5);
  assert.equal(state.output, "12\n");
  assert.equal(iterator.next().done, true);
});

test("expone un punto de paso para cada iteración de un ciclo", () => {
  const { iterator, state } = createProgramStepper(`i <- 1
Mientras i <= 2 Hacer
  Escribir i
  i <- i + 1
FinMientras`);
  const lines = [];
  let result = iterator.next();

  while (!result.done) {
    lines.push(result.value.line);
    result = iterator.next();
  }

  assert.deepEqual(lines, [1, 2, 3, 4, 2, 3, 4, 2]);
  assert.equal(state.output, "1\n2\n");
});

test("recorre cada iteración de Para y Repetir", () => {
  const forStepper = createProgramStepper(`Para i <- 1 Hasta 2 Hacer
  Escribir i
FinPara
Escribir "fin"`);
  const forLines = [];
  let forResult = forStepper.iterator.next();
  while (!forResult.done) {
    forLines.push(forResult.value.line);
    forResult = forStepper.iterator.next();
  }
  assert.deepEqual(forLines, [1, 2, 1, 2, 4]);
  assert.equal(forStepper.state.output, "1\n2\nfin\n");

  const repeatStepper = createProgramStepper(`i <- 0
Repetir
  i <- i + 1
Hasta Que i = 2`);
  const repeatLines = [];
  let repeatResult = repeatStepper.iterator.next();
  while (!repeatResult.done) {
    repeatLines.push(repeatResult.value.line);
    repeatResult = repeatStepper.iterator.next();
  }
  assert.deepEqual(repeatLines, [1, 2, 3, 4, 2, 3, 4]);
});

test("detecta división por cero en MOD y valida dominio de Raiz, RC y Azar", () => {
  assert.throws(() => runProgram("Escribir 10 MOD 0"), /división por cero/);
  assert.throws(() => runProgram("Escribir 10 % 0"), /división por cero/);
  assert.throws(() => runProgram("Escribir Raiz(-4)"), /raíz cuadrada de un número negativo/);
  assert.throws(() => runProgram("Escribir RC(-1)"), /raíz cuadrada de un número negativo/);
  assert.throws(() => runProgram("Escribir Azar(0)"), /entero positivo/);

  const result = runProgram(`Definir s Como Caracter
Escribir Mayusculas(s), "-", Minusculas(s)`);
  assert.equal(result.output, " - \n");
});

test("detiene toda la ejecución al encontrar FinAlgoritmo dentro de bloques", () => {
  const source = `Algoritmo prueba
Si Verdadero Entonces
  Escribir "antes"
  FinAlgoritmo
FinSi
Escribir "despues"
FinAlgoritmo`;

  assert.equal(runProgram(source).output, "antes\n");

  const stepper = createProgramStepper(source);
  let step = stepper.iterator.next();
  while (!step.done) step = stepper.iterator.next();
  assert.equal(stepper.state.output, "antes\n");

  const loopSource = `Para i <- 1 Hasta 5 Hacer
  Escribir i
  Si i = 2 Entonces
    FinProceso
  FinSi
FinPara
Escribir "no debe ejecutarse"`;
  assert.equal(runProgram(loopSource).output, "1\n2\n");
});

test("respeta la precedencia de NO y de los operadores unarios frente a ^", () => {
  const result = runProgram(`x <- 5
a <- Verdadero
b <- Verdadero
Escribir NO x = 3
Escribir NO a Y b
Escribir -2 ^ 2
Escribir 2 ^ -3`);
  assert.equal(result.output, "Verdadero\nFalso\n-4\n0.125\n");
});

test("decodifica escapes en cadenas sin doble proceso y reporta cadenas sin cerrar", () => {
  const result = runProgram('Escribir "\\\\\\"hola"');
  assert.equal(result.output, '\\"hola\n');
  assert.throws(() => runProgram('Escribir "hola'), /cadena de texto sin cerrar/);
});

test("mantiene paridad entre runProgram y createProgramStepper en Para con cero iteraciones", () => {
  const source = `Para i <- 5 Hasta 1 Con Paso 1 Hacer
  Escribir i
FinPara
Escribir i`;

  assert.equal(runProgram(source).output, "5\n");

  const stepper = createProgramStepper(source);
  let step = stepper.iterator.next();
  while (!step.done) step = stepper.iterator.next();
  assert.equal(stepper.state.output, "5\n");
  assert.equal(stepper.state.variables.get("I"), 5);
});

test("reporta el número de línea correcto en condiciones de Mientras y Hasta Que", () => {
  assert.throws(
    () => runProgram(`Dimension a[1]
a[1] <- 1
i <- 1
Mientras a[i] > 0 Hacer
  i <- i + 1
FinMientras`),
    /Línea 4:/
  );

  assert.throws(
    () => runProgram(`Repetir
  x <- 1
Hasta Que 1 / 0 = 0`),
    /Línea 3: división por cero/
  );
});

test("valida sintaxis y tipos declarados en Definir, Leer y comparaciones", () => {
  assert.throws(() => runProgram("Definir Como Entero"), /palabra reservada/);
  assert.throws(() => runProgram("Definir x Como"), /tipo válido/);
  assert.throws(() => runProgram("Definir x, Como Entero"), /palabra reservada/);
  assert.throws(() => runProgram('Definir n Como Entero\nn <- "texto"'), /no coinciden los tipos/);
  assert.throws(() => runProgram("Definir n Como Entero\nn <- 2.5"), /no coinciden los tipos/);
  assert.throws(() => runProgram('Escribir "5" <= 5'), /tipos incompatibles/);

  const texto = runProgram(`Definir codigo Como Caracter
Leer codigo
Escribir codigo`, "007");
  assert.equal(texto.output, "007\n");
  assert.equal(texto.variables.CODIGO, "007");
});

test("rechaza palabras reservadas como variables y diferencia instrucciones no soportadas", () => {
  assert.throws(() => runProgram("Entero <- 1"), /palabra clave "Entero" inesperada/);
  assert.throws(() => runProgram("Para Entero <- 1 Hasta 2 Hacer\nFinPara"), /palabra reservada/);
  assert.throws(() => runProgram("x <- Si"), /palabra clave "Si" inesperada/);
  assert.throws(() => runProgram("Leer FinSi"), /palabra reservada/);
  assert.throws(() => runProgram("FinSi"), /palabra clave "FinSi" inesperada/);
  assert.throws(() => runProgram("Esperar 1"), /aún no está soportada/);
  assert.throws(() => runProgram("Limpiar Pantalla"), /aún no está soportada/);
});

test("acepta tildes en palabras clave y funciones, y Escribir Sin Saltar al final", () => {
  const result = runProgram(`Definir activo Como Lógico
Definir nombre Como Carácter
Dimensión v[2]
activo <- Verdadero
nombre <- "ana"
v[1] <- Raíz(16)
Escribir "Hola", Mayúsculas(nombre) Sin Saltar
Escribir "!", v[1], activo`);
  assert.equal(result.output, "Hola ANA! 4 Verdadero\n");
});

test("checkSyntax y parseProgram validan código y reportan la línea de error", () => {
  const validSource = `Algoritmo valido
  Definir x Como Entero
  x <- 10
FinAlgoritmo`;
  assert.equal(checkSyntax(validSource), null);
  const ast = parseProgram(validSource);
  assert.equal(ast.length, 4);

  const err = checkSyntax(`Algoritmo roto
  x <- 1
  Si x > 0
FinAlgoritmo`);
  assert.equal(err.line, 3);
  assert.match(err.message, /ENTONCES/);

  const lexErr = checkSyntax(`Algoritmo cadena
  Escribir "sin cerrar
FinAlgoritmo`);
  assert.equal(lexErr.line, 2);
  assert.match(lexErr.message, /sin cerrar/);
});

test("autoIndentCode indenta bloques anidados y conserva líneas vacías", () => {
  const messy = `  Algoritmo demo
Definir i Como Entero

   Si Verdadero Entonces
Escribir "si"
  Sino
Escribir "no"
    FinSi
Para i <- 1 Hasta 3 Hacer
Mientras i < 2 Hacer
Repetir
i <- i + 1
Hasta Que i >= 2
FinMientras
FinPara
FinAlgoritmo`;

  const expected = `Algoritmo demo
  Definir i Como Entero

  Si Verdadero Entonces
    Escribir "si"
  Sino
    Escribir "no"
  FinSi
  Para i <- 1 Hasta 3 Hacer
    Mientras i < 2 Hacer
      Repetir
        i <- i + 1
      Hasta Que i >= 2
    FinMientras
  FinPara
FinAlgoritmo`;

  assert.equal(autoIndentCode(messy), expected);
});

test("buildFlowchartSvg genera SVG válido y escapa caracteres especiales", () => {
  const ast = parseProgram(`Algoritmo Flujo
  Leer x
  Si x > 0 Entonces
    Escribir "<ok & bien>"
  Sino
    Mientras x < 0 Hacer
      x <- x + 1
    FinMientras
  FinSi
  Repetir
    x <- x - 1
  Hasta Que x = 0
FinAlgoritmo`);

  const svg = buildFlowchartSvg(ast, "Flujo<1>");
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.endsWith("</svg>"));
  assert.match(svg, /Flujo&lt;1&gt;/);
  assert.match(svg, /Leer x/);
  assert.match(svg, /Escribir &quot;&lt;ok &amp; bien&gt;&quot;/);
  assert.match(svg, /x &lt; 0/);
  assert.match(svg, /Fin/);
});

test("catálogo de opciones del lenguaje define exactamente 24 opciones y detecta perfiles", () => {
  assert.equal(LANGUAGE_OPTION_DEFINITIONS.length, 24);
  assert.equal(detectProfileName(DEFAULT_LANGUAGE_OPTIONS), "Flexible");
  assert.equal(detectProfileName(STRICT_LANGUAGE_OPTIONS), "Estricto");
  assert.equal(detectProfileName({ ...DEFAULT_LANGUAGE_OPTIONS, zeroBasedIndex: true }), "Personalizado");

  const normalized = normalizeLanguageOptions({ allowRepeatWhile: false, preferRepeatWhile: true });
  assert.equal(normalized.preferRepeatWhile, false);
});

test("controla forbidUninitialized, requireVariableDefinitions y requireSemicolon", () => {
  assert.throws(
    () => runProgram("Definir x Como Entero\nEscribir x", "", { forbidUninitialized: true }),
    /no está inicializada/
  );
  assert.throws(
    () => runProgram("Dimension a[2]\nEscribir a[1]", "", { forbidUninitialized: true }),
    /no está inicializada/
  );
  assert.equal(runProgram("Definir x Como Entero\nEscribir x", "", { forbidUninitialized: false }).output, "\n");

  assert.throws(
    () => runProgram("x <- 1", "", { requireVariableDefinitions: true }),
    /definida previamente con Definir/
  );
  assert.equal(
    runProgram("Definir x Como Entero\nx <- 1\nEscribir x", "", { requireVariableDefinitions: true }).output,
    "1\n"
  );

  assert.throws(
    () => runProgram("x <- 1\nEscribir x", "", { requireSemicolon: true }),
    /falta ";"/
  );
  assert.equal(
    runProgram("x <- 1;\nEscribir x;", "", { requireSemicolon: true }).output,
    "1\n"
  );
});

test("controla concatenación con +, funciones de cadenas, operadores simbólicos e índice base 0", () => {
  assert.equal(runProgram('Escribir "Hola " + "PSeInt"').output, "Hola PSeInt\n");
  assert.throws(
    () => runProgram('Escribir "Hola " + "PSeInt"', "", { allowStringConcatPlus: false }),
    /concatenar texto/
  );

  assert.equal(
    runProgram('Escribir Subcadena("Hola", 1, 2), Concatenar("A", "B"), ConvertirANumero("42") + 1, ConvertirATexto(Verdadero)').output,
    "Ho AB 43 Verdadero\n"
  );
  assert.equal(
    runProgram('Escribir Subcadena("Hola", 0, 1)', "", { zeroBasedIndex: true }).output,
    "Ho\n"
  );
  assert.throws(
    () => runProgram('Escribir Longitud("abc")', "", { enableStringFunctions: false }),
    /manejo de cadenas están deshabilitadas/
  );

  assert.equal(
    runProgram("Escribir (Verdadero && ~Falso) | Falso, 10 % 3", "", { allowWordOperators: false }).output,
    "Verdadero 1\n"
  );
  assert.throws(
    () => runProgram("Escribir Verdadero Y Verdadero", "", { allowWordOperators: false }),
    /está deshabilitado/
  );
  assert.throws(
    () => runProgram("Escribir NO Verdadero", "", { allowWordOperators: false }),
    /está deshabilitado/
  );

  assert.equal(
    runProgram("Dimension a[3]\na[0] <- 99\na[2] <- 11\nEscribir a[0], a[2]", "", { zeroBasedIndex: true }).output,
    "99 11\n"
  );
  assert.throws(
    () => runProgram("Dimension a[3]\na[3] <- 1", "", { zeroBasedIndex: true }),
    /índice fuera de los límites/
  );
});

test("controla dimensionamiento con variables, redimensionar y asignación con =", () => {
  assert.throws(
    () => runProgram("n <- 3\nDimension a[n]", "", { allowVarDimensions: false }),
    /usar variables para dimensionar/
  );

  const redim = runProgram(`Dimension a[2]
a[1] <- 10
a[2] <- 20
Redimensionar a[4]
a[4] <- 40
Escribir a[1], a[2], a[4]`);
  assert.equal(redim.output, "10 20 40\n");

  assert.throws(
    () => runProgram("Dimension a[2]\nRedimensionar a[3]", "", { allowRedimension: false }),
    /redimensionar arreglos/
  );
  assert.throws(
    () => runProgram("Dimension a[2]\nDimension a[3]", "", { allowRedimension: false }),
    /redimensionar/
  );

  assert.equal(runProgram("x = 7\nEscribir x").output, "7\n");
  assert.throws(
    () => runProgram("x = 7", "", { allowEqualsAssignment: false }),
    /asignar con "="/
  );
});

test("soporta Según, Funciones/SubProcesos y controla sus restricciones", () => {
  const swText = runProgram(`dia <- "lunes"
Segun dia Hacer
  "lunes":
    Escribir "Inicio"
  "viernes", "sabado":
    Escribir "Fin"
  De Otro Modo:
    Escribir "Medio"
FinSegun`);
  assert.equal(swText.output, "Inicio\n");

  assert.throws(
    () => runProgram(`dia <- "lunes"
Segun dia Hacer
  "lunes":
    Escribir "Inicio"
FinSegun`, "", { limitSwitchToNumbers: true }),
    /variables de control numéricas/
  );

  const fnProgram = `Funcion r <- Sumar(a, b)
  r <- a + b
FinFuncion

SubProceso Saludar(nombre)
  Escribir "Hola", nombre
FinSubProceso

Algoritmo Principal
  Saludar("Ana")
  Escribir Sumar(3, 4)
FinAlgoritmo`;
  assert.equal(runProgram(fnProgram).output, "Hola Ana\n7\n");

  assert.throws(
    () => runProgram(fnProgram, "", { allowFunctions: false }),
    /definir funciones o subprocesos/
  );
});

test("controla sintaxis flexible, lenguaje coloquial y acentos en variables", () => {
  const flex = runProgram(`Si Verdadero Entonces
  Imprimir "ok"
Si No
  Imprimir "no"
Fin Si`);
  assert.equal(flex.output, "ok\n");

  assert.throws(
    () => runProgram('Escribir "hola"', "", { flexibleSyntax: false }),
    /sintaxis estricta/
  );
  assert.throws(
    () => runProgram("Algoritmo a\n  Imprimir 1\nFinAlgoritmo", "", { flexibleSyntax: false }),
    /requiere sintaxis flexible/
  );
  assert.throws(
    () => runProgram("Algoritmo a\n  Si Verdadero Entonces\n    Escribir 1\n  Fin Si\nFinAlgoritmo", "", { flexibleSyntax: false }),
    /requiere sintaxis flexible/
  );
  assert.equal(
    runProgram("Algoritmo a\n  Definir x Como Entero;\n  x <- 2;\n  Escribir x;\nFinAlgoritmo", "", STRICT_LANGUAGE_OPTIONS).output,
    "2\n"
  );

  const coloquial = runProgram(`x <- 6
Si x es mayor que 3 Y x es par Y x no es igual a 0 Entonces
  Escribir "cumple"
FinSi`);
  assert.equal(coloquial.output, "cumple\n");
  assert.throws(
    () => runProgram("x <- 6\nSi x es par Entonces\nFinSi", "", { allowColloquialConditions: false }),
    /lenguaje coloquial están deshabilitadas/
  );

  assert.equal(runProgram("año <- 2026\nEscribir año").output, "2026\n");
  assert.throws(
    () => runProgram("año <- 2026", "", { allowAccentsInIdentifiers: false }),
    /acentos en nombres de variables/
  );
});

test("controla paso -1 implícito, protección del contador Para, Para Cada y Repetir Mientras Que", () => {
  assert.equal(
    runProgram("Para i <- 3 Hasta 1 Hacer\n  Escribir i\nFinPara").output,
    "3\n2\n1\n"
  );
  assert.equal(
    runProgram("Para i <- 3 Hasta 1 Hacer\n  Escribir i\nFinPara\nEscribir i", "", { allowImplicitNegativeStep: false }).output,
    "3\n"
  );

  assert.throws(
    () => runProgram("Para i <- 1 Hasta 3 Hacer\n  i <- i + 1\nFinPara"),
    /modificar la variable de control/
  );
  assert.equal(
    runProgram("Para i <- 1 Hasta 5 Hacer\n  Escribir i\n  i <- i + 1\nFinPara", "", { protectForCounter: false }).output,
    "1\n3\n5\n"
  );

  const forEachRes = runProgram(`Dimension nums[3]
nums[1] <- 10
nums[2] <- 20
nums[3] <- 30
Para Cada n De nums Hacer
  Escribir n
FinPara`);
  assert.equal(forEachRes.output, "10\n20\n30\n");
  assert.throws(
    () => runProgram("Dimension a[1]\nPara Cada n De a Hacer\nFinPara", "", { enableForEach: false }),
    /"Para Cada" está deshabilitada/
  );

  const repWhile = runProgram(`i <- 0
Repetir
  i <- i + 1
  Escribir i
Mientras Que i < 3`);
  assert.equal(repWhile.output, "1\n2\n3\n");
  assert.throws(
    () => runProgram("i <- 0\nRepetir\n  i <- i + 1\nMientras Que i < 3", "", { allowRepeatWhile: false }),
    /"Repetir \.\.\. Mientras Que" está deshabilitada/
  );
});

test("buildFlowchartSvg soporta diagramas de Nassi-Shneiderman y formas alternativas I/O", () => {
  const ast = parseProgram(`Algoritmo Graficos
  Leer x
  Si x > 0 Entonces
    Escribir x
  Sino
    Para Cada v De a Hacer
      Escribir v
    FinPara
  FinSi
FinAlgoritmo`);

  const altSvg = buildFlowchartSvg(ast, "Graficos", { useAltIoShapes: true });
  assert.match(altSvg, /<path d="M/);

  const nsSvg = buildFlowchartSvg(ast, "Graficos", { useNassiShneiderman: true, useAltIoShapes: true });
  assert.match(nsSvg, /Diagrama Nassi-Shneiderman/);
  assert.match(nsSvg, /Entrada/);
  assert.match(nsSvg, /Salida/);
});

test("institutional profiles detect and configure all 4 presets plus custom", () => {
  assert.equal(INSTITUTIONAL_PROFILES.length, 4);
  assert.equal(detectProfileName(SECUNDARIA_UTU_LANGUAGE_OPTIONS), "Secundaria / UTU");
  assert.equal(detectProfileName(FACULTAD_LANGUAGE_OPTIONS), "Facultad");
  assert.equal(
    detectProfileName({
      ...FACULTAD_LANGUAGE_OPTIONS,
      requireSemicolon: !FACULTAD_LANGUAGE_OPTIONS.requireSemicolon,
    }),
    "Personalizado",
  );
});

test("editor helpers toggle comments, auto-close blocks, and suggest completions", () => {
  const src = "Algoritmo Demo\n  Escribir 1\n  Escribir 2\nFinAlgoritmo";
  const commented = toggleBlockComment(src, src.indexOf("Escribir 1"), src.indexOf("Escribir 2") + 4);
  assert.match(commented.value, /\/\/ Escribir 1\n\s+\/\/ Escribir 2/);
  const uncommented = toggleBlockComment(commented.value, commented.selectionStart, commented.selectionEnd);
  assert.equal(uncommented.value, src);

  const beforeClose = "Algoritmo A\n  Si x > 0 Entonces";
  const closed = computeAutoCloseEdit(beforeClose, beforeClose.length);
  assert.ok(closed);
  assert.match(closed.value, /FinSi/);

  const partial = "Algoritmo A\n  Definir puntaje Como Entero\n  Es";
  const suggestions = getAutocompleteSuggestions(partial, partial.length, ["puntaje"]);
  assert.ok(suggestions.some((item) => item.label === "Escribir"));
});

test("transpiler exports valid code for all 6 target languages", () => {
  assert.equal(EXPORT_LANGUAGES.length, 6);
  const src = `
Algoritmo Saludo
  Definir n Como Entero
  Leer n
  Si n > 0 Entonces
    Escribir n
  FinSi
FinAlgoritmo
`.trim();
  const ast = parseProgram(src);
  for (const lang of EXPORT_LANGUAGES) {
    const out = transpileProgram(ast, lang.id, { title: "Saludo" });
    assert.ok(typeof out === "string" && out.trim().length > 20, `Empty output for ${lang.id}`);
  }
});

test("offline QR encoder and URL hash codec roundtrip code payloads", () => {
  const originalName = "prueba.psc";
  const originalCode = "Algoritmo Prueba\n  Escribir \"Hola\"\nFinAlgoritmo";
  const hash = encodeSharePayload(originalName, originalCode);
  assert.ok(hash.startsWith("#code="));
  const decoded = decodeSharePayload(hash);
  assert.deepEqual(decoded, { name: originalName, content: originalCode });

  const qr = generateQrMatrix("https://programacion-uruguay.github.io/PseudoUY/" + hash);
  assert.ok(qr.version >= 1 && qr.size >= 21);
  assert.equal(qr.modules.length, qr.size);

  const svg = generateQrSvg("HELLO WORLD");
  assert.match(svg, /<svg[\s\S]*<path[\s\S]*<\/svg>/);
});

test("leveled examples define 4 groups and 14 syntactically valid programs", () => {
  assert.equal(EXAMPLE_LEVELS.length, 4);
  const allExamples = EXAMPLE_LEVELS.flatMap((group) => group.items);
  assert.equal(allExamples.length, 14);
  for (const example of allExamples) {
    const result = checkSyntax(example.code);
    assert.equal(result, null, `Syntax error in example ${example.id}: ${result?.message}`);
  }
});

test("autocorrector evaluates test suites and reports pass/fail accurately", () => {
  assert.ok(DEFAULT_TEST_SUITES.condicional);
  assert.ok(DEFAULT_TEST_SUITES.bucles);
  assert.ok(DEFAULT_TEST_SUITES.arreglos);

  const condGroup = EXAMPLE_LEVELS.flatMap((g) => g.items).find((e) => e.id === "condicional");
  assert.ok(condGroup);
  const suiteCases = DEFAULT_TEST_SUITES.condicional.cases;
  const passSummary = evaluateTestCases(condGroup.code, suiteCases);
  assert.equal(passSummary.scorePercent, 100);
  assert.equal(passSummary.passedCount, passSummary.totalCount);

  const brokenCode = condGroup.code.replace(/es par/gi, "OtraCosa");
  const failSummary = evaluateTestCases(brokenCode, suiteCases);
  assert.ok(failSummary.scorePercent < 100);
  assert.ok(failSummary.results.some((r) => !r.passed));
});

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

test("default exercise catalog provides 8 syntactically valid starter exercises with test cases", () => {
  assert.equal(EXERCISE_LEVELS.length, 4);
  assert.equal(DEFAULT_EXERCISES.length, 26);
  for (const ex of DEFAULT_EXERCISES) {
    assert.ok(ex.title && ex.slug && ex.description);
    assert.ok(Array.isArray(ex.test_cases), `Invalid test cases in ${ex.id}`);
    const syntaxErr = checkSyntax(ex.starter_code);
    assert.equal(syntaxErr, null, `Syntax error in exercise ${ex.id}: ${syntaxErr?.message}`);
  }
  const normalized = normalizeExerciseInput({
    title: "Nuevo Ejercicio Ñandú",
    level: "Nivel 1 · Básico",
    test_cases: [{ name: "C1", input: "5", expected: "10" }]
  });
  assert.equal(normalized.slug, "nuevo-ejercicio-nandu");
  assert.equal(normalized.test_cases.length, 1);
});

test("workspace local store supports guest exercises, student library & attempts, teacher inspection, and CSV export", async () => {
  const storage = makeMemoryStorage();
  const store = createWorkspaceStore({ config: {}, storage });
  assert.equal(store.mode, "local");
  assert.equal(store.isCloud, false);

  // Guest lists published exercises without login
  const guestEx = await store.listExercises();
  assert.equal(guestEx.items.length, 26);
  await assert.rejects(() => store.listMyWorks(), /iniciar sesión/i);

  // Student signs up, saves/updates/deletes works, records attempts
  const stu = await store.signUp({
    email: "ana@liceo.edu.uy",
    password: "secreto123",
    displayName: "Ana Pérez",
    groupName: "3° BD"
  });
  assert.equal(stu.profile.role, "student");

  const w1 = await store.saveWork({ title: "tarea1.psc", code: "Algoritmo T1\nFinAlgoritmo" });
  const w1Updated = await store.saveWork({ id: w1.id, title: "tarea1_v2.psc", code: "Algoritmo T1\n  Escribir 1\nFinAlgoritmo" });
  assert.equal(w1Updated.id, w1.id);
  assert.equal((await store.listMyWorks()).length, 1);

  await store.recordAttempt({
    exerciseId: "ex-saludo",
    exerciseTitle: "Saludo personalizado",
    workTitle: "saludo.psc",
    code: 'Algoritmo S\n  Escribir "Hola Ana"\nFinAlgoritmo',
    kind: "submission",
    status: "passed",
    passedCases: 2,
    totalCases: 2,
    scorePercent: 100
  });
  assert.equal((await store.listMyAttempts()).length, 1);
  await assert.rejects(() => store.listAllAttempts(), /docente/i);

  await store.signOut();
  assert.equal(await store.restoreSession(), null);

  // Teacher signs up in local mode, views student attempts & works, exports CSV, creates exercise
  const teacher = await store.signUp({
    email: "profe@utu.edu.uy",
    password: "docente123",
    displayName: "Profe García",
    role: "teacher"
  });
  assert.equal(teacher.profile.role, "teacher");

  const allAttempts = await store.listAllAttempts({ exerciseId: "ex-saludo" });
  assert.equal(allAttempts.length, 1);
  assert.equal(allAttempts[0].student_name, "Ana Pérez");
  assert.equal(allAttempts[0].student_group, "3° BD");

  const allWorks = await store.listAllWorks();
  assert.equal(allWorks.length, 1);
  assert.equal(allWorks[0].title, "tarea1_v2.psc");

  const createdEx = await store.saveExercise({
    title: 'Ejercicio "Comillas, Extra"',
    level: "Nivel 1 · Básico",
    description: "Suma dos enteros",
    starter_code: "Algoritmo Suma\nFinAlgoritmo",
    test_cases: [{ name: "C1", input: "2\n3", expected: "5" }]
  });
  assert.ok(createdEx.id);
  assert.equal((await store.listExercises()).items.length, 27);

  const csv = buildAttemptsCsv(allAttempts);
  assert.ok(csv.startsWith("\uFEFFFecha,Estudiante,Correo"));
  assert.match(csv, /Ana Pérez,ana@liceo\.edu\.uy,3° BD,Saludo personalizado/);
});

test("supabase client and cloud store handle auth, refresh on 401, PostgREST queries, and config persistence", async () => {
  const storage = makeMemoryStorage();
  assert.equal(isSupabaseConfigured({ url: "http://insecure.example.com", anonKey: "k" }), false);
  const cfg = saveSupabaseConfig({ url: "https://demo.supabase.co/", anonKey: "anon-key-123" }, storage);
  assert.equal(cfg.url, "https://demo.supabase.co");
  assert.equal(getSupabaseConfig(storage).anonKey, "anon-key-123");

  const requests = [];
  let tokenVersion = 1;
  const mockFetch = async (url, init = {}) => {
    const parsed = new URL(url);
    requests.push({
      path: `${parsed.pathname}${parsed.search}`,
      method: init.method || "GET",
      headers: init.headers || {},
      body: init.body ? JSON.parse(init.body) : null
    });

    if (parsed.pathname === "/auth/v1/signup") {
      return new Response(
        JSON.stringify({
          access_token: "tok-v1",
          refresh_token: "ref-v1",
          expires_in: 3600,
          user: { id: "u-1", email: "docente@utu.edu.uy", user_metadata: { display_name: "Profe" } }
        }),
        { status: 200 }
      );
    }
    if (parsed.pathname === "/auth/v1/token" && parsed.searchParams.get("grant_type") === "refresh_token") {
      tokenVersion = 2;
      return new Response(
        JSON.stringify({
          access_token: "tok-v2",
          refresh_token: "ref-v2",
          expires_in: 3600,
          user: { id: "u-1", email: "docente@utu.edu.uy" }
        }),
        { status: 200 }
      );
    }
    if (parsed.pathname === "/auth/v1/logout") {
      return new Response(null, { status: 204 });
    }
    if (parsed.pathname === "/rest/v1/profiles") {
      return new Response(
        JSON.stringify([{ id: "u-1", email: "docente@utu.edu.uy", display_name: "Profe", group_name: "3°", role: "teacher" }]),
        { status: 200 }
      );
    }
    if (parsed.pathname === "/rest/v1/works" && (init.method || "GET") === "GET") {
      if (tokenVersion === 1 && init.headers?.Authorization === "Bearer tok-v1") {
        return new Response(JSON.stringify({ message: "JWT expired" }), { status: 401 });
      }
      return new Response(
        JSON.stringify([{ id: "w-1", user_id: "u-1", title: "cloud.psc", code: "Algoritmo C\nFinAlgoritmo", profile_name: "Flexible" }]),
        { status: 200 }
      );
    }
    if (parsed.pathname === "/rest/v1/attempts" && (init.method || "GET") === "GET") {
      return new Response(
        JSON.stringify([
          {
            id: "att-1",
            user_id: "u-stu",
            exercise_id: "ex-1",
            exercise_title: "Par o impar",
            work_title: "par.psc",
            code: "Algoritmo P\nFinAlgoritmo",
            kind: "submission",
            status: "passed",
            passed_cases: 3,
            total_cases: 3,
            score_percent: 100,
            profiles: { display_name: "Lucas", email: "lucas@liceo.edu.uy", group_name: "2°" }
          }
        ]),
        { status: 200 }
      );
    }
    if (parsed.pathname === "/rest/v1/exercises") {
      return new Response(JSON.stringify([]), { status: 200 });
    }
    return new Response(JSON.stringify({ message: "Not mocked" }), { status: 404 });
  };

  const client = createSupabaseClient({ url: cfg.url, anonKey: cfg.anonKey, fetchImpl: mockFetch, storage });
  assert.ok(client);

  const cloudStore = createWorkspaceStore({ config: cfg, fetchImpl: mockFetch, storage });
  assert.equal(cloudStore.mode, "supabase");
  assert.equal(cloudStore.isCloud, true);

  const authRes = await cloudStore.signUp({
    email: "docente@utu.edu.uy",
    password: "password123",
    displayName: "Profe",
    groupName: "3°"
  });
  assert.equal(authRes.profile.role, "teacher");

  // First GET /rest/v1/works returns 401 -> automatically refreshes token -> succeeds on retry
  const works = await cloudStore.listMyWorks();
  assert.equal(works.length, 1);
  assert.equal(works[0].title, "cloud.psc");
  assert.ok(requests.some((r) => r.path.includes("grant_type=refresh_token")));

  // Teacher joined attempts normalize nested profiles object
  const teacherAttempts = await cloudStore.listAllAttempts({ exerciseId: "ex-1" });
  assert.equal(teacherAttempts.length, 1);
  assert.equal(teacherAttempts[0].student_name, "Lucas");
  assert.equal(teacherAttempts[0].student_email, "lucas@liceo.edu.uy");
  assert.equal(teacherAttempts[0].score_percent, 100);

  await cloudStore.signOut();
  clearSupabaseConfig(storage);
  assert.equal(getSupabaseConfig(storage).url, DEFAULT_SUPABASE_CONFIG.url);
});

test("supabase client and cloud store handle Google OAuth PKCE, implicit hash callback, and errors", async () => {
  const storageMap = new Map();
  const storage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k)
  };
  const cfg = { url: "https://demo.supabase.co", anonKey: "anon-key-123" };
  const requests = [];

  const mockFetch = async (url, init = {}) => {
    const parsed = new URL(String(url));
    const bodyText = init.body ? String(init.body) : "";
    requests.push({ path: `${parsed.pathname}${parsed.search}`, method: init.method || "GET", body: bodyText });

    if (parsed.pathname === "/auth/v1/token" && parsed.searchParams.get("grant_type") === "pkce") {
      const body = JSON.parse(bodyText || "{}");
      assert.ok(body.auth_code);
      assert.ok(body.code_verifier);
      return new Response(
        JSON.stringify({
          access_token: "google-pkce-tok",
          refresh_token: "google-pkce-ref",
          expires_in: 3600,
          user: {
            id: "u-google-1",
            email: "ana@gmail.com",
            user_metadata: { full_name: "Ana Gómez" }
          }
        }),
        { status: 200 }
      );
    }

    if (parsed.pathname === "/auth/v1/user") {
      return new Response(
        JSON.stringify({
          id: "u-google-2",
          email: "luis@gmail.com",
          user_metadata: { name: "Luis Silva" }
        }),
        { status: 200 }
      );
    }

    if (parsed.pathname === "/rest/v1/profiles") {
      return new Response(JSON.stringify([]), { status: 200 });
    }

    return new Response(JSON.stringify({ message: "Not mocked" }), { status: 404 });
  };

  const cloudStore = createWorkspaceStore({ config: cfg, fetchImpl: mockFetch, storage });
  const authUrl = await cloudStore.getOAuthUrl({
    provider: "google",
    redirectTo: "https://programacion-uruguay.github.io/PseudoUY/web/"
  });
  const parsedAuthUrl = new URL(authUrl);
  assert.equal(parsedAuthUrl.origin, "https://demo.supabase.co");
  assert.equal(parsedAuthUrl.pathname, "/auth/v1/authorize");
  assert.equal(parsedAuthUrl.searchParams.get("provider"), "google");
  assert.equal(
    parsedAuthUrl.searchParams.get("redirect_to"),
    "https://programacion-uruguay.github.io/PseudoUY/web/"
  );
  assert.ok(parsedAuthUrl.searchParams.get("code_challenge"));
  assert.equal(parsedAuthUrl.searchParams.get("code_challenge_method"), "s256");

  // 1. PKCE callback (?code=...)
  const pkceRes = await cloudStore.handleOAuthCallback({ search: "?code=oauth-code-123", hash: "" });
  assert.equal(pkceRes.handled, true);
  assert.equal(pkceRes.profile.display_name, "Ana Gómez");
  assert.equal(pkceRes.profile.email, "ana@gmail.com");
  assert.ok(requests.some((r) => r.path.includes("grant_type=pkce")));

  // 2. Implicit callback (#access_token=...)
  const implicitRes = await cloudStore.handleOAuthCallback({
    search: "",
    hash: "#access_token=imp-tok-1&refresh_token=imp-ref-1&expires_in=3600&token_type=bearer"
  });
  assert.equal(implicitRes.handled, true);
  assert.equal(implicitRes.profile.display_name, "Luis Silva");

  // 3. OAuth error callback
  await assert.rejects(
    () => cloudStore.handleOAuthCallback({ search: "?error=access_denied", hash: "" }),
    /Se canceló el inicio de sesión con Google/
  );

  // 4. Local mode rejects Google OAuth with clear message
  const localStore = createWorkspaceStore({ config: { url: "", anonKey: "" }, storage });
  await assert.rejects(() => localStore.getOAuthUrl({ provider: "google" }), /Supabase/);
});

test("cloud recordAttempt sanitizes non-UUID exerciseId, retries on FK error, and exposes saveAttempt alias", async () => {
  const storageMap = new Map();
  const storage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k)
  };
  const cfg = { url: "https://demo.supabase.co", anonKey: "anon-key-123" };
  const attemptPosts = [];
  const missingUuid = "11111111-2222-3333-4444-555555555555";

  const mockFetch = async (url, init = {}) => {
    const parsed = new URL(String(url));
    const method = init.method || "GET";
    if (parsed.pathname === "/auth/v1/token") {
      return new Response(
        JSON.stringify({
          access_token: "tok-stu",
          refresh_token: "ref-stu",
          expires_in: 3600,
          user: { id: "u-stu-1", email: "alumno@liceo.edu.uy" }
        }),
        { status: 200 }
      );
    }
    if (parsed.pathname === "/rest/v1/profiles") {
      return new Response(
        JSON.stringify([{ id: "u-stu-1", email: "alumno@liceo.edu.uy", display_name: "Alumno", group_name: "1°", role: "student" }]),
        { status: 200 }
      );
    }
    if (parsed.pathname === "/rest/v1/attempts" && method === "POST") {
      const body = JSON.parse(String(init.body || "{}"));
      attemptPosts.push(body);
      if (body.exercise_id === missingUuid) {
        return new Response(JSON.stringify({ code: "23503", message: "violates foreign key constraint" }), { status: 409 });
      }
      return new Response(
        JSON.stringify([{ ...body, id: `att-${attemptPosts.length}`, created_at: "2026-12-21T20:00:00Z" }]),
        { status: 201 }
      );
    }
    return new Response(JSON.stringify([]), { status: 200 });
  };

  const cloudStore = createWorkspaceStore({ config: cfg, fetchImpl: mockFetch, storage });
  await cloudStore.signIn({ email: "alumno@liceo.edu.uy", password: "password123" });

  // Non-UUID built-in exercise ID is sanitized to null immediately
  const savedBuiltIn = await cloudStore.recordAttempt({
    exerciseId: "ex-t1-01",
    exerciseTitle: "1. Calcular la velocidad del auto",
    workTitle: "t1-01-velocidad-auto.psc",
    code: "Algoritmo VelocidadAuto\nFinAlgoritmo",
    kind: "submission",
    status: "completed",
    scorePercent: 100
  });
  assert.equal(attemptPosts.length, 1);
  assert.equal(attemptPosts[0].exercise_id, null);
  assert.equal(attemptPosts[0].exercise_title, "1. Calcular la velocidad del auto");
  assert.equal(attemptPosts[0].work_title, "t1-01-velocidad-auto.psc");
  assert.equal(savedBuiltIn.kind, "submission");

  // Missing valid UUID triggers 409 FK error -> automatic retry with exercise_id: null
  const savedFallback = await cloudStore.saveAttempt({
    exerciseId: missingUuid,
    exerciseTitle: "Ejercicio eliminado",
    workTitle: "eliminado.psc",
    code: "Algoritmo E\nFinAlgoritmo",
    kind: "submission",
    status: "completed",
    scorePercent: 100
  });
  assert.equal(attemptPosts.length, 3);
  assert.equal(attemptPosts[1].exercise_id, missingUuid);
  assert.equal(attemptPosts[2].exercise_id, null);
  assert.equal(savedFallback.exercise_title, "Ejercicio eliminado");

  // Local store also exposes saveAttempt alias
  const localStore = createWorkspaceStore({ config: { url: "", anonKey: "" }, storage });
  await localStore.signUp({ email: "local@liceo.edu.uy", password: "password123", displayName: "Local" });
  const localSaved = await localStore.saveAttempt({
    exerciseId: "ex-t1-01",
    exerciseTitle: "1. Calcular la velocidad del auto",
    workTitle: "t1-01-velocidad-auto.psc",
    code: "Algoritmo A\nFinAlgoritmo",
    kind: "submission",
    status: "completed"
  });
  assert.equal(localSaved.work_title, "t1-01-velocidad-auto.psc");
});

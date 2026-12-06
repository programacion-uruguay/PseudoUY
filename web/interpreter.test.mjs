import test from "node:test";
import assert from "node:assert/strict";
import { checkSyntax, createProgramStepper, parseProgram, runProgram } from "./interpreter.mjs";
import { autoIndentCode, buildFlowchartSvg } from "./editor-tools.mjs";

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
  const source = `Para i <- 5 Hasta 1 Hacer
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
  assert.throws(() => runProgram("Segun x Hacer\n  1:\n    Escribir 1\nFinSegun"), /aún no está soportada/);
  assert.throws(() => runProgram("Funcion r <- f(x)\nFinFuncion"), /aún no está soportada/);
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



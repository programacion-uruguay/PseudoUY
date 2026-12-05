import test from "node:test";
import assert from "node:assert/strict";
import { createProgramStepper, runProgram } from "./interpreter.mjs";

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

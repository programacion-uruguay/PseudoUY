import test from "node:test";
import assert from "node:assert/strict";
import { runProgram } from "./interpreter.mjs";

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

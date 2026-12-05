import { runProgram } from "./interpreter.mjs";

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
const runButton = document.querySelector("#run");
const status = document.querySelector("#status");
const statusIndicator = document.querySelector("#status-indicator");
const fileName = document.querySelector("#file-name");
const lineNumbers = document.querySelector("#line-numbers");
const saveStatus = document.querySelector("#save-status");
let saveTimer;

function updateLineNumbers() {
  const count = code.value.split("\n").length;
  lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join("\n");
  lineNumbers.scrollTop = code.scrollTop;
}

function setStatus(message, failed = false) {
  status.textContent = message;
  statusIndicator.classList.toggle("error", failed);
}

function run() {
  runButton.disabled = true;
  runButton.textContent = "Ejecutando…";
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
    runButton.innerHTML = '<span aria-hidden="true">▶</span> Ejecutar';
  }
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
  code.value = localStorage.getItem("pseint-web-code") || examples.arreglos;
} catch {
  code.value = examples.arreglos;
  saveStatus.textContent = "El almacenamiento local no está disponible";
}
input.value = "8\n6\n9\n7\n10";
updateLineNumbers();

code.addEventListener("input", () => {
  updateLineNumbers();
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
    run();
  }
});
runButton.addEventListener("click", run);
document.querySelector("#clear-output").addEventListener("click", () => {
  output.textContent = "";
  output.classList.remove("console-error");
  setStatus("Consola limpia");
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

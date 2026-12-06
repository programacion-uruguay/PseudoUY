import { runProgram } from "./interpreter.mjs";

export function normalizeGraderOutput(text, { trimLines = true, ignoreCase = false } = {}) {
  let normalized = String(text ?? "").replace(/\r\n?/g, "\n");
  if (trimLines) {
    normalized = normalized
      .split("\n")
      .map((line) => line.trim())
      .join("\n");
  }
  normalized = normalized.replace(/\n+$/g, "");
  if (ignoreCase) {
    normalized = normalized.toLocaleLowerCase("es");
  }
  return normalized;
}

export function evaluateTestCases(source, testCases = [], languageOptions = {}, matchOptions = {}) {
  const cases = Array.isArray(testCases) ? testCases : [];
  const results = cases.map((tc, index) => {
    const name = tc?.name || `Caso ${index + 1}`;
    const input = String(tc?.input ?? "");
    const expected = String(tc?.expected ?? "");
    try {
      const execution = runProgram(source, input, languageOptions);
      const actualNormalized = normalizeGraderOutput(execution.output, matchOptions);
      const expectedNormalized = normalizeGraderOutput(expected, matchOptions);
      const passed = actualNormalized === expectedNormalized;
      return {
        name,
        input,
        expected: expectedNormalized,
        actual: actualNormalized,
        passed,
        error: null
      };
    } catch (error) {
      return {
        name,
        input,
        expected: normalizeGraderOutput(expected, matchOptions),
        actual: "",
        passed: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  });

  const totalCount = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const scorePercent = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
  return { passedCount, totalCount, scorePercent, results };
}

export const DEFAULT_TEST_SUITES = Object.freeze({
  condicional: {
    label: "Par o impar (condicional.psc)",
    cases: [
      { name: "Número par", input: "8", expected: "8 es par" },
      { name: "Número impar", input: "7", expected: "7 es impar" },
      { name: "Cero es par", input: "0", expected: "0 es par" }
    ]
  },
  bucles: {
    label: "Tabla de multiplicar (bucles.psc)",
    cases: [
      {
        name: "Tabla del 3",
        input: "3",
        expected: [
          "3 x 1 = 3",
          "3 x 2 = 6",
          "3 x 3 = 9",
          "3 x 4 = 12",
          "3 x 5 = 15",
          "3 x 6 = 18",
          "3 x 7 = 21",
          "3 x 8 = 24",
          "3 x 9 = 27",
          "3 x 10 = 30"
        ].join("\n")
      }
    ]
  },
  arreglos: {
    label: "Promedio de notas (arreglos.psc)",
    cases: [
      { name: "Notas iguales", input: "10\n10\n10\n10\n10", expected: "Promedio: 10" },
      { name: "Notas variadas", input: "2\n4\n6\n8\n10", expected: "Promedio: 6" }
    ]
  }
});

export const EXERCISE_LEVELS = Object.freeze([
  "Nivel 1 · Básico",
  "Nivel 2 · Condicionales",
  "Nivel 3 · Ciclos",
  "Nivel 4 · Arreglos y Subprocesos"
]);

export const DEFAULT_EXERCISES = Object.freeze([
  {
    id: "ex-saludo",
    slug: "saludo-personalizado",
    title: "Saludo personalizado",
    level: "Nivel 1 · Básico",
    description:
      'Lee un nombre desde el teclado y muestra exactamente "Hola" seguido del nombre (por ejemplo: Hola Ana).',
    starter_code: [
      "Algoritmo SaludoPersonalizado",
      "  Definir nombre Como Cadena",
      "  Leer nombre",
      "  // Completa para mostrar: Hola <nombre>",
      "  Escribir nombre",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 10,
    test_cases: [
      { name: "Saludo a Ana", input: "Ana", expected: "Hola Ana" },
      { name: "Saludo a Mateo", input: "Mateo", expected: "Hola Mateo" }
    ]
  },
  {
    id: "ex-promedio-dos",
    slug: "promedio-dos-notas",
    title: "Promedio de dos notas",
    level: "Nivel 1 · Básico",
    description:
      'Solicita dos notas numéricas y escribe "Promedio:" seguido del promedio aritmético de ambas.',
    starter_code: [
      "Algoritmo PromedioDosNotas",
      "  Definir nota1, nota2, prom Como Real",
      "  Leer nota1",
      "  Leer nota2",
      "  // Calcula el promedio entre nota1 y nota2",
      "  prom <- 0",
      '  Escribir "Promedio:", prom',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 20,
    test_cases: [
      { name: "Notas enteras", input: "8\n10", expected: "Promedio: 9" },
      { name: "Notas con decimal", input: "7\n8", expected: "Promedio: 7.5" }
    ]
  },
  {
    id: "ex-par-impar",
    slug: "clasificar-par-impar",
    title: "Par o impar",
    level: "Nivel 2 · Condicionales",
    description:
      'Lee un número entero e imprime "<n> es par" si es divisible por 2, o "<n> es impar" en caso contrario.',
    starter_code: [
      "Algoritmo ClasificarParImpar",
      "  Definir numero Como Entero",
      "  Leer numero",
      '  // Usa MOD 2 = 0 para decidir si escribir "es par" o "es impar"',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 30,
    test_cases: [
      { name: "Número par", input: "8", expected: "8 es par" },
      { name: "Número impar", input: "7", expected: "7 es impar" },
      { name: "Cero es par", input: "0", expected: "0 es par" }
    ]
  },
  {
    id: "ex-mayor-tres",
    slug: "mayor-de-tres",
    title: "Mayor de tres números",
    level: "Nivel 2 · Condicionales",
    description:
      "Lee tres valores numéricos (uno por línea) e imprime únicamente el mayor de los tres.",
    starter_code: [
      "Algoritmo MayorDeTres",
      "  Definir a, b, c, mayor Como Real",
      "  Leer a",
      "  Leer b",
      "  Leer c",
      "  mayor <- a",
      "  // Compara con b y c para actualizar mayor y luego muéstralo",
      "  Escribir mayor",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 40,
    test_cases: [
      { name: "Segundo es mayor", input: "3\n9\n5", expected: "9" },
      { name: "Primero es mayor", input: "12\n4\n7", expected: "12" },
      { name: "Negativos", input: "-5\n-2\n-8", expected: "-2" }
    ]
  },
  {
    id: "ex-tabla-multiplicar",
    slug: "tabla-multiplicar",
    title: "Tabla de multiplicar del 1 al 10",
    level: "Nivel 3 · Ciclos",
    description:
      'Lee un entero n e imprime su tabla del 1 al 10 con el formato exacto "n x i = resultado" en cada línea.',
    starter_code: [
      "Algoritmo TablaMultiplicar",
      "  Definir n, i Como Entero",
      "  Leer n",
      '  // Usa Para i <- 1 Hasta 10 Hacer para mostrar n, "x", i, "=", n * i',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 50,
    test_cases: [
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
  {
    id: "ex-suma-hasta-cero",
    slug: "suma-acumulada-hasta-cero",
    title: "Suma acumulada hasta cero",
    level: "Nivel 3 · Ciclos",
    description:
      'Lee números reales sucesivamente hasta que el usuario ingrese 0, luego imprime "Suma total:" seguido de la suma.',
    starter_code: [
      "Algoritmo SumaHastaCero",
      "  Definir n, suma Como Real",
      "  suma <- 0",
      "  Leer n",
      '  // Usa Mientras n <> 0 Hacer para acumular y volver a leer',
      '  Escribir "Suma total:", suma',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 60,
    test_cases: [
      { name: "Varios valores", input: "4\n6\n5\n0", expected: "Suma total: 15" },
      { name: "Termina de inmediato", input: "0", expected: "Suma total: 0" }
    ]
  },
  {
    id: "ex-promedio-lista",
    slug: "promedio-cinco-notas",
    title: "Promedio de 5 notas con arreglo",
    level: "Nivel 4 · Arreglos y Subprocesos",
    description:
      'Guarda 5 notas en un arreglo Dimension, calcula la suma y muestra "Promedio:" seguido del promedio final.',
    starter_code: [
      "Algoritmo PromedioCincoNotas",
      "  Definir notas, i, suma Como Real",
      "  Dimension notas[5]",
      "  suma <- 0",
      "  // Recorre de 1 a 5 para leer cada nota en notas[i] y acumular suma",
      '  Escribir "Promedio:", suma / 5',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 70,
    test_cases: [
      { name: "Notas iguales", input: "10\n10\n10\n10\n10", expected: "Promedio: 10" },
      { name: "Notas variadas", input: "2\n4\n6\n8\n10", expected: "Promedio: 6" }
    ]
  },
  {
    id: "ex-doble-funcion",
    slug: "funcion-area-rectangulo",
    title: "Área de rectángulo con SubProceso",
    level: "Nivel 4 · Arreglos y Subprocesos",
    description:
      'Define un SubProceso o Función CalcularArea(b, h) que retorne b * h, y muestra "Area:" seguido del resultado.',
    starter_code: [
      "SubProceso res <- CalcularArea(b, h)",
      "  Definir res Como Real",
      "  // Reemplaza por el cálculo del área del rectángulo",
      "  res <- 0",
      "FinSubProceso",
      "",
      "Algoritmo AreaRectangulo",
      "  Definir base, altura, area Como Real",
      "  Leer base",
      "  Leer altura",
      "  area <- CalcularArea(base, altura)",
      '  Escribir "Area:", area',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Secundaria / UTU",
    ignore_case: false,
    published: true,
    sort_order: 80,
    test_cases: [
      { name: "Rectángulo 5x4", input: "5\n4", expected: "Area: 20" },
      { name: "Rectángulo decimal", input: "2.5\n4", expected: "Area: 10" }
    ]
  }
]);

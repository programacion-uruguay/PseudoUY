export const EXERCISE_LEVELS = Object.freeze([
  "Tema 1 · Variable",
  "Tema 2 · Decisiones",
  "Tema 3 · Repeticiones",
  "Tema 4 · Array"
]);

export const DEFAULT_EXERCISES = Object.freeze([
  // =========================================================================
  // TEMA 1 · VARIABLE (Teórico 1)
  // =========================================================================
  {
    id: "ex-t1-01",
    slug: "t1-01-velocidad-auto",
    title: "1. Calcular la velocidad del auto",
    level: "Tema 1 · Variable",
    description:
      "Para calcular la velocidad hay que conocer la distancia y el tiempo. Solicita al usuario la distancia y el tiempo, y muestra la velocidad media (velocidad = distancia / tiempo).",
    starter_code: [
      "Algoritmo VelocidadAuto",
      "  Definir distancia, tiempo, velocidad Como Real",
      '  Escribir "Ingrese la distancia (km):"',
      "  Leer distancia",
      '  Escribir "Ingrese el tiempo (h):"',
      "  Leer tiempo",
      "  // Calcula velocidad <- distancia / tiempo",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 101,
    test_cases: [
      { name: "100 km en 2 h", input: "100\n2", expected: "Ingrese la distancia (km):\nIngrese el tiempo (h):\n50" }
    ]
  },
  {
    id: "ex-t1-02",
    slug: "t1-02-pulgadas-a-centimetros",
    title: "2. Convertir pulgadas a centímetros",
    level: "Tema 1 · Variable",
    description:
      "Dada una distancia en pulgadas ingresada por el usuario, convertirla a centímetros sabiendo que 1 pulgada equivale a 2.54 cm.",
    starter_code: [
      "Algoritmo PulgadasACentimetros",
      "  Definir pulgadas, cm Como Real",
      '  Escribir "Ingrese la distancia en pulgadas:"',
      "  Leer pulgadas",
      "  // Calcula cm <- pulgadas * 2.54",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 102,
    test_cases: [
      { name: "10 pulgadas", input: "10", expected: "Ingrese la distancia en pulgadas:\n25.4" }
    ]
  },
  {
    id: "ex-t1-03",
    slug: "t1-03-nuevo-salario",
    title: "3. Nuevo salario con incremento del 25%",
    level: "Tema 1 · Variable",
    description:
      "Calcular el nuevo salario de un obrero si el consejo de salario determinó un incremento del 25% sobre su salario anterior.",
    starter_code: [
      "Algoritmo NuevoSalario",
      "  Definir salarioAnterior, nuevoSalario Como Real",
      '  Escribir "Ingrese el salario anterior:"',
      "  Leer salarioAnterior",
      "  // Calcula nuevoSalario <- salarioAnterior * 1.25",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 103,
    test_cases: [
      { name: "Salario 1000", input: "1000", expected: "Ingrese el salario anterior:\n1250" }
    ]
  },
  {
    id: "ex-t1-04",
    slug: "t1-04-dias-vividos",
    title: "4. Días vividos según año de nacimiento",
    level: "Tema 1 · Variable",
    description:
      "Realizar un programa que pida el año de nacimiento del usuario (y el año actual) y calcule el total de días que lleva viviendo (suponer años de 365 días sin años bisiestos).",
    starter_code: [
      "Algoritmo DiasVividos",
      "  Definir anioNacimiento, anioActual, dias Como Entero",
      '  Escribir "Ingrese su año de nacimiento:"',
      "  Leer anioNacimiento",
      '  Escribir "Ingrese el año actual:"',
      "  Leer anioActual",
      "  // Calcula dias <- (anioActual - anioNacimiento) * 365",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 104,
    test_cases: [
      { name: "2006 a 2026", input: "2006\n2026", expected: "Ingrese su año de nacimiento:\nIngrese el año actual:\n7300" }
    ]
  },
  {
    id: "ex-t1-05",
    slug: "t1-05-pulsaciones-10s",
    title: "5. Pulsaciones cada 10 segundos",
    level: "Tema 1 · Variable",
    description:
      "Calcular el número de pulsaciones que una persona debe tener por cada 10 segundos de ejercicio, si la fórmula es: pulsaciones = (220 - edad) / 10.",
    starter_code: [
      "Algoritmo Pulsaciones10Seg",
      "  Definir edad Como Entero",
      "  Definir pulsaciones Como Real",
      '  Escribir "Ingrese su edad:"',
      "  Leer edad",
      "  // Calcula pulsaciones <- (220 - edad) / 10",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 105,
    test_cases: [
      { name: "Edad 20", input: "20", expected: "Ingrese su edad:\n20" }
    ]
  },

  // =========================================================================
  // TEMA 2 · DECISIONES (Teórico 2)
  // =========================================================================
  {
    id: "ex-t2-01",
    slug: "t2-01-velocidad-montevideo",
    title: "1. Velocidad máxima en Montevideo (45 km/h)",
    level: "Tema 2 · Decisiones",
    description:
      "Calculando la velocidad del vehículo (distancia / tiempo), determinar si cumplió con la velocidad máxima permitida en Montevideo que es de 45 km/h.",
    starter_code: [
      "Algoritmo ControlVelocidadMVD",
      "  Definir distancia, tiempo, velocidad Como Real",
      '  Escribir "Ingrese la distancia (km):"',
      "  Leer distancia",
      '  Escribir "Ingrese el tiempo (h):"',
      "  Leer tiempo",
      "  velocidad <- distancia / tiempo",
      "  // Si velocidad <= 45 entonces cumplió, sino excedió",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 201,
    test_cases: [
      { name: "Dentro del límite", input: "40\n1", expected: "Ingrese la distancia (km):\nIngrese el tiempo (h):\nCumplió" },
      { name: "Excede límite", input: "60\n1", expected: "Ingrese la distancia (km):\nIngrese el tiempo (h):\nExcedió" }
    ]
  },
  {
    id: "ex-t2-02",
    slug: "t2-02-aprobado-no-aprobado",
    title: "2. Calificación: Aprobado o No aprobado",
    level: "Tema 2 · Decisiones",
    description:
      'Escribir un algoritmo que lea el promedio del estudiante e imprima por pantalla "Aprobado" o "No aprobado". Si el promedio es menor o igual que 5 no está aprobado.',
    starter_code: [
      "Algoritmo CalificacionPromedio",
      "  Definir promedio Como Real",
      '  Escribir "Ingrese el promedio:"',
      "  Leer promedio",
      '  // Si promedio > 5 imprime "Aprobado", sino "No aprobado"',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 202,
    test_cases: [
      { name: "Promedio 7", input: "7", expected: "Ingrese el promedio:\nAprobado" },
      { name: "Promedio 5", input: "5", expected: "Ingrese el promedio:\nNo aprobado" }
    ]
  },
  {
    id: "ex-t2-03",
    slug: "t2-03-pulsaciones-genero",
    title: "3. Pulsaciones según género",
    level: "Tema 2 · Decisiones",
    description:
      'Calcular el número de pulsaciones por cada 10 segundos de ejercicio aeróbico. Si el género es femenino ("F"): (220 - edad) / 10. Si es masculino ("M"): (210 - edad) / 10.',
    starter_code: [
      "Algoritmo PulsacionesGenero",
      "  Definir edad Como Entero",
      "  Definir genero Como Cadena",
      "  Definir pulsaciones Como Real",
      '  Escribir "Ingrese edad:"',
      "  Leer edad",
      '  Escribir "Ingrese género (F o M):"',
      "  Leer genero",
      "  // Aplica la fórmula según genero",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: true,
    published: true,
    sort_order: 203,
    test_cases: [
      { name: "Femenino 20", input: "20\nF", expected: "Ingrese edad:\nIngrese género (F o M):\n20" },
      { name: "Masculino 20", input: "20\nM", expected: "Ingrese edad:\nIngrese género (F o M):\n19" }
    ]
  },
  {
    id: "ex-t2-04",
    slug: "t2-04-etapa-de-la-vida",
    title: "4. Etapa de la vida según edad",
    level: "Tema 2 · Decisiones",
    description:
      "El usuario ingresa su año de nacimiento (y año actual) y el programa indica en qué etapa de la vida está: 0 años = Recién nacido; 1 a 5 = Primera Infancia; 6 a 12 = Niñez Escolar; 13 a 35 = Adolescencia; 36 a 64 = Madurez; 65 o más = Tercera edad.",
    starter_code: [
      "Algoritmo EtapaDeLaVida",
      "  Definir anioNac, anioActual, edad Como Entero",
      '  Escribir "Ingrese año de nacimiento:"',
      "  Leer anioNac",
      '  Escribir "Ingrese año actual:"',
      "  Leer anioActual",
      "  edad <- anioActual - anioNac",
      "  // Clasifica según la edad en las 6 etapas",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 204,
    test_cases: []
  },
  {
    id: "ex-t2-05",
    slug: "t2-05-tienda-ali-baba",
    title: "5. Descuento en Tienda Ali Baba",
    level: "Tema 2 · Decisiones",
    description:
      'En Tienda "Ali Baba", según el monto comprado se aplica un descuento: mayor a $u 1000 → 5% de descuento; entre $u 500 y $u 1000 → 10% de descuento; menor a $u 500 → 15% de descuento. Muestra el total a pagar.',
    starter_code: [
      "Algoritmo TiendaAliBaba",
      "  Definir monto, total Como Real",
      '  Escribir "Ingrese el monto de la compra ($u):"',
      "  Leer monto",
      "  // Aplica 5%, 10% o 15% según corresponda",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 205,
    test_cases: []
  },
  {
    id: "ex-t2-06",
    slug: "t2-06-claves-fiesta",
    title: "6. Control de 3 claves para la fiesta",
    level: "Tema 2 · Decisiones",
    description:
      'Una computadora controla el ingreso de 3 claves: Clave 1 = "Tiene", Clave 2 = "Que ser", Clave 3 = "Invitado". Si al menos una es incorrecta imprime "Te equivocaste de fiesta". Si las tres son correctas imprime "Bienvenido a la fiesta".',
    starter_code: [
      "Algoritmo ControlFiesta",
      "  Definir c1, c2, c3 Como Cadena",
      '  Escribir "Clave 1:"',
      "  Leer c1",
      '  Escribir "Clave 2:"',
      "  Leer c2",
      '  Escribir "Clave 3:"',
      "  Leer c3",
      '  // Verifica si c1="Tiene" Y c2="Que ser" Y c3="Invitado"',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: true,
    published: true,
    sort_order: 206,
    test_cases: [
      { name: "Claves correctas", input: "Tiene\nQue ser\nInvitado", expected: "Clave 1:\nClave 2:\nClave 3:\nBienvenido a la fiesta" },
      { name: "Clave incorrecta", input: "Tiene\nOtra\nInvitado", expected: "Clave 1:\nClave 2:\nClave 3:\nTe equivocaste de fiesta" }
    ]
  },
  {
    id: "ex-t2-07",
    slug: "t2-07-fecha-en-palabras",
    title: "7. Fecha en palabras (día, mes y año)",
    level: "Tema 2 · Decisiones",
    description:
      'El usuario ingresa el día, luego el mes (1 al 12) y al final el año. El sistema lo muestra en palabras. Por ejemplo: día 1, mes 1, año 2019 → "1 de Enero de 2019".',
    starter_code: [
      "Algoritmo FechaEnPalabras",
      "  Definir dia, mes, anio Como Entero",
      "  Definir nombreMes Como Cadena",
      '  Escribir "Ingrese día:"',
      "  Leer dia",
      '  Escribir "Ingrese mes (1-12):"',
      "  Leer mes",
      '  Escribir "Ingrese año:"',
      "  Leer anio",
      "  // Usa Según mes Hacer para asignar nombreMes",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 207,
    test_cases: []
  },
  {
    id: "ex-t2-08",
    slug: "t2-08-dias-del-mes",
    title: "8. Días del mes (con aviso en febrero)",
    level: "Tema 2 · Decisiones",
    description:
      "Ingresa el número del mes (1 al 12) y determina cuántos días tiene el mes. Para el caso de febrero (mes 2), el programa indicará que no cuenta con la información necesaria para mostrar.",
    starter_code: [
      "Algoritmo DiasDelMes",
      "  Definir mes Como Entero",
      '  Escribir "Ingrese el número del mes (1-12):"',
      "  Leer mes",
      "  // Muestra 31, 30 o el mensaje especial para febrero",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 208,
    test_cases: []
  },

  // =========================================================================
  // TEMA 3 · REPETICIONES (Teórico 3 - Bucles)
  // =========================================================================
  {
    id: "ex-t3-01",
    slug: "t3-01-series-automaticas",
    title: "1. Series automáticas (1-10, 100-0, 10 veces)",
    level: "Tema 3 · Repeticiones",
    description:
      "Mostrar en forma automática: a) Los números del 1 al 10. b) Los números del 100 al 0 en orden decreciente. c) Imprimir 10 veces la serie del 1 al 10.",
    starter_code: [
      "Algoritmo SeriesAutomaticas",
      "  Definir i, j Como Entero",
      "  // a) Para i <- 1 Hasta 10",
      "  // b) Para i <- 100 Hasta 0 Con Paso -1",
      "  // c) 10 veces la serie del 1 al 10",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 301,
    test_cases: []
  },
  {
    id: "ex-t3-02",
    slug: "t3-02-balanza-pesos",
    title: "2. Balanza de dos pesos (+5g y -2g)",
    level: "Tema 3 · Repeticiones",
    description:
      "Introducir dos pesos en gramos. Al más pequeño aumentarlo de 5 en 5 gramos y al más grande disminuirlo de 2 en 2 gramos, hasta que el más pequeño supere al mayor (se inviertan los brazos de la balanza), mostrando cada paso.",
    starter_code: [
      "Algoritmo BalanzaPesos",
      "  Definir menorP, mayorP, aux Como Real",
      '  Escribir "Ingrese el primer peso (g):"',
      "  Leer menorP",
      '  Escribir "Ingrese el segundo peso (g):"',
      "  Leer mayorP",
      "  // Si menorP > mayorP intercámbialos y usa Mientras menorP <= mayorP",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 302,
    test_cases: []
  },
  {
    id: "ex-t3-03",
    slug: "t3-03-desde-6-hasta-n",
    title: "3. Imprimir desde 6 hasta N",
    level: "Tema 3 · Repeticiones",
    description:
      'El usuario ingresa un número e imprime desde 6 hasta el número ingresado. Si el número es menor que 6 debe mostrar el mensaje "No se puede imprimir".',
    starter_code: [
      "Algoritmo DesdeSeisHastaN",
      "  Definir n, i Como Entero",
      '  Escribir "Ingrese un número:"',
      "  Leer n",
      '  // Si n < 6 mostrar "No se puede imprimir", sino Para i <- 6 Hasta n',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 303,
    test_cases: []
  },
  {
    id: "ex-t3-04",
    slug: "t3-04-velocidades-infractor",
    title: "4. Velocidades hasta detectar infractor (> 45 km/h)",
    level: "Tema 3 · Repeticiones",
    description:
      "Permitir ingresar velocidades hasta que una supere el límite de Montevideo (45 km/h). Al detectarse un infractor, mostrar la notificación y dejar de pedir velocidades.",
    starter_code: [
      "Algoritmo DetectorInfractor",
      "  Definir velocidad Como Real",
      "  // Usa Repetir ... Hasta Que velocidad > 45",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 304,
    test_cases: []
  },
  {
    id: "ex-t3-05",
    slug: "t3-05-sueldos-mayor-menor",
    title: "5. Sueldo mayor y menor de 10 empleados",
    level: "Tema 3 · Repeticiones",
    description:
      "Leer los sueldos de los 10 empleados de una empresa y mostrar cuál es el mayor y cuál es el menor de los sueldos ingresados.",
    starter_code: [
      "Algoritmo SueldosMayorMenor",
      "  Definir i Como Entero",
      "  Definir sueldo, mayorS, menorS Como Real",
      "  // Lee 10 sueldos y actualiza mayorS y menorS",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 305,
    test_cases: []
  },
  {
    id: "ex-t3-06",
    slug: "t3-06-mayor-de-pares",
    title: "6. Mayor de los pares entre 10 números",
    level: "Tema 3 · Repeticiones",
    description:
      "Leer una serie de 10 números enteros y determinar cuál es el mayor de los números pares leídos.",
    starter_code: [
      "Algoritmo MayorDePares",
      "  Definir i, num, mayorPar Como Entero",
      "  Definir hayPar Como Logico",
      "  hayPar <- Falso",
      "  // Verifica num MOD 2 = 0 para actualizar mayorPar",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 306,
    test_cases: []
  },
  {
    id: "ex-t3-07",
    slug: "t3-07-adivinar-numero",
    title: "7. Adivinar un número entre 0 y 100",
    level: "Tema 3 · Repeticiones",
    description:
      "Juego para adivinar un número entre 0 y 100 (puedes usar Azar(101)). Da pistas indicando si el intento es menor o mayor al secreto. Termina cuando el jugador adivina o escribe un número negativo.",
    starter_code: [
      "Algoritmo AdivinarNumero",
      "  Definir secreto, intento Como Entero",
      "  secreto <- Azar(101)",
      "  // Pide intento hasta que intento = secreto o intento < 0",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 307,
    test_cases: []
  },

  // =========================================================================
  // TEMA 4 · ARRAY (Teórico 4)
  // =========================================================================
  {
    id: "ex-t4-01",
    slug: "t4-01-matriculas-multadas",
    title: "1. Array de 15 matrículas multadas",
    level: "Tema 4 · Array",
    description:
      "Dado un array de 15 matrículas multadas ordenadas por fecha creciente (posición 1 es la más vieja y 15 la más reciente): a) Devolver la tercera matrícula multada. b) Imprimir de forma creciente. c) Imprimir de forma decreciente. d) Indicar cuál fue la matrícula más multada.",
    starter_code: [
      "Algoritmo MatriculasMultadas",
      "  Dimension matriculas[15]",
      "  Definir i Como Entero",
      "  // Carga o inicializa las 15 matrículas y resuelve los puntos a, b, c y d",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 401,
    test_cases: []
  },
  {
    id: "ex-t4-02",
    slug: "t4-02-velocidades-rambla",
    title: "2. Array de 15 velocidades en la rambla",
    level: "Tema 4 · Array",
    description:
      "Para un array de 15 velocidades registradas en una esquina de la rambla: a) Cuántas superaron la permitida (45 km/h). b) Cuál fue la velocidad más alta y la más baja. c) Cuál fue el promedio entre todas las velocidades.",
    starter_code: [
      "Algoritmo VelocidadesRambla",
      "  Dimension velocidades[15]",
      "  Definir i, infractores Como Entero",
      "  Definir suma, maxV, minV Como Real",
      "  // Lee las 15 velocidades y calcula a, b y c",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 402,
    test_cases: []
  },
  {
    id: "ex-t4-03",
    slug: "t4-03-fecha-con-array",
    title: "3. Fecha en palabras usando array de meses",
    level: "Tema 4 · Array",
    description:
      'El usuario ingresa día, mes (1 al 12) y año. Usando un array con los nombres de los 12 meses, mostrar la fecha en palabras (ejemplo: "1 de Enero de 2019").',
    starter_code: [
      "Algoritmo FechaConArray",
      "  Dimension meses[12]",
      "  Definir dia, mes, anio Como Entero",
      '  meses[1] <- "Enero"',
      '  meses[2] <- "Febrero"',
      '  meses[3] <- "Marzo"',
      '  meses[4] <- "Abril"',
      '  meses[5] <- "Mayo"',
      '  meses[6] <- "Junio"',
      '  meses[7] <- "Julio"',
      '  meses[8] <- "Agosto"',
      '  meses[9] <- "Setiembre"',
      '  meses[10] <- "Octubre"',
      '  meses[11] <- "Noviembre"',
      '  meses[12] <- "Diciembre"',
      "  Leer dia, mes, anio",
      '  Escribir dia, " de ", meses[mes], " de ", anio',
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 403,
    test_cases: [
      { name: "1 de Enero de 2019", input: "1\n1\n2019", expected: "1 de Enero de 2019" }
    ]
  },
  {
    id: "ex-t4-04",
    slug: "t4-04-sueldos-tesoreria",
    title: "4. Estadísticas de 10 sueldos de tesorería",
    level: "Tema 4 · Array",
    description:
      "Con un array de 10 sueldos calcular: a) Sueldo más alto. b) Promedio. c) Posición del sueldo menor. d) Ordenar el array. e) Cuántos están debajo del promedio. f) Total a reembolsar. g) Cuántos están debajo del Sueldo Mínimo Nacional. h) Suma total de los salarios iguales al mayor.",
    starter_code: [
      "Algoritmo SueldosTesoreria",
      "  Dimension sueldos[10]",
      "  Definir i Como Entero",
      "  // Lee los 10 sueldos y calcula los puntos a-h",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 404,
    test_cases: []
  },
  {
    id: "ex-t4-05",
    slug: "t4-05-matriculas-ayer-hoy",
    title: "5. Matrículas multadas ayer y hoy",
    level: "Tema 4 · Array",
    description:
      "Se tienen dos arrays de matrículas multadas ayer y hoy (pueden tener distinto largo). Escribir un programa que lea ambos arrays y determine si alguna matrícula fue multada en los dos días.",
    starter_code: [
      "Algoritmo MatriculasAyerHoy",
      "  Definir nAyer, nHoy, i, j Como Entero",
      '  Escribir "Cantidad de multas ayer:"',
      "  Leer nAyer",
      '  Escribir "Cantidad de multas hoy:"',
      "  Leer nHoy",
      "  // Dimensiona ambos arrays, léelos y busca coincidencias",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 405,
    test_cases: []
  },
  {
    id: "ex-t4-06",
    slug: "t4-06-analisis-string-20",
    title: "6. Análisis de cadena de hasta 20 caracteres",
    level: "Tema 4 · Array",
    description:
      "Dada una cadena de texto de hasta 20 caracteres: a) ¿Cuántas vocales tiene? b) Contar los espacios en blanco. c) Indicar si contiene algún número.",
    starter_code: [
      "Algoritmo AnalisisCadena",
      "  Definir texto, ch Como Cadena",
      "  Definir i, vocales, espacios Como Entero",
      "  Definir tieneNumero Como Logico",
      '  Escribir "Ingrese un texto (máx 20 caracteres):"',
      "  Leer texto",
      "  // Recorre con Longitud(texto) y Subcadena(texto, i, i)",
      "FinAlgoritmo"
    ].join("\n"),
    profile_name: "Flexible",
    ignore_case: false,
    published: true,
    sort_order: 406,
    test_cases: []
  }
]);

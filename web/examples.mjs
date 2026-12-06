export const EXAMPLE_LEVELS = Object.freeze([
  {
    level: "Nivel 1 · Básico",
    items: [
      {
        id: "hola_mundo",
        label: "Hola mundo y lectura",
        code: `Algoritmo HolaMundo
  Definir nombre Como Cadena
  Escribir "¿Cómo te llamas?"
  Leer nombre
  Escribir "¡Hola,", nombre, "! Bienvenido a PseudoUY."
FinAlgoritmo`
      },
      {
        id: "variables",
        label: "Variables y operaciones",
        code: `Algoritmo Variables
  Definir precio, cantidad Como Real
  precio <- 12.5
  cantidad <- 4
  Escribir "Total:", precio * cantidad
FinAlgoritmo`
      },
      {
        id: "conversion_temperatura",
        label: "Conversión °C a °F",
        code: `Algoritmo ConversionTemperatura
  Definir celsius, fahrenheit Como Real
  Leer celsius
  fahrenheit <- celsius * 9 / 5 + 32
  Escribir celsius, "°C equivale a", fahrenheit, "°F"
FinAlgoritmo`
      }
    ]
  },
  {
    level: "Nivel 2 · Condicionales",
    items: [
      {
        id: "condicional",
        label: "Par o impar (Si / Sino)",
        code: `Algoritmo ClasificarNumero
  Definir numero Como Entero
  Leer numero
  Si numero MOD 2 = 0 Entonces
    Escribir numero, "es par"
  Sino
    Escribir numero, "es impar"
  FinSi
FinAlgoritmo`
      },
      {
        id: "calificacion",
        label: "Nota de aprobación (Si anidado)",
        code: `Algoritmo CalificacionEstudiante
  Definir nota Como Entero
  Leer nota
  Si nota >= 9 Entonces
    Escribir "Sobresaliente"
  Sino
    Si nota >= 6 Entonces
      Escribir "Aprobado"
    Sino
      Escribir "A examen"
    FinSi
  FinSi
FinAlgoritmo`
      },
      {
        id: "menu_segun",
        label: "Menú de opciones (Según)",
        code: `Algoritmo MenuOpciones
  Definir opcion Como Entero
  Leer opcion
  Segun opcion Hacer
    1:
      Escribir "Elegiste Sumar"
    2:
      Escribir "Elegiste Restar"
    3:
      Escribir "Elegiste Salir"
    De Otro Modo:
      Escribir "Opción no válida"
  FinSegun
FinAlgoritmo`
      }
    ]
  },
  {
    level: "Nivel 3 · Ciclos",
    items: [
      {
        id: "bucles",
        label: "Tabla de multiplicar (Para)",
        code: `Algoritmo TablaDeMultiplicar
  Definir numero, i Como Entero
  Leer numero
  Para i <- 1 Hasta 10 Hacer
    Escribir numero, "x", i, "=", numero * i
  FinPara
FinAlgoritmo`
      },
      {
        id: "validacion_repetir",
        label: "Validar positivo (Repetir)",
        code: `Algoritmo ValidarPositivo
  Definir n Como Entero
  Repetir
    Leer n
    Si n <= 0 Entonces
      Escribir "Ingresa un número positivo"
    FinSi
  Hasta Que n > 0
  Escribir "Valor aceptado:", n
FinAlgoritmo`
      },
      {
        id: "adivinar_mientras",
        label: "Acumulador hasta 0 (Mientras)",
        code: `Algoritmo SumaHastaCero
  Definir numero, suma Como Real
  suma <- 0
  Leer numero
  Mientras numero <> 0 Hacer
    suma <- suma + numero
    Leer numero
  FinMientras
  Escribir "Suma total:", suma
FinAlgoritmo`
      }
    ]
  },
  {
    level: "Nivel 4 · Arreglos, Matrices y Subprocesos",
    items: [
      {
        id: "arreglos",
        label: "Promedio de notas (Arreglo)",
        code: `Algoritmo PromedioDeNotas
  Definir i, suma Como Entero
  Dimension notas[5]
  suma <- 0
  Para i <- 1 Hasta 5 Hacer
    Leer notas[i]
    suma <- suma + notas[i]
  FinPara
  Escribir "Promedio:", suma / 5
FinAlgoritmo`
      },
      {
        id: "busqueda_arreglo",
        label: "Búsqueda lineal en arreglo",
        code: `Algoritmo BusquedaLineal
  Definir i, buscado Como Entero
  Definir encontrado Como Logico
  Dimension lista[5]
  lista[1] <- 14
  lista[2] <- 28
  lista[3] <- 7
  lista[4] <- 42
  lista[5] <- 19
  Leer buscado
  encontrado <- Falso
  Para i <- 1 Hasta 5 Hacer
    Si lista[i] = buscado Entonces
      encontrado <- Verdadero
      Escribir "Encontrado en posición:", i
    FinSi
  FinPara
  Si NO encontrado Entonces
    Escribir "No se encontró el valor"
  FinSi
FinAlgoritmo`
      },
      {
        id: "ordenamiento_burbuja",
        label: "Ordenamiento burbuja",
        code: `Algoritmo OrdenamientoBurbuja
  Definir i, j, aux Como Entero
  Dimension v[5]
  v[1] <- 34
  v[2] <- 12
  v[3] <- 45
  v[4] <- 9
  v[5] <- 23
  Para i <- 1 Hasta 4 Hacer
    Para j <- 1 Hasta 5 - i Hacer
      Si v[j] > v[j + 1] Entonces
        aux <- v[j]
        v[j] <- v[j + 1]
        v[j + 1] <- aux
      FinSi
    FinPara
  FinPara
  Para i <- 1 Hasta 5 Hacer
    Escribir v[i]
  FinPara
FinAlgoritmo`
      },
      {
        id: "matriz_suma",
        label: "Suma de matriz 2x2",
        code: `Algoritmo SumaMatriz
  Definir fila, col, total Como Entero
  Dimension mat[2, 2]
  mat[1, 1] <- 3
  mat[1, 2] <- 5
  mat[2, 1] <- 7
  mat[2, 2] <- 9
  total <- 0
  Para fila <- 1 Hasta 2 Hacer
    Para col <- 1 Hasta 2 Hacer
      total <- total + mat[fila, col]
    FinPara
  FinPara
  Escribir "Suma de la matriz:", total
FinAlgoritmo`
      },
      {
        id: "funciones_area",
        label: "Área con Función propia",
        code: `Funcion area <- AreaTriangulo(base, altura)
  area <- (base * altura) / 2
FinFuncion

Algoritmo CalcularArea
  Definir b, h, res Como Real
  Leer b
  Leer h
  res <- AreaTriangulo(b, h)
  Escribir "Área del triángulo:", res
FinAlgoritmo`
      }
    ]
  }
]);

export const EXAMPLES_BY_ID = Object.freeze(
  Object.fromEntries(
    EXAMPLE_LEVELS.flatMap((group) => group.items.map((item) => [item.id, item]))
  )
);

# PSeInt Web

Aplicación estática experimental para escribir y ejecutar pseudocódigo desde el navegador. No requiere instalar paquetes ni envía el código a un servidor.

## Probar localmente

Sirve la carpeta `web` con un servidor HTTP local y abre su `index.html` en un navegador moderno. En Windows, por ejemplo:

```powershell
py -m http.server 8000 --directory web
```

Luego visita `http://localhost:8000`. El uso de módulos JavaScript requiere HTTP (no abras el archivo directamente mediante `file://`). Para probar el intérprete con Node.js:

```sh
node --test web/interpreter.test.mjs
```

## Modo paso a paso

La consola flotante muestra la salida a medida que se ejecuta el algoritmo. Al llegar a `Leer`, la solicitud aparece en el formulario de entrada, no como una línea de salida de la consola. Esto funciona tanto en la ejecución normal como en el modo paso a paso.

Pulsa **Comenzar** para ejecutar el algoritmo normalmente. El botón 👣 inicia el recorrido automático paso a paso, con velocidades **Lenta**, **Media** o **Rápida**. Al pulsar **Pausar**, se habilita **Siguiente paso**; el botón cambia a **Continuar** y reanuda desde la instrucción actual, deshabilitando el avance manual mientras ejecuta. El editor resalta la línea actual y el panel muestra las variables.

El editor y la consola son ventanas flotantes independientes: puedes moverlas desde sus franjas de título, redimensionarlas desde la esquina inferior derecha y acoplarlas con el botón de su cabecera. La consola muestra la salida y solicita cada dato en el mismo panel al llegar a `Leer`, tanto en ejecución normal como paso a paso.

El editor aplica resaltado de sintaxis en colores para comandos, tipos, funciones, texto, números, operadores, valores lógicos y comentarios; los comandos y tipos se muestran en negrita.

Las pestañas laterales alternan entre **Comandos y Estructuras** y **Ejecución Paso a Paso**. Al comenzar una ejecución, el panel de paso a paso se abre automáticamente. La paleta de comandos inserta la plantilla elegida en el cursor actual; si hay texto seleccionado, se reemplaza y queda seleccionado el primer campo para editarlo. Algunas plantillas, como `Segun` y `Funcion`, se insertan aunque su ejecución todavía no esté implementada en este intérprete educativo.

## Publicar en GitHub Pages

El flujo `.github/workflows/pages.yml` publica automáticamente el contenido de `web` cuando se actualiza `main` o `master`. En GitHub, habilita Pages y selecciona **GitHub Actions** como origen de publicación.

## Alcance actual

Soporta variables, asignación `<-`, `Escribir`, `Leer`, arreglos de varias dimensiones con índices desde 1, `Si/Sino`, `Para`, `Mientras` y `Repetir/Hasta Que`, operadores aritméticos y lógicos, y algunas funciones numéricas y de texto. La ejecución tiene un límite de instrucciones y valida las dimensiones e índices de arreglos.

No implementa todos los perfiles ni todas las instrucciones, funciones, subprocesos o características del PSeInt de escritorio. Los arreglos se declaran con `Dimension`; al llegar a `Leer`, la consola solicita cada valor de entrada.

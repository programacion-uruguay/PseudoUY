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

La consola integrada muestra la salida a medida que se ejecuta el algoritmo y solicita cada dato en el mismo panel al llegar a `Leer`. Esto funciona tanto en la ejecución normal como en el modo paso a paso.

El modo paso a paso está activado de forma predeterminada. Usa el botón 👣 de la barra superior para activarlo o desactivarlo. Con el modo activado, pulsa **Comenzar** para recorrer el algoritmo automáticamente. Elige entre velocidad **Lenta**, **Media** o **Rápida**. **Pausar/Continuar** detiene o reanuda el recorrido y **Primer Paso** avanza manualmente una instrucción. El editor resalta la línea actual y el panel muestra las variables. El editor puede desacoplarse, moverse arrastrando la franja del título y redimensionarse desde la esquina inferior derecha; usa el botón de acoplar para devolverlo a su lugar.

Con el modo paso a paso desactivado, **Comenzar** ejecuta automáticamente y también actualiza la consola en cada salida e instrucción `Leer`.

## Publicar en GitHub Pages

El flujo `.github/workflows/pages.yml` publica automáticamente el contenido de `web` cuando se actualiza `main` o `master`. En GitHub, habilita Pages y selecciona **GitHub Actions** como origen de publicación.

## Alcance actual

Soporta variables, asignación `<-`, `Escribir`, `Leer`, arreglos de varias dimensiones con índices desde 1, `Si/Sino`, `Para`, `Mientras` y `Repetir/Hasta Que`, operadores aritméticos y lógicos, y algunas funciones numéricas y de texto. La ejecución tiene un límite de instrucciones y valida las dimensiones e índices de arreglos.

No implementa todos los perfiles ni todas las instrucciones, funciones, subprocesos o características del PSeInt de escritorio. Los arreglos se declaran con `Dimension`; al llegar a `Leer`, la consola solicita cada valor de entrada.

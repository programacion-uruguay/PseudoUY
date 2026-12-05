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

## Publicar en GitHub Pages

El flujo `.github/workflows/pages.yml` publica automáticamente el contenido de `web` cuando se actualiza `main` o `master`. En GitHub, habilita Pages y selecciona **GitHub Actions** como origen de publicación.

## Alcance actual

Soporta variables, asignación `<-`, `Escribir`, `Leer`, arreglos de varias dimensiones con índices desde 1, `Si/Sino`, `Para`, `Mientras` y `Repetir/Hasta Que`, operadores aritméticos y lógicos, y algunas funciones numéricas y de texto. La ejecución tiene un límite de instrucciones y valida las dimensiones e índices de arreglos.

No implementa todos los perfiles ni todas las instrucciones, funciones, subprocesos o características del PSeInt de escritorio. Los arreglos se declaran con `Dimension`; las entradas de `Leer` se proporcionan en el panel de datos, una por línea.

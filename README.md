# PSeInt Web

Aplicación web estática para escribir y ejecutar pseudocódigo en el navegador.

## Uso local

```powershell
py -m http.server 8000 --directory web
```

Abre `http://localhost:8000`.

## Publicación

El workflow `.github/workflows/pages.yml` publica automáticamente el contenido de `web` en GitHub Pages.

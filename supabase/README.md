# PseudoUY · Configuración de Nube con Supabase (Gratis)

Este esquema permite que PseudoUY funcione **sin login** para práctica libre y ejercicios públicos, y al mismo tiempo ofrezca **cuentas de estudiantes y docente** con sincronización en la nube:

- **Estudiantes**: biblioteca personal de trabajos, colección de ejercicios propuestos e historial automático de cada ejecución y entrega al autocorrector.
- **Docente (`role = 'teacher'`)**: panel para ver todas las entregas, intentos y trabajos de sus estudiantes, cargar el código de cualquier alumno directo en el editor, exportar reportes `.csv` y crear/editar ejercicios nuevos desde la web.

---

## Pasos de instalación (5 minutos)

1. **Crear el proyecto gratuito en Supabase**
   - Ingresa a [supabase.com](https://supabase.com), crea un proyecto nuevo y espera a que termine de aprovisionarse.

2. **Ejecutar el esquema SQL**
   - En el panel izquierdo de Supabase ve a **SQL Editor → New query**.
   - Copia y pega todo el contenido de [`schema.sql`](./schema.sql) y presiona **Run**.
   - Esto crea las tablas `profiles`, `works`, `exercises`, `attempts`, las políticas de seguridad **RLS** y los 8 ejercicios iniciales.

3. **Configurar acceso rápido para el aula (opcional recomendado)**
   - **Con correo y contraseña:** en Supabase ve a **Authentication → Providers → Email**. Si deseas que los estudiantes entren apenas se registran sin confirmar correo electrónico, desactiva **Confirm email** y guarda los cambios.
   - **Con Google (OAuth):**
     1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crea un **OAuth 2.0 Client ID** (tipo *Web application*) y agrega como **Authorized redirect URI**: `https://<tu-proyecto>.supabase.co/auth/v1/callback`.
     2. En Supabase ve a **Authentication → Providers → Google**, actívalo y pega el **Client ID** y **Client Secret**.
     3. En Supabase ve a **Authentication → URL Configuration → Redirect URLs** y agrega `https://programacion-uruguay.github.io/PseudoUY/web/` (y `http://localhost:8000/` si pruebas localmente).

4. **Convertir tu usuario en Docente**
   - Regístrate normalmente desde PseudoUY (botón **Ingresar** → **Continuar con Google** o **Crear cuenta**). Por seguridad, todas las cuentas nuevas nacen como `'student'`.
   - Luego, en Supabase **SQL Editor**, ejecuta una sola vez (reemplazando tu correo):
     ```sql
     update public.profiles
     set role = 'teacher'
     where email = 'tu_correo@ejemplo.edu.uy';
     ```
   - Cierra sesión y vuelve a entrar en PseudoUY: aparecerá **Aula → Panel Docente**.

5. **Conectar PseudoUY con tu proyecto Supabase**
   Tienes dos formas:
   - **Para toda tu institución (permanente en GitHub Pages):** edita [`../web/supabase-config.mjs`](../web/supabase-config.mjs) y completa `DEFAULT_SUPABASE_CONFIG.url` (Project URL) y `DEFAULT_SUPABASE_CONFIG.anonKey` (`anon` / publishable key de **Project Settings → API**).
   - **Directo desde el navegador:** abre **Aula → Configurar Nube (Supabase)...** en PseudoUY, pega tu **Project URL** y tu **Anon Key** (es seguro que sea pública porque RLS protege los datos por usuario) y pulsa **Probar y guardar conexión**.

# My Money

Aplicación web progresiva (**PWA**) personal, *mobile-first* y sincronizada en la nube para gestionar finanzas personales en pesos colombianos (**COP**), flujo de caja en cascada, gastos diarios, tarjetas de crédito con fechas de corte y seguimiento de deudas.

## Stack tecnológico

- **Frontend:** React 18 + Vite 6 + TypeScript + Tailwind CSS v4 + Lucide React + Recharts
- **PWA:** `vite-plugin-pwa` con `manifest.webmanifest`, íconos para Android / iOS / escritorio y actualización automática del Service Worker
- **Backend / Base de datos:** Supabase (PostgreSQL + Supabase Auth + Row Level Security en todas las tablas)
- **Formato:** Español (Colombia), moneda COP sin decimales con separador de miles por punto (ej. `$3.250.262`), fechas `dd/MM/yyyy`, zona horaria `America/Bogota`

---

## 1. Crear el proyecto en Supabase y ejecutar el esquema SQL

1. Entra a [supabase.com](https://supabase.com) e inicia sesión (o crea una cuenta gratuita).
2. Haz clic en **New project**, elige un nombre (ej. `my-money`), define una contraseña para la base de datos y selecciona una región cercana (ej. `us-east-1`).
3. Cuando el proyecto esté listo, abre **SQL Editor** en el menú lateral izquierdo y haz clic en **New query**.
4. Copia todo el contenido de [`supabase/schema.sql`](supabase/schema.sql), pégalo en el editor y pulsa **Run**.
   - El script es **idempotente**: crea las 5 tablas (`ingresos`, `movimientos`, `gastos_diarios`, `deudas_tarjetas`, `abonos_deudas`), sus índices y las políticas **Row Level Security (RLS)** para que cada usuario solo acceda a sus propios datos (`auth.uid() = user_id`).
5. Ve a **Project Settings → API** y guarda estos dos valores:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`)

---

## 2. Crear tu usuario personal y desactivar registros públicos

Para que la app sea 100% privada:

1. En el panel de Supabase, ve a **Authentication → Users**.
2. Haz clic en **Add user → Create new user**.
3. Ingresa tu correo y una contraseña segura, marca **Auto Confirm User** y haz clic en **Create user**.
4. Luego ve a **Authentication → Sign In / Providers → Email** (o **Authentication → Settings** según la versión del panel) y **desactiva** la opción **Allow new users to sign up** (*Enable Sign Ups*).
5. Guarda los cambios. A partir de ese momento nadie más podrá registrarse en tu instancia.

---

## 3. Configurar `.env` y ejecutar en local

1. Instala las dependencias:

   ```bash
   npm install
   ```

2. Crea el archivo `.env` a partir de la plantilla:

   ```bash
   cp .env.example .env
   ```

3. Edita `.env` con las credenciales de tu proyecto Supabase:

   ```env
   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-anon-key-publica
   ```

4. Inicia el servidor de desarrollo:

   ```bash
   npm run dev
   ```

5. Abre la URL local en tu navegador, inicia sesión con el usuario que creaste y haz clic en **"Cargar mi Plan Inicial Enero 2027"** (aparece automáticamente cuando tu base de datos está vacía) para precargar el ingreso inicial, los 13 compromisos y las 4 deudas/tarjetas.

### Comandos útiles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Levanta el entorno de desarrollo local |
| `npm run build` | Compila TypeScript y genera la build de producción + PWA en `dist/` |
| `npm run preview` | Previsualiza la build de producción localmente |
| `npm run typecheck` | Verifica tipos de TypeScript sin emitir archivos |

---

## 4. Desplegar gratis en Vercel

1. Sube el proyecto a un repositorio privado en GitHub (el archivo `.gitignore` ya protege tu `.env` local para que nunca se suba).
2. Entra a [vercel.com](https://vercel.com), haz clic en **Add New… → Project** e importa tu repositorio.
3. Vercel detectará automáticamente **Vite** (`npm run build`, directorio de salida `dist`).
4. En **Environment Variables**, añade:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Haz clic en **Deploy**. El archivo [`vercel.json`](vercel.json) ya incluye las reglas de reescritura SPA y el encabezado `Cache-Control` para que el Service Worker de la PWA siempre se actualice correctamente.

### Instalar como app en el celular (PWA)

- **Android (Chrome):** abre la URL de Vercel → menú `⋮` → **Instalar aplicación** / **Añadir a pantalla de inicio**.
- **iOS (Safari):** abre la URL de Vercel → botón **Compartir** → **Añadir a pantalla de inicio**.

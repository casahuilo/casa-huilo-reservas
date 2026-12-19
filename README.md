# Casa-Huilo Hostal · Panel de Reservas

Panel web **mobile-first** para gestionar las reservas de las 4 habitaciones de **Casa-Huilo Hostal** (`Habitacion-1` a `Habitacion-4`), conectado a una hoja de cálculo de Google Sheets mediante **Google Apps Script**.

---

## Funcionalidades principales

- **Header limpio**: logo oficial de Casa Huilo Hostal, hora de última actualización, botón **Recargar** con indicador de carga y botón destacado **+ Nueva Reserva**.
- **Vista de Grilla / Timeline (Desktop)**:
  - 4 filas fijas (`Habitacion-1` a `Habitacion-4`) y **14 días navegables** (`−14d`, `−7d`, `Hoy`, `+7d`, `+14d`).
  - Bloques coloreados según estado con leyenda y contador en vivo:
    - **Confirmada**: verde bosque (`emerald-800`)
    - **Pendiente**: ámbar (`amber-100` / `amber-400`)
    - **Bloqueada**: gris piedra (`stone-200`)
  - Muestra nombre del huésped, cantidad de noches y cantidad de personas.
- **Vista Móvil optimizada**:
  - Selector rápido de habitación (**Todas** / **Hab. 1** a **Hab. 4**) con contadores.
  - Lista de tarjetas blancas ordenadas cronológicamente por fecha de `check_in`.
- **Modal / Drawer de Crear y Editar Reserva**:
  - Selector de habitación, selector visual de estado, cantidad de personas (`−` / `+`), fechas de `check_in` y `check_out` con validación en vivo (`check_out > check_in`), alerta de solapamiento, teléfono y notas.
  - Botón **Eliminar** con confirmación inline en 2 pasos.
- **Confirmación rápida por WhatsApp**:
  - Al abrir una reserva existente (no bloqueada), muestra un acceso directo a `https://wa.me/...` con un mensaje de confirmación prellenado (huésped, habitación, fechas, noches y personas). Normaliza automáticamente celulares chilenos de 9 dígitos (`9XXXXXXXX` → `569XXXXXXXX`).
- **Feedback visual, PWA y modo respaldo**:
  - Notificaciones tipo **toast** y spinners al crear, editar, eliminar o recargar.
  - **PWA instalable** (`manifest.webmanifest`, Service Worker `/sw.js`, íconos PNG `192×192` y `512×512`, botón **Instalar** en el header en navegadores compatibles y caché offline de última lectura en `localStorage`).
  - Si `VITE_APPS_SCRIPT_URL` no está configurada, inicia automáticamente con **datos mock** para probar toda la interfaz de inmediato.

---

## Stack tecnológico

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`) — paleta cálida natural (`stone-50`, `emerald-800`, tarjetas blancas con bordes `stone-200`)
- **date-fns** (formateo y cálculo de fechas en español)
- **lucide-react** (iconografía)

---

## Configuración y ejecución local

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variable de entorno

Crea un archivo `.env.local` en la raíz del proyecto:

```env
VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/TU_DEPLOYMENT_ID/exec
```

> Si omites `.env.local` o dejas la variable vacía, el panel arranca automáticamente en **Modo Demo** con datos de ejemplo locales.

### 3. Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo de Vite |
| `npm run lint` | Ejecuta ESLint sobre el proyecto |
| `npm run build` | Verifica tipos (`tsc -b`) y genera el bundle de producción en `dist/` |
| `npm run preview` | Previsualiza localmente el build de producción |

---

## Contrato de API (Google Apps Script)

La comunicación se centraliza en `src/services/reservasApi.ts`:

### Lectura (`GET`)

Espera un JSON con las reservas agrupadas por habitación (también soporta arreglos planos):

```json
{
  "ok": true,
  "reservas": {
    "Habitacion-1": [
      {
        "id_reserva": "RES-001",
        "habitacion": "Habitacion-1",
        "nombre_cliente": "Camila Rojas",
        "telefono": "+56 9 8412 3301",
        "personas": 2,
        "check_in": "2026-12-18",
        "check_out": "2026-12-21",
        "estado": "Confirmada",
        "notas": "Llegada estimada 16:00 hrs."
      }
    ],
    "Habitacion-2": [],
    "Habitacion-3": [],
    "Habitacion-4": []
  }
}
```

### Escritura (`POST`)

Se envía con `Content-Type: text/plain;charset=utf-8` (para evitar preflight CORS `OPTIONS` en Apps Script) y cuerpo JSON con la propiedad `action`:

- **Crear** (`action: "create"`):
  `habitacion`, `nombre_cliente`, `telefono`, `personas` (`cantidad_personas`), `check_in`, `check_out`, `estado`, `notas`.
- **Editar** (`action: "update"`):
  `id_reserva` + todos los campos anteriores.
- **Eliminar** (`action: "delete"`):
  `id_reserva`.

---

## Estructura del proyecto

```text
casa-huilo-reservas/
├── public/
│   ├── icons/
│   │   ├── icon-192.png           # Ícono PWA 192×192
│   │   └── icon-512.png           # Ícono PWA 512×512
│   ├── logo-casa-huilo.jpg        # Logo oficial
│   ├── manifest.webmanifest       # Manifiesto PWA
│   └── sw.js                      # Service Worker (caché del shell)
├── src/
│   ├── components/
│   │   ├── Header.tsx             # Encabezado con logo, Instalar, Recargar y + Nueva Reserva
│   │   ├── TimelineGrid.tsx       # Grilla desktop de 4 habitaciones × 14 días
│   │   ├── MobileReservaList.tsx  # Vista móvil con filtro de habitación y tarjetas
│   │   ├── ReservaFormModal.tsx   # Modal/Drawer Crear, Editar, Eliminar y WhatsApp
│   │   └── ToastContainer.tsx     # Notificaciones toast de estado
│   ├── hooks/
│   │   └── usePwaInstall.ts       # Hook para evento beforeinstallprompt
│   ├── services/
│   │   └── reservasApi.ts         # Cliente GET/POST Apps Script y datos mock
│   ├── types/
│   │   └── reserva.ts             # Tipos de dominio y catálogo de habitaciones
│   ├── App.tsx                    # Estado principal, caché offline y vistas
│   ├── index.css                  # Configuración base de Tailwind CSS v4
│   └── main.tsx                   # Punto de entrada React y registro de SW
├── index.html
├── vite.config.ts
└── package.json
```

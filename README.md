# La Rosinelda: gestión del local y sitio promocional

**[Abrir la aplicación](https://rosinelda-vibethon-topaz.vercel.app)** | **[Ver el video](https://youtu.be/oZnaRM9-P6U)** | **[Uso de IA](#uso-de-herramientas-de-ia)** | **[Credenciales de demostración](#credenciales-de-demostración)**

[![Portada de La Rosinelda: una copa de helado con fruta y el texto "El placer de saborear"](docs/portada-aplicacion.webp)](https://rosinelda-vibethon-topaz.vercel.app)

Aplicación web para La Rosinelda, heladería, frutería y cafetería de Ibarra, desde 1988. Hecha para el VibeThon 2026 de IEEE Computer Society UTN SBC (reto Rosinelda, individual, 72 horas).

Dos funciones en una sola aplicación responsive:
- **Gestión:** vender, cobrar (pago simulado), facturar y controlar el inventario, con acceso por rol (administrador y cajero).
- **Promoción:** un sitio público con la carta, las promociones y los datos de contacto, que se actualiza desde el panel.

**Producción:** https://rosinelda-vibethon-topaz.vercel.app (Vercel despliega desde `main`).

## Video

Pitch y demostración de la aplicación en producción (3:44).

[![Ver el video de La Rosinelda en YouTube](docs/portada-video.webp)](https://youtu.be/oZnaRM9-P6U)

## Qué hace

| Módulo | Dónde |
|---|---|
| Catálogo | `/admin/catalogo` |
| Punto de venta, con descuentos y armado de helado | `/caja` |
| Pago simulado: efectivo, tarjeta de prueba y transferencia | `/caja`, al cobrar |
| Facturas: consultar, imprimir y anular | `/facturas` |
| Inventario, recetas e historial | `/admin/inventario` |
| Panel: ventas por hora y sabor, y reposición | `/admin` |
| Cocina: pedidos en preparación, listos y entregados | `/cocina` |
| Ticket público con código QR | `/ticket/[token]` |
| Programa de puntos: con 10 puntos, un helado gratis | `/caja`, al cobrar |
| Helado del día | `/` y `/caja` |
| Acceso por rol (administrador y cajero) | `/ingresar` |
| Sitio público y su panel | `/` y `/admin/sitio` |

**Vibe Pack:** el logo SVG con los 7 colores de la guía, y la micro-animación "bola que cae a la copa", que se ve al armar un helado en la portada y en la caja, y al agregar un producto al pedido.

## Recorrido de prueba

1. Entra en `/ingresar` con la cuenta de cajero.
2. En la caja toca "Cono de mora" y elige "Cliente de demostración 1". Prueba primero una tarjeta rechazada y luego una aprobada. Después registra ventas separadas en efectivo y transferencia, con una referencia para esta última. Elige el cliente de demostración en cada venta aprobada para que acumule puntos.
3. Abre las facturas aprobadas: imprime o escanea sus QR.
4. Entra en Cocina: los pedidos aparecen en segundos. Márcalos "Listo" y "Entregado".
5. Con la cuenta de administración, revisa el panel y el inventario (el stock bajó). Anula una de las facturas aprobadas y comprueba que vuelven el stock y los puntos asociados.

## Regla central

Todo funciona contra la base de datos. Cada venta, pago, factura y movimiento de stock se guarda en Turso. Una venta se guarda completa o no se guarda: sin pago no hay factura, y sin factura no se descuenta stock. Detalle en [docs/datos.md](docs/datos.md).

## Arquitectura

![Arquitectura](docs/arquitectura.png)

Un solo proyecto desplegado en Vercel: pantallas y rutas del servidor en Next.js, base de datos en Turso (libSQL) e imágenes en Vercel Blob. Los tokens viven como variables de entorno en Vercel, nunca en el repositorio. Fuente editable: [docs/arquitectura.json](docs/arquitectura.json).

## Stack

| Parte | Tecnología | Versión |
|---|---|---|
| Entorno | Node.js y pnpm | 22.23.1 (rama 22), 12.3.4 |
| Framework | Next.js (App Router), @next/env, React y React DOM | 16.5.1, 16.5.1, 19.3.1, 19.3.1 |
| Tipos | TypeScript, @types/node, @types/react y @types/react-dom | 5.9.3, 22.20.5, 19.3.0, 19.3.0 |
| Estilos | Tailwind CSS, @tailwindcss/postcss y PostCSS | 4.3.5, 4.3.5, 8.5.23 |
| Base de datos | Turso con @libsql/client, Drizzle ORM y Drizzle Kit | 0.18.0, 0.45.4, 0.31.11 |
| Validación, pruebas y formato | Zod, Vitest y Biome | 4.6.7, 5.1.2, 2.6.10 |
| Scripts | tsx | 4.23.15 |
| Imágenes e iconos | Vercel Blob (@vercel/blob) y Lucide (lucide-react) | 2.9.0, 1.90.0 |
| Código QR | qrcode-generator | 2.0.4 |
| Tipografía | Young Serif y Source Sans 3 (licencia OFL) | alojadas en el proyecto |

Las versiones de los paquetes provienen del [registro de npm](https://registry.npmjs.org/) y de su caché local. Node.js y pnpm corresponden a las versiones de la máquina.

## Mapa de la base de datos

16 tablas, diseñadas y auditadas antes de programar ([docs/datos.md](docs/datos.md)):

```mermaid
erDiagram
  users ||--o{ sessions : abre
  categories ||--o{ products : agrupa
  products ||--o{ recipe_items : lleva
  products ||--o{ order_item_options : opcion
  supplies ||--o{ recipe_items : consume
  supplies ||--o{ stock_movements : registra
  users ||--o{ orders : atiende
  users ||--o{ stock_movements : registra
  users ||--o{ payments : procesa
  users |o--o{ invoices : anula
  customers |o--o{ orders : compra
  orders ||--|{ order_items : contiene
  products ||--o{ order_items : se_vende
  order_items ||--o{ order_item_options : lleva
  orders ||--o{ payments : intenta
  orders ||--o| invoices : genera
  payments ||--o| invoices : respalda
  orders |o--o{ stock_movements : descuenta
  products |o--o| settings : premio
  invoice_counter {
    int last_number
  }
  promotions {
    text title
    bool active
  }
```

| Dominio | Tablas |
|---|---|
| Acceso | `users`, `sessions` |
| Catálogo | `categories`, `products`, `promotions`, `settings` |
| Inventario | `supplies`, `recipe_items`, `stock_movements` |
| Venta | `customers`, `orders`, `order_items`, `order_item_options`, `payments` |
| Facturación | `invoices`, `invoice_counter` |

Decisiones clave: el precio de catálogo incluye IVA (15 %, configurable); el dinero se guarda en centavos; el cierre de venta es una transacción de escritura con clave de reintento, folio secuencial y descuento de stock condicional; anular una factura devuelve exactamente lo que salió.

## Uso de herramientas de IA

El desarrollo se hizo con asistencia de IA, como permiten las bases. La persona define las decisiones y responde por el resultado; las herramientas se reparten el trabajo:

| Herramienta | Modelos | Para qué se usó |
|---|---|---|
| Claude Code (Anthropic) | Claude Opus 5.5, Sonnet 5.5 y Haiku 5.5 | Planificación, arquitectura, integración, correcciones puntuales y verificación en navegador |
| Codex (OpenAI) | GPT-6.2 Sol, y GPT-6 Luna para lectura | Esquema y lógica de datos, transacciones, pruebas, rediseño, cocina, extras y revisión cruzada |
| Antigravity (Google) | Gemini 4 Neon, en esfuerzo medio y alto | Propuesta de diseño, prototipos, implementación y revisión independiente del código |
| GitHub Copilot | Selección automática (usó GPT-6 Luna) y Claude Sonnet 5.5 | Tareas pequeñas y revisiones puntuales |
| ElevenLabs | Eleven Multilingual v2 | Voces del video. No forma parte de la aplicación |

Cómo se trabajó con ellas: cada tarea tiene un issue con su "Terminado cuando"; un agente implementa en una rama aparte, otro revisa de forma independiente, y nada se da por listo sin medirlo (pruebas, tamaños de pantalla de 375 a 1280 px, detector de diseño). La investigación de la heladería, el estudio de usuarios y las decisiones están en [docs/](docs/).

## Cómo probar

Con Node.js 22 y pnpm 12.3.4, ejecuta:

```sh
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

Sin configurar Turso, la base local es `file:./local.db`; el seed crea las cuentas con las contraseñas locales que se indican abajo. Abre [la página principal](http://localhost:3000/) y [la ruta de salud](http://localhost:3000/api/salud). En desarrollo, la ruta usa `local.db` si no configuras Turso y devuelve `{"ok":true}` si la consulta funciona. Para usar Turso, copia `.env.example` a `.env.local` y completa las variables de la base de datos.

Los comandos de migración son `pnpm db:generate` y `pnpm db:migrate`.

## Credenciales de demostración

| Rol | Usuario | Contraseña |
|---|---|---|
| Administrador | `admin` | `FmbOpY2dtlsgnOWh5ZJD` |
| Cajero | `cajero` | `FmbOpY2dtlsgnOWh5ZJD` |

Estas credenciales aplican en https://rosinelda-vibethon-topaz.vercel.app/ingresar.

En una base migrada, ejecuta `pnpm db:seed` para cargar el catálogo de demostración con precios en centavos e IVA incluido, inventario, recetas, clientes ficticios, promociones y configuración. Puedes repetir la carga para añadir lo que falte y actualizar las URL de imagen de los productos existentes sin duplicar filas ni tocar el stock.

Las cuentas ficticias son `admin` y `cajero`. Define `SEED_ADMIN_PASSWORD` y `SEED_CASHIER_PASSWORD` en el entorno del comando. El seed toma la conexión de `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` del mismo entorno. En una base remota, cada contraseña es obligatoria solo cuando falta crear esa cuenta; si ambas cuentas ya existen, la carga corre sin ellas.

Solo en una base local de archivo, la contraseña predeterminada combina el usuario, un guion y el nombre del archivo de base de datos. Para `file:./local.db`, los valores de demostración son `admin-local.db` y `cajero-local.db`. Las contraseñas se aplican al crear las cuentas.

Para subir las fotos reales optimizadas (archivos `<slug>.webp`) a Vercel Blob, define `BLOB_READ_WRITE_TOKEN` en `.env.local` o en el entorno y ejecuta `pnpm images:upload <carpeta>`. El script publica cada imagen en `productos/<slug>.webp` y guarda el mapa en [product-images.json](src/server/db/product-images.json). Luego ejecuta `pnpm db:seed`. El seed usa `/demo/marcador.svg` como imagen de reserva; [meta.ts](src/server/catalog/meta.ts) la sustituye por una foto predeterminada de `/productos/` para algunos productos, y prioriza las fotos subidas.

## Documentación

- [Plan y decisiones](docs/PLAN.md) y [lista de issues](docs/ISSUES.md)
- [Esquema de datos y pruebas de la venta](docs/datos.md)
- [Sistema de diseño](docs/DESIGN.md) y [diseño y producto](docs/diseno.md)
- [Entrevista en el local](docs/ENTREVISTA.md)
- [Investigación de La Rosinelda](docs/investigacion.md), [estudio de UX](docs/estudio-ux.md) y [referencias verificadas](docs/referencias-ux.md)
- [Reglas del repositorio](AGENTS.md)

## Datos y simulaciones

Pagos, facturas, clientes y precios son de demostración: sin pasarela real, sin conexión con el SRI y sin datos reales de personas ni tarjetas. Los precios de la carta son de demostración, sin confirmar con el local.

## Licencias de terceros

Young Serif y Source Sans 3 (SIL OFL 1.1), Lucide (ISC), qrcode-generator (MIT). La foto del agua embotellada es de [Unsplash](https://unsplash.com/photos/blue-lid-clear-plastic-bottle-Z2NCX2qIIjg), de uso libre; las demás, los videos y los recortes de `public/sitio` salen del material del local. Las voces del video se generaron con ElevenLabs. Myriad Pro, la fuente oficial de la marca, es comercial y no se incluye. El logo, las fotos y los textos de marca pertenecen a La Rosinelda.

Para las licencias de las demás dependencias, consulta [package.json](package.json).

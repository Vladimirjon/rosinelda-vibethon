# La Rosinelda: gestión del local y sitio promocional

Aplicación web para La Rosinelda, heladería, frutería y cafetería de Ibarra, desde 1988. Hecha para el VibeThon 2026 de IEEE Computer Society UTN SBC (reto Rosinelda, individual, 72 horas).

Dos funciones en una sola aplicación responsive:
- **Gestión:** vender, cobrar (pago simulado), facturar y controlar el inventario, con acceso por rol (administrador y cajero).
- **Promoción:** un sitio público con la carta, las promociones y los datos de contacto, que se actualiza desde el panel.

**Estado:** en desarrollo. Este README se completa con cada issue; lo pendiente está marcado.

## Regla central

Todo funciona contra la base de datos. Cada venta, pago, factura y movimiento de stock se guarda en Turso. Una venta se guarda completa o no se guarda: sin pago no hay factura, y sin factura no se descuenta stock. Detalle en [docs/datos.md](docs/datos.md).

## Arquitectura

![Arquitectura](docs/arquitectura.png)

Un solo proyecto desplegado en Vercel: pantallas y rutas del servidor en Next.js, base de datos en Turso (libSQL) e imágenes en Vercel Blob. Los tokens viven como variables de entorno en Vercel, nunca en el repositorio. Fuente editable: [docs/arquitectura.json](docs/arquitectura.json).

## Stack

| Parte | Tecnología | Versión |
|---|---|---|
| Framework | Next.js (App Router) con TypeScript | se fija en el issue I-00 |
| Estilos | Tailwind CSS y shadcn/ui | se fija en el issue I-00 |
| Base de datos | Turso (libSQL) con Drizzle ORM | se fija en el issue I-00 |
| Imágenes | Vercel Blob | servicio gestionado |
| Validación y pruebas | zod y Vitest | se fija en el issue I-00 |
| Gestor de paquetes | pnpm | se fija en el issue I-00 |
| Tipografía | Young Serif y Source Sans 3 (licencia OFL) | alojadas en el proyecto |
| Íconos | Lucide (licencia ISC) | alojados en el proyecto |

## Mapa de la base de datos

16 tablas, diseñadas y auditadas antes de programar ([docs/datos.md](docs/datos.md)):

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

- **Claude (Anthropic):** planificación, arquitectura, revisión de cada entrega contra su criterio de terminado, y verificación en navegador.
- **Codex (OpenAI):** esquema y lógica de datos, transacciones, pruebas y revisión independiente del código.
- **Antigravity (Google):** diseño de interfaz, prototipos y exploración.
- **Copilot (GitHub):** tareas pequeñas de interfaz.

Cómo se trabajó con ellas: cada tarea tiene un issue con su "Terminado cuando"; un agente implementa en una rama aparte, otro revisa de forma independiente, y nada se da por listo sin medirlo (pruebas, tamaños de pantalla de 375 a 1280 px, detector de diseño). La investigación de la heladería, el estudio de usuarios y las decisiones están en [docs/](docs/).

## Cómo probar

Pendiente hasta terminar los issues I-00 a I-03. Aquí irán los comandos de instalación, el seed y las pruebas, y la URL de producción.

## Credenciales de demostración

Pendiente hasta terminar el seed (issue I-03). Aquí se publicarán un usuario administrador y uno cajero, ambos ficticios, para el jurado.

## Documentación

- [Plan y decisiones](docs/PLAN.md) y [lista de issues](docs/ISSUES.md)
- [Esquema de datos y pruebas de la venta](docs/datos.md)
- [Sistema de diseño](docs/DESIGN.md) y [diseño y producto](docs/diseno.md)
- [Investigación de La Rosinelda](docs/investigacion.md), [estudio de UX](docs/estudio-ux.md) y [referencias verificadas](docs/referencias-ux.md)
- [Reglas del repositorio](AGENTS.md)

## Datos y simulaciones

Pagos, facturas, clientes y precios son de demostración: sin pasarela real, sin conexión con el SRI y sin datos reales de personas ni tarjetas. Los precios del prototipo son de referencia de mercado, no de Rosinelda.

## Licencias de terceros

Young Serif y Source Sans 3 (SIL OFL 1.1), Lucide (ISC), Three.js (MIT). Myriad Pro, la fuente oficial de la marca, es comercial y no se incluye. El logo, las fotos y los textos de marca pertenecen a La Rosinelda.

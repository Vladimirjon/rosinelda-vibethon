# Issues propuestos (pendientes de tu aprobación)

> **Lista inicial, escrita antes de programar.** El estado real de cada tarea está en los [issues de GitHub](https://github.com/Vladimirjon/rosinelda-vibethon/issues?q=is%3Aissue).

Aún no existen en GitHub. Se crean al iniciar las 72 horas. Las horas son estimaciones.

Quién: **Cx** Codex, **Ag** Antigravity, **Cp** Copilot, **Cl** Claude (revisa e integra), **Tú**.

## Día 1 (horas 0 a 24)

| ID | Issue | Terminado cuando | Depende de | h | Quién |
|---|---|---|---|---|---|
| I-00 | Arranque y despliegue: Next.js, Tailwind con los 7 colores, Young Serif y Source Sans 3 (no Myriad Pro), precio con IVA incluido en `settings`, Turso, Vercel | La URL de producción muestra un dato leído de Turso y la página usa los 7 colores, Young Serif y Source Sans 3 | – | 2 | Tú + Cl |
| I-01 | Esquema y migración (según `datos.md`) | La migración corre en local y en Turso; restricciones y claves foráneas verificadas | I-00 | 2 | Cx |
| I-02 | Núcleo: dinero, sesión, inicio de sesión y roles | Pruebas de dinero en verde; un cajero no puede ejecutar acciones de administrador | I-01 | 3 | Cx |
| I-03 | Datos de demostración e imágenes optimizadas en Blob | El script carga todo en una base vacía, se puede repetir y las imágenes cargan | I-01 | 3 | Ag |
| I-04 | Estructura de las 4 áreas (sitio, caja, administración, cocina) | Las 4 áreas se ven con la marca y menú según el rol | I-00 | 2 | Cp |
| I-05 | M1 Catálogo | Crear, editar y desactivar; un precio nuevo aparece en caja | I-02, I-03 | 4 | Cx |
| I-06 | M2 Punto de venta | Totales correctos al centavo; el servidor ignora precios enviados por el navegador | I-05 | 5 | Ag |
| I-07 | Cierre de venta "todo o nada" (pago, factura, stock) | Pasan las pruebas de `datos.md`: aprobado, rechazado, sin stock, doble envío, fallo a mitad | I-02 | 5 | Cx, revisa Cl y Ag |

## Día 2 (horas 24 a 48)

| ID | Issue | Terminado cuando | Depende de | h | Quién |
|---|---|---|---|---|---|
| I-08 | M3 Pantalla de pago | En producción, un rechazo seguido de una aprobación cierra la venta | I-06, I-07 | 3 | Cp |
| I-09 | M4 Facturas: lista, detalle, impresión, anulación | Anular devuelve el stock; el número no se reutiliza | I-07 | 4 | Cx |
| I-10 | M5 Inventario: insumos, ingresos, historial, alertas, recetas | Un ingreso suma stock y queda registrado; el stock bajo se marca | I-02 | 5 | Ag |
| I-11 | M6 Panel | Las cifras coinciden con las facturas vigentes | I-07 | 3 | Cx |
| I-12 | M8 Sitio público con SEO local (título y descripción, datos estructurados de heladería, Open Graph, sitemap, textos alternativos) | Lo que cambias en el panel cambia en el sitio; Lighthouse de SEO y accesibilidad medido y anotado en el README | I-05 | 4 | Ag |
| I-13 | Vibe Pack: logo SVG, los 7 colores de la guía y la micro-animación "bola que cae a la copa" (decidida, ver `diseno.md`) | La animación se ve en el sitio y en la caja y respeta "movimiento reducido" | I-04 | 3 | Ag |
| I-14 | **Puerta de admisión** | Los 8 módulos funcionan en producción y el mapa de la base está en el README | I-05 a I-13 | 2 | Tú + Cl |

## Día 3 (horas 48 a 60): extras, solo con I-14 en verde

En orden de ejecución. Si falta tiempo, se cae desde el último.

| ID | Extra | Terminado cuando | h | Quién |
|---|---|---|---|---|
| E-1 | Esqueletos de carga y errores claros | Sin red aparece un mensaje claro | 2 | Cp |
| E-2 | Caja táctil para tablet | Una venta completa en tamaño tablet | 2 | Cp |
| E-3 | Ticket con QR | El QR abre el ticket en tu propia app | 2 | Cp |
| E-4 | Gráficos por hora y sabor | Coinciden con el panel | 2 | Ag |
| E-5 | Helado del día | Sale el sabor más vendido de los últimos 7 días | 1 | Cp |
| E-6 | Sugerencia de reposición | Indica cuánto falta para llegar al mínimo | 1 | Cx |
| E-7 | Pantalla de cocina | Una venta aparece en menos de 10 segundos | 3 | Cx |
| E-8 | Constructor de helado | El precio en vivo coincide con el cobrado y descuenta insumos | 4 | Ag |
| E-9 | Programa de puntos | Con 10 puntos sale un helado gratis; anular los devuelve | 3 | Cx |

## Cierre (horas 56 a 72)

| ID | Issue | Terminado cuando | h | Quién |
|---|---|---|---|---|
| C-1 | Pruebas consolidadas | Toda la suite en verde, también contra Turso | 2 | Cx |
| C-2 | README: stack, uso de IA, mapa de la base, pruebas, credenciales de demostración | Alguien nuevo puede probar la app solo con el README | 2 | Cl + Tú |
| C-3a | Guion del pitch, redactado por agentes con el producto ya terminado (domingo hacia el mediodía) | Cubre los 5 bloques de las bases con tiempos y demo ensayada | 2 | Cl + Ag, apruebas tú |
| C-3 | Video de 2 a 4 minutos sobre producción | Dura entre 2:00 y 4:00 y no se podrá reemplazar | 4 | Tú |
| C-4 | Entrega: congelar en la hora 60, recargar datos, probar en incógnito, enviar | Enviado con al menos 3 horas de margen | 2 | Tú |

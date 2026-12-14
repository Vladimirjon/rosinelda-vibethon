# Guion del video de entrega (issue #27)

> **Guion inicial.** El video final cambió durante la producción: [ver en YouTube](https://youtu.be/oZnaRM9-P6U).

- **URL de grabación:** https://rosinelda-vibethon-topaz.vercel.app (siempre en producción, nunca en local).
- **Duración objetivo:** 3:40 (las bases exigen entre 2:00 y 4:00; fuera de ese rango hay descalificación; quedan 20 segundos de margen antes de 4:00).
- **Ritmo de voz:** máximo 2,3 palabras por segundo por bloque, en español de Ecuador, con frases cortas y tono natural.
- **Seguridad en pantalla:** las contraseñas nunca se muestran en el video; la sesión de administración se abre antes de grabar.

## Tramo 1: La Rosinelda y el problema (0:00 a 0:20)

| Tiempo | Qué se hace en pantalla (clic a clic, con rutas y nombres de botones reales) | Qué se dice |
| --- | --- | --- |
| 0:00 a 0:10 | Abrir `https://rosinelda-vibethon-topaz.vercel.app` en computador (1280 px). Dejar visible la portada con el logo, el título `El placer de saborear` y las fotos reales. | Esta es la aplicación web para La Rosinelda, heladería, frutería y cafetería de Ibarra desde 1988, hecha para el VibeThon 2026. |
| 0:10 a 0:20 | Bajar despacio por `La carta` y abrir `Favoritos` (mora y guanábana en barquillo). | No tienen sitio propio, suben promos a Facebook y necesitan cobrar rápido en efectivo o transferencia sin perder pedidos. |

## Tramo 2: Frontend, app y sitio en celular y computador (0:20 a 1:00)

| Tiempo | Qué se hace en pantalla (clic a clic, con rutas y nombres de botones reales) | Qué se dice |
| --- | --- | --- |
| 0:20 a 0:34 | En `/` (computador), señalar la barra superior (`Carta`, `Arma tu helado`, `Promos`, `Visítanos`). Hacer clic en `Arma tu helado`, agregar dos sabores y un topping, y bajar hasta `Visítanos` para mostrar dirección, horario, teléfono y el botón `Cómo llegar`. | Una sola app reúne el sitio público y la gestión del local. Aquí están la carta, las promociones editables y cómo llegar, sin APIs externas. |
| 0:34 a 0:47 | Activar vista móvil de 375 px en DevTools (o mostrar la ventana a 375 px). Deslizar la carta de lado y tocar `Arma tu helado` en la barra de abajo: el helado queda a la vista mientras se eligen los sabores. | En celular la carta se desliza con el pulgar, la navegación queda abajo y todos los botones miden al menos 48 píxeles, pensado para que las familias recorran los sabores desde el teléfono. |
| 0:47 a 1:00 | Volver a 1280 px y cambiar a la pestaña ya iniciada en `/caja` (cuenta `admin`, sin pasar por `/ingresar` ni mostrar contraseñas). Señalar el menú `Caja`, `Facturas`, `Cocina` y `Administración`. | Para el equipo del local hay acceso por rol: cajero y administrador. Desde aquí se entra a caja, facturas, cocina y administración, todo con el mismo sistema visual. |

## Tramo 3: Backend y mapa de la base (1:00 a 1:40)

| Tiempo | Qué se hace en pantalla (clic a clic, con rutas y nombres de botones reales) | Qué se dice |
| --- | --- | --- |
| 1:00 a 1:13 | Cambiar a la pestaña del repositorio en GitHub mostrando `README.md` en la sección `Arquitectura` (`docs/arquitectura.png`). Señalar Vercel, Next.js, Turso y Vercel Blob. | Todo corre en Vercel con Next.js App Router, Turso en libSQL con Drizzle ORM y fotos en Vercel Blob. Los tokens viven solo en variables de entorno. |
| 1:13 a 1:27 | Bajar en `README.md` a `Mapa de la base de datos` (diagrama `erDiagram` y tabla de 5 dominios). Señalar acceso, catálogo, inventario, venta y facturación. | La base tiene 16 tablas en cinco dominios: acceso, catálogo, inventario con recetas y movimientos, ventas con opciones de helado y pagos, y facturación con contador de folios. |
| 1:27 a 1:40 | Mantener visible el diagrama y resaltar `orders`, `payments`, `invoices` y `stock_movements`. | Todo va a Turso, el dinero en centavos y el precio incluye el 15 % de IVA. Cada venta corre en una transacción: cierra completa o no se guarda. |

## Tramo 4: Venta completa, micro-animación, marca y panel (1:40 a 3:20)

| Tiempo | Qué se hace en pantalla (clic a clic, con rutas y nombres de botones reales) | Qué se dice |
| --- | --- | --- |
| 1:40 a 1:55 | Volver a `/caja` en producción. Señalar el logo SVG en la cabecera, el fondo blanco, textos en marrón, botones amarillos y el área de cobro. En `Lo más pedido`, hacer clic en `Cono de mora` (abre el diálogo `Arma tu helado`). | Ahora vamos a una venta completa. Usamos el logo oficial y los siete colores de marca: blanco, dos marrones, beige, amarillo para acciones, celeste en portada y rojo solo para cobrar o anular. |
| 1:55 a 2:10 | En el diálogo `Arma tu helado`, tocar `Copa sencilla` y luego el botón `+` junto a `Guanábana` (para ver caer la bola en la copa). Hacer clic en el botón amarillo `Agregar ($...)`. En `Pedido actual`, señalar la bola cayendo de nuevo y el salto del total. | Al elegir copa y sumar guanábana cae la bola a la copa. Al agregar al pedido vuelve a caer la bola y el total salta con IVA incluido. |
| 2:10 a 2:35 | Hacer clic en el botón rojo `Cobrar $...`. En `Cobrar venta`, tocar `Tarjeta`, elegir `Tarjeta que rechaza` y pulsar `Cobrar $...`. Mostrar el aviso `Pago rechazado`. Luego pulsar `Cobrar en efectivo`, tocar el billete rápido `$5` (se ve el `Vuelto` en celeste) y pulsar `Cobrar $...`. | En cobro probamos los medios simulados, sin datos reales. Si la tarjeta rechaza, queda el registro y no se pierde el pedido. Cambiamos a efectivo, tocamos el billete de cinco dólares, sale el vuelto y cerramos la venta. |
| 2:35 a 2:55 | En `Venta aprobada`, señalar el folio, el total cobrado y el vuelto. Hacer clic en `Ver e imprimir la factura` (abre `/facturas/<folio>`). Señalar el logo, el detalle del helado, Subtotal sin IVA, IVA 15 %, Total, el código QR y los botones `Imprimir` y `Anular esta factura`. | La venta emite su folio correlativo. Al abrir la factura vemos el comprobante con logo, desglose, impuestos, QR de verificación y aviso de demostración. Desde aquí se imprime o, como administrador, se anula devolviendo el stock exacto. |
| 2:55 a 3:10 | En el menú de navegación hacer clic en `Administración` y luego en la pestaña `Inventario` (`/admin/inventario`). Escribir `Helado de mora` en `Buscar insumo por nombre` y hacer clic en `Detalle`. Señalar `Existencia` y el último movimiento en `Historial de movimientos`. | Pasamos a inventario y abrimos el detalle de helado de mora. En el historial aparece la salida automática de 80 gramos vinculada a esa venta, descontada dentro de la misma transacción. |
| 3:10 a 3:20 | Hacer clic en la pestaña `Panel` (`/admin`, periodo `Hoy`). Señalar `Total vendido`, número de facturas, `Por forma de pago`, `Ventas por hora`, `Unidades por sabor` y `Reponer`. | En el panel de hoy ya subieron el total vendido, efectivo, ventas por hora, sabores y alertas de reposición. |

## Tramo 5: Uso de IA durante el desarrollo (3:20 a 3:40, margen hasta 4:00)

| Tiempo | Qué se hace en pantalla (clic a clic, con rutas y nombres de botones reales) | Qué se dice |
| --- | --- | --- |
| 3:20 a 3:40 | Cambiar a la pestaña de `README.md` en la sección `Uso de herramientas de IA` y mostrar brevemente la carpeta `docs/` en el repositorio. Cerrar volviendo a `/` en producción. | La IA se usó por roles bajo mi dirección: Claude planificó, revisó criterios y verificó en navegador; Codex armó el esquema, transacciones y pruebas; Antigravity apoyó en diseño y Copilot en ajustes pequeños. Todo pasó pruebas y revisión en cuatro anchos de pantalla. |

## Preparación antes de grabar

- **Sesiones abiertas:** inicia sesión con la cuenta `admin` en `https://rosinelda-vibethon-topaz.vercel.app/ingresar` antes de presionar grabar, y deja listas tres pestañas: `/` (portada), `/caja` (ya autenticada) y `README.md` en GitHub. Nunca muestres `/ingresar` con contraseñas ni archivos `.env`.
- **Producto y stock:** confirma en `/admin/inventario` que `Helado de mora`, `Helado de guanábana` y `Vasos para helado` tengan stock suficiente (arriba de 500 g y 10 unidades) y anota la existencia inicial de `Helado de mora` para comprobar el descuento de 80 g al aire.
- **Ventana y resolución:** usa una ventana limpia del navegador a 1280 x 720, zoom al 100 %, sin barra de marcadores ni notificaciones del sistema, y ten DevTools listo para cambiar a 375 px en el tramo 2.
- **Micrófono y prueba:** graba en un lugar silencioso, haz una prueba de 10 segundos para revisar volumen sin saturación y mide el tiempo total con cronómetro para quedarte cerca de 3:40 (nunca menos de 2:00 ni más de 4:00).

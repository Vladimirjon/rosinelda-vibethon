# Propuesta de diseño y producto (Antigravity)

> **Propuesta inicial.** El diseño final está en [DESIGN.md](DESIGN.md).

C1:OK(AA L37-44)|C2:OK(4pant L18-29)|C3:OK(POS L20-21)|C4:OK(Web L26)|C5:OK(8id L29)|C6:OK(3anim L45)|C7:OK(3:45 L32)|C8:OK(Recorte L60)|AGENTS:OK

- 1. Dirección visual: heladería 1988 fresca/editorial en web; POS/Cocina táctil limpio. Comprimir 1,2 GB a WebP en Blob gratis (brief.md:11,36,48) INFERIDO
- 1. Par AA #61340E sobre #FFFFFF = 10.47:1 (AAA). Texto principal, títulos, precios y tablas; deja brillar fotos reales (brief.md:37,43) PROBADO
- 1. Par AA #61340E sobre #FBD356 = 7.26:1 (AAA). Badges de promociones, Helado del día y alertas de stock bajo (brief.md:37,41) PROBADO
- 1. Par AA #61340E sobre #D9C090 = 5.93:1 (AA). Tarjetas suaves, resumen del carrito y cabeceras secundarias (brief.md:37,39) PROBADO
- 1. Par AA #61340E sobre #7DCBE3 = 5.75:1 (AA). Franjas frescas, chips de bebidas/granizados y estado Listo en cocina (brief.md:37,42) PROBADO
- 1. Par AA #FFFFFF sobre #BB1F34 = 6.25:1 (AA). Botón CTA único por vista (Cobrar, Pedir) y alertas de anulación/rechazo (brief.md:40,43) PROBADO
- 1. Par AA #875C38 sobre #FFFFFF = 5.80:1 (AA). Texto secundario. Evitar blanco en celeste 1.82, beige 1.77 o amarillo 1.44 (brief.md:38-43) PROBADO
- 1. Tipografía: Young Serif (títulos) y Source Sans 3 (texto), alojadas en el proyecto (gratis OFL, ya no Open Sans), con tabular-nums en montos; logo solo SVG; no subir Myriad Pro (ver `DESIGN.md`) PROBADO
- 2. Pantalla Público: móvil 1-2 col+drawer constructor; tablet split hero+2-3 col; PC hero full-bleed+4 col+constructor pegajoso (brief.md:26,29) INFERIDO
- 2. Pantalla Caja/POS: móvil tabs Productos/Pedido+barra fija; tablet split 65/35 táctil >=48px; PC split 70/30+atajos+facturas turno (brief.md:20,29) INFERIDO

## Flujo, sitio, ideas, animaciones, guion y recortes

Antigravity agotó el tiempo en esta segunda parte sin entregar nada. Lo siguiente lo redactó Claude (*inferencia*, sin fuente oficial).

**Flujo de caja (meta: venta simple en 3 toques).** Producto → Cobrar (botón rojo único) → medio de pago. Efectivo trae botón "exacto" y billetes rápidos con vuelto; tarjeta aprueba o rechaza según la regla de prueba; transferencia pide referencia. Al cerrar: folio, imprimir y "Nueva venta". Cliente, descuento y notas son opcionales y quedan plegados.

**Sitio público, en orden y con su origen en la base.** Portada con la promoción destacada (promotions) → Helado del día (ventas de 7 días) → Promociones activas (promotions) → Carta por categorías con foto (products activos) → Historia "desde 1988" (settings.about) → Contacto y horarios (settings). Nada fijo en el código.

**Ideas propias (más allá de los 9 extras).**
- Botones de acceso rápido de demostración para el jurado en el login. Esfuerzo S. Hacer.
- "Agotado" automático en la carta cuando falta algún insumo de la receta. M. Hacer: demuestra que todo está conectado.
- Corte de caja del día (totales por forma de pago, imprimible), reutiliza el panel. S. Hacer.
- Atajos de teclado en la caja de computador. S. Hacer si sobra tiempo.
- Registro de actividad (quién anuló, quién repuso stock). M. Solo si sobra tiempo.

**Micro-animación. Decidida: la 1.** El Vibe Pack ya está completo (no existe stream de inauguración ni se espera nada más de los organizadores) y no trae una animación, así que la elegimos nosotros (las bases permiten "una micro-animación o componente"). El constructor se verá en 3D o con imágenes, aún por decidir. Las otras dos quedan de apoyo: la 2 como indicador de carga y la 3 en los totales. Todas con alternativa sin movimiento.
1. Bola que cae a la copa al agregar un producto (resorte, 400 ms).
2. Espiral del logo como indicador de carga (giro continuo).
3. Total que cambia dígito a dígito al modificar el pedido (200 ms).

**Guion del video (3:45, tiempos de las bases).** 0:00-0:20 La Rosinelda y qué necesita: vender, cobrar, facturar y darse a conocer. 0:20-1:00 Sitio en celular y computador, caja en tablet, la animación de la bola que cae a la copa. 1:00-1:40 Mapa de la base y por qué la venta es "todo o nada". 1:40-3:20 Venta completa en producción: constructor, tarjeta rechazada y luego aprobada, factura, stock descontado, panel, cocina, y anular devolviendo stock. 3:20-3:45 Cómo se usó la IA: quién planificó, quién implementó, cómo se revisó.

**Qué se recorta primero** (de atrás hacia delante): puntos, constructor, cocina, gráficos, ticket con QR. Los extras de interfaz pequeños (esqueletos, táctil, helado del día) se mantienen porque cuestan poco.

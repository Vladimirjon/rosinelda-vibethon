# Sistema de diseño de La Rosinelda

Reemplaza al del prototipo. Refleja lo que hay en la aplicación desde el rediseño (#49).

Reglas de texto: nunca el punto medio ni el guion largo, sin mayúsculas sostenidas, español de Ecuador, frases cortas.

## Marca

Se respetan el logo SVG completo, los 7 colores con su HEX, las fotos reales y la frase "El placer de saborear".

## Color

| Color | Uso |
| --- | --- |
| Blanco | Fondo. |
| Marrón #61340E | Texto. Sin bloques grandes rellenos. |
| Marrón claro #875C38 | Texto de apoyo sobre blanco. |
| Beige #D9C090 | Líneas y superficies suaves. |
| Amarillo #FBD356 | Acción principal que no mueve dinero, selección, promociones. |
| Celeste #7DCBE3 | Solo la banda de la portada. Nunca productos, categorías ni botones. |
| Rojo #BB1F34 | Solo cobrar y confirmar una anulación. |

Pares aprobados (contraste): marrón sobre blanco 10,5; sobre amarillo 7,3; sobre beige 5,9; sobre celeste 5,8; blanco sobre rojo 6,3.

## Botones

Tres niveles que se distinguen a simple vista: principal (amarillo, o rojo si es dinero), secundario (contorno) y terciario (solo texto e icono). Mínimo 48 px.

## Tipografía

Young Serif para títulos y precios, Source Sans 3 para lo demás. Alojadas en el proyecto. Texto mínimo de 14 px.

## Composición

- Portada: cabecera fija, fotos reales enmarcadas con rectángulos de marca, promociones enseguida, lo más pedido, carta por categorías (2 columnas en el teléfono, 3 en computador), armador de helado, historia y visita con foto, dirección, horario y enlace para llegar (sin mapa incrustado: las bases no permiten APIs externas).
- Caja: saludo con las ventas del día, lo más pedido, categorías como control segmentado, precio grande bajo el nombre, pedido siempre a la vista en computador.
- Factura: comprobante de unos 640 px, con las acciones fuera de la hoja.
- Productos sin foto propia: recorte del material del local (el agua, una foto de uso libre de Unsplash). Una foto subida en Administración tiene prioridad.

## Movimiento

Curva de salida suave, solo `transform`, `opacity` y `clip-path`. Con movimiento reducido no hay desplazamientos ni escalas. Nada se anima al usar el teclado ni al filtrar listas.

Vibe Pack: la bola que cae a la copa o al cono, en el armador del sitio, en el de la caja y en el pedido al agregar un producto.\n\nSe usan además: entrada de la portada una sola vez, aparición al bajar (si el navegador no la soporta, el contenido se ve normal), zoom de foto con cursor, presión en botones y productos, total que "salta" al cambiar, marca de venta aprobada, sacudida en pago o ingreso rechazado, avisos que entran y salen, menús que crecen desde su botón, esqueletos de carga.

Descartadas de la lista del #49, y por qué:

| Efecto | Motivo |
| --- | --- |
| Tilt 3D | Adorno que no informa y no existe en pantallas táctiles. |
| Confeti | La venta se repite decenas de veces al día. |
| Texto con brillo (shimmer, orgánico) y revelado de texto | Distrae de leer precios. El esqueleto ya indica la carga. |
| Grupo de avatares y pila de tarjetas | No hay grupos ni pilas en la aplicación. |
| Botón "me gusta" y "saber más" | No existen esas acciones. |
| Casilla animada y campo que se disuelve al borrar | Acciones frecuentes: la respuesta debe ser inmediata. |

## Para aceptar una entrega

Abierta en 375, 768, 1024 y 1280 px sin desbordes ni recortes, controles de 48 px, foco visible, sin errores de consola y revisada a la vista, no solo medida.

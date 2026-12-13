# Sistema de diseño de La Rosinelda

Reemplaza al del prototipo. Refleja lo que hay en la aplicación desde el rediseño (#49).

Reglas de texto: nunca el punto medio ni el guion largo, sin mayúsculas sostenidas, español de Ecuador, frases cortas.

## Marca

Se respetan el logo SVG completo, los 7 colores con su HEX, las fotos reales y la frase "El placer de saborear".

## Color

| Color | Uso |
| --- | --- |
| Blanco | Fondo. |
| Marrón #61340E | Texto. Como fondo, solo el cierre del sitio (historia y visita). |
| Marrón claro #875C38 | Texto de apoyo sobre blanco. |
| Beige #D9C090 | Líneas y superficies suaves. |
| Amarillo #FBD356 | Acción principal que no mueve dinero, selección, promociones. |
| Celeste #7DCBE3 | En el sitio: la pared del local (portada y armador). Nunca productos, categorías ni botones. |
| Rojo #BB1F34 | Solo cobrar y confirmar una anulación. |

El rojo no se usa en la interfaz del sitio: sobre celeste es casi su complementario (161 grados de tono, contraste 3,4) y sobre marrón no se lee (1,7). Ahí el rojo lo pone la fruta de las fotos. Celeste con la madera de la mesa es el par principal.

Pares aprobados (contraste): marrón sobre blanco 10,5; sobre amarillo 7,3; sobre beige 5,9; sobre celeste 5,8; blanco sobre rojo 6,3.

## Botones

Tres niveles que se distinguen a simple vista: principal (amarillo, o rojo si es dinero), secundario (contorno) y terciario (solo texto e icono). Mínimo 48 px.

## Tipografía

Young Serif para títulos y precios, Source Sans 3 para lo demás. Alojadas en el proyecto. Texto mínimo de 14 px.

## Composición

- Sitio público, en orden: portada, carta, armador, promociones, historia y visita. Tres reglas lo mantienen como una sola pieza:
  - Una curva, la del borde de la mesa del local, une las secciones. Solo hay cuatro fondos: la foto del local, blanco, amarillo y marrón.
  - Un marcador amarillo señala lo elegido: sección, categoría, sabor o topping. No hay pastillas, tarjetas ni contornos.
  - Plato y precio van en una línea, en Source Sans 3 y del mismo cuerpo; el precio, en marrón claro. Young Serif queda solo para los títulos. Negrita solo en los botones.
  - Barra: logo al centro y enlaces a los lados. En el teléfono la navegación va abajo, con iconos.
  - Carta: una vitrina que se recorre de lado, por categoría. Lo más pedido (mora y guanábana en barquillo) está en Favoritos; sabores, cono y toppings, en Helados.
  - Producto: recortes con transparencia en `public/sitio`. Cada sabor tiene su color real, a partir de la misma bola fotografiada, y la copa se llena con los sabores elegidos.
  - Premio: sale de los puntos de la caja (`REWARD_POINTS`) y del premio configurado.
  - QR: uno abre la carta; otro pasa al celular el helado armado (`?helado=`), validado contra el catálogo.
- Caja: saludo con las ventas del día, lo más pedido, categorías como control segmentado, precio grande bajo el nombre, pedido siempre a la vista en computador.
- Factura: comprobante de unos 640 px, con las acciones fuera de la hoja.
- Productos sin foto propia: recorte del material del local (el agua, una foto de uso libre de Unsplash). Una foto subida en Administración tiene prioridad.

## Movimiento

Curva de salida suave, solo `transform`, `opacity` y `clip-path`. Con movimiento reducido no hay desplazamientos ni escalas. Nada se anima al usar el teclado ni al filtrar listas.

Vibe Pack: la bola que cae a la copa o al cono, en el armador del sitio, en el de la caja y en el pedido al agregar un producto.

Sitio público: los enlaces internos llegan con un desplazamiento de 0,75 a 2 segundos según la distancia, el título de destino se subraya en amarillo y la barra marca la sección visible. La rueda, el toque o una tecla lo detienen. Los videos solo se descargan y corren mientras se ven; con movimiento reducido o ahorro de datos queda la foto.

Se usan además: entrada de la portada una sola vez, aparición al bajar (si el navegador no la soporta, el contenido se ve normal), zoom de foto con cursor, presión en botones y productos, total que "salta" al cambiar, marca de venta aprobada, sacudida en pago o ingreso rechazado, avisos que entran y salen, menús que crecen desde su botón, esqueletos de carga.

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

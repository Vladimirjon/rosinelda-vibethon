# Sistema de diseño de La Rosinelda (prototipo)

Reglas absolutas: nunca usar el punto medio ni el guion largo en ningún texto (usar coma, dos puntos, paréntesis o punto). Sin mayúsculas sostenidas en etiquetas. Todo texto en español de Ecuador, frase corta, sin relleno.

## Qué se mantiene de la marca y qué cambia

Se mantiene, porque lo definió el cliente: el logo SVG, los 7 colores con su HEX exacto, la frase "El placer de saborear", "desde 1988", "100 % natural", y las fotos reales.
Cambia, porque la primera versión resultó monótona: la tipografía (pareja nueva), la jerarquía de tamaños, el ritmo entre secciones, el tono por tipo de texto, el uso del rojo, el horario, la barra inferior y la animación.

## Color

Marrón #61340E texto y títulos. Marrón claro #875C38 apoyo (solo sobre blanco, nunca sobre beige). Beige #D9C090 superficies suaves. Amarillo #FBD356 promos y resaltados. Celeste #7DCBE3 franjas frescas. Blanco fondo. Rojo #BB1F34 solo en el botón principal de cada pantalla: sin resplandor ni sombra de color, plano, y más pequeño que hoy. Pares aprobados: marrón sobre blanco 10,5; sobre amarillo 7,3; sobre beige 5,9; sobre celeste 5,8; blanco sobre rojo 6,3.

## Tipografía (pareja nueva)

Títulos: Young Serif (serif cálida, eco de la letra Harrington del manual de marca). Texto y utilidad: Source Sans 3 (alternativa abierta a Myriad Pro, que es comercial). Ambas con licencia abierta (OFL), alojadas en el proyecto, sin peticiones externas.
Escala fluida, cada paso al menos 1,25 veces el anterior: display 56 a 88 px, título 36 a 48, subtítulo 24 a 28, destacado 20, texto 17, pequeño 14, mínimo 13. Un solo display por pantalla. Títulos con interlineado 1,05, texto 1,55, máximo 62 caracteres por línea.

## Tono: tres registros, no uno

1. Marca (títulos de sección y portada): breve, sensorial, cálido. Ejemplo: "El placer de saborear".
2. Producto (carta y favoritos): una sola frase concreta, de largo distinto en cada producto, sin la misma estructura dos veces seguidas. Marcado como texto de demostración hasta tener las descripciones reales del local.
3. Utilidad (horario, contacto, botones, avisos): directo, imperativo, sin adornos: "Llamar", "Cómo llegar", "Abrimos a las 9 a. m.".
Prohibido explicar lo que ya se ve. Cada elemento dice una sola cosa.

## Ritmo y composición

No usar la misma tarjeta repetida. Alternar por sección: portada a sangre con capas; favoritos asimétricos (una grande, dos pequeñas en alturas distintas); constructor como escena inmersiva sobre fondo amarillo y celeste; promociones en franja horizontal desplazable con imanes; carta como lista editorial con fotos circulares (como la composición de círculos del manual de marca) y precios alineados a la derecha; historia con ola celeste; contacto con el horario como pieza gráfica.
Formas: radios variados (píldora, 32, 48, círculo), olas SVG como separadores, recortes de fruta reales (fresa, frambuesa, cereza, kiwi) como capas con parallax suave. Nada de cajas cuadradas.

## Horario (rediseño)

No usar una tarjeta de texto. Pieza gráfica: una barra de día de 6 a. m. a 10 p. m. con la franja abierta (9 a. m. a 7 p. m.) rellena en amarillo, un marcador de la hora actual y el texto de estado: "Abierto hasta las 7 p. m." o "Abrimos a las 9 a. m." (nunca "Cerrado" en negativo). Debajo, un dato verificado y útil: "Los domingos hay más gente entre las 3 y las 6 p. m." (ocupación del domingo en Google Maps: 87 % a las 3, 100 % a las 4, 95 % a las 5, 68 % a las 6).

## Navegación móvil

Barra inferior fija con 4 destinos de ancho igual, 64 px de alto y área de seguridad inferior. Íconos de la librería Lucide (licencia ISC), trazo de 2 px, tamaño 24 px, copiados como SVG en línea; nunca íconos dibujados a mano. Estado activo: color marrón y una píldora amarilla detrás del ícono, etiqueta de 12 px. Sin vidrio en la barra si el contraste cae de 4,5:1.

## Vidrio

Solo en 2 o 3 etiquetas pequeñas sobre fotos. Con respaldo sólido (`@supports not (backdrop-filter: blur(1px))`). Nunca párrafos sobre vidrio.

## Movimiento: el momento memorable

Una sola idea fuerte y todo lo demás quieto.
1. Animación decidida: la bola que cae a la copa (caída con rebote/resorte al agregar un producto o armar la copa). El constructor se verá en 3D (Three.js, WebGL) o con imágenes, aún por decidir. Si se implementa en 3D: copa de vidrio con refracción, bolas de helado con textura rugosa y volumen, caída con física (gravedad, rebote, aplastamiento y estiramiento), polvo de escarcha al aterrizar, sombra de contacto, cámara que se inclina con el puntero o el giroscopio, toppings (fresa, sirope que chorrea, granillo). El precio cambia con un contador de dígitos.
2. Portada: capas de fruta con parallax y flotación lenta; el título entra una sola vez.
3. Retroalimentación: todo toque responde en 100 ms o menos; transiciones de 150 a 400 ms.
4. Respaldo obligatorio: sin WebGL, con movimiento reducido, con poca memoria (menos de 4 GB) o con batería baja se muestra una foto real de la copa y la selección cambia con una transición suave. Nunca una pantalla vacía.

## Calidad mínima para aceptar una entrega

Abierto y medido en 375, 768, 1024 y 1280 px (sin desbordes, sin recortes, controles táctiles de 48 px o más), sin errores de consola, sin la búsqueda de "," ni "-", contraste según los pares aprobados, foco visible con teclado, y revisión visual de cada sección.

# Referencias de UX verificadas y huecos de los wireframes (11 de diciembre de 2026)

Cada regla lleva su fuente. Donde las fuentes se contradicen o solo hay blogs de proveedores, lo digo.

## 1. Reglas que adoptamos

**Avisos (toasts) y mensajes**
- Cortos, y nunca para errores ni acciones críticas; los importantes no deben desaparecer solos. Duraciones citadas: 5 s por defecto y 10 s máximo ([Canva](https://www.canva.dev/docs/apps/design-guidelines/toasts/)), unos 8 s ([Red Hat](https://ux.redhat.com/patterns/alert/accessibility/)). [Primer](https://primer.style/accessibility/toasts/) directamente no los recomienda por accesibilidad.
- **Decisión:** confirmaciones no críticas ("Producto agregado", "Cambios guardados") como aviso de 6 s, pausable al pasar el cursor y anunciado a lectores de pantalla. Pago rechazado, sin stock y anulación van como mensaje fijo en la pantalla, no como aviso temporal.

**Errores en formularios** ([NN/G](https://www.nngroup.com/articles/errors-forms-design-guidelines/))
- Mostrar el error junto al campo y después de salir de él; no depender solo del color (borde, texto y peso); lenguaje claro que diga cómo arreglarlo; conservar lo escrito; evitar "inválido".
- **Ejemplo nuestro:** "Falta la referencia de la transferencia. Cópiala del comprobante del cliente."

**Hover y foco** ([WCAG 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus))
- Lo que aparece al pasar el cursor debe poder cerrarse, poder alcanzarse con el cursor y mantenerse, y también funcionar con teclado. Las fuentes no tratan el táctil; mi regla (conocimiento general, no de esas fuentes): hover solo mejora, nunca es la única vía; en tablet y celular todo se hace con toque.

**Tamaño de los botones** ([WCAG 2.5.8 y 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html))
- Mínimo 24×24 px (nivel AA), recomendado 44×44 px (nivel AAA). Material usa 48 dp, pero las fuentes no coinciden en el detalle.
- **Decisión:** 48 px en caja, constructor y botones principales del celular; 44 px como mínimo en el resto.

**Animación** ([NN/G](https://nngroup.com/articles/animation-duration), [web.dev](https://web.dev/learn/accessibility/motion))
- La mayoría entre 100 y 500 ms; la retroalimentación simple, cerca de 100 ms. Respetar `prefers-reduced-motion`. WCAG 2.3.3 es nivel AAA.
- **Decisión:** la bola cae en 400 ms con resorte; con movimiento reducido aparece en su sitio con un cambio suave. Sin entradas animadas al hacer scroll.

**Carga** ([NN/G](https://www.nngroup.com/articles/skeleton-screens/), [límites de respuesta](https://www.nngroup.com/articles/response-times-3-important-limits/))
- 0,1 s se siente instantáneo, 1 s mantiene el hilo, 10 s es el límite de atención. Esqueleto o indicador giratorio entre 2 y 10 s; barra de progreso si pasa de 10 s; no usar esqueleto si carga en menos de 1 s. La ley de Doherty pide respuesta en unos 400 ms ([Laws of UX](https://lawsofux.com/doherty-threshold/)).
- **Decisión:** feedback del botón en 100 ms o menos; esqueleto con la espiral del logo solo si la carta o el panel tardan más de 1 s.

**Landing de un local** (blogs de proveedores, no estudios controlados)
- Horario, ubicación, carta y contacto a un toque; teléfono que llama y enlace de ruta; fotos livianas por velocidad; mayoría de visitas desde celular ([Toast](https://pos.toasttab.com/blog/7-things-restaurant-websites-need-to-include), [DoorDash](https://merchants.doordash.com/en-us/blog/restaurant-homepage)). La cifra "89 % investiga en celular" no pude comprobarla.

## 2. Comparación con sitios reales

Fue limitada y lo digo claro:
- **Afters Ice Cream** (cadena de EE. UU.): bloques grandes de color con una acción cada uno (pedir, ubicaciones, carta), tipografía enorme. Su negocio es distinto (envíos, mercancía), así que sirve de ritmo visual, no de estructura.
- **Dasher & Crank:** el sitio no cargó en mi navegador; no pude evaluarlo.
- **No encontré ningún sitio de heladería con constructor interactivo de copa.** Solo la idea de "arma tu propio sundae" con sobreprecio como concepto de carta ([Toast](https://pos.toasttab.com/blog/on-the-line/ice-cream-shop-menu-ideas)). Eso significa que "Arma tu copa" no tiene referente verificado: es una apuesta nuestra.

## 3. Verificación de los wireframes de Antigravity

Medido por código y capturas, no por su informe:
- **Cumple:** 4 pantallas con variantes; sin recursos externos; 24 anotaciones con heurística de Nielsen y tabla de datos; panel, caja y constructor leídos en pantalla; botones de caja y constructor sobre 44 px; estados de "sin stock" y de pago rechazado dibujados.
- **Fallos encontrados:**
  1. En la landing móvil, "Llamar" y "Cómo llegar" miden **36 px** de alto; nuestra regla pide 48.
  2. Las leyes de UX apenas aparecen (Fitts 2, Hick 2, Jakob 1, Doherty 3 menciones).
  3. **Cero** menciones de hover, foco, avisos, estados vacíos, sin conexión y animación. La animación de la bola, que es lo memorable, no está dibujada: "Tu copa en vivo" es solo etiquetas de texto, sin la copa.
  4. Decía que la apertura estaba "por confirmar"; Google Maps ya la da (9 a. m.) y se corrigió en la segunda ronda.
- **Pendiente de verificar:** las variantes móvil/tablet de la caja y del panel no las abrí.

## 4. Siguiente ronda de wireframes (antes del prototipo)

Hoja de estados e interacciones: por componente (botón, tarjeta de producto, campo, bola, aviso) los estados normal, hover, foco, presionado, deshabilitado, cargando, vacío, error y éxito; cuadros de la animación de la bola con tiempos; mensajes de aviso y de error con texto real; estados vacíos (carrito sin productos, sin ventas hoy, sin promociones); sin conexión; y corregir los botones de 36 px.

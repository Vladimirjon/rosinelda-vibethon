# Estudio de usuarios y UX (11 de diciembre de 2026)

Marcas: **Verificado** = lo abrí yo hoy. **Contexto** = otra fuente o mercado distinto. **Inferencia** = hipótesis nuestra. **Se ignora** = no hay dato.

## 1. Qué sabemos de quién va y cuándo

**Verificado en la ficha de Google Maps de Rosinelda (Google Business), consultada hoy:**
- 4,4 de calificación con 206 reseñas. Ofrece consumo en el lugar, para llevar y entrega a domicilio. Teléfono (06) 264-0108.
- **La ficha no tiene sitio web** (Google ofrece "Añadir sitio web").
- Lo más popular de la carta: **Ensalada de frutas** y **Copa Frisky**. Temas más citados en reseñas: "ricos" (10), "precios" (8), "sabor" (6), "helado de paila" (5), "ensalada de frutas" (4).
- Reseñas recientes hablan de "disfrutar en familia". El propietario responde las reseñas en un día.
- **Horas punta del domingo** (nivel de ocupación): 9 a. m. 16 %, 1 p. m. 55 %, 3 p. m. 87 %, **4 p. m. 100 %**, 5 p. m. 95 %, 6 p. m. 68 %, **desde las 7 p. m. 0 %**. El viernes sube desde la mañana y se sostiene hasta la tarde.
- **Horario:** cierra a las 7 p. m. según Google Business, que es lo que usaremos (Tripadvisor dice 7:45 p. m., y en el grupo se acordó seguir a Google).
- Otras heladerías que Google sugiere: Helados Rosalía (4,6; 217), Dfranlu (4,4; 332), La Esquina (4,7; 448), Rosalía Suárez Los Originales (4,2; 11).

**Contexto (no es de Ibarra):** un reporte de Square sitúa las horas pico de helado entre 2 y 4 p. m. y entre 8 y 10 p. m. (es de un proveedor de cajas); PedidosYa en Argentina reporta pedidos de helado +19 % con pico los domingos a las 22:00 (es entrega a domicilio, otro mercado).

**Se ignora:** si los niños van solos o con sus padres, qué promociones funcionan, cómo se manejan los pedidos hoy y quiénes son los clientes más frecuentes. No encontré ningún estudio de esto para Rosinelda. Se pregunta al local (ver `investigacion.md`), no se inventa.

## 2. Qué implica para el diseño (inferencias)

| Dato verificado | Decisión |
|---|---|
| El domingo de 3 a 6 p. m. el local está lleno | La caja debe resistir ese pico: venta simple en 3 toques, botones grandes, cola de cocina. |
| Cierra a las 7 p. m. | El sitio muestra "Abierto ahora, cierra a las 7 p. m." calculado de los ajustes, no escrito en el código. |
| Hay teléfono y entrega a domicilio, pero no sitio | En celular, "Llamar" y "Cómo llegar" son las primeras acciones. No hace falta pedido en línea. |
| El precio es el segundo tema en reseñas | Precios visibles y claros en la carta, con el IVA ya incluido. |
| Favoritos: Ensalada de frutas y Copa Frisky | Sección "Favoritos" que sale de lo más vendido; ambos están en nuestras fotos. |
| Sin sitio propio, la ficha sin web | SEO local: datos estructurados de heladería, horario y dirección, enlace desde Google. |

## 3. Heurísticas de Nielsen aplicadas (fuente: [NN/G](https://www.nngroup.com/articles/ten-usability-heuristics/))

| Heurística | En la aplicación |
|---|---|
| Visibilidad del estado | Cada pago muestra "aprobado" o "rechazado"; el pedido muestra su estado en cocina; el inventario marca stock bajo. |
| Lenguaje del mundo real | "Copa", "cono", "vuelto", "Consumidor final", no "SKU" ni "transacción". |
| Control y libertad | Quitar un ítem, cancelar el pedido y anular la factura con motivo. |
| Consistencia y estándares | Un solo botón rojo principal por pantalla; los mismos nombres en caja, factura y panel. |
| Prevención de errores | Sin stock no se vende; el doble clic no duplica la venta; el cajero no ve acciones de administrador. |
| Reconocer, no recordar | Productos con foto y precio a la vista; el último cliente y los favoritos a mano. |
| Flexibilidad y eficiencia | Billetes rápidos y "exacto" en efectivo; atajos de teclado en computador. |
| Diseño estético y minimalista | Caja con lo justo; cliente y descuento plegados. |
| Recuperarse de errores | Mensajes claros: qué falló y qué hacer (tarjeta rechazada, sin stock, sin conexión). |
| Ayuda | Texto breve junto al campo (referencia de transferencia), no manuales. |

## 4. Leyes de UX aplicadas (fuente: [Laws of UX](https://lawsofux.com/))

- **Fitts:** botones grandes y separados en la caja táctil (mínimo 48 px).
- **Hick:** pocas opciones por paso; el constructor de copa va en pasos cortos.
- **Jakob:** la caja se parece a una caja conocida (grilla de productos, carrito a un lado), no a algo nuevo.
- **Doherty:** respuesta en unos 400 ms o menos; si espera, esqueleto de carga con la espiral del logo.

## 5. Modelos que existen y dónde fallan (inferencia, sin verificar en Ibarra)

- **Facebook más teléfono:** funciona para una heladería de barrio, pero las promociones se pierden en publicaciones y no hay dato propio. Nuestra respuesta: promociones administradas en el panel y reflejadas en el sitio.
- **Aplicaciones de reparto:** dan alcance, pero cobran comisión y el local no controla la experiencia (esto es conocimiento general; no lo comprobé para Ibarra). Nuestra respuesta: un sitio propio sin intermediarios, sin pedido en línea.

## 6. Herramientas

- **Playwright:** ya está instalado como skill (`playwright-cli`); lo usamos para probar el flujo en producción y tomar capturas.
- **Figma o Canva:** hay conectores, pero para 72 horas y una sola persona diseñar directo en código ahorra el paso de traducir. No los usamos salvo que lo pidas.
- **Skills de SEO:** aparecieron candidatas (por ejemplo `addyosmani/web-quality-skills@seo` con 62 mil instalaciones y `jezweb/claude-skills@seo-local-business` con 2 mil). **No las he leído ni instalado.** El SEO de una sola página lo cubre la lista del issue I-12; recomiendo no instalar nada por ahora.

## Informe de auditoría de datos y backend

> **Auditoría previa a la implementación.** Lo que aquí aparece como pendiente se refiere a ese momento. El esquema final está en [src/server/db/schema](../src/server/db/schema/index.ts) y las pruebas de la venta, en [index.test.ts](../src/server/sales/index.test.ts).

**Veredicto: INFERIDO.** El borrador es viable con Turso/libSQL. Mantendría el pedido abierto, el descuento condicional de stock y el contador. Antes de implementar, cerraría el contrato de reintentos, el estado de cada operación y la política de devolución. Recomiendo **precios de catálogo con IVA incluido** para que carta, constructor y caja muestren el mismo importe.

**PROBADO en documentación.** Para `@libsql/client`, Turso documenta que `transaction("write")` utiliza `BEGIN IMMEDIATE`, dirige las escrituras al primario y serializa los escritores. La transacción interactiva mantiene el bloqueo hasta el commit o rollback y tiene un límite documentado de cinco segundos. `rowsAffected` permite detectar una actualización sin filas. Un `batch` revierte ante un error SQL, pero actualizar cero filas es un resultado válido que la aplicación debe comprobar. SQLite documenta `UPDATE … RETURNING`, los índices únicos parciales y la necesidad de comprobar la aplicación de las claves foráneas por conexión. [SDK TypeScript de Turso](https://docs.turso.tech/sdk/ts/reference#transaction-modes), [Transacciones SQLite](https://www.sqlite.org/lang_transaction.html), [RETURNING](https://www.sqlite.org/lang_returning.html), [Índices parciales](https://www.sqlite.org/partialindex.html), [Claves foráneas](https://www.sqlite.org/foreignkeys.html)

### Hallazgos

Las referencias prueban lo que el borrador especifica u omite. Los fallos descritos son escenarios **INFERIDOS** de una implementación que deje esos huecos abiertos.

| # | Prioridad y evidencia | Secuencia de fallo y corrección |
|---|---|---|
| 1 | P0, `brief.md:55` | Si una escritura usa el cliente global o una segunda invocación, puede quedar confirmada aunque falle la factura. Ejecutar todo el cierre en una ruta Node de Vercel contra Turso remoto y por el mismo `tx`. Preparar fuera lo que no dependa de la BD, agrupar consultas y evitar trabajo ajeno a la venta dentro del bloqueo. |
| 2 | P0, `brief.md:55` | Dos cajas ven el último insumo. O una venta descuenta el primer insumo y el segundo `UPDATE` afecta cero filas. Sumar toda la demanda por insumo, descontar con `stock >= demanda` y exigir una fila por insumo. Ante cero filas, rollback de la operación completa. |
| 3 | P1, `brief.md:55` | Si dos cajas leen el contador antes de abrir la transacción, ambas eligen el mismo folio. La unicidad evita duplicados, pero una venta fallaría. Incrementar y obtener el número mediante `UPDATE … RETURNING` dentro del cierre, con el folio como PK de factura. |
| 4 | P0, `brief.md:55` | El commit llega a Turso y se pierde la respuesta. El doble clic o el reenvío con otra clave puede volver a ejecutar el flujo. Fijar el ID del pedido antes de pagar, reutilizar la clave del intento y guardar su huella. Reproducir resultados por clave y blindar el pedido con un solo pago aprobado y una sola factura. |
| 5 | P1, `brief.md:21,55` | Si se trata el rechazo simulado como excepción que revierte la transacción, se pierde el intento. Si se confirma junto al cierre, el rechazo produce una venta. Confirmar únicamente la fila `REJECTED`, con el pedido abierto. La caja usa otra clave para un intento deliberado. |
| 6 | P0, `brief.md:22,55` | Se vende con una receta, se edita y luego llegan dos anulaciones. Recalcular puede devolver cantidades distintas y una anulación repetida puede duplicar la devolución. Marcar la factura una sola vez dentro de la transacción e invertir los movimientos originales. La marca también excluye la venta de cocina, puntos e indicadores. |
| 7 | P1, `brief.md:13,19–20,57` | Si la carta muestra 100 centavos y caja añade 15, el precio visible difiere del cobro. Si se redondea por línea, dos líneas de 4 centavos dan 2 centavos de IVA en lugar del centavo que resulta al redondear la factura. Publicar precios finales, extraer el IVA una vez tras descuentos y congelar precios, tasa y totales. |
| 8 | P1, `brief.md:29,54,58` | Una copa con dos bolas y topping puede descontar solo la receta base. Dos cajas pueden conceder el mismo canje si leen el saldo antes de la transacción. Modelar las opciones como SKU con receta, guardar el estado de cocina en el pedido y validar los puntos dentro del cierre. |
| 9 | P1, `brief.md:59` | Una prueba de archivo local puede pasar aunque un cierre remoto agote el plazo o pierda la confirmación. Añadir pruebas por la ruta de Vercel contra una base Turso aislada, con solicitudes simultáneas y reintentos. |

### Esquema final: INFERIDO

`?` indica nullable. `PK`, `FK` y `UQ` indican clave primaria, foránea y única. IDs numéricos salvo los UUID y hashes indicados. Dinero y cantidades en enteros con tipo validado, booleanos limitados a 0/1 y fechas en UTC. Las FK son restrictivas para el historial. Desactivar el catálogo conserva sus referencias. Las PK y UQ ya aportan sus propios índices.

| Tabla | Columnas, claves y restricciones | Índices adicionales |
|---|---|---|
| `users` | `id PK`, `username UQ` normalizado, `password_hash` con sal y parámetros de scrypt, `role` (`ADMIN`, `CASHIER`), `active` | ninguno |
| `sessions` | `token_hash PK`, `user_id FK users`, `expires_at` | `user_id`, `expires_at` |
| `categories` | `id PK`, `name UQ` | ninguno |
| `products` | `id PK`, `category_id FK categories`, `name`, `kind` (`SIMPLE`, `BUILDER`, `CONE`, `CUP`, `FLAVOR`, `TOPPING`), `price_cents >= 0` con IVA, `image_url`, `active`, `needs_kitchen`. `kind` estable una vez usado en una venta | `(active, category_id)` |
| `supplies` | `id PK`, `name UQ`, `unit` (`G`, `ML`, `UNIT`), `stock_qty >= 0`, `min_qty >= 0`. Unidad estable una vez que tenga movimientos. Stock inicial mediante ingreso | ninguno |
| `recipe_items` | `product_id FK products`, `supply_id FK supplies`, `qty > 0` por unidad vendida. PK compuesta `(product_id,supply_id)` | `supply_id` |
| `stock_movements` | `id PK`, `supply_id FK supplies`, `order_id? FK orders`, `actor_id FK users`, `kind` (`RECEIPT`, `SALE`, `VOID`), `delta_qty`, `created_at`. `SALE` negativo, `VOID` e ingreso positivos. Pedido obligatorio para `SALE`/`VOID` y nulo para ingresos. UQ parcial `(order_id,supply_id,kind)` para ventas y devoluciones | `(supply_id,created_at)` |
| `customers` | `id PK`, `demo_code UQ`, `display_name`, `demo_document?`. Identidad ficticia. Venta sin cliente equivale a «Consumidor final» | ninguno |
| `orders` | `id UUID PK` estable por carrito, `cashier_id FK users`, `customer_id? FK customers`, `revision >= 0`, `created_at`, `kitchen_state?` (`PREPARING`, `READY`, `DELIVERED`). Abierto mientras no exista factura. Emitir factura congela el detalle, incluso tras anulación | `(customer_id,id)`, `(kitchen_state,created_at)` |
| `order_items` | `id PK`, `order_id FK orders`, `product_id FK products`, `qty > 0`, `name_snapshot?`, `price_cents_snapshot?`, `discount_cents >= 0` por renglón, `is_reward`. Copias requeridas al cerrar. Un canje tiene cantidad 1 y UQ parcial `order_id WHERE is_reward=1` | `(order_id,id)` |
| `order_item_options` | `order_item_id FK order_items`, `product_id FK products`, `qty_per_unit > 0`, `name_snapshot?`, `price_cents_snapshot?`. PK `(order_item_id,product_id)`. Copias requeridas al cerrar | ninguno |
| `payments` | `id UUID PK` del intento, `order_id FK orders`, `actor_id FK users`, `request_hash`, `method` (`CASH`, `CARD`, `TRANSFER`, `REWARD`), `status` (`APPROVED`, `REJECTED`), `amount_cents >= 0`, `cash_received_cents?`, `transfer_demo_ref?`, `rejection_code?`, `created_at`. Efectivo aprobado exige recibido ≥ importe. Referencia ficticia exclusiva de transferencia. `REWARD` exige importe cero. UQ parcial `order_id WHERE status='APPROVED'` y UQ `(order_id,id)` para la FK de factura | `(order_id,created_at)` |
| `invoices` | `number INTEGER PK > 0`, `order_id UQ FK orders`, `payment_id` con FK compuesta `(order_id,payment_id) → payments(order_id,id)`, `issued_at`, `issuer_name`, `issuer_demo_ruc`, `buyer_name`, `buyer_demo_document?`, `vat_bps`, `discount_cents`, `subtotal_cents`, `vat_cents`, `total_cents`, `points_delta IN (-10,0,1)`, `qr_token UQ` aleatorio, `void_at?`, `void_by? FK users`, `void_reason?`. Montos ≥ 0 y `subtotal + IVA = total`. Los tres campos de anulación se fijan juntos y el motivo debe contener texto | `(void_at,issued_at)` |
| `invoice_counter` | `id PK CHECK id=1`, `last_number >= 0`. Inicializar con 0 y exigir una fila al incrementar. Las facturas se conservan con su folio | ninguno |
| `promotions` | `id PK`, `title`, `body`, `image_url?`, `active`, `starts_at?`, `ends_at?`. Fin posterior al inicio si ambos están presentes. Contenido de vitrina | `(active,starts_at)` |
| `settings` | `id PK CHECK id=1`, `vat_bps` entre 0 y 10 000, inicial `1500` según el brief, `shop_name`, `demo_ruc`, `about`, `contact_text`, `max_flavor_scoops > 0`, `max_toppings >= 0`, `reward_product_id? FK products` | ninguno |

Las reglas entre tablas se comprueban en la transacción. La factura enlaza un pago aprobado por su total. El cierre comprueba el detalle y sus recetas, el descuento queda acotado por el bruto y las líneas facturadas quedan inmutables. Una edición del pedido abierto incrementa su revisión. El catálogo público y caja leen precios vigentes, y la consulta del ticket usa las copias históricas. Aplicar y verificar las FK en libSQL local y Turso remoto antes de confiar en ellas. El cajero vende y consulta. Administración modifica catálogo, inventario, promociones y configuración, y anula facturas.

**IVA y descuentos: INFERIDO.** La línea bruta es `cantidad × (precio base + Σ cantidad de opción × precio de opción)`. El total es la suma bruta menos los descuentos de línea, incluido el canje. Con tasa `r` en puntos básicos, calcular `IVA = redondeo_mitad_arriba(total × r / (10000 + r))` con aritmética entera, y `subtotal = total − IVA`. Con tasa 1500, dos líneas de 4 centavos dan subtotal 7, IVA 1 y total 8. Se muestra el IVA por factura y se persiste la tasa aplicada.

**Cobertura de los nueve extras: INFERIDO.**

1. **Constructor.** `BUILDER` aporta precio y receta base. Exigir exactamente un cono o copa, al menos una bola y los máximos de `settings`. Cada opción activa tiene precio y receta propios. La demanda por insumo multiplica las opciones por `qty_per_unit × qty` y suma la base.
2. **POS táctil.** Usa el mismo pedido, revisión, cotización y cierre. 3. **Esqueletos y errores.** La interfaz distingue precio cambiado, stock insuficiente, pago rechazado y confirmación pendiente sin persistir estados visuales.
4. **Helado del día.** Consultar el sabor activo con más unidades vendidas en los últimos 7 días. Mostrar estado vacío si no hay ventas de sabores. 5. **QR.** Apunta al ticket por `qr_token`. La vista pública expone folio, estado e importe, con generación local del QR.
6. **Cocina.** Entra al confirmar la venta si algún producto requiere preparación. Actualizar por transición esperada `PREPARING → READY → DELIVERED`, condicionada a factura vigente. Las anuladas salen de la cola por la misma fila de factura. 
7. **Reposición.** Alerta cuando `stock_qty <= min_qty`. Cantidad para llegar al mínimo `max(0, min_qty − stock_qty)`.
8. **Puntos.** Sumar `points_delta` de facturas vigentes del cliente. Compra pagada identificada `+1`, canje `−10`, demás casos `0`. El canje descuenta una unidad del helado configurado y consume su receta. Si el total queda en cero, guardar pago interno aprobado `REWARD`. Anular un canje devuelve sus diez puntos. Anular una compra que ya financió un canje puede dejar saldo negativo, que se recupera con compras futuras.
9. **Ventas por hora y sabor.** Agrupar facturas vigentes por `issued_at` en `America/Guayaquil` y contar sabores vendidos como SKU o como opción según sus cantidades. El panel usa la misma selección de facturas para ventas, productos y totales por forma de pago.

### Pseudocódigo: INFERIDO

```text
cerrarVenta(actor, pedido, intento, revisión, huellaCotización, medio):
  autorizar actor y validar entrada de demostración
  tx = client.transaction("write")
  buscar intento dentro de tx
  si existe:
    exigir mismo actor, pedido y huella canónica de la solicitud
    devolver rechazo guardado o factura guardada
  cargar pedido editable autorizado con revisión esperada
  si ya tiene factura: devolver conflicto con su folio, sin cobrar
  leer catálogo, recetas y configuración vigentes
  calcular montos y exigir que coincida la cotización mostrada
  validar canje bajo el mismo bloqueo y consolidar demanda por insumo
  comprobar stock antes de evaluar el medio
  evaluar pago con regla local y datos ficticios
  si rechazado:
    guardar REJECTED con esta clave, importe y motivo
    confirmar tx y devolver rechazo
  congelar detalle
  por insumo: UPDATE stock WHERE stock >= demanda, exigir una fila
  guardar salidas, pago APPROVED y estado inicial de cocina
  incrementar contador con UPDATE ... RETURNING, exigir una fila
  insertar factura con snapshots y variación de puntos
  confirmar tx y devolver folio

anularFactura(admin, folio, motivo):
  autorizar administración y validar motivo
  tx = client.transaction("write")
  leer factura
  si ya anulada: devolver la anulación persistida
  marcar void_at, void_by, void_reason WHERE void_at IS NULL
  exigir una fila, leer salidas originales por pedido
  por salida: incrementar stock en -delta e insertar movimiento VOID
  confirmar tx y devolver anulación
```

En ambos flujos se revierte ante un fallo previo al commit y se cierra el handle en `finally`. Si la respuesta del commit es incierta, una transacción nueva vuelve a consultar la clave del intento o el folio antes de repetir. Si Turso sigue inaccesible, caja muestra confirmación pendiente. Los reintentos por contención son acotados, fuera de la transacción y con la misma clave. Un rechazo conserva el intento sin tocar contador, stock, puntos ni cocina. Una anulación conserva el pago histórico y lo presenta como revertido en la operación simulada. El filtrado por factura vigente aplica ese cambio en la misma confirmación.

### Pruebas mínimas del todo o nada: INFERIDO, pendientes de ejecución

| Prueba | Aserciones sobre la BD |
|---|---|
| Cierre aprobado y rechazo seguido de nuevo intento | Aprobado crea exactamente un pago, una factura y una salida por insumo. Rechazado persiste una vez aunque se reenvíe, y deja el pedido abierto y el contador intacto. Una nueva clave permite aprobar. |
| Rollback de cierre | Forzar fallo después de descontar el primer insumo, después de avanzar el contador y después de insertar la factura antes del commit. Desde otra conexión comparar detalle, existencias, pagos, movimientos, folios, cocina y puntos con el estado previo. |
| Dos solicitudes con dos conexiones | Dos pedidos por el último insumo dejan una sola venta y stock cero. Dos pedidos con stock suficiente dejan dos folios consecutivos. Dos solicitudes sobre el mismo pedido, con claves iguales o distintas, dejan un solo aprobado y un folio. La reutilización de clave con otro contenido devuelve conflicto. |
| Confirmación perdida | Descartar la respuesta de un cierre confirmado y reenviar con la misma clave. Recuperar el mismo folio y verificar que no cambiaron los totales ni el stock por segunda vez. |
| Anulación y rollback de anulación | Cambiar la receta tras vender y forzar fallo tras reponer el primer insumo. Todo debe quedar como estaba antes de anular. Luego disparar dos anulaciones simultáneas: una devolución por insumo original, mismo folio, pago histórico conservado y venta excluida de cocina, panel y puntos. |
| IVA, catálogo y canje | Verificar el caso 7/1/8 y un cambio de precio o tasa entre cotización y cierre. Con saldo para un helado, dos canjes concurrentes permiten uno. Forzar fallo tras registrar el canje para comprobar que el saldo y stock quedan intactos. |

El plan es ejecutar estas comprobaciones con Vitest sobre el mismo esquema en libSQL local. En Vercel con una base Turso aislada, repetir la contención, el rollback y la recuperación tras pérdida de respuesta, usando solicitudes independientes. El caso local comprueba las invariantes del esquema y flujo. El remoto comprueba el transporte y el comportamiento de la ruta desplegada.

### Criterios de entrega

| Criterio | Resultado | Evidencia |
|---|---|---|
| Veredicto y problemas concretos | Entregado, omisiones **PROBADAS**, efectos **INFERIDOS** | Nueve hallazgos, `brief.md:51–59` y referencia SDK |
| Esquema y nueve extras | Diseñado, **INFERIDO** | 16 tablas y cobertura enumerada, `brief.md:18–29` |
| Cerrar venta y anular factura | Diseñados, **INFERIDO** | Pseudocódigo y límites de transacción, `brief.md:10,21–23,55` |
| Pruebas de atomicidad | Definidas, ejecución pendiente | Seis grupos con aserciones, `brief.md:10,59` |

**Alcance verificado.** Codex realizó la revisión independiente. Leí el brief y las reglas globales en UTF-8. `git status --short --branch` confirmó que la carpeta de trabajo está fuera de un repositorio. Contrasté solo lectura, privacidad, evidencia e implementación pendiente con `AGENTS.md:21,28,32,38–44,64,72`. La validación se limita al borrador y a la documentación. La ejecución local y remota quedan pendientes de implementación. No modifiqué archivos ni realicé operaciones de escritura en Git.

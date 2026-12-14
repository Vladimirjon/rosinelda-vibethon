# Plan VibeThon 2026, Rosinelda (para aprobar)

> **Plan inicial, escrito antes de programar.** Se conserva como registro de decisiones. Lo que se construyó está en el [README](../README.md) y el diseño final, en [DESIGN.md](DESIGN.md).

Fuentes: bases oficiales (PDF), guía visual recibida, auditoría de datos de Codex (`datos.md`), propuesta de arquitectura de Claude Opus y propuesta de diseño de Antigravity (`diseno.md`). Lo marcado *inferencia* no viene de un documento oficial.

## Decisiones acordadas

1. **Precio con IVA incluido.** Lo que ve el cliente en la carta es lo que paga; la factura separa subtotal e IVA (15 %). Coinciden Opus y Codex. Antigravity sugería lo contrario (base sin IVA); lo descarté porque cuadra peor al centavo.
2. **Medios originales fuera de git.** Carpeta `docs/material/` ignorada por git, con un README que explica cómo obtenerlos; en el repo solo van versiones optimizadas. Motivos verificados en la documentación de GitHub: bloquea archivos de más de 100 MiB (dos de tus videos pesan 336 MB y 211 MB) y recomienda repositorios de menos de 1 GB (son 1,2 GB). Vercel Blob gratis da 1 GB de almacenamiento y corta el acceso si se supera.
3. **Crear repositorio público e issues en el minuto cero del cronómetro**, no antes. Así el historial de commits nace dentro de las 72 horas.
4. **Young Serif (títulos) y Source Sans 3 (texto)**, alojadas en el proyecto, en lugar de Myriad Pro (comercial, repo público); ya no se usa Open Sans.
5. **El README debe decir qué IA usaste** (lo piden las bases). Tu regla de no poner atribución de IA se mantiene en commits, PRs e issues; en el README va solo como sección de proceso.

## Stack (fijar versiones exactas en la hora 0)

Next.js (App Router) + TypeScript, Tailwind + shadcn/ui, Drizzle + libSQL sobre Turso, Vercel Blob, zod, Vitest, pnpm. Sin librería de gráficos (barras en SVG). QR con una librería local, porque las bases prohíben APIs externas. Costo: todo en planes gratis; nada dispara cobro si no subes de plan.

## Venta "todo o nada" (la pieza crítica del filtro)

Se resolvió una diferencia entre agentes: Opus proponía `batch`, Codex una transacción de escritura. **Elijo la transacción de escritura** porque Codex la verificó en la documentación de Turso y permite comprobar cada paso; la base de datos además lleva restricciones como segunda red (stock no negativo, folio único, un solo pago aprobado por pedido). Límite documentado: 5 segundos, de sobra si Vercel y Turso están en la misma región.

Reglas de Codex que se adoptan:
- Un pago rechazado se guarda y el pedido sigue abierto; una aprobación crea pago, factura, movimientos de stock y folio en la misma transacción.
- El folio se incrementa dentro de la transacción; clave de reintento para que el doble clic no duplique.
- Anular marca la factura una sola vez y devuelve exactamente lo que salió, aunque la receta haya cambiado.
- El detalle del pedido guarda copia del nombre y precio al vender.

Detalle completo del esquema (16 tablas), pseudocódigo y pruebas: `datos.md`.

## Diseño

Contrastes verificados por mí (calculados): marrón #61340E sobre blanco 10,5, sobre amarillo 7,3, sobre beige 5,9, sobre celeste 5,8; blanco sobre rojo #BB1F34 6,3; marrón claro #875C38 sobre blanco 5,8. **No usar** marrón claro sobre beige (3,3) ni blanco sobre celeste, beige o amarillo (menos de 1,9). Botón principal en rojo, uno por pantalla. Detalle: `DESIGN.md` y `diseno.md`.

## Calendario

Día 1: base, accesos, catálogo, caja y cierre de venta. Día 2: pago, facturas, inventario, panel, sitio público, Vibe Pack y la puerta de admisión (hora 40). Día 3: los 9 extras en orden, pruebas, README y video. Código congelado en la hora 60.

El Vibe Pack está completo (guía visual, logo SVG y fuente): no existe stream de inauguración ni se espera nada más de los organizadores. No hay animación oficial, así que elegimos una: **bola que cae a la copa** (resorte de 400 ms) al agregar un producto y en "Arma tu copa", con alternativa sin movimiento. El constructor ("Arma tu copa") se verá en 3D o con imágenes, aún por decidir. Va como componente propio desde el día 1. Las bases hablan de 3 colores y la guía trae 7: usamos los 7 de la guía, que es lo recibido.

## Quién hace qué

Codex: base de datos, venta, facturas, panel, cocina, puntos. Antigravity: caja, inventario, sitio público, constructor, gráficos. Copilot: tareas pequeñas de interfaz. Claude: revisa cada entrega contra su "Terminado cuando", integra y verifica. Tú: cuentas, la puerta de admisión, el video y el envío.

Los issues están en `ISSUES.md`.

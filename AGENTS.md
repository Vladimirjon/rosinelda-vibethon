# Reglas para quien trabaje en este repositorio (personas y agentes)

Idioma: español de Ecuador en interfaz, documentación, issues, commits y comentarios. El código (nombres de variables y funciones) en inglés.

## Texto
- Nunca usar el punto medio ni el guion largo en ningún texto (interfaz, documentos, commits, comentarios). Usar coma, dos puntos, paréntesis o punto. Antes de dar algo por terminado, buscar esos dos caracteres.
- Frases cortas, sin mayúsculas sostenidas, sin explicar lo que ya se ve.

## Git
- Ramas `tipo/NN-descripcion`, con NN el número del issue. Un pull request por issue, que cita su "Terminado cuando".
- Conventional Commits en español. Commits pequeños y frecuentes (el historial se evalúa).
- Nunca push directo a `main`, nunca force push, nunca `git add .`: nombrar los archivos.
- Nunca atribución de IA en commits, pull requests ni issues (sin `Co-Authored-By` ni "Generated with"). El uso de IA se documenta en el README.

## Producto
- Todo funciona contra la base de datos (Turso). Nada escrito en el código ni pantallas simuladas.
- Dinero en centavos (enteros). El precio de catálogo incluye IVA (15 %, configurable en `settings`).
- Una venta se guarda completa o no se guarda (transacción de escritura, ver `docs/datos.md`).
- Los tokens viven solo en variables de entorno. Nunca en el repositorio, ni en capturas, ni en issues.
- No se usan APIs externas. Sin datos reales de personas ni tarjetas.
- Fuentes: Source Sans 3 (texto) y Young Serif (títulos), alojadas en el proyecto. Myriad Pro es comercial y no se sube.
- Sistema de diseño en `docs/DESIGN.md`. Los 7 colores de la guía con su HEX exacto; el rojo solo para cobrar y para confirmar una anulación.

## Verificar antes de decir "listo"
- Lint, tipos, pruebas y build en verde.
- Abrir la interfaz en 375, 768, 1024 y 1280 px: sin desbordes, sin recortes, controles táctiles de 48 px o más, foco visible, sin errores de consola.
- Probar el flujo en la URL de producción, no solo en local.

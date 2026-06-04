# Neon Rift Arena

Juego web online hecho para GitHub + Render: lobby, salas por código, amigos locales, chat, bots, rankings, 4 clases, 4 mapas, misiones, logros, configuración completa y combate dinámico en canvas.

## Qué trae

- Servidor Node.js sin dependencias externas.
- WebSocket propio para partidas en tiempo real.
- Lobby con lista de salas online.
- Crear sala, unirse por código y partida rápida.
- Sistema de amigos local: agregar nombres, ver online e invitar a la sala.
- 4 clases: Vanguard, Striker, Ranger y Bulwark.
- 4 mapas grandes: Muelle Rift, Templo Prisma, Bazar Solar y Reactor Helado.
- Bots con IA simple para llenar partidas.
- Chat de sala.
- Ranking por partida.
- Progreso local: XP, monedas, rango, nivel, misiones y logros.
- Configuración de gráficos, volumen, música, partículas, pantalla, accesibilidad y teclas.
- Listo para Render con `render.yaml`.

## Cómo jugar local

1. Instalá Node.js 20 o superior.
2. Abrí una terminal en la carpeta del proyecto.
3. Ejecutá:

```bash
npm install
npm start
```

4. Entrá en Chrome a:

```text
http://localhost:3000
```

## Controles

- WASD o flechas: moverse.
- Mouse: apuntar.
- Click izquierdo: disparar.
- Shift: sprint.
- Espacio: dash.
- Q: habilidad.
- R: recargar.
- Tab: ranking.
- Enter: chat.
- Escape: pausa.

Todos los atajos se pueden cambiar desde Configuración.

## Cómo subir a GitHub

1. Creá un repositorio nuevo en GitHub.
2. Subí todos los archivos de esta carpeta, no subas el ZIP dentro del repo.
3. Verificá que existan estos archivos en la raíz:
   - `server.js`
   - `package.json`
   - `render.yaml`
   - `public/index.html`

## Cómo subir a Render

1. Entrá a Render.
2. New + Web Service.
3. Conectá tu repo de GitHub.
4. Configuración recomendada:
   - Runtime: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
5. Crear servicio y abrir la URL que te da Render.

## Límites importantes

Este proyecto está pensado para ser liviano, editable y fácil de desplegar. El login guarda progreso local en el navegador, no es autenticación real con contraseña/base de datos. Para cuentas reales, ranking global permanente y anti-cheat serio, agregá una base de datos y auth segura.

## Estructura

```text
neon-rift-arena/
├─ server.js
├─ package.json
├─ render.yaml
├─ public/
│  ├─ index.html
│  ├─ css/style.css
│  ├─ js/app.js
│  ├─ js/net.js
│  ├─ js/renderer.js
│  ├─ js/audio.js
│  └─ js/storage.js
└─ docs/
```

## Ideas para expandir

- Guardar usuarios en Postgres o Redis.
- Sistema de clanes.
- Tienda cosmética permanente.
- Nuevos mapas por JSON.
- Eventos semanales.
- Matchmaking por MMR.
- Replays y espectador.

# 🧠 Sabiondo: trivia con amigos desde el celular

Juego de preguntas y respuestas para el celular. Se gira una ruleta de categorías, todos responden la misma pregunta a la vez y gana quien acierta más rápido.

- **572 preguntas** escritas a mano en **13 categorías**, y matemáticas de cálculo mental generadas sin límite.
- **Anatomía** es la categoría más grande (99 preguntas) y ocupa **dos porciones** de la ruleta, así que sale el doble.
- **Salas con código QR**: quien crea la sala muestra un QR y los demás lo escanean con la cámara del teléfono para entrar directo.
- **Código de 5 letras**, para unirse sin escanear.
- **Partida rápida online**: te empareja con otros jugadores conectados. Si no aparece nadie en unos segundos, entra un bot para que puedas jugar igual.
- **Práctica en solitario**: modo *Supervivencia* con 3 vidas y récord guardado, o *Entrenar una categoría* con 10 preguntas.
- Se instala como app (PWA): en el celular, menú del navegador → «Añadir a pantalla de inicio».

| Categoría | Preguntas |
|---|---|
| 🫀 Anatomía | 99 |
| 🏛️ Historia | 50 |
| 🌍 Geografía | 44 |
| 🧠 Cultura general | 42 |
| 📖 Lengua | 42 |
| 🧬 Biología | 40 |
| 🎨 Arte | 38 |
| ⚽ Deportes | 38 |
| 💰 Economía | 38 |
| 💡 Curiosidades | 38 |
| ➗ Matemáticas | 36 + infinitas generadas |
| 🎬 Cine | 36 |
| 📺 TV | 31 |

## Cómo se juega

1. Uno toca **«Crear sala con amigos»**. Aparecen un QR y un código.
2. Los demás escanean el QR con la cámara del celular, tocan **«Escanear QR»** o escriben el código en **«Tengo un código»**.
3. El anfitrión elige las rondas (5, 10, 15 o 20), los segundos por pregunta y las categorías. También puede añadir bots.
4. En cada ronda gira la ruleta y todos responden la misma pregunta.
5. **Puntos**: 500 por acertar, hasta 500 más según la rapidez y un bono por racha (+50 por acierto seguido, máximo +250). **La última ronda vale el doble.**
6. Al final aparece un podio, y el anfitrión puede empezar otra partida con el mismo grupo.

## Ejecutar en tu computadora

Necesitas [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install
npm start
```

Abre <http://localhost:3000>. Para jugar con celulares en la **misma red Wi‑Fi**, abre `http://IP-DE-TU-PC:3000` en cada teléfono. El QR de la sala ya apunta a esa dirección.

> El botón «Escanear QR» dentro del juego usa la cámara solo si la página está en **HTTPS** (como al publicarlo en internet). Sin HTTPS, escanea el QR con la app de cámara del teléfono, que funciona siempre.

## Publicarlo en internet para jugar online

El juego es un servidor Node.js con WebSockets, así que funciona en cualquier servicio que los admita:

- **Render** (tiene plan gratis): crea un *Blueprint* apuntando a este repositorio. El archivo `render.yaml` ya está configurado.
- **Railway / Fly.io / un VPS**: usa el `Dockerfile` incluido, o `npm install && npm start`. El puerto se toma de la variable `PORT`.

Una vez publicado, comparte la dirección (por ejemplo `https://sabiondo.onrender.com`). Los QR y los enlaces de invitación usan esa dirección automáticamente.

## Estructura

```
server/
  index.js       Servidor HTTP + Socket.IO, API y generación del QR
  rooms.js       Salas, emparejamiento, bots, rondas y puntuación
  questions.js   Categorías, banco de preguntas y generador de matemáticas
data/preguntas/  Un JSON por categoría: [pregunta, correcta, mal1, mal2, mal3]
public/          App del celular (HTML/CSS/JS), manifest, service worker e íconos
test/            Pruebas del banco de preguntas y de partidas multijugador
```

### Añadir preguntas

Edita el archivo de la categoría en `data/preguntas/`. Cada pregunta es una lista donde **la primera opción es la correcta**; el juego mezcla el orden al mostrarla:

```json
["¿Cuál es el hueso más largo del cuerpo humano?", "Fémur", "Tibia", "Húmero", "Peroné"]
```

Después ejecuta `npm test`, que revisa que no haya opciones ni preguntas repetidas.

## Pruebas

```bash
npm test
```

Comprueban el banco de preguntas y simulan partidas reales por WebSocket: sala privada completa, emparejamiento online, bot automático y reconexión.

## Seguridad del juego

El servidor decide la pregunta, el tiempo y los puntos. La respuesta correcta no se envía a los celulares hasta que termina la ronda, así que no se puede ver antes en el código de la página.

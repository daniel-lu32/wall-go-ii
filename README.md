# Hedgerow

A walled-garden strategy game for 2 or 3 players. Create a room, send the link
to your friends, and play in the browser on a phone or a computer. You can also
play on one device, against the computer or passing it around.

Each turn you move one of your pieces and then plant a hedge beside it. When
every garden belongs to one player at most, the game ends. Your score is the
total size of the gardens your pieces stand in.

The rules follow the 2- and 3-player game in the
[Wall Go II guide](https://www.puzzlthink.com/en/wallgo-2/guide). The name, art
and interface are this project's own.

## Play

```sh
npm install
npm start
```

Open <http://localhost:8787>. Friends on the same Wi-Fi can join at
`http://<your computer's local IP>:8787`. To play over the internet, deploy the
game (below).

## Share a link over the internet

### Cloudflare (free, permanent)

The `worker/` folder runs the same game on Cloudflare Workers. Each room is a
SQLite-backed Durable Object, which the free plan includes.

```sh
npx wrangler login      # opens a browser to sign in to Cloudflare
npm run cf:deploy       # prints https://hedgerow.<your-subdomain>.workers.dev
```

Run `npm run cf:dev` to try the Cloudflare version locally first. Rooms are
stored, so they survive restarts. A room nobody has used for 3 days is deleted.

### A quick tunnel from your computer (temporary)

```sh
brew install cloudflared
npm start
cloudflared tunnel --url http://localhost:8787   # prints a trycloudflare.com link
```

The link works only while both commands keep running. Rooms on the Node server
live in memory, so stopping it ends any games in progress.

## Rules

| | 3 players | 2 players |
|---|---|---|
| Pieces each | 1 hare, 1 hedgehog | 2 hares, 2 hedgehogs |
| Setup | Place one piece at a time, in the order 1-2-3-3-2-1, on any empty plot | Hedgehogs start on fixed plots (first player B2 and F6, second F2 and B6). Hares are placed in the order 1-2-2-1 |
| Shears | One use per game: cut one hedge in a piece's path, so it can reach a plot it otherwise could not | None |

- Turn order is drawn at random for each game. Movement starts with the first
  player and follows the same order.
- **Hare**: moves 1 or 2 plots in a straight line.
- **Hedgehog**: moves 1 plot, and may turn 90° for 1 more. It can reach any of
  the 8 plots around it. A diagonal is open if either route to it is open.
- Pieces never pass through hedges or other pieces. You must move: a piece that
  cannot move cannot be chosen, and a player who cannot move is skipped.
- After moving, plant a hedge on a free side of the piece you moved. The
  garden's outer border already counts as a hedge.
- The game ends when no garden holds pieces of more than one player, or when
  nobody can move. You score the plots of every garden your pieces are in, and
  each garden counts once. Ties go to the player with the largest single garden;
  if that ties too, the win is shared. If the game ends because nobody can move,
  a garden still shared with rivals scores 1 point per piece.
- Turn timer (off, or 30 to 180 seconds; 90 by default): when time runs out,
  the game plays a random legal move and hedge for you. This also applies
  during setup.

## Features

- Online rooms with short codes and invite links. Players who drop out rejoin
  their own seat, and anyone else who opens the link watches.
- Computer players can fill an empty seat, or take over for someone who left.
- One-device games for 2 or 3 people, against the computer or passing it around.
- Keyboard play (arrow keys, Enter, Escape), light and dark themes that follow
  your system setting, a sound switch, and reduced motion.

## Code

| Path | What it is |
|---|---|
| `public/js/engine.js` | The rules. Pure functions shared by the browser and the servers |
| `public/js/bot.js` | The computer player |
| `public/js/room.js` | Seats, timers and computer turns around one game, used by both servers and by one-device games |
| `public/js/board.js`, `app.js` | The SVG board and the interface |
| `server/node.js` | Node server: static files plus WebSockets at `/ws/<CODE>` |
| `worker/index.js`, `wrangler.jsonc` | The same server on Cloudflare Workers and Durable Objects |

`npm test` runs the rules, room and end-to-end tests. Those need Node 22 or
later; the server itself runs on Node 20. To test a server that is already
running, such as `npm run cf:dev`:

```sh
HEDGEROW_URL=http://127.0.0.1:8787 node --test test/server.test.js
```

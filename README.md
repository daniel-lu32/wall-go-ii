# Genius Games

A salon of mind games (bluffing, bargaining, deduction and betrayal) to play with friends in the browser. Each game is
a **Main Match** (a party game for a group) or a **Death Match** (a tense duel). Open a table, share the four-letter
code, and fill empty seats with computer players if you are short.

- **Frontend**: Next.js 16 (App Router, TypeScript, Tailwind CSS 4), exported as static files and served by Cloudflare.
- **Backend**: Python 3.13, FastAPI + WebSockets. It runs every game on the server, so hidden information (hands,
  tiles, roles, votes) never reaches a player who shouldn't see it.
- **Accounts and stats**: Supabase (Auth + Postgres). Optional: without it, everyone plays as a guest and stats live in
  memory until the server restarts.

The game rules are adapted from matches on Korean strategy game shows (2013–2015). Names, art and presentation are
original; this is an unofficial fan project.

---

## Morning checklist (to go live)

The frontend is already deployed at **https://genius-games.daniellu345.workers.dev**. It needs the game server:

### 1. Supabase (accounts and saved stats), about 5 minutes

1. Create a project at [supabase.com](https://supabase.com) (pick the **West US (Oregon)** region; it is next to the
   Render server).
2. **Authentication → Sign In / Providers**:
   - Turn on **Allow anonymous sign-ins**. Guests start as anonymous users and keep their stats when they later sign in.
   - Email is on by default. For a hobby site you can turn off **Confirm email**; otherwise Supabase's built-in mailer
     sends only a few emails an hour.
   - Optional: **Google**. Create an OAuth client in Google Cloud Console and paste its ID and secret. Also turn on
     **Manual linking** so a guest can attach Google to their account.
3. **Authentication → URL Configuration**: set **Site URL** to `https://genius-games.daniellu345.workers.dev` and add
   `https://genius-games.daniellu345.workers.dev/**` and `http://localhost:3000/**` to the redirect URLs.
4. Collect three values:
   - **Project URL** (Project Settings → Data API), for example `https://abcd1234.supabase.co`.
   - **Publishable / anon key** (Project Settings → API Keys). It is safe in the browser.
   - **Database connection string**: click **Connect** at the top → **Session pooler** → URI, then fill in your
     database password. It looks like
     `postgresql://postgres.abcd1234:PASSWORD@aws-0-us-west-1.pooler.supabase.com:5432/postgres`.

You do **not** need to run any SQL: the API creates its tables (in a private `gg` schema, with row level security on)
the first time it starts. The schema is in `backend/app/store/schema.sql` if you want to read it.

### 2. Render (the Python game server), about 5 minutes

1. Sign in at [render.com](https://render.com) with GitHub.
2. **New → Blueprint**, choose this repository. Render reads `render.yaml`.
3. When it asks for values, paste `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_ANON_KEY` from step 1. (Leaving them
   empty also works: guests only, nothing saved.)
   Render also asks for `SUPABASE_JWT_SECRET`: leave it empty unless your Supabase project is an older one that still
   lists a **Legacy JWT secret** under Project Settings → JWT Keys (new projects sign tokens with keys the server
   fetches on its own).
4. Deploy. When it is live, open `https://<your-service>.onrender.com/api/health` and check it says `"ok": true` and
   `"store": "postgres"`.
5. Site statistics: Render generates a `STATS_KEY`. Copy it from the service's **Environment** tab, open
   `https://genius-games.daniellu345.workers.dev/stats` and paste it once (the browser remembers it).

The free plan sleeps after 15 idle minutes; the site shows "waking the game server" for up to a minute on the next
visit. The **Starter** plan ($7/month) stays awake. Switch plans in the Render dashboard whenever you like.

### 3. Point the frontend at the server

If Render named the service exactly `genius-games-api`, the deployed frontend already points at
`https://genius-games-api.onrender.com`, and you're done. Otherwise, put your URL in `frontend/.env.production` and
redeploy:

```bash
npm install            # once, at the repo root (installs wrangler)
npm run deploy:web     # builds the static site and uploads it to Cloudflare
```

### Site statistics

`/stats` shows visitors, page views, where visits come from, devices, new players and, per game, tables opened, games
started and finished, practice versus multiplayer, average length, seats taken by people and by computer players,
skips and chat. Counting is anonymous: a visitor is a keyed hash of the day, address and browser that changes every
day, so visits can't be linked across days. No cookies are set and no addresses are stored. Browsers that send Do Not
Track or Global Privacy Control are not counted. Counts are buffered in memory and written once a minute in a single
batch, so traffic costs the database almost nothing. Raw visit rows are deleted after 400 days.

### 4. Retire the old Hedgerow site (optional)

`hedgerow.daniellu345.workers.dev` still serves the old Wall Go game (its code is in git history, commit `3046cbc`).
Delete it from the Cloudflare dashboard (Workers & Pages → hedgerow → Settings → Delete) once the new site works.

---

## Local development

```bash
# API on http://localhost:8000 (in-memory store, guest logins)
cd backend && uv sync && uv run uvicorn app.main:app --reload --port 8000

# Site on http://localhost:3000
cd frontend && npm install && npm run dev
```

Tests:

```bash
cd backend && uv run pytest -q     # every game is played to the end by bots, plus API/WebSocket tests
cd frontend && npx next build      # type-checks and builds the static site
```

## How it fits together

```
browser ── static pages (Cloudflare) ─────────────────────────────────────────────
   ├── GET /api/config, /api/leaderboard, /api/players/... ──► FastAPI ──► Postgres (Supabase)
   └── one WebSocket /ws: auth → lobby, rooms, moves, chat ──► Hub/Rooms ──► Game state machines
```

- `backend/app/games/*.py`: one file per game, a plain state machine (`setup`, `act`, `timeout`, `view(seat)`,
  `bot_action`, `results`). `view(seat)` is the only way state leaves the server, which keeps secrets secret.
- `backend/app/realtime.py`: connections, rooms, seats, bots, timers, chat (with private whispers), lobby presence.
  One process holds every room in memory; it comfortably serves hundreds of concurrent players. Outgoing messages go
  through bounded per-connection queues, so a slow phone can't stall a table.
- `backend/app/store/`: profiles, match history, per-game stats and OpenSkill ratings, written in one transaction per
  match.
- `backend/app/analytics.py`: anonymous visit and usage counters, flushed to `gg.visits`, `gg.usage_daily` and
  `gg.online_daily` once a minute; `/api/stats` (needs `STATS_KEY`) feeds the `/stats` page.
- `frontend/src/games/<id>/`: each game's table UI (`View.tsx`) and card art (`Art.tsx`); `catalog.ts` holds names and
  rules; `meta.json` (player counts and options) is generated from the backend with `npm run meta`.

### Adding a game

1. `backend/app/games/<id>.py`: subclass `Game`, register it in `games/__init__.py`.
2. `npm run meta`, so the frontend sees its player counts and options.
3. Add it to `frontend/src/games/catalog.ts`, write `View.tsx` and `Art.tsx`, register both in `registry.tsx`.
4. `uv run pytest -q` plays it to completion with bots, many times, at every player count.

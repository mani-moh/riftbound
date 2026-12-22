# Riftbound: Omni-Extraction

Browser-based 3D extraction shooter and survival/crafting game. The full v40 project export is tagged `v40-original`; working code and offline QA live here.

## Local setup

Use the pinned Node.js version from `.nvmrc` (Node 24.24.0). From the repository root:

```bash
nvm install 24.24.0
nvm use 24.24.0
npm install
npx playwright install chromium # on fresh Linux hosts; ARM64 is supported
npm run dev
```

Open `http://localhost:5173/`. This build is self-contained: fonts and three short synthesized original music tracks are bundled locally; normal play does not request Google Playground or an asset CDN. Game saves use the v2 local-storage schema.

## Build and verification

```bash
npm run build           # TypeScript + Vite production bundle
npm run test:sanity     # all 22 registered F9 engine/integration checks
npm run qa               # sanity checks + fresh ARM/WebGL production browser journey
npm run build:portable  # one-file offline HTML in playtest/index.html
npm run qa:portable      # full browser journey using that standalone file
```

## Live hosting (local-first)

The game always runs in the player's browser; the server only stores versioned
game bundles and private save backups. See `HANDOFF.md` for the full design,
security model, and next steps.

```bash
npm run build:live     # production live bundle + generated status data
npm run deploy:live    # atomically promote dist/ to a versioned release
RIFTBOUND_PAIRING_TOKEN=<secret> npm run start:live   # server on 127.0.0.1:8787
```

Server/save regression suites: `npm run test:live-server` (11 tests),
`test:deploy-live`, `test:cloud-save`, `test:save-restore`, `test:status`.
The server binds to loopback by default — front it with a TLS reverse proxy
before any public exposure, and never commit or log the pairing token.

`npm run qa` runs its own isolated Chromium browser on SwiftShader WebGL2 and binds a temporary Vite preview to loopback `127.0.0.1:4173`. It exercises the menu, Citadel, 3×3 crafting modal, build mode, and F9, rejects uncaught browser errors and external network requests, and verifies the exact 22/22 test labels. It also checks menu clipping at laptop (1024×600) and phone portrait/landscape dimensions (390×844 and 844×390). Timestamped reports/screenshots are kept in the ignored `qa-screenshots/` directory.

## Controls

- `WASD` + mouse: move/look; `Space`: jump; `Shift`: sprint; `C` or `Ctrl`: crouch.
- `B`: build; `K`: Citadel command; `Tab`: inventory; `M`: map; `Esc`: close/back.
- `E`: interact; `LMB`: fire/mine/place; `R`: reload or rotate in build mode; `F9`: diagnostics.

The locally trusted `.agents/skills/` folder contains the game-development skill pack and `riftbound-visual-qa`; install with `npx skills add gamedev-skills/awesome-gamedev-agent-skills -y` and run `hermes skills trust "$PWD"` when setting up a fresh clone.

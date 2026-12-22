# HANDOFF — Riftbound: Omni-Extraction

Continuation brief for any agent (or human) picking up this project. Read this file
and `README.md` first. Last verified green gate: 2026-12-22 (all suites, see
"Verification" below).

## 1. What this project is

Browser-based 3D extraction shooter / survival-crafting game ("Riftbound:
Omni-Extraction"). Stack: Vite 7 + React 18 + TypeScript + react-three-fiber +
Zustand + Howler + Tailwind. The original v40 project export is tagged
`v40-original`; all work since is on branch `preview-sprint-0`.

The product owner (user) has delegated full product/technical authority:
"You are the product manager and the lead of this development studio. You can
make any decisions you like on your own." Decisions do not need pre-approval,
but standing rules below are absolute.

## 2. Non-negotiable user rules

1. **STRICT $0 BUDGET.** Never purchase, subscribe to, or rely on any paid API,
   paid MCP, or paid asset pack. Only $0 open-source tools, CC0 assets,
   free-tier APIs, and the user's existing free quotas.
2. **Phases run in order, 0 → 6.** Never claim a phase is complete unless every
   acceptance criterion of that phase is done. Partial/foundation work is NOT
   phase completion — this was explicitly corrected by the owner before.
3. **Always run the `riftbound-visual-qa` skill after UI, rendering, or
   gameplay edits** before reporting completion. The QA journey must stay 22/22.
4. **Git is the backup.** Commit and push reviewed/verified work; keep history
   clean; never force-push; never commit secrets or unrelated files.
5. **Owner's internet is metered.** Prefer small deltas over re-downloads; keep
   any transfers small.
6. **Report status with a visual/actual view** of build/test/change/blocker
   state whenever pausing for the owner (see `public/status/` dashboard +
   `npm run generate:status`).

## 3. Architecture invariants (from the v40 master prompt)

- **Shrink `Game.tsx` — never grow it.** New game systems go in `systems/*.ts`,
  UI state in Zustand stores (`stores/`), scene and UI strictly separated.
  `Game.tsx` is still ~400 KB and needs continued extraction.
- **Every new persistent field must migrate/default cleanly** so existing
  `localStorage` saves never break (v2 schema, see `systems/saveSchema.ts`).
- **Never re-add a narrow width cap to `MenuOverlay`**; overlays stay responsive
  (checked at 1024×600, 390×844, 844×390).
- **Never collide with existing keybinds**; every modal closes on Escape and
  hands Pointer Lock back cleanly.
- **Reset active modes** (build mode, modals, etc.) on sector switch,
  extraction, death, and quit-to-menu.
- **Real `.glb` first, sculpted PBR fallback** — assets must be optimized,
  free/CC0, with provenance recorded (CC0 Poly Haven pipeline exists:
  `npm run assets:cc0`).
- **Audio:** Freesound CC0 filter only. DO NOT USE Udio or Meta AudioCraft.
- **Quality sprints before new features:** do not blindly add "Pass 31+"
   features; finish quality-overhaul sprints and get owner playtest sign-off
   per sprint.

## 4. Current state (as of this commit)

Committed history: baseline import (`v40-original`) → CC0 asset pipeline →
Zustand extraction series (menu/overlay state, station modal, game session,
build toolbar) → overlay-reset on raid start → Workbench UX → menu footer.
All reviewed by independent subagent reviewers.

**This commit adds the local-first live-host stack (previously uncommitted):**
- `server/live-server.mjs` — dependency-free Node static-release + save server.
- `scripts/deploy-live.mjs` — atomic release promotion with fail-closed
  status/version validation.
- `scripts/run-live.mjs` — server launcher (loopback by default).
- `scripts/project-status.mjs` + `public/status/index.html` — visual project
  status page (build info, test counts, host online/offline).
- `systems/cloudSaveClient.ts` — browser-side private save-backup client
  (local-first; cloud is optional backup).
- `components/LiveServices.tsx` — in-game live-services panel (pairing,
  save sync status, version).
- `App.tsx`, `vite.config.ts`, `saveSchema.ts`, `package.json` — live-mode
  integration (version polling, save hooks, scripts).
- Regression tests: `scripts/test-live-server.mjs` (11 tests),
  `test-deploy-live.mjs`,  `test-cloud-save.mjs`, `test-save-restore.mjs`,
  `test-project-status.mjs`.

### Live-host design (owner's requirement)

> The game should run on my PC; only updated game files and save files go to
> your server.

- **Local-first:** all gameplay executes in the player's browser. NOTHING is
  simulated server-side.
- Server stores **versioned game bundles** (`RIFTBOUND_DEPLOY_ROOT`, default
  `.live-deploy/`, gitignored) and **private save backups**
  (`RIFTBOUND_DATA_DIR`, default `.live-data/`, gitignored, mode 0700).
- **Security model** (all enforced + regression-tested):
  - Pairing-token auth: token required to start; stored hashed (SHA-256),
    sent by the client over `POST /api/session`, rate-limited on failure,
    HttpOnly session cookie (secure unless `RIFTBOUND_SECURE_COOKIES=false`).
  - Cross-site protection: Origin checks on mutations even without a
    configured public origin; body-size limit; JSON content-type check.
  - Path containment: no traversal, no symlink escapes (lstat+realpath on
    deploy root/releases/assets and every served path), no source/`.git`/
    `.env`/data exposure, no compressed-symlink escapes.
  - Cache correctness: Vite-hashed assets immutable, stable names revalidate.
  - Save schema validation on write; quota-safe restore keeps the previous
    save if a write fails; failed session-store writes never poison the
    persistence queue.
  - Release promotion fails CLOSED if status/version metadata is missing or
    malformed.
- **Env vars** (see `scripts/run-live.mjs`): `RIFTBOUND_PAIRING_TOKEN`
  (required), `RIFTBOUND_PORT` (8787), `RIFTBOUND_DEPLOY_ROOT`,
  `RIFTBOUND_DATA_DIR`, `RIFTBOUND_PUBLIC_ORIGIN`,
  `RIFTBOUND_SECURE_COOKIES`, and for deploy: `RIFTBOUND_VERSION`,
  `RIFTBOUND_DIST_ROOT`.
- **Update-in-place:** deploys promote a new release directory atomically and
  clients pick it up on version poll — an active run is not disrupted mid-load.

## 5. Verification (how to prove the tree is green)

Run these before reporting any work complete (Node pinned by `.nvmrc`, 24.x):

```bash
npm install                       # first time
npx playwright install chromium   # first time on a fresh host
npm run test:sanity        # 22/22 engine + integration checks
npm run test:ui            # Zustand store tests
npm run test:live-server   # 11 server tests (pairing, containment, caching)
npm run test:deploy-live   # release promotion + symlink-escape regressions
npm run test:cloud-save    # save backup client
npm run test:save-restore  # quota-safe local restore
npm run test:status        # status page generator
npm run qa                 # sanity + UI stores + full Playwright visual journey
                           # (desktop + 3 responsive sizes, 22/22, F9)
npm run build:live         # tsc --noEmit + vite build --mode live + status gen
git diff --check           # whitespace hygiene
```

Latest results (2026-12-22): **all of the above PASS**. Known non-blocker: the
main JS bundle is ~4.26 MB (Vite >500 kB warning). Track it; consider code
splitting (`manualChunks`/dynamic import) as quality work — do not hide the
warning.

Host notes: Linux ARM64 works; Playwright uses bundled Chromium with SwiftShader
WebGL2. `npm run dev` binds 0.0.0.0 for convenience; `run-live.mjs` binds
127.0.0.1 deliberately — put a TLS reverse proxy in front for public serving.

## 6. Prioritized next actions

1. **Fresh independent security review of the live-host stack.** The last
   reviewer rejected the pre-symlink-hardening version; hardening landed and
   tests pass, but no post-fix independent verdict exists yet. Do this before
   any public exposure.
2. **Public hosting decision.** No public URL exists. `run-live.mjs` is
   loopback-only. Options to evaluate ($0 only): free-tier static/edge hosts,
   free reverse proxies with TLS, or serving on the owner's PC over LAN/VPN.
   Verify `/api/health` and `/api/version` after deploying; never print or
   commit the pairing token; hand it to the owner out-of-band.
3. **Commit/push hygiene for future work:** small conventional commits
   (`feat:`, `fix:`, `refactor:`, `test:`, `chore:`), each verified green
   before push.
4. **Continue the quality sprints** with owner playtest sign-off per sprint
   (Workbench and store extraction slices are done; full sprint sign-off is
   not).
5. **Resume the phase roadmap in order** (see §7). `Game.tsx` size reduction is
   the standing refactor thread.

## 7. Phase roadmap status (do not reorder; do not overclaim)

| Phase | Status |
|---|---|
| 0–3 (setup, core loop, extraction, tech foundation) | Baseline exists from v40; passes 22/22 sanity + visual QA |
| Quality sprints (pre-"Pass 31") | Partially done: store extraction, overlay reset, Workbench UX, footer, build toolbar, CC0 assets. NOT fully signed off |
| 4 — Living Home Citadel, NPC Crew, Hydroponics | Not built (asset pipeline foundation only ≠ completion) |
| 5 | Not built |
| 6 | Not built |

## 8. Workspace facts for the next agent

- Repo: `https://github.com/mani-moh/riftbound.git`, branch
  `preview-sprint-0`. Local working copy: `/home/ubuntu/projects/riftbound`.
- Local game-dev skill pack lives in `.agents/skills/` (installed via
  `npx skills add gamedev-skills/awesome-gamedev-agent-skills -y`, trusted via
  `hermes skills trust "$PWD"`). For game tasks load `.agents/skills/router`
  first; always use `riftbound-visual-qa` after UI/render/gameplay edits.
- Ignored dirs (never commit): `dist/`, `qa-screenshots/`, `playtest/`,
  `.live-deploy/`, `.live-data/`, `.env*`, `node_modules/`, `.asset-cache/`,
  `.tools/`.
- `public/status/index.html` is the owner-facing status page: it reads
  generated status JSON and shows build/test/host state. Keep
  `npm run generate:status` accurate when adding tests or scripts.
- The owner wants a visual status update **every time** work pauses for them.

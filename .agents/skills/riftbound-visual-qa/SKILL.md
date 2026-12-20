---
name: riftbound-visual-qa
description: >
  Verifies the Riftbound Vite/TypeScript build and Playwright scene/crafting/build UI,
  F9 diagnostic suite and responsive layouts. Use after any game UI, renderer or gameplay edit.
---

# Riftbound visual QA

Run from the trusted Riftbound repository root.

1. `npm run test:sanity` executes every registered deterministic F9 check and must print `22/22 PASS` before browser launch.
2. `npm run qa` repeats the sanity suite, type-checks and builds, starts its own **loopback** Vite preview on `127.0.0.1:4173`, then launches ARM64 Playwright Chromium with `--no-sandbox --disable-setuid-sandbox --use-gl=angle --use-angle=swiftshader --enable-webgl --ignore-gpu-blocklist --enable-unsafe-swiftshader`. Never attach to an unrelated preview; the runner rejects an occupied port, shuts down only its own browser/server and saves evidence to `qa-screenshots/<UTC-run-id>/`.
3. Replay real UI input at 1280×720: menu → Home Citadel → F9 live `citadel_hub` readiness → Command/3×3 Workbench → Escape → `B` build mode → Escape build mode → F9 → keyboard-focus and press Enter on `Run Sanity Checks`. The overlay must report exactly `22/22 PASS`; all 22 uniquely named results must say PASS and all details must be `OK`.
4. The runner fails on any uncaught `pageerror`, uncaught browser `console.error`, failed request, HTTP error, external HTTP(S) request, missing WebGL2, context loss or failed screenshot. Do not mute or whitelist browser errors to get a green run.
5. The runner writes `01-menu.png`, `02-citadel.png`, `03-workbench.png`, `04-build.png`, and two diagnostics captures: `05-diagnostics.png` (the header showing the 22/22 summary and upper checks), and `06-diagnostics-tail.png` (the remaining checks). It also captures menu layout at laptop 1024×600, portrait-phone 390×844 and landscape-phone 844×390; report assertions flag any horizontally clipped button. `report.json` records the exact renderer, all viewports/states, warnings, errors, and each check. Inspect every capture and verify the report; screenshots are evidence, not a substitute for the interaction assertions.
6. If unavailable, report image-model unavailability and use rendered viewport, Playwright DOM layout, pixels/whole-page screenshots and, where installed, OCR—never claim a pixel-level visual review you could not perform.
7. Done only when `npm run qa` exits 0 and `report.json` has `passed: true`, nine captures, responsive viewport assertions, `22/22 PASS`, no warnings and no browser errors. Retain prior QA evidence under its timestamped directory; do not commit screenshots.

For a local single-file/offline test run `npm run qa:portable`, which first builds `playtest/index.html`; never weaken the standard production QA gate for convenience. When inspecting the live R3F/Three.js scene with the Three.js DevTools MCP, start Vite locally, connect it to port 5173, inspect renderer information, scene tree and web-audit findings, then rerun the production QA script. Third-party MCP visuals supplement rather than replace the deterministic gates.
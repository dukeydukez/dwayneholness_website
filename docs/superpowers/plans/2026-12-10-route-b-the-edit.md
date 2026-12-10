# Route B "The Edit" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dwayneholness.com homepage with the Route B edit-suite homepage and re-skin every other page in the same system.

**Architecture:** Pure logic (timecode, shuttle, scroll mapping, contrast, enquiry schema) lives in small tested modules under `lib/edit/` and `lib/enquiry/`. The homepage is server-rendered sections with thin client islands; one `ScrollEngine` client provider owns Lenis and the only rAF loop, and every scroll-linked effect subscribes to it. Enquiries post to `app/api/enquiry/route.ts`, which reuses the Corex Creative site's Resend, Turnstile, spam and rate-limit modules (copied, not shared).

**Tech Stack:** Next.js 16.1.6 App Router, React 19.2.3, TypeScript strict, Tailwind v4, Lenis (npm), Zod 4, Resend 6, Vitest 5 + Testing Library (jsdom), Playwright for e2e, PostHog (already installed).

**Spec:** `docs/superpowers/specs/2026-12-09-route-b-the-edit-design.md` (approved December 10, 2026). Reference build: `_redesign-2027/previews/route-b-edit/` (`index.html`, `style.css`, `main.js`). When a task says "match the preview", open those files: they are the visual source of truth for spacing, sizes and motion values.

## Global Constraints

- Work on branch `feat/route-b-the-edit` in the site repo (`12_Dwayne_Personal_Site`, remote `dukeydukez/dwayneholness_website`). **Commit steps are local only and run only after Dwayne has said commits are OK on this branch. Never push** without his explicit word (CLAUDE.md).
- Animate only `transform`, `opacity`, `filter`, `clip-path`. No `transition: all` / `transition-all`. Every clickable element has hover, focus-visible and active states.
- `prefers-reduced-motion`: loader shows its last frame instantly; no auto multicam cuts; subtitles fully lit; export render completes instantly.
- Custom cursor on `(pointer: fine)` only. Touch: scenes grade as they reach centre (`rootMargin: '-35% 0px -35% 0px'`).
- Copy: Canadian English, no em dashes in visible copy, dates as "December 7, 2025", no city in Corex copy, no "award-winning" in page copy, no *Calculated Steps*, no revenue or prices. Facts only from spec section 8.
- Tokens (verbatim): graphite `#131312`, graphite-2 `#1b1a18`, graphite-3 `#252421`, bar `#050505`, ink `#0b0b0a`, paper `#ece5d6`, paper-dim `rgba(236,229,214,0.56)`, paper-faint `rgba(236,229,214,0.16)`, line `rgba(236,229,214,0.1)`, red `#e03a2b`, red-ink `#b3261a`. Ease `cubic-bezier(0.22, 1, 0.36, 1)`, cut ease `cubic-bezier(0.7, 0, 0.2, 1)`.
- Type: Clash Grotesk (display), General Sans (text), JetBrains Mono (labels, timecode). Self-hosted via `next/font/local`. No Inter anywhere. Minimum UI text 11px.
- Timecode: 24 fps, sequence starts 01:00:00:00, 2 px of scroll per frame.
- Loader ≤ 2.5 s, skippable (click, any key, Skip), once per session (`sessionStorage` key `dh-loader`), `?loader=1` forces it.
- WCAG AA contrast on all text. Red text on paper uses `red-ink`.
- Design gate: label every build "not yet reviewed" until a Design Office SHIP.

## Review Focus

1. **J/K/L while typing in the export form** must type letters, not shuttle the page. (Task 12 test `ignores shuttle keys inside form fields`.)
2. **Reload or deep link (`/#sc-stage`) mid-session** must not show the loader and must not jump to the top. (Task 5 test `skips loader and keeps hash position on repeat visit`.)
3. **Export double-click or network failure** sends one request, then shows "export failed" with the email fallback and re-enables the button. (Task 14 tests `sends once on double submit`, `shows failure and fallback on 500`.)
4. **Resize or phone rotation mid-scroll** re-measures sections, strip length and timeline clips so nothing drifts. (Task 4 test `re-measures on resize`.)
5. **Hover-scrub before its frames load** keeps the still showing, never a blank or broken image. (Task 8 test `keeps the still until the frame has loaded`.)

---

### Task 0: Branch, test harness, dependencies

**Files:**
- Create: `vitest.config.ts`, `vitest.setup.ts`, `playwright.config.ts`, `tests/e2e/smoke.spec.ts`
- Modify: `package.json` (scripts `test`, `test:e2e`, `coverage`; deps)

- [ ] **Step 1:** `git switch -c feat/route-b-the-edit` from `main`. Confirm `git remote -v` shows `dukeydukez/dwayneholness_website`.
- [ ] **Step 2:** Install: `npm i lenis zod resend` and `npm i -D vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test`. Copy the Corex site's `vitest.config.ts` and `vitest.setup.ts` (`16_Corex_Creative_Site/`) as-is (alias `@` to repo root, jsdom, include `lib/ components/ app/ tests/unit`, 80% thresholds on `lib/**`, `components/edit/**`, `app/api/**`).
- [ ] **Step 3:** `playwright.config.ts`: `webServer: { command: 'npm run dev:next', url: 'http://localhost:3000' }`, projects `desktop` (1440×900) and `mobile` (390×844, `isMobile: true, hasTouch: true`).
- [ ] **Step 4:** Write `tests/e2e/smoke.spec.ts` → `test('home returns 200')` asserting `page.goto('/')` response status 200.
- [ ] **Step 5:** Run `npm test` (expect "No test files found" exit 0 via `passWithNoTests: true`) and `npm run test:e2e -- --project=desktop` (expect 1 passed).
- [ ] **Step 6:** Commit `chore: add vitest, playwright, lenis, zod, resend`.

### Task 1: Tokens, fonts and contrast guard

**Files:**
- Create: `lib/edit/tokens.ts`, `lib/edit/contrast.ts`, `lib/edit/contrast.test.ts`, `app/fonts.ts`, `public/fonts/` (ClashGrotesk-Variable.woff2, GeneralSans-Variable.woff2 + Italic omitted, JetBrainsMono 400/500 woff2)
- Modify: `app/globals.css` (token block lines 1-25), `app/layout.tsx` (font imports, `<html>` className)

**Interfaces:**
- Produces: `TOKENS` (object of the hex/rgba strings in Global Constraints, keys `graphite, graphite2, graphite3, bar, ink, paper, paperDim, paperFaint, line, red, redInk`); `contrastRatio(fg: string, bg: string): number` (accepts `#rrggbb` and `rgba()`; rgba is composited over `bg`); CSS custom properties `--graphite … --red-ink`, `--f-display`, `--f-text`, `--f-mono`, `--ease`, `--ease-cut`.

- [ ] **Step 1: Write the failing test** `lib/edit/contrast.test.ts`:
  - `contrastRatio('#ffffff', '#000000')` ≈ 21 (toBeCloseTo 21, 1)
  - text pairs ≥ 4.5: `paper` on `bar`, `paper` on `graphite`, `paperDim` on `bar`, `paperDim` on `graphite`, `redInk` on `paper`, `ink` on `paper`, `#ffffff` on `redInk`
  - `red` on `paper` < 4.5 (documents why `redInk` exists)
- [ ] **Step 2:** Run `npx vitest run lib/edit/contrast.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `lib/edit/tokens.ts` and `lib/edit/contrast.ts` (WCAG relative luminance; composite rgba alpha over bg before measuring).
- [ ] **Step 4:** Run the test → PASS.
- [ ] **Step 5:** Download Clash Grotesk and General Sans from Fontshare (commercial licence) and JetBrains Mono (OFL) into `public/fonts/`. `app/fonts.ts` exports `display`, `text`, `mono` from `next/font/local` with `variable: '--f-display' | '--f-text' | '--f-mono'`, `display: 'swap'`. Remove the `Inter` import from `app/layout.tsx` and apply the three variables on `<html>`.
- [ ] **Step 6:** In `globals.css`, replace the `:root` token block with the Route B tokens, and keep the old names as aliases so inner pages re-skin without edits: `--black: var(--bar)`, `--charcoal: var(--graphite)`, `--charcoal-light: var(--graphite-2)`, `--cream: var(--paper)`, `--cream-dim: rgba(236,229,214,0.72)` (AA on graphite), `--gold: var(--paper)`, `--gold-light: var(--paper)`, `--font-display: var(--f-display)`, `--font-body: var(--f-text)`. Delete the `[data-theme="light"]` block and the `.themed-img-light` rules (keep `.themed-img-dark` shown).
- [ ] **Step 7:** `npm run build` exits 0; `grep -rn "Inter\b" app components` returns nothing.
- [ ] **Step 8:** Commit `feat: route b tokens, self-hosted fonts, contrast guard`.

### Task 2: Timecode, letterbox and shuttle maths

**Files:**
- Create: `lib/edit/timecode.ts`, `lib/edit/timecode.test.ts`, `lib/edit/shuttle.ts`, `lib/edit/shuttle.test.ts`

**Interfaces:**
- Produces:
  - `FPS = 24`, `HOUR = 86400` (frames), `PX_PER_FRAME = 2`
  - `tc(frames: number): string` → `HH:MM:SS:FF`, floors, clamps negatives to 0
  - `seqTc(scrollY: number): string` = `tc(HOUR + scrollY / PX_PER_FRAME)`
  - `easeInOut(t: number): number` (cubic in-out)
  - `letterboxOpen(progress: number): number` = `easeInOut(clamp(progress / 0.62, 0, 1))`
  - `type ShuttleKey = 'j' | 'k' | 'l'`; `nextSpeed(speed: number, key: ShuttleKey): number`
  - `REALTIME_PX = FPS * PX_PER_FRAME` (48 px/s)
  - `stepShuttle(y: number, speed: number, dtSec: number, max: number): { y: number; speed: number }` (dt capped at 0.05)

- [ ] **Step 1: Write failing tests.** `timecode.test.ts`: `tc(0)==='00:00:00:00'`; `tc(24)==='00:00:01:00'`; `tc(HOUR)==='01:00:00:00'`; `tc(-5)==='00:00:00:00'`; `tc(23.9)==='00:00:00:23'`; `seqTc(0)==='01:00:00:00'`; `seqTc(96)==='01:00:02:00'`; `letterboxOpen(0)===0`; `letterboxOpen(0.62)===1`; `letterboxOpen(1)===1`; `letterboxOpen(0.31)` ≈ 0.5.
  `shuttle.test.ts`: `nextSpeed(0,'l')===1`; `nextSpeed(1,'l')===2`; `nextSpeed(8,'l')===8`; `nextSpeed(-2,'l')===1`; `nextSpeed(0,'j')===-1`; `nextSpeed(-4,'j')===-8`; `nextSpeed(3,'k')===0`; **`stepShuttle(0, 1, 0, 1000)` returns `{ y: 0, speed: 1 }` (first frame at the top must not stop forward play: the preview bug)**; `stepShuttle(0, 2, 1, 1000).y === 0.05*2*48` (dt cap); `stepShuttle(10, -8, 0.05, 1000)` → `{ y: 0, speed: 0 }`; `stepShuttle(990, 8, 0.05, 1000)` → `{ y: 1000, speed: 0 }`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement both modules (stop only when travelling past the boundary in the direction of travel).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: timecode and shuttle maths`.

### Task 3: Site shell: HUD, Index menu, Credits; remove popup and chat

**Files:**
- Create: `components/edit/Hud.tsx`, `components/edit/IndexMenu.tsx`, `components/edit/Credits.tsx`, `components/edit/RecClock.tsx`, `lib/edit/nav.ts`, tests beside each (`*.test.tsx`)
- Modify: `app/layout.tsx` (lines 5-9 imports, 158-163 render), delete usages of `Nav`, `Footer`, `NewsletterPopup`, `DiscoveryChat`, `ThemeToggle` (leave the files and API routes in place, unused)

**Interfaces:**
- Produces: `INDEX_LINKS: ReadonlyArray<{ label: string; href: string }>` = About `/about`, Work `/work`, Speaking `/speaking`, Thoughts `/writing`, Packages `/packages`; `SOCIAL_LINKS` copied from current `components/Nav.tsx`; `BOOK_CALL_URL = 'https://calendar.app.google/qeycC86WguwLnjt1A'`; `<Hud variant="home" | "page" />`; `<Credits />`.
- Hud behaviour: solid bar `rgba(11,11,10,0.94)` + `backdrop-filter: blur(12px)` + hairline; class `on-light` swaps to paper `0.95`; class `at-top` (homepage only, while hero is at the top) clears the background. `RecClock` ticks camera timecode from mount.

- [ ] **Step 1: Failing tests.** `Hud.test.tsx`: renders link "Dwayne Holness" to `/`; "Corex Creative" to `https://corexcreative.com` with `rel` containing `noopener`; "Book a call" to `BOOK_CALL_URL`; button "Index" has `aria-expanded="false"`, click sets `true` and shows all five `INDEX_LINKS`; `Escape` closes it and returns focus to the button. `Credits.test.tsx`: contains "150+", "380+", "Corex Creative", "Stills photography", "@stan_bravo", no "Calculated Steps", no "—". `layout` test (`app/layout.test.tsx`): rendered tree has no element with `data-testid="newsletter-popup"` or `"discovery-chat"` (add those testids to the old components first so the test is meaningful).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Credits rows (match preview `<footer class="credits">`): directed by / Dwayne Holness; studio / Corex Creative; clients since 2012 / 150+; creatives paid or employed / 380+; past clients / TD, Rogers, MLSE, CSA Group, Canadian Tire, RBC, BMO, LCBO, City of Toronto, Mount Sinai, CBC; stills photography / GODfidence Conference 2026: @stan_bravo; book a call / Pick a time; end line `fade out. © 2026 Dwayne Holness`.
- [ ] **Step 4:** Run → PASS. `npm run build` exits 0.
- [ ] **Step 5:** Commit `feat: route b shell, index menu, credits; drop popup and chat`.

### Task 4: ScrollEngine (Lenis + one rAF loop)

**Files:**
- Create: `components/edit/ScrollEngine.tsx`, `components/edit/ScrollEngine.test.tsx`, `lib/edit/useScroll.ts`

**Interfaces:**
- Produces: `<ScrollEngine>` client provider (homepage only). `useScrollFrame(cb: (s: { y: number; vh: number; vw: number; max: number }) => void)` registers a per-frame callback. `useMeasure(cb: () => void)` registers a layout read that runs on mount, `resize`, `load` and `document.fonts.ready`. `scrollToY(y: number, opts?: { immediate?: boolean })` and `scrollToEl(el: Element)` (1.6 s cubic in-out, `immediate` for scrubbing). `lockScroll(locked: boolean)` (loader). With reduced motion, no Lenis: native scroll, `scrollToEl` uses `behavior: 'auto'`.

- [ ] **Step 1: Failing tests** (mock `lenis` and `requestAnimationFrame`): `calls frame subscribers once per frame with y and max`; `unsubscribes on unmount`; **`re-measures on resize`** (dispatch `resize`, measure callback called again); `uses native scroll under reduced motion` (matchMedia mock → Lenis constructor not called).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Measure callbacks run before frame callbacks on the same tick after a resize.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: scroll engine`.

### Task 5: Loader (projection leader into dailies)

**Files:**
- Create: `components/edit/Loader.tsx`, `components/edit/Loader.test.tsx`, `app/loader-gate.tsx` (inline script in `<head>` that adds `is-loading` to `<html>` before paint when `sessionStorage['dh-loader']` is unset or `?loader=1`)
- Assets: copy `_redesign-2027/previews/assets/flipbook/01-20.jpg` → `public/images/edit/flipbook/`

**Interfaces:**
- Consumes: `tc`, `HOUR`, `FPS` (Task 2); `lockScroll` (Task 4).
- Produces: `<Loader onDone={() => void} />`; timings `LEAD_MS = 1000`, `FLIP_FPS = 15`, `FLIP_N = 20` (total ≈ 2.33 s). Ends with a hard cut: removes `is-loading`, sets `sessionStorage['dh-loader']='1'`, releases the scroll lock.

- [ ] **Step 1: Failing tests** (fake timers): `counts 3-2-1 in the first second`; `shows dailies frames after 1 s with burn-in timecode`; `finishes by 2.4 s and sets session flag`; `skips on click, on any key, and on the Skip button`; `shows last frame instantly under reduced motion`; **`skips loader and keeps hash position on repeat visit`** (flag set + `location.hash='#sc-stage'` → loader not rendered, no `scrollTo(0,0)`); `does not scroll to top on finish when a hash is present`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement to match the preview's `#loader` markup and `.loader*`, `.leader*`, `.dailies*` styles. Preload all 20 frames on mount.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: loader`.

### Task 6: Hero (Title)

**Files:**
- Create: `components/edit/Hero.tsx` (server) + `components/edit/HeroMotion.tsx` (client), `components/edit/Hero.test.tsx`, `components/edit/edit.css` (homepage section styles, imported by `app/page.tsx`)
- Assets: `public/images/edit/stage/godfidence-DSC03413.jpg` (and the other stage photos used by Task 10)

**Interfaces:**
- Consumes: `letterboxOpen` (Task 2), `useScrollFrame`, `useMeasure` (Task 4).
- Produces: section `id="sc-hero" data-clip="Title"`; bin doors that call `openExport(format)` from Task 14's store for speaking/strategy and link to `https://corexcreative.com` for Corex (as preview).

- [ ] **Step 1: Failing tests:** `renders h1 "Dwayne Holness"`; `hero image is next/image with priority and alt "Dwayne Holness on a panel at the GODfidence Conference 2026, seen from the audience"`; `caption reads "a001 · GODfidence Conference 2026"`; `three bin doors with names "Tell your story with Corex", "Book Dwayne to speak", "Strategy & brand"`; `frame callback at progress 0.62 translates top bar to -101% and bottom bar to 101%`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement to match preview `.hero*` (2.39:1 `--lbar`, monitor `aspect-ratio: 4/5` at `object-position: 50% 22%`, blurred ambient copy `blur(38px) saturate(0.7) brightness(0.58)`, left wash, name z-index above monitor). Transforms per frame: bars `±open*101%`, monitor `scale(1 + hp*0.07) translateY(hp*2vh)`, name `translateX(-hp*7vw)`. Mobile ≤760px: photo full-bleed with top/bottom scrim, name `bottom: calc(var(--lbar) + 156px)`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: hero`.

### Task 7: V.O. (word-by-word subtitles)

**Files:** Create `components/edit/VoiceOver.tsx`, `components/edit/VoiceOver.test.tsx`

**Interfaces:** Consumes `useScrollFrame`, `useMeasure`. Section `id="sc-vo" data-clip="V.O."`.

- [ ] **Step 1: Failing tests:** `renders the three cues verbatim from the preview`; `meta lists 150+, 380+, 27`; `lit word count = round(progress * total) where progress = clamp((y + vh*0.7 - top) / (height*0.62), 0, 1)`; `all words lit under reduced motion`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement (split words server-side into spans; toggle `.on` only when the count changes).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: voice-over section`.

### Task 8: Scenes: grade wipe, title swap, hover-scrub

**Files:**
- Create: `lib/edit/scenes.ts`, `components/edit/Scenes.tsx`, `components/edit/SceneMedia.tsx` (client), tests for both
- Assets: `_redesign-2027/previews/route-b-edit/scrub/{hodan,csa,ctc,lcbo}/01-10.jpg` → `public/images/edit/scrub/…`; stills → `public/images/edit/stills/`

**Interfaces:**
- Produces: `SCENES: ReadonlyArray<{ key: 'hodan'|'csa'|'ctc'|'lcbo'; client: string; title: string; log: string; statNum: string; statText: string; href: string; still: string; alt: string; durSec: number; layout: 'wide'|'left'|'right'|'last'; slate: string }>` with: hodan → CBC, "Hodan's Story", `/work/hodans-story`, 1807 s; csa → "Seven years in", `/work`, 145 s; ctc → "Black History Month 2024", `/work`, 123 s, log "Heritage month stories, Canadian Tire × MLSE and the films in between. Five years and still in the room."; lcbo → "Spirit of Sustainability", `/work/lcbo-spirit-of-sustainability`, 30 s. Copy text verbatim from the preview.
- `scrubIndex(x01: number, n = 10): number` and `scrubTc(x01: number, durSec: number): string` = `tc((0.08 + 0.84*x) * dur * 24)` in `lib/edit/scenes.ts`.

- [ ] **Step 1: Failing tests:** `scrubIndex(0)===0`, `scrubIndex(0.999)===9`, `scrubIndex(1)===9`; `scrubTc(0, 1807)==='00:02:24:13'`; `renders four scenes with titles and hrefs from SCENES`; `title swap span repeats the title (aria-hidden)`; **`keeps the still until the frame has loaded`** (pointermove before image `complete` → src unchanged); `swaps to frame 5 at x=0.45 once loaded`; `restores the still on pointerleave`; `no scrub listeners on coarse pointers; IntersectionObserver grading instead`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement to match preview `.scene*`, `.grade*`, `.swap*`, `.scrub*` (swap text wraps inside the title column: `right:0; white-space: normal`). Frames load on first `pointerenter`. Cursor label `scrub`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: scenes with grade wipe and hover-scrub`.

### Task 9: Selects (film strip)

**Files:** Create `lib/edit/selects.ts` (the 12 entries from preview `SELECTS` in `main.js`), `components/edit/Selects.tsx`, test.

**Interfaces:** Consumes `useScrollFrame`, `useMeasure`. Section height = `track.scrollWidth - vw + 40 + vh`; translateX = `-progress * dist`; sprocket offset `-(progress*dist) % 34`.

- [ ] **Step 1: Failing tests:** `renders 12 frames with captions`; `frames are not links and carry no cursor label`; `section height set from measured track width`; `translates track by progress * distance`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement to match `.strip*`, `.frame*`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: selects film strip`.

### Task 10: Stage (six-angle multicam)

**Files:** Create `lib/edit/stage.ts` (angles A-F: A `blacknorth-award-BNG2026-464.jpg` "CIBC Entrepreneurship Award, BlackNorth Gala 2026", then the five from the preview with their `data-cap`), `components/edit/Stage.tsx`, `components/edit/Multicam.tsx`, tests.

**Interfaces:** `CUT_MS = 2600`, hold `6000` ms on hover/focus, `9000` ms on click. "Book Dwayne to speak" calls `openExport('speaking')`.

- [ ] **Step 1: Failing tests:** `cuts to next angle every 2600 ms while in view`; `does not cut when out of view`; `hover holds for 6 s`; `click sets aria-pressed and holds 9 s`; `no auto cuts under reduced motion`; `talk list, keynote line "Be the architect, not the operator." with "keynote line" label`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (hard cut by swapping `src`, no dissolve). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: stage multicam`.

### Task 11: The Edit (EDL of strategy offers)

**Files:** Create `components/edit/TheEdit.tsx`, test.

**Interfaces:** Consumes `openExport(format, offer?)` (Task 14). Rows: 001 Creative Strategy Session → `('strategy','creative-strategy-session')`; 002 Strategic Brand & Growth Session → `('strategy','brand-growth-session')`; 003 Production & Strategy → `('corex','production-strategy')`. Descriptions verbatim from preview.

- [ ] **Step 1: Failing tests:** `renders three rows as buttons (not mailto links)`; `clicking row 002 calls openExport('strategy','brand-growth-session')`; `row hover underline is a bottom line, no left border` (class check).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement to match `.edit*`, `.edl*`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: edl strategy section`.

### Task 12: Timeline nav: clips, playhead, drag-scrub, J/K/L

**Files:** Create `components/edit/Timeline.tsx`, `components/edit/Timeline.test.tsx`

**Interfaces:** Consumes `seqTc`, `nextSpeed`, `stepShuttle` (Task 2); `useScrollFrame`, `useMeasure`, `scrollToY`, `scrollToEl` (Task 4). Reads sections from `main > section[data-clip]`.

- [ ] **Step 1: Failing tests:** `builds one clip per section, sized by section offset / max`; `clicking a clip scrolls to its section`; `drag > 4 px scrubs (scrollToY immediate) and suppresses the clip click`; `click on ruler parks the playhead there`; `L, L, L shows "▶ 4x"`; `K clears the readout`; `J after L shows "◀ 1x"`; **`ignores shuttle keys inside form fields`** (keydown `l` with target `input` → no readout, no scroll); `wheel stops the shuttle`; `ignores keys with meta/ctrl/alt`; `no key hint on coarse pointers`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement to match `.timeline*`, `.tclip*`, `.playhead`, `.timeline__keys`. Pointer capture only once the drag passes 4 px. `touch-action: pan-y` on the track. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: scrubbable timeline and jkl shuttle`.

### Task 13: Enquiry API

**Files:**
- Create (copied from `16_Corex_Creative_Site/lib/`, then adapted): `lib/enquiry/turnstile.ts`, `lib/enquiry/spamSignals.ts`, `lib/enquiry/rateLimit.ts`, `lib/enquiry/log.ts`, `lib/enquiry/email.ts` (from `enquiryEmail.ts`), each with its Corex test copied alongside
- Create: `lib/enquiry/schema.ts`, `lib/enquiry/schema.test.ts`, `app/api/enquiry/route.ts`, `app/api/enquiry/route.test.ts`

**Interfaces:**
- Produces: `EnquirySchema` (Zod) with `format: 'corex'|'speaking'|'strategy'`, `offer?: 'creative-strategy-session'|'brand-growth-session'|'production-strategy'`, `name` 1-120, `email` valid ≤ 200, `org?` ≤ 160, `when: 'This quarter'|'Next six months'|'Just exploring'`, `notes?` ≤ 4000, `turnstileToken?`, `startedAt: number`; `FORMAT_LABEL` = { corex: 'Founder film with Corex', speaking: 'Keynote or panel', strategy: 'Strategy & brand' }; `enquirySubject(i) = 'New enquiry: ' + FORMAT_LABEL[format] + (offer ? ' · ' + OFFER_LABEL[offer] : '') + ' · ' + name + ' · ' + when`.
- `POST /api/enquiry` → `200 { ok: true }` | `400 { ok: false, fieldErrors }` | `403 { ok: false, error: <Turnstile retry copy> }` | `429` | `500 { ok: false, error: 'Something went wrong sending that. Please email dwayne@corexcreative.com.' }`. Env: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` (default from-name `Dwayne Holness Website`), Turnstile keys optional (skip check when secret missing, as Corex does). Spam-flagged mail is still sent with `[Likely spam] ` subject prefix. Submissions faster than `MIN_FILL_MS = 3000` after `startedAt` are flagged, not rejected.

- [ ] **Step 1: Failing tests** (`route.test.ts`, mock `resend`): `400 when email invalid`; `400 when name empty`; `200 and one Resend call with subject "New enquiry: Strategy & brand · Strategic Brand & Growth Session · Ada · This quarter"`; `subject prefixed [Likely spam] when notes contain an SEO pitch`; `403 when Turnstile fails and secret is set`; `skips Turnstile when secret is unset`; `429 after 5 requests in 10 minutes from one IP`; `500 with friendly copy when Resend throws`; `500 when env missing, logged, no throw`. Schema tests cover each limit.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement following the Corex `app/api/contact/route.ts` shape (rate limit → body size cap 16 384 → parse → Turnstile → spam flag → send). **Step 4:** Run → PASS; `npm run coverage` ≥ 80% on `lib/enquiry/**` and `app/api/**`.
- [ ] **Step 5:** Commit `feat: enquiry api with resend, turnstile and spam tagging`.

### Task 14: Roll camera: export dialog

**Files:** Create `lib/edit/exportStore.ts`, `components/edit/RollCamera.tsx`, `components/edit/ExportDialog.tsx`, tests.

**Interfaces:**
- Produces: `openExport(format: Format, offer?: Offer): void` (sets preselection, scrolls to `#sc-roll`, focuses the name field) and `useExportSelection()`; consumed by Tasks 6, 10, 11.
- Consumes: `POST /api/enquiry` (Task 13). PostHog `capture('export_sent', { format })` on success only.

- [ ] **Step 1: Failing tests** (mock `fetch`): `labels: format, file name, source, destination, timeline, notes`; `empty submit shows "export failed · check file name and destination" and focuses name`; `valid submit posts the payload and shows "exported · on its way to Dwayne"`; `render fill runs at least 1200 ms (instant under reduced motion)`; **`sends once on double submit`**; **`shows failure and fallback on 500`** (status shows the API error, button re-enabled, email link visible); `openExport('strategy','brand-growth-session') preselects Strategy & brand and shows a removable offer chip`; `J/K/L typed into notes stays in the field`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement to match preview `.roll*`, `.export*`, `.seg*`, `.field*`. Lede: "Set the format, hit export. I'll take it from there." Turnstile widget (interaction-only) sits above the footer when the site key exists. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: export dialog contact`.

### Task 15: Homepage assembly, cursor, grain, OG image

**Files:**
- Modify: `app/page.tsx` (replace the 11 old sections with `ScrollEngine > Loader, Hero, VoiceOver, Scenes, Selects, Stage, TheEdit, RollCamera` + `Timeline`), `app/layout.tsx` (metadata OG image path only)
- Create: `components/edit/Cursor.tsx`, `components/edit/Grain.tsx`, `public/images/og-route-b.jpg` (1200×630, from the hero frame), tests for Cursor

**Interfaces:** Cursor labels `{ scrub, play, view, cut: 'cut to', book, open: 'open ↗', grade, skip, top }` keyed by `data-cursor`.

- [ ] **Step 1: Failing tests:** `cursor not rendered on coarse pointers`; `shows label from nearest [data-cursor]`; `page.tsx renders sections in order Title, V.O., Scenes, Selects, Stage, The Edit, Roll` (read `data-clip`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Grain: 180×180 canvas noise tile as a fixed overlay. Keep title, description and JSON-LD metadata unchanged; swap only the OG image URLs. **Step 4:** Run → PASS; `npm run build` exits 0.
- [ ] **Step 5:** Commit `feat: assemble route b homepage`.

### Task 16: Re-skin inner pages

**Files:** Modify only where the token aliases from Task 1 leave a failure: `app/about`, `app/work`, `app/work/[slug]`, `app/speaking`, `app/writing` (+ `[slug]`), `app/packages`, `app/timecapsoul`, `components/sections/*` still used by those pages. Create `tests/e2e/reskin.spec.ts`.

- [ ] **Step 1: Failing e2e test** `reskin.spec.ts`, for each of `/about /work /work/hodans-story /speaking /writing /packages /timecapsoul` at both projects: status 200; `getComputedStyle(body).fontFamily` contains "General Sans"; no element computed `font-family` containing "Inter"; no `[data-theme]` toggle; no horizontal overflow (`scrollWidth <= innerWidth`); Hud and Credits present; axe-core scan has zero `color-contrast` violations (`npm i -D @axe-core/playwright`).
- [ ] **Step 2:** Run `npm run test:e2e -- reskin` → FAIL on the pages that still need work.
- [ ] **Step 3:** Fix page by page: remove gold-italic accent words (`<em>`/italic styling in headings), pill radii → square, card shadows → hairline borders, any `transition-all`. Do not change layouts or copy.
- [ ] **Step 4:** Run → PASS. Screenshot each page at both sizes with `node screenshot.mjs http://localhost:3000/<path> reskin-<page>` and look at every image.
- [ ] **Step 5:** Commit `feat: re-skin inner pages`.

### Task 17: End-to-end verification and handover

**Files:** Create `tests/e2e/home.spec.ts`, `tests/e2e/reduced-motion.spec.ts`

- [ ] **Step 1: Write e2e tests:** `loader plays once then skips on reload`; `?loader=1 forces it`; `Escape skips it`; `scroll opens letterbox (top bar transform -101% at 62% hero progress)`; `L L shuttles forward, K stops`; `drag timeline to 50% lands near the middle`; `hover Hodan scene at 45% shows frame 05 and a timecode`; `export submits to a mocked /api/enquiry and shows exported`; `mobile: no horizontal overflow, name does not overlap the face box (hero name bottom > 55% of viewport height)`; reduced-motion project: `loader shows last frame instantly`, `multicam does not cut in 6 s`, `all V.O. words lit`.
- [ ] **Step 2:** Run `npm run test:e2e` → all pass on desktop and mobile. `npm test` and `npm run coverage` pass (≥ 80%). `npm run lint` and `npm run build` exit 0.
- [ ] **Step 3:** `npm run dev:next`, then `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/` prints 200. Screenshot loader, hero, open hero, each section, one hover, 390px hero; review each image against the preview.
- [ ] **Step 4:** Lighthouse mobile on `/`: record LCP, CLS, TBT in the handover note (target LCP < 2.5 s, CLS < 0.1).
- [ ] **Step 5:** Run the Design Office review (`corex-creative-council`) on the evidence pack; label the build "not yet reviewed" until SHIP.
- [ ] **Step 6:** Hand Dwayne the list of Vercel env vars to add (`RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`) and the Turnstile hostnames (dwayneholness.com + the Vercel preview domain). Ask before any push or PR.

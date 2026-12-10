# dwayneholness.com redesign: Route B, "The Edit"

Status: draft for Dwayne's approval. Written December 9, 2026.
Reference build: `_redesign-2027/previews/route-b-edit/` (served locally at `http://127.0.0.1:4317/route-b-edit/`). The preview is a throwaway spike. It settles the look, the interactions and the copy; it is not code to port line by line.

## 1. Why

Dwayne's verdict on the current site: it "looks too much like an AI website". The tells, named in the brief: Inter for everything, near-black plus cream plus a gold italic word in every headline, tiny tracked all-caps labels, pill buttons, a floating "Free Discovery Session" badge, an 11-section landing-page funnel, a centred hero with no photo, tidy card grids and glow blobs.

The fix is an idea, not a reskin. Dwayne is a filmmaker first, so the homepage is built as his edit suite. Visitors don't scroll a page, they play a sequence: a projection leader, a title card, a voice-over, scenes, selects, a multicam, an edit decision list, and a "Roll camera" export. Every detail an editor would recognize (timecode, letterbox, burn-ins, J/K/L, render bars) is real and working, not decoration.

Success looks like:
- Founders, event organizers and entrepreneurs each find their door within the first two screens.
- People who've sat in an edit suite smile at the details. Everyone else just feels the polish.
- Nobody could mistake it for a template.

## 2. Who it serves (in priority order)

| Visitor | What they need | Their path on the page |
|---|---|---|
| Founders looking for Corex Creative | Proof of story work, a way to start a film | Hero bin door "Tell your story with Corex", Scenes, Export format "Founder film with Corex" |
| Event organizers booking Dwayne to speak | Proof he's on stages, topics, booking route | Hero bin door "Book Dwayne to speak", Stage multicam, Export format "Keynote or panel" |
| Entrepreneurs wanting growth strategy and brand | What the sessions are, how to ask | Hero bin door "Strategy & brand", The Edit (EDL), Export format "Strategy & brand" |

## 3. Goals, non-goals, anti-goals

Goals
- Replace the homepage with Route B and re-skin the whole site in it: every page gets the new header, colour, type and credits footer (Dwayne, December 10, 2026).
- Keep every interaction from the preview working at production quality, on desktop and on a 390px phone.
- Make enquiries arrive in Dwayne's inbox without depending on the visitor's mail app.

Non-goals (this phase)
- New layouts for inner pages (`/work/[slug]`, `/speaking`, `/writing`, `/about`, `/packages`, `/timecapsoul`). They are re-skinned, not re-laid-out: same structure and content, new tokens, type and chrome.
- New content: no new case studies, offers or stats beyond what's listed in section 8.
- Video playback on the homepage. Hover-scrub uses stills; films play on their work pages.

Anti-goals (would be a failure even if it works)
- Anything that reads as an AI or template site: italic serif accent words, glow, side-tab accent borders, card grids, pill buttons, floating badges, popups on load.
- Gimmicks that slow people down. The loader is 2.5 s or less, skippable and shown once per session.
- Invented facts. Every number on the page comes from section 8.
- Copying Femi Lawson's look (a Corex client). We use his interaction ideas only: weighted scroll, word-by-word fill, colour on hover, custom cursor, title swaps. Never his orange, condensed caps or layout.

## 4. Constraints

- Stack: Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, framer-motion already installed. Deploys from GitHub `dukeydukez/dwayneholness_website` to Vercel on push. No commit or push without Dwayne saying so.
- Animate only `transform`, `opacity`, `filter` and `clip-path`. No `transition: all`. Every clickable element has hover, focus-visible and active states.
- `prefers-reduced-motion`: loader shows its last frame instantly, no auto letterbox easing beyond direct scroll mapping, no auto cuts, subtitles fully lit, export "render" completes instantly.
- Custom cursor on fine pointers only. Touch devices get scroll-driven equivalents (scenes grade as they reach centre).
- Canadian English, no em dashes in visible copy, dates as "December 7, 2025".
- No location (city) in Corex copy.
- Performance: hero image is the LCP element; preload it and serve it through `next/image`. Hover-scrub frames load only on first pointer enter.
- Accessibility: WCAG AA contrast for all text (the cleanup pass fixed the preview's failures; keep the `--red-ink` token on light grounds), labels on every control, keyboard path through every interaction, J/K/L ignored while typing.

## 5. Approaches considered

| Approach | What it is | Trade-off |
|---|---|---|
| A. The Archive | A chronological scrapbook of 20 years of photos, hero as a filed print | Strong for story and legacy, weaker for the three conversion paths; desktop hero read as template-like |
| **B. The Edit (chosen)** | The site as Dwayne's edit suite: leader, letterbox, timecode, multicam, EDL, export | Most ownable and most "him". Needs care to stay usable, not a toy |
| C. The Studio | A grey-seamless photo studio set with his December 2025 portraits | Beautiful portraits, but the name collided with his head and it said "photographer" more than "filmmaker" |

Dwayne picked B: "I like B the most. The edit suite concept looks good."

## 6. What Dwayne decided (the how, as he decided it)

- **Route B, The Edit.**
- **Hero image:** a single frame from GODfidence Conference 2026, the audience shot (`godfidence-DSC03413`, photographer @stan_bravo). Not the studio cutout, and no cycling: he tried live multicam cuts in the hero and chose one image instead.
- **Letterbox opening on scroll:** the hero starts in 2.39:1 and the bars open as you scroll. "Those details matter to me." Keep it exactly.
- **Cleanup pass, all of it:** no italic accents, no glows, no side-tab borders, 11px minimum UI text, AA contrast.
- **Three edit-suite interactions, all built:**
  1. The timeline at the bottom scrubs the page by drag or click, and J/K/L shuttles (L forward 1x, 2x, 4x, 8x; J reverse; K stop; 1x is real-time timecode).
  2. Hover-scrub on the four films: 10 frames per film from the finished masters, burned-in timecode, scrub bar.
  3. Contact as an export dialog: format, file name (name), source (organization), destination (email), timeline, notes, and an Export button that fills like a render bar.
- **Canadian Tire card** is titled "Black History Month 2024" and uses frames from the BEN 2024 film.
- **Facts confirmed by Dwayne:** 380+ creatives paid or employed since 2013; the "IGNITE Conference 2026" stage captions.

## 7. The page, section by section

Order and names are the timeline's clips. Section count is seven plus credits, not a funnel.

0. **Loader: projection leader into dailies.** A 3-2-1 leader dial (1 s), then a 20-frame flipbook of December 7, 2025 portrait frames as "dailies" with burn-ins (about 1.3 s), hard cut into the hero. Total 2.33 s. Skippable by click, any key or the Skip button. Once per session (`sessionStorage`), `?loader=1` forces it for review.
1. **Title (hero).** 2.39:1 letterbox, huge "DWAYNE HOLNESS" in Clash Grotesk, one program-monitor frame with a red PGM tag and the caption "a001 · GODfidence Conference 2026", a blurred and darkened copy of the same photo filling the frame behind it. Role line and "I make films about people building something meant to outlast them." Bottom letterbox bar holds the bin: three clip doors (Corex, speaking, strategy). Scrolling opens the bars, nudges the name left and scales the monitor slightly. Mobile: the photo fills the screen, the name sits low above the role line so the face is clear.
2. **V.O.** Three subtitle cues that fill word by word as you scroll, with SRT-style cue times. Meta row: 150+ clients since 2012, 380+ creatives since 2013, 27 repeat clients.
3. **Scenes.** *(My call on links.)* Hodan's Story and LCBO link to their existing `/work/[slug]` pages; CSA Group and Canadian Tire link to `/work` until they have pages of their own (new project pages are new content, out of scope). Four case cards: Hodan's Story (CBC, 2.39:1 wide), CSA Group, Canadian Tire Black History Month 2024, LCBO Spirit of Sustainability. Each image sits as a flat "log" plate and wipes to graded colour on hover with a red cut line; the title wipes to its clip name in lowercase mono. Hover also scrubs the film (section 6). On touch, cards grade as they reach the centre of the screen.
4. **Selects, reel 02.** A horizontal film strip with sprocket holes that advances with vertical scroll; 12 frames with edge numbers and captions. *(My call.)* Frames are not links this phase; drop the "view" cursor label so nothing promises a click.
5. **Stage.** "Put him in the room." Talk list, keynote line, and a six-angle multicam (program monitor plus angle thumbnails) that hard-cuts every 2.6 s while in view and holds on hover, focus or click. Angle A is the BlackNorth Gala 2026 CIBC Entrepreneurship Award photo.
6. **The Edit.** "Your brand has footage. It needs an edit." Portrait that grades on hover, then an EDL table of the three strategy offers. Row hover draws a thin red in-to-out line under the row (not a side tab).
7. **Roll camera.** Cream band, huge "Roll camera." with a record dot, "Set the format, hit export. I'll take it from there.", the export dialog, and the email address as a fallback.
8. **Credits.** End-credit list: directed by, studio, clients since 2012, creatives, past clients, stills photography, book a call. Then "fade out." *(My call.)* "Stills photography" credits the photographers whose frames appear (the GODfidence hero by @stan_bravo, and the BlackNorth and IGNITE stage photographers once named). A credit roll is the natural home and costs nothing.

Persistent chrome
- **Header (HUD):** name, live record timecode, Corex Creative link, Book a call. Solid bar with a hairline; dark over dark sections, cream over the Roll band, clear only at the very top.
- **Timeline nav:** fixed bottom bar with sequence timecode, ruler, one clip per section (click jumps), a red playhead, drag to scrub, J/K/L hint and shuttle readout.
- **Cursor:** crosshair with a label chip (play, scrub, view, cut to, book, open, grade, skip, top). Fine pointers only.
- **Grain:** a generated noise tile over everything at low opacity.

Design tokens (from the preview, keep the values)
- Colour: graphite `#131312`, `#1b1a18`, `#252421`; letterbox `#050505`; projector white `#ece5d6` (dim 56%, faint 16%); tally red `#e03a2b`; red on paper `#b3261a`.
- Type: Clash Grotesk (display), General Sans (text), JetBrains Mono (timecode, labels). Fontshare licence covers commercial use; self-host the files in production.
- Motion: ease `cubic-bezier(0.22, 1, 0.36, 1)`, cut ease `cubic-bezier(0.7, 0, 0.2, 1)`. Hard cuts, never dissolves, for anything camera-like.
- Timecode: 24 fps, sequence starts at 01:00:00:00, 2 px of scroll per frame.

## 8. Facts allowed on the page

Only these. Anything else needs Dwayne's sign-off first.
- More than 150 clients since 2012. 380+ creatives paid or employed since 2013. 27 repeat clients.
- CSA Group 7 years. Canadian Tire 5 years. LCBO: 51 young Black professionals on payroll across 5 films.
- Past clients: TD, Rogers, MLSE, CSA Group, Canadian Tire, RBC, BMO, LCBO, City of Toronto, Mount Sinai, CBC. Hodan's Story aired on CBC; written and directed by Dwayne.
- Stage captions as in the preview, including IGNITE Conference 2026 and the BlackNorth Gala 2026 CIBC Entrepreneurship Award.
- No revenue, no prices, no "award-winning" in page copy, no *Calculated Steps* until it's published.
- *(My call.)* Site metadata (title, description, JSON-LD awards) stays as it is: it lists real honours and was already approved. The OG image is replaced with a Route B frame, and it goes through the Design Office gate like any other visual.

## 9. Enquiries (the export dialog)

- The preview opens a pre-filled email draft. Production posts to a new route handler, `app/api/enquiry/route.ts`, validated with Zod: format (corex, speaking, strategy), optional offer (creative-strategy-session, brand-growth-session, production-strategy), name and email required, organization, timeline and notes optional, length limits on every field.
- *(My call.)* Every other enquiry link on the page routes into the dialog instead of `mailto:`: the Stage booking button preselects "Keynote or panel"; each EDL row preselects "Strategy & brand" (or "Founder film with Corex" for Production & Strategy) and sets the offer, shown as a small removable chip above the notes. The email address under the dialog stays as a plain fallback.
- Delivery: Resend, the same pattern as corexcreative.com (`CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` env vars, HTML email with a Reply button, subject `New enquiry: {format} · {offer} · {name} · {timeline}`). *(My call.)* Send from the already-verified corexcreative.com domain (for example `Dwayne Holness Website <website@corexcreative.com>`) to the same inbox the Corex form uses, so no new domain verification is needed. Copy the Corex `lib/` modules (turnstile, spamSignals, enquiryEmail, rateLimit) into this repo rather than sharing a package: two small sites, two deploys, no shared build.
- Setup Dwayne does once (the build can't): add `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` to the dwayneholness.com Vercel project, and add dwayneholness.com plus the Vercel preview domain to a Turnstile widget. Until then the route runs without the Turnstile check, as the Corex code already allows.
- Spam: Cloudflare Turnstile (interaction-only) plus the Corex `spamSignals` tagging. A failed check gets a retry message; suspected pitches still deliver with a `[Likely spam]` subject prefix.
- The Export button's render fill runs while the request is in flight (minimum about 1.2 s so it reads), then "Exported" on success. On failure the status line says "export failed" with the reason and offers the email address.
- PostHog event on successful export with the format only (no personal data).

## 10. Build notes for the builder

- Assets: hero and stage photos live in `previews/assets/stage/`; scrub frames in `previews/route-b-edit/scrub/{hodan,csa,ctc,lcbo}/01-10.jpg` (from the NAS masters, 1280px); stills in `previews/route-b-edit/stills/`; flipbook frames in `previews/assets/flipbook/`. Move what's used into `public/images/` and re-export as AVIF/WebP at sensible sizes.
- Smooth scroll: Lenis (as in the preview), installed from npm, not a CDN. One rAF loop drives Lenis and every scroll-linked effect; read layout once per resize, not per frame.
- Client components only where interaction needs them (loader, hero transforms, V.O. fill, strip, scrub, multicam, timeline, cursor, export). Sections render on the server.
- The current homepage sections (`components/sections/*`) are retired from the homepage. `NewsletterPopup` and the floating `DiscoveryChat` button are removed site-wide (Dwayne, December 10, 2026). Their API routes can stay in the repo, unused, until a cleanup pass; the inline newsletter signup on `/writing` stays.
- Re-skin: remap the existing global tokens in `app/globals.css` (`--gold`, `--cream-dim` and the rest) to the Route B palette, swap Inter for General Sans and Clash Grotesk, remove `ThemeToggle` and light mode, and replace `Nav` with the HUD plus an "Index" menu (About, Work, Speaking, Thoughts, Packages, socials). Gold accents become projector white by default and tally red only where something is live or clickable. Every page gets a visual QA pass at desktop and 390px.
- Verification: screenshot the loader, hero, open hero, each section, a hover state and the 390px hero with `screenshot.mjs`; run the export against Resend in a preview deployment; Lighthouse on mobile; keyboard-only pass; reduced-motion pass.
- Design gate: nothing ships as final without a Design Office SHIP. Until then every build is labelled "not yet reviewed".

## 11. Left to the builder

- Component boundaries, file layout and state management.
- Exact image sizes and formats, and the AVIF/WebP split.
- How the scroll loop is shared between components (context, a store or a single orchestrator).
- Test approach for the route handler and the timeline maths.

## 12. Dwayne's answers (December 10, 2026)

- Inner pages: re-skin the whole site now (option b). The HUD gets the "Index" menu so no page is orphaned. The timeline nav, J/K/L and Lenis stay on the homepage only *(my call: article pages need normal scrolling)*.
- Newsletter popup and floating discovery chat: dropped. The free-resource section goes with the old homepage.

## 13. The idea underneath (written December 10, 2026, after the build)

This section was written after the site was built, at the Design Office's request, and approved by Dwayne on December 10, 2026. It names the truth the build was already reaching for. It is not the original thinking, and it should not be presented as if it were.

**Insight chain**
1. Founders who come to Dwayne say they need "content" or "a video". Why?
2. Because they assume what's missing is material: more footage, more posts, more to show. Why does that feel true?
3. Because they're surrounded by their own story every day and can't see which parts of it matter. Why can't they?
4. Because meaning isn't in the material. It's made in the cut: in what gets left out, and in the order of what stays.

**Truth:** Your brand has footage. It needs an edit. (Dwayne's own line, on the page at The Edit.)

**Idea (one sentence):** Cut the visitor's first minute the way Dwayne cuts a founder's story, so they feel the edit before they ask for one.

**Ingredients (brand-owned):** his own dailies and portraits; the Hodan's Story masters and burned-in timecode; real frames from CSA Group, Canadian Tire and LCBO films; the GODfidence program still; his offers set out as an edit decision list; his first-person voice.

**Touchpoints:** home (the sequence); inner pages (same mono label system); the social share card (the slate); the export dialog and enquiry email (the hand-off); mobile at 390 px; the hand-off to Corex Creative.

**How each section answers to it:** the leader and dailies are raw footage before the cut; V.O. is the story told in one voice; Scenes show finished cuts you can scrub; Selects are the pulls an editor keeps; Stage is the live switch between angles; The Edit names the truth and offers the cut; Roll camera hands the visitor the export.

# Launch sign-off: dwayneholness.com, Route B ("The Edit")

Gate 2 (corex-secure-build). Evidence is under each line. Unsigned = not launched.

Branch `feat/route-b-the-edit`, checked at commit `691f978` on December 16, 2026.

Gate 1 note: no `SECURITY-PLAN.md` was written before Route B was built. This sign-off was done after the build. The threat map below stands in for it.

## Checklist

- [x] `launch-check.sh` run on December 16, 2026: 0 FAIL, 1 WARN (accepted, reason below)
- [x] Supabase Security Advisor: **not applicable.** The site has no database and no Supabase.
- [x] RLS: **not applicable.** There are no user accounts or user rows.
- [x] Admin and export URLs: **not applicable.** The site has no admin, dashboard or export pages. Its only routes are 4 public API routes, each rate limited.
- [x] Junk input handled; duplicates don't reveal existing accounts
- [x] Each role tested: **not applicable.** There is no login and there are no roles.
- [x] Retention: enquiries are kept 24 months after last contact. The deletion runs by hand once a year in Gmail: a yearly all-day calendar event, "Delete website enquiries older than 24 months", starts December 31, 2027, with a reminder a week before and the Gmail search in its notes. Upstash spam counters expire on their own within 10 minutes.
- [ ] Keyboard and screen-reader pass (WCAG 2.2 AA). Keyboard and automated checks: done. **Open:** a short VoiceOver pass by Dwayne. Formula escaping for exports: not applicable, nothing is exported.
- [ ] Privacy page live; privacy contact named. The page is written and approved, the contact is dwayne@corexcreative.com, and the effective date is set to the launch day, December 31, 2026. **Open:** the page goes live with Route B.
- [x] Pen test: **not needed.** The site holds no data on minors, finances, health or pastoral notes, and has no admin roles or payments.
- [x] `INCIDENTS.md` created (`docs/security/INCIDENTS.md`)

## Before go-live (must be done, in order)

1. Set these in Vercel, **Production**, marked Sensitive: `TURNSTILE_SECRET_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`. Also `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (public by design). Without the first three, the form refuses every enquiry. That's deliberate: it won't run without its spam guards. `UPSTASH_*` are already set. `CONTACT_TO_EMAIL` is dwayne@corexcreative.com. `CONTACT_FROM_EMAIL` uses the Corex domain already verified in Resend (decided December 16), e.g. website@corexcreative.com; it must be on the same domain as the Corex site's from address. Set the same values for Preview so the December 29 preview test works.
2. In Cloudflare Turnstile, allow only `dwayneholness.com` and `www.dwayneholness.com`.
3. Launch is December 31, 2026; the privacy page already says so. If the date moves, change it to match.
4. VoiceOver pass: on the homepage, press Cmd+F5, Tab through the enquiry form, and submit it empty. Each field should say what it asks for, and the error should be read out.
5. After deploy: run `launch-check.sh` with the live URL to check the headers, then send one real enquiry and confirm it arrives untagged.

## Threat map (in place of Gate 1)

| Way in | Risk | Control |
|---|---|---|
| Enquiry form `POST /api/enquiry` | M | Zod validation with enums and length caps; control and direction characters blocked; 16 KB byte cap; JSON only; Turnstile (action and hostname checked in production); 5 per 10 min per IP in Upstash, falling back to a per-server limit on outage, plus a middleware backstop; refuses (503) in production if spam keys are missing; every field HTML-escaped in the email; `from` and `to` set only by the server; masked email in logs |
| Newsletter `POST /api/newsletter` | L | Validation; unticked consent box; double opt-in at Beehiiv (on since December 16, 2026); 5 per 10 min with a per-server fallback; Beehiiv-failure backup kept in Redis for 30 days, then dropped |
| Reactions and views `/api/reactions/[slug]`, `/api/views/[slug]` | L | Rate limited; counts only, no personal data |
| Third-party scripts | L | CSP limits script, frame and connect sources to the site plus Cloudflare, Plausible, PostHog and Google Calendar |

## Evidence

### 1. launch-check.sh (December 16, 2026, commit 691f978)

```
PASS  lockfile committed (package-lock.json)
PASS  npm audit: 0 high/critical in production deps
PASS  automated dependency updates configured
PASS  no .env file tracked by git
PASS  no secret-looking NEXT_PUBLIC_ names
PASS  no hardcoded key patterns in source
PASS  gitleaks: no secrets in git history
PASS  service-role files import server-only (or none)
PASS  privacy page route exists
PASS  CI runs tests or lint
WARN  no live URL given: headers not checked
FAIL 0  WARN 1
```

Accepted WARN: Route B isn't deployed yet, so there's no live URL to check. A local production build served these headers: Content-Security-Policy (with `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), X-Content-Type-Options nosniff, X-Frame-Options SAMEORIGIN, Referrer-Policy strict-origin-when-cross-origin and Permissions-Policy (camera, microphone, geolocation off). Rerun with the live URL after deploy (step 6).

### 2. Junk input against a local production build of the enquiry route

| Input | Response |
|---|---|
| Bad email | 400, "Enter a valid email address." |
| Line break in the name (`A\r\nBcc: x@evil.com`) | 400, "Remove line breaks and special characters." |
| Notes of 10,000 characters | 400, "Keep this under 4000 characters." |
| 20 KB body | 413 |
| `text/plain` body | 415 |
| Broken JSON | 400 |
| Unknown topic value | 400 |
| Extra `to` / `from` keys | Ignored; recipient comes only from server settings |
| `<script>alert(1)</script>` as the name | Accepted as text and HTML-escaped in the email |
| 7 requests in a row from one IP (Upstash on) | 5 allowed, then 429 |

Duplicate accounts: not applicable, since there are no accounts. A repeat enquiry is just another email.

### 3. Security review and fixes

- An independent reviewer (opus) rated the form MEDIUM before fixes. The HIGH finding: spam guards switched off when keys were missing. The MEDIUM finding: the limiter let requests through when Upstash errored or timed out.
- Fixed in `06aaac1`:
  - production refuses enquiries without the spam keys;
  - Upstash gets a 1.5 s timeout, and timeouts and errors fall back to a per-server limit;
  - Turnstile action and hostname are enforced;
  - direction-override characters are blocked;
  - the body cap is counted in bytes;
  - a log warning fires if `VERCEL_ENV` is missing.
- A second independent review approved the fixes, with low notes only.
- Unit tests: 276 passed. Coverage: 95% lines overall, 100% of `lib/enquiry` and the enquiry route. Typecheck, lint and production build: clean.

### 4. Accessibility (tests/e2e/enquiry-a11y.spec.ts, desktop 1440 px and mobile 390 px)

10 of 10 checks passed:

- **axe, WCAG 2.2 AA:** 0 violations on the blank form and with errors showing.
- **Tab order:** format → name → organization → email → timeline → notes → Export, one stop per option group.
- **Arrow keys:** change the selected option.
- **Focus ring:** 2 px on every stop. Contrast is 4.51:1 on text fields, 15.7:1 on options and 15.29:1 on the button; the minimum is 3:1.
- **Errors:** focus moves to the first bad field, which is marked invalid and has its error message attached. The status line announces "export failed · check file name and destination".
- **Spoken names:** "file name (your name)", "source (company or organization)", "destination (your email)". The hidden text was added in `691f978`.

Not covered by automation: a VoiceOver pass by a person (step 4) and 200% desktop zoom.

### 5. Data and retention

- The website stores no enquiry. The form emails it to Dwayne through Resend, so it lives in Gmail, which the privacy page names as the email host.
- Upstash keeps only spam counters, which expire within 10 minutes, and the 30-day newsletter backup.
- Laws: PIPEDA (personal information from Canadians); CASL (newsletter consent through an unticked box plus Beehiiv double opt-in, turned on December 16, 2026, when the 2 bot sign-ups were also removed). Quebec Law 25: Quebec visitors may enquire, and the privacy page covers access and deletion requests.

## Held back from this launch (and why)

- Two mobile e2e tests (loader Escape, timeline drag) failed once under a full parallel run and passed on two reruns each. They're unreliable, not broken.
- Not held back: the "44 px touch targets" test failed only because the dev server's Next.js badge covered timeline clips 4 to 6 at 390 px. On a production build it passed, and axe's WCAG 2.2 AA `target-size` rule found 0 violations across the mobile homepage's 41 tappable elements. The test now hides the dev badge. Two items are under 44 px but pass WCAG AA through spacing: the Index button (14 px tall) and the name mark link (17 px tall). Making the Index button's tap area taller is an optional design change.

Signed: ____________ Dwayne Holness, date ________

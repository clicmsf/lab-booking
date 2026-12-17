> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# Readiness report: Club Events

## 1. Live URL and how to verify it

Live URL: https://webdev-273223027.onrender.com

The Render service is live over HTTPS. `GET /health` returned `{"status":"ok","db":"ok"}`, and the live events page showed three upcoming events. I reserved Project Showcase before the next deploy. After a redeploy and rollback, the same reservation was still visible in the events page.

How I checked: opened Render and confirmed the live service, opened the health URL, reserved Project Showcase on the live events page, then reloaded that page after a deploy and after rollback. Neon Tables also showed registration rows in the connected database. The final green CI commit was auto-deployed and `/health` still returned `{"status":"ok","db":"ok"}`.

On 5 December 2026, the organizer, provider sign-in and poster changes were released in commit `a98c3b9`. How I checked: all four GitHub Actions jobs passed, including the Docker build. Render returned HTTP 200 from `/health` with the database reachable, and the served event editor matched that commit byte for byte. [Release CI](https://github.com/clicmsf/webdev-273223027/actions/runs/47507101438)

The GitHub OAuth client and a dedicated free-tier Gemini key were configured in Render later that day. Render deployed the updated environment successfully. The login page showed the GitHub option, and an existing password member signed in and loaded two upcoming events. [Render deployment](https://dashboard.render.com/web/srv-dc4q30p5efls73aa9nrg/deploys/dep-dc9ujtavcj2c73cts2gg)

Google OAuth is now live on the Render origin. I configured the web client with the exact production callback, added the organizer's Google account as a test user, and approved the email-address sign-in permission. I linked it to the existing organizer account, signed out, and completed a fresh Google-only sign-in; the organizer events page loaded. The callback verified the replacement client secret. I then disabled and deleted the original secret. Google Cloud is still in Testing status, with the organizer account listed as a test user.

GitHub OAuth was also linked to the same organizer using its verified primary email. After signing out, GitHub-only sign-in loaded the organizer events page. Both provider callbacks now have live same-account evidence.

The Labs 1–4 audit release `1c1e2cb` added the separate My reservations screen. How I checked: [GitHub CI](https://github.com/clicmsf/webdev-273223027/actions/runs/47513205176) succeeded, Render marked the release live, the served browser modules matched the commit byte for byte, and a signed-out request to `/reservations` redirected to login. [Audited Render release](https://dashboard.render.com/web/srv-dc4q30p5efls73aa9nrg/deploys/dep-dc9v32c0916s73d1vai0)

## 2. Environment variables

| Name | Purpose | Where the value comes from | Secret? | Current state |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | Required Postgres connection for the HTTP app | Neon project Connect panel | Yes | Set in Render; live health and saved registrations confirm it reaches Neon |
| `PORT` | HTTP listener port | Render supplies it; local default is 3000 | No | Supplied by Render |
| `DB_PATH` | Optional SQLite file for standalone MCP when no database URL is set | Local path; default is `.local/club.db` | No | Not used by the production HTTP server |
| `SEED_PASSWORD` | Password for the one-time demo-account setup command | Chosen for `npm run setup` | Yes | Setup-only; not required by the running service |
| `GEMINI_API_KEY` | Enables poster suggestions | Google AI Studio | Yes | Dedicated key saved in Render from a free-tier project |
| `PUBLIC_BASE_URL` | Canonical origin for provider callbacks | Public Render origin | No | The deployed origin is recorded in `course.json` |
| `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` | Enable GitHub sign-in | GitHub OAuth app settings | ID is public, secret is private | Saved in Render; live link and GitHub-only sign-in both succeeded with the verified primary email |
| `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` | Enable Google sign-in | Google Cloud OAuth client settings | ID is public, secret is private | Saved in Render; live link and fresh sign-in both succeeded with the replacement secret. The original secret was removed. Google Cloud remains in Testing status with the organizer account as a test user |
| `CLUB_SESSION_TOKEN` | Authenticated identity for local stdio MCP tools | A valid Club Events session | Yes | Local MCP only |

How I checked: Compared application and script settings with the blank examples. Confirmed the production health response and the GitHub authorization redirect after saving the environment. The local sign-in suite verifies both callback addresses, verified-email linking, and the password fallback with no client configured.

## 3. What happens when things fail

With Neon reachable, the live health endpoint returned HTTP 200 and `{"status":"ok","db":"ok"}`. The live missing route returned `{"error":"Not found"}`. Local HTTP tests showed that a failed database query returns HTTP 503 with `{"status":"error","db":"down"}`, malformed JSON to `POST /api/registrations` returns HTTP 400 with one short sentence, and a valid anonymous write returns HTTP 401. The server logs the internal error details.

I tested the CI gate with a deliberately incorrect health-test expectation. GitHub Actions failed that commit, and Render Events showed no deployment for it. After restoring the test, the next green commit deployed. I then deployed a visible heading change and rolled back to the prior deploy. Render's event times show rollback started at 7:11:35 PM and the service was live at 7:11:50 PM on 27 November 2026: 15 seconds by the Render timeline. The rollback restored the original heading. Render disabled auto-deploy during rollback; I set it back to `After CI Checks Pass` and confirmed that option was selected. The later green commit `2cf5af1` passed all four CI jobs and was deployed by Render. From the Codespace, malformed JSON sent to live `POST /api/registrations` returned HTTP 400 with `{"error":"Send a valid JSON request body."}`; a valid anonymous body (`{"eventId":1}`) returned HTTP 401. Both requests had no session cookie, and the anonymous route guard ran before the reservation service.

How I checked: ran `npm test` (20/20), `npm run coverage`, and the missing-variable startup command; opened the live missing route and health endpoint; sent both write-route requests from the Codespace and observed 400/401; checked the failed and restored Actions runs, the Render Events page and the post-rollback service setting.

## 4. Four states of one screen

The events and My reservations screens report loading, explain empty lists, offer retry after connection failure, and confirm reservation changes inline. Sign-in has a blank form, progress, readable errors, and a redirect after success. The organizer editor also reports model progress, failure and success.

How I checked: Ran an isolated Chromium browser suite with a disposable database. See [the UI checklist and captures](docs/UI.md). The earlier live reservation after a redeploy remains the production persistence evidence.

## 5. Request waterfall

A local Chromium reload at 380 pixels, with cache disabled and 150 ms emulated latency, recorded eight app requests and a 778 ms finish. The document initiated the style and script loads. The event editor and shared session client modules loaded before the browser started the three API calls in parallel. The last response was `/api/me`.

How I checked: Captured the DevTools Protocol network events in Playwright. [Raw timing evidence](docs/ui/waterfall.json). The connected browser did not expose a DevTools Network panel or the page Resource Timing API on the live site, so an authenticated Render trace remains unavailable.

## 6. Security basics checked

The broad and sharper Git-history searches from the prior Exercise 4 session were reviewed; no real credential was found in the repository history. No `.env` is committed. A valid anonymous write returned HTTP 401 on the live site; malformed JSON returned HTTP 400. A live second-account DELETE against an organizer-owned test reservation returned HTTP 403 (`NotOwner`). The organizer then canceled that test reservation; the existing member registration for the event remained.

The session cookie uses `HttpOnly`, `SameSite=Lax`, `Path=/` and a one-day `Max-Age`; it adds `Secure` for HTTPS or `x-forwarded-proto: https`. HttpOnly prevents page JavaScript from reading the cookie, SameSite=Lax limits cross-site sends, Secure restricts it to HTTPS, and Path limits where it is sent. The live service URL uses HTTPS. Chrome displayed an organization policy notice blocking DevTools on the Render dashboard; I have no live DevTools Network capture.

How I checked: reviewed the broad and sharp searches from the prior session, inspected `src/services/auth.mjs`, checked the repo for a committed `.env`, ran the local authorization tests, sent live malformed and anonymous POST requests from the Codespace, and confirmed a live second-account DELETE returned 403 `NotOwner`. I canceled the test reservation through the owner account and verified the member reservation remained.

## 7. Known gaps, ranked by risk

1. **Google access is limited to the configured test user.** Google and GitHub both linked to the existing organizer and independently signed into the organizer events page. Google Cloud remains in Testing status.
   How I checked: Completed a live Google callback, signed out, and signed in with Google; repeated the same link and sign-out/sign-in flow with GitHub. The local suite also verifies both providers' PKCE flows and same-account sessions.
2. **An authenticated Render waterfall remains unavailable.** The local capture records eight app requests and a 778 ms finish; the live authenticated trace could not be read through the connected browser.
   How I checked: Tried to read Resource Timing on the authenticated Render page, but the browser page context did not expose `window.performance`, and the available browser controls do not expose its Network panel. The local timing evidence remains in [the waterfall file](docs/ui/waterfall.json).

## 8. Model feature

The poster feature sends the selected image, its MIME type and an extraction prompt to Gemini 3.5 Flash-Lite when the organizer requests a suggestion. The app supplies no member account data. The server validates the title, future timestamp, known venue and explicit capacity independently. The editor fills usable fields and flags dates or venues that need review. A twelve-second timeout, rate limit, missing key or unusable response leaves manual entry available. Only an explicit publish action writes an event.

Google's standard paid Gemini 3.5 Flash-Lite rates checked on 5 December 2026 were $0.30 per million input tokens for text and images and $2.50 per million output tokens including thinking. As an example, 1,000 input tokens and 100 output tokens would cost $0.00055. Actual costs depend on token usage. [Google model pricing](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite#pricing)

How I checked: Ran fake-provider unit and browser tests, verified preservation of manual fields and no automatic save, and checked Google's model pricing. On 5 December 2026, submitted a synthetic poster to the live organizer form. Gemini returned a validated editable draft titled “Board Games Evening” for 15 January 2027 at 20:30 in “TU Sofia, Library”. The event was not published.

## 9. MCP

The project tools are `upcoming_events`, `my_registrations` and `register_for_event`; the server also retains `find_lecture` and `search_lectures`. Project tools require a valid Club Events session passed as `CLUB_SESSION_TOKEN`, then use the shared account ownership rules. The token acts as that signed-in account for the allowed operations. MCP is a local stdio process and is not publicly deployed.

How I checked: inspected `mcp-server/server.js` and `package.json`, and ran the MCP and service tests. No public MCP endpoint is configured.

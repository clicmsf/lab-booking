# LabSpace — Campus Lab Booking

## Project option
Lab booking.

## Goals
- Members sign in and browse upcoming lab sessions with dates and available workstations.
- Members can reserve or cancel a workstation, and organizers can manage events and registrations.
- Members can link a verified GitHub or Google identity to the same account they already use for password sign-in.

## Non-goals
- No payments: every lab session is free.
- No individually numbered workstation inventory or interval-overlap detection across separately published sessions: each session offers a shared pool of workstation places.
- No email, SMS or push notifications: members check the website.
- No native Android or iOS application: the web interface works on mobile.
- No public self-registration in slice 1: use an account created during setup.

## Constraints
- Node.js 22 built-in HTTP server, PostgreSQL, and plain HTML, CSS and JavaScript. Isolated tests and the standalone lecture tools can use SQLite.
- Passwords are saved as salted scrypt hashes and never saved as readable text.
- HTTP routes and future MCP tools must share business services; SQL stays in `src/data/`.
- Session cookies are HttpOnly and SameSite=Lax; the session list is unavailable without a session.
- No real model or OAuth credentials are committed to Git.

## The model feature
- Model: Gemini 3.5 Flash-Lite, chosen for image input and short structured text output. The provider adapter lives in `src/services/poster.mjs` and tests inject a fake client.
- Input: an staff-uploaded lab timetable image, without any member account data.
- Output: the proposed title, start date, known venue and explicit capacity are validated independently. The editor keeps existing values for fields that need manual review and shows the original date or venue where available.
- When it fails: on timeout, missing `GEMINI_API_KEY`, rate limiting, or wholly unusable output, keep manual entry available and preserve the current form fields. The validated draft is labelled as a Gemini suggestion. Publishing remains an explicit organizer action.

## Auth
- Local: email and password, salted scrypt hash, and a secure random session in an HttpOnly cookie.
- Providers: GitHub and Google use an authorization-code flow with one-time state and S256 PKCE. The server reads a stable provider account identifier and a verified email from the provider over HTTPS after exchanging the code.
- Linking: a signed-in local user explicitly starts linking. Their LabSpace email must match the verified provider email. Future provider sign-in looks up the stored account identifier and creates an ordinary LabSpace session on that same user record.

## MCP tools
| Tool | What it does | Who may call it |
| --- | --- | --- |
| `upcoming_events` | Returns upcoming lab sessions with available-workstation counts from the database | signed-in member or organizer |
| `my_registrations` | Lists registrations belonging to the authenticated account only | the authenticated account owner |
| `register_for_event` | Reserves a workstation when capacity permits and rejects fully booked events | the authenticated account owner |

## UI
Three screens cover sign-in, available lab sessions, and the signed-in member's reservations. The sessions page offers organizer editing, booked student controls, and timetable drafts. The reservations page shows the member's bookings and supports cancellation, with loading, empty, success, and retry states. See `docs/UI.md` for the inherited UI checklist; old captures describe the original project, not this redesign.

## Architecture note
| Screen | Rendering | Why | What appears while data is on its way |
| --- | --- | --- | --- |
| Sign-in (`public/login.html`) | Server-served static HTML; the form submits with browser JavaScript | Authentication happens before the member-only list; no session data is needed to paint this screen | The form appears immediately; the status paragraph is the place for a sign-in result |
| Events and reservations (`public/events.html`) | Browser-rendered list and state from `/api/events`, `/api/registrations`, and `/api/me` | The screen depends on the current member's registrations and must update after reserve/cancel without a full page load | `Loading events...` and `aria-busy=true`; failures show a readable alert and retry action |
| My bookings (`public/reservations.html`) | Server-protected page with a browser-rendered list from `/api/registrations` | The member can review their own bookings and cancel without rebuilding the entire lab-session list | `Loading reservations...`, followed by the list, an invitation to browse events, or retry guidance |
| Organizer editor and booked student list (inside the sessions screen) | Browser form and on-demand REST calls from `public/event-editor.mjs` | Drafts stay on screen so the organizer can revise them before publishing. Attendees load only when requested. | Reading poster, loading booked students, saving event, or a readable error |
| Provider linking (inside the sessions screen) | Server redirects from an explicit browser form submission | The identity provider owns the account selection screen. LabSpace handles the callback and displays its result. | The provider handles authentication before redirecting back to the app |

- Server: `src/routes/http.mjs` authenticates a request and maps service results/errors to HTTP. `src/services/registrations.mjs` owns capacity, duplicate and ownership rules; `src/data/db.mjs` owns SQL and transactions.
- Browser: `public/events.html` hosts the view; `public/events-client.mjs` owns screen state, REST requests and rendering. MCP calls the same services with a validated session identity.
- The complete agent-written request trace, deliberate layering mismatch and student-review requirements are in `docs/feature-3.md`. This is a review draft, not a claim of student authorship.

## Acceptance criteria
- [AC-1] A signed-in member opening the lab-session list sees only future events sorted by date, with available workstations displayed.
- [AC-2] A member reserving a free workstation sees a confirmation, and a registration row appears in the database.
- [AC-3] A member trying to reserve a full event receives HTTP 409 and sees "This lab session is fully booked"; no new registration appears.
- [AC-4] A member cancelling their own reservation sees the place become available again, while another member's reservation remains unchanged.
- [AC-5] An organizer creating a valid event sees it on the lab-session list. An ordinary member receives HTTP 403 for event creation.
- [AC-6] A user who explicitly links a verified GitHub or Google identity with a matching email signs in to the same LabSpace user without creating a duplicate account.
- [AC-7] An organizer using timetable suggestions with no model key sees "Automatic suggestions unavailable; enter lab session details manually" and can still fill in the form themselves.
- [AC-8] The MCP tool `register_for_event` uses the same capacity rule as the HTTP API and refuses a full event without inserting a registration.

- [AC-17] A visitor submitting an incorrect password receives HTTP 401 with "Invalid email or password", no session cookie and no new session row.
- [AC-18] A signed-in member signing out returns to sign-in; the old session no longer grants access to the events API (HTTP 401).
- [AC-19] Only the creating organizer can edit or delete an event or view its booked student emails. Capacity cannot be reduced below confirmed reservations.
- [AC-20] A signed-in member can open My bookings, find and cancel a workstation they reserved, and see an explanation when they have no reservations. Signed-out users are redirected to sign-in.

### Slice 2: lab bookings
- [AC-12] A duplicate reservation returns 409 without creating a second row.
- [AC-13] Anonymous reservation and cancellation return 401; cancellation of another member's reservation returns 403 without changing it.
- [AC-14] Missing events/registrations return 404; invalid event ids return 422; past events reject reservations with 409.
- [AC-15] The booking screen shows loading, actionable empty, success, and readable error/retry states.
- [AC-16] Model suggestions fill only valid extracted fields. Missing or invalid fields remain editable. If nothing can be used, the provider is unavailable, or the call times out, manual entry remains available. A suggestion saves nothing.

### Slice 1: sign-in and the available lab sessions list
- [AC-9] A visitor opening `/events` without signing in is redirected with HTTP 302 to `/login`; `/api/events` returns HTTP 401 without a session.
- [AC-10] After signing in with the seeded student account, `/events` lists the three seeded available lab sessions, ordered by date, with each title, date and available-workstation count.
- [AC-11] Deleting one of the three event rows from SQLite and refreshing `/events` removes exactly that event without changing the other two.

## Traceability
| Criterion | Test |
| --- | --- |
| AC-1 | `test/reservations-api.test.mjs`: real HTTP lifecycle; `test/slice1.test.mjs`: sorted future events |
| AC-2 | `test/registrations.test.mjs`, `test/reservations-api.test.mjs`, `browser-tests/ui.test.browser.mjs`: persistence and confirmation |
| AC-3 | `test/registrations.test.mjs`, `test/reservations-api.test.mjs`: full event; browser test: readable 409 message |
| AC-4 | `test/registrations.test.mjs`, `test/reservations-api.test.mjs`, `browser-tests/ui.test.browser.mjs`: cancellation |
| AC-5, AC-19 | `test/event-management.test.mjs`, `test/postgres.test.mjs`: publish, ownership, roster and capacity behavior |
| AC-6 | `test/provider-sign-in.test.mjs`: browser-bound state, PKCE, verified linking and the same user from either provider using fake responses |
| AC-7 | `test/poster.test.mjs`, `browser-tests/ui.test.browser.mjs`: no-key manual entry |
| AC-8 | `test/mcp.test.mjs`: real stdio calls, same capacity rule |
| AC-9 | `test/slice1.test.mjs`: redirect and unauthorized API |
| AC-10 | `test/slice1.test.mjs`: seeded sign-in and sorted list |
| AC-11 | `test/slice1.test.mjs`: database deletion reflected in API |
| AC-12 | `test/registrations.test.mjs`, `test/reservations-api.test.mjs`: duplicates |
| AC-13 | `test/registrations.test.mjs`, `test/reservations-api.test.mjs`: 401 versus 403 |
| AC-14 | `test/registrations.test.mjs`, `test/reservations-api.test.mjs`: missing/invalid/past |
| AC-15 | `browser-tests/ui.test.browser.mjs`: loading, empty, success, error and retry |
| AC-16 | `test/poster.test.mjs`: valid/nonsense/no-answer/timeout/fake HTTP provider |
| AC-17 | `test/slice1.test.mjs`: incorrect password refuses a session |
| AC-18 | `test/slice1.test.mjs`: sign-out revokes the session |
| AC-20 | `test/slice1.test.mjs`, `browser-tests/ui.test.browser.mjs`: session gate, four screen states and an owner cancellation |

## Spec vs result
- This is a separate adaptation of the Club Events project. The existing capacity, duplicate-booking, authorization and cancellation rules are retained.
- Internal routes, SQL tables, cookies and MCP names remain unchanged for compatibility; the user-facing subject is lab booking.
- Historical evidence from the original project is retained for reference and must not be presented as evidence for this adaptation.
- A separate database, deployment, provider credentials and fresh verification are required. No deployment has been claimed.

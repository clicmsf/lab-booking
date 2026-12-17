> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# Peer project review · Club Calendar

Reviewed commit `0927b485db3749161f6ce63ecce1cfc476674b6d`. [Pinned source](https://github.com/AGH2084/webdev-273223001/tree/0927b485db3749161f6ce63ecce1cfc476674b6d)

Review of the pinned public source and existing test assertions. Verdicts and severities reflect the available source evidence. The course asks the student to confirm these assessments and complete the [manual checklist](docs/lab-5-checklist.md).

| ID | Title | Severity | Location | Source | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Browser request handling is split across the screens | Low | [Shared API helper](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/api.js#L1-L8), [calendar](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/events.js#L22-L26), [sign-in](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/login.js#L17-L30) | Pass A | Confirmed from source | The calendar and sign-in make direct calls and implement their own timeout and error handling. Detail and editor use the shared helper. The spec records this boundary inconsistency. [Architecture note](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/SPEC.md#L90-L94) |
| R2 | Sign-in UI displays a parser message for a non-JSON failure | Low | [Sign-in handler](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/login.js#L17-L32) | Pass A | Confirmed from source | The form parses the response as JSON before checking its status. A parse failure reaches the branch that displays the exception's message. The existing sign-in test supplies JSON for both outcomes. [Sign-in test](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/test/web.test.js#L82-L95) |
| R3 | Suspected cancellation without a reservation ownership check | High if true | [Cancellation service](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/services/registrations.js#L18-L25), [MCP dispatch](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/mcp-server/project-tools.js#L11-L18) | Pass A | False positive | The service compares the registration owner with the authenticated user before the delete. HTTP and MCP call that service. The existing HTTP test asserts a refusal for another account and verifies that the owner still has the reservation. [HTTP test](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/test/feature-api.test.js#L19-L25) |
| R4 | A partial poster suggestion can erase manually entered title or venue | Low | [Poster validation](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/services/poster.js#L38-L49), [editor](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/editor.js#L63-L71) | Pass A | Confirmed from source | Missing title or venue becomes an empty string. The service can return a suggestion containing another valid field, and the editor assigns both strings unconditionally. Manually entered values in those two fields can therefore be replaced by blanks. |
| R5 | Calendar links share the same accessible name | Low | [Calendar links](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/events.js#L38-L46) | Pass B | Confirmed from source | Every link is named “View event”. The event heading is a separate element and the link has no event-specific accessible name, so a list of links alone gives several indistinguishable destinations. |
| R6 | Cancelling a place can re-enable Register after an event starts | Low | [Detail state](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/event.js#L19-L22), [registration action](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/event.js#L39-L47) | Pass B | Confirmed from source | Reloading details after cancellation disables registration for a started event. If places remain, the label is still “Register” and the final cleanup enables the button again. The server still enforces the start-time rule. |
| R7 | Dismissing deletion confirmation leaves keyboard focus without a target | Low | [Confirmation markup](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/event.html#L9), [dismiss handler](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/event.js#L54-L55) | Pass B | Confirmed from source | Activating “Keep event” hides the containing panel, including the focused button. The handler never restores focus to “Delete event”. |

## Model and MCP observations

- The model service checks organizer role and consent, then sends the selected image data and MIME type with extraction instructions. The service supplies a manual fallback and maps the returned fields before the browser shows them. Saving is a separate editor action. [Model service](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/services/poster.js#L17-L49), [provider adapter](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/model/poster-client.js#L5-L22), [editor](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/editor.js#L26-L39)
- The four project MCP tools dispatch to event and registration services. The registration list is scoped to the authenticated user, and the same cancellation rule applies to MCP and HTTP. [MCP dispatch](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/mcp-server/project-tools.js#L3-L20), [registration services](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/services/registrations.js#L18-L27)

## Precision per pass

- **Pass A — Codex.** Scope was to trace browser request handling, service ownership, the model and MCP against the existing tests. The source assessment yielded 3 confirmed, 1 false positive and 0 unsure. Precision is 3 / 4 = **75%**.
- **Pass B — fresh Codex CLI session.** The independent prompt asked for an accessibility and interface audit of keyboard navigation, accessible link names and the four screen states using only supplied source excerpts. It yielded 3 confirmed, 0 false positives and 0 unsure. Precision is 3 / 3 = **100%**. No rows overlapped.

## Confirmed issues no agent found

No additional issue was established in the source cross-check.

- Traced cancellation from the event detail view through the browser API helper, the HTTP route, the registration service and the data layer. The service checks ownership before changing a registration. [View](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/web/event.js#L39-L47), [HTTP route](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/routes/app.js#L113-L118), [service](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/src/services/registrations.js#L18-L25)
- Ran four existing browser-script tests with fake responses in a disposable local source copy. All four passed. They cover editor titles, the detail and editor loading notices, the calendar empty/error/retry path, and the manual poster fallback. [Browser-script tests](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/test/web.test.js)
- Checked the dependency manifest and lockfile. The project declares the PostgreSQL driver as its sole direct runtime dependency. The npm registry audit of the published lockfile reported zero known advisories on 5 December 2026. [Package manifest](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/package.json)
- Reviewed the existing assertions for readable missing-page and malformed-input responses. The peer deployment received no requests during these checks. [Readiness tests](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/test/readiness.test.js)

## Deployment and disposable-copy checks

- An ordinary browser visit to the public Club Calendar deployment on 5 December 2026 showed Render waking the service, then opened the login page with email/password and Google sign-in. The live visit ended at the login page. [Club Calendar deployment](https://club-calendar.onrender.com/)
- Ran the pinned app locally against a freshly migrated disposable PostgreSQL database with synthetic demo data. The health check returned 200. Member and organizer sign-in succeeded. A member saw three future events and reserved one place. A second account trying to cancel that registration received 403, and the member still saw the unchanged registration. A member trying to delete the organizer's event also received 403, and the organizer could still read it. The member then cancelled their own place and the available count increased again.
- Checked the four manual review areas against the pinned source. MCP project tools call the shared event and registration services; the MCP directory contains no direct SQL matches. The model service requires organizer identity and consent, sends the chosen image and MIME type, and has a manual fallback. The adapter sends no profile, password or registration fields. No provider request was made in this review, and the inspected request/error path does not log poster content. Four focused UI tests passed, covering screen loading, empty/error/retry, editor loading and manual poster fallback. The public UI checklist also reports keyboard, contrast and responsive checks with associated evidence. The npm audit of the pinned lockfile returned zero known advisories on 5 December 2026.
- On the same disposable copy, a missing page returned 404, malformed JSON returned 400, and a write carrying an unrelated Origin returned 403 without creating a registration. With GEMINI_API_KEY absent, the organizer poster endpoint returned the manual-entry fallback. The full pinned project test suite passed **57/57 with zero skips** using a disposable PostgreSQL cluster.
- Searched pinned Git history for commits adding or removing the strings `password` and `API_KEY`. Each search returned the latest commit. These text searches do not establish that a secret is absent. The existing Exercise 4 report records its broader credential scan.

## UI checklist follow-up

A Codex follow-up used headless Chromium and mocked API responses on the same pinned revision. The browser loaded the peer's front-end files with fixture data.

| Checklist item | Result |
| --- | --- |
| Page title and language | Sign-in, calendar, event detail and create-event each had a distinct title and declared `lang="en"`. |
| Responsive width | The four screens had no horizontal overflow at 380, 768 and 1280 pixels in the fixture run. |
| Form labels | All 2 visible sign-in fields and all 8 visible create-event fields had associated labels. The calendar and detail fixtures had no visible form fields. |

Five existing browser-script tests also passed. They cover separate create and edit titles, loading notices, calendar empty/error/retry states, readable sign-in refusal, and manual entry after poster assistance fails. [Peer UI checklist](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/docs/UI.md) · [Peer browser-script tests](https://github.com/AGH2084/webdev-273223001/blob/0927b485db3749161f6ce63ecce1cfc476674b6d/test/web.test.js)

On 13 December 2026, an isolated Chromium rerun passed the three checklist items above with the application running and signed in on both the pinned review revision and the peer's final revision. Each run also signed in, reserved a place and cancelled that same reservation. A separate public visit reached the live Club Calendar sign-in page.

The recorded disposable app run used Node and PostgreSQL locally. On 13 December 2026, the student confirmed completing the peer Codespace walkthrough, manual checks and Codespace cleanup. Club Calendar published replies to all seven findings. [Peer replies](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/REVIEW.md#replies-to-the-review-of-my-project)

## Replies to the review of my project

The IDs below are the peer's findings about Club Events at `233d5f0`. [Incoming review](https://github.com/AGH2084/webdev-273223001/blob/a5391e83be8a448dfab1e68ebc726d4395558dd6/REVIEW.md)

| Peer ID | Reply | Evidence |
| --- | --- | --- |
| R1 | Fixed in [`fa452b9`](https://github.com/clicmsf/webdev-273223027/commit/fa452b948). | Password sign-in uses the shared request client and keeps the failed-password response on the form. The browser follow-up preserves the retry message for gateway errors in [`e081557`](https://github.com/clicmsf/webdev-273223027/commit/e081557400a56eb842c0797d0d3672d185da8049). |
| R2 | Fixed in [`10b5899`](https://github.com/clicmsf/webdev-273223027/commit/10b5899df). | The shared client applies a 15-second deadline by default. The stalled-request regression checks that loading ends and retry is available. |
| R3 | Disputed. | The [reservation service](src/services/registrations.mjs#L20-L28) checks the authenticated user's ownership before deletion. The [HTTP test](test/reservations-api.test.mjs#L22-L27) expects 403 and checks that the original reservation remains. |
| R4 | Fixed in [`35a6be1`](https://github.com/clicmsf/webdev-273223027/commit/35a6be1dd). | MCP passes the authenticated caller to the same event-list service as HTTP. The regression checks both the organizer's own event and an event they cannot manage. |
| R5 | Fixed in [`1d7187a`](https://github.com/clicmsf/webdev-273223027/commit/1d7187ac81724fd8ed01d81f3a971c5af8e364c8). | The JSON reader now requires `application/json`, permits media-type parameters, and returns 415 for other types. The regression verifies the HTTP contract in an isolated app. |
| R6 | Fixed in [`3c9e0e7`](https://github.com/clicmsf/webdev-273223027/commit/3c9e0e7bd36312da711643d2722424975695b207). | A synthetic handler failure returns a JSON-RPC internal error and the next request still succeeds. The database closes when the stdio loop exits. |
| R7 | Fixed in [`ad3191e`](https://github.com/clicmsf/webdev-273223027/commit/ad3191eb2). | An unsuccessful refresh clears the stale event and reservation controls. The regression first loads an event, then confirms its controls are removed after the refresh fails. |

The test and fix commits are paired in Git history. CI records the intended failures and the subsequent passing runs. [Exercise 5 CI history](https://github.com/clicmsf/webdev-273223027/actions/workflows/ci.yml?query=branch%3Aex5-peer-review-replies)

### Release verification

Main commit `8521d6d` passed all four CI jobs. After deployment, the public sign-in page loaded `/app.js` as a module, which the previous build loaded as a classic script. The public health endpoint reported both the application and database healthy. The signed-in rerun used disposable accounts and data in the isolated Chromium suite. [Main CI](https://github.com/clicmsf/webdev-273223027/actions/runs/49097943386) · [Live sign-in](https://webdev-273223027.onrender.com/login) · [Live health](https://webdev-273223027.onrender.com/health)

On 13 December 2026, a signed-in organizer check on Render opened Upcoming events, My reservations and the organizer event editor.

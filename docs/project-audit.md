> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# Club Events coursework audit

Reviewed on 5 December 2026 against the [course project requirements](https://webdev-course.tu-sofia.workers.dev/en/guides/project/). Local verification used Node.js 22, disposable PostgreSQL 17 and SQLite fixtures, and Chrome with Playwright and axe. Production observations below come from the recorded release evidence.

| Requirement | Evidence |
| --- | --- |
| Front end, back end and relational database in a public repository | The browser screens call a JSON REST API handled by [http.mjs](../src/routes/http.mjs). PostgreSQL stores users, clubs, events and registrations. Registrations join users and events many-to-many with one row per pair. Numbered migrations and the [PostgreSQL upgrade test](../test/postgres.test.mjs) cover schema changes and preservation of existing data. |
| Public deployment and secrets | [READINESS.md](../READINESS.md) records the public HTTPS address, production database health, deployment and rollback evidence, and environment-variable names. The Exercise 2 check reported no committed secret and the [Labs 1–4 audit](LABS_1_4_AUDIT.md) records the earlier Git history scan. The student performs the live check for this hand-in. |
| Password and linked provider sign-in | The data layer uses salted scrypt. Both verified provider links reach the same user and use the same session service as password sign-in. [Provider tests](../test/provider-sign-in.test.mjs) cover email verification, linking and session behavior. The readiness report records successful GitHub and Google sign-ins. |
| Service-layer permission checks | The reservation service checks ownership before cancellation. The event service checks organizer role and ownership before editing, deleting or returning the attendee roster. The [HTTP lifecycle tests](../test/reservations-api.test.mjs) and [organizer tests](../test/event-management.test.mjs) verify refusals and permitted actions. |
| Model feature | The [poster service](../src/services/poster.mjs) sends the selected image, MIME type and extraction instructions to Gemini. It validates the title, venue and future date and returns a draft with a five-second timeout and manual-entry fallback. [Fake-client tests](../test/poster.test.mjs) cover valid, invalid and unavailable replies. The browser test verifies that publishing requires an explicit action. |
| Three project MCP tools | [The MCP server](../mcp-server/server.js) adds `upcoming_events`, `my_registrations` and `register_for_event`. Each has a description over twenty characters, requires an ordinary session, and calls the same service used by HTTP. [AC-8](../test/mcp.test.mjs) checks the authenticated capacity rule over stdio. |
| Responsive UI and accessibility | Shared CSS supplies the design tokens. [The browser suite](../browser-tests/ui.test.browser.mjs) checks all three widths and screens, readable messages, state transitions, keyboard operation, focus and axe rules. It also checks model progress, fallback and the reviewable draft. See [UI evidence](UI.md). |
| Current documents and test traceability | [SPEC.md](../SPEC.md) describes the project and maps all 20 criteria to test titles. [AGENTS.md](../AGENTS.md) records commands, layer boundaries and change constraints. Every criterion has a corresponding assertion across the unit, HTTP, MCP and browser suites. |

## Verification

- Application suite with disposable PostgreSQL: **26 passed, zero skipped**. Coverage: **100%** service lines, branches and functions, and **95.60%** overall source lines.
- Browser suite: **1 passed**. An injected HTML gateway response initially surfaced a JSON parser error at sign-in. The same browser assertion passed after the form was changed to display a readable retry message.
- MCP conformance: **12/12**. Exercise 2: **32/32**. Exercise 3: **18/18**.
- Lab 5 remains in progress. Review evidence, the peer's findings, any test-first fixes and the student's defence notes are outstanding. Run the aggregate check from the Codespace after these are complete. [Lab 5 checklist](lab-5-checklist.md)

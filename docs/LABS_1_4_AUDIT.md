> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# Web development labs 1–4 audit

Reviewed on 5 December 2026 against the four official exercise pages and the Club Events repository. The tables record the code, tests, live observations, and course demonstrations required for each exercise.

## Lab 1 — MCP server

| Requirement | Evidence |
|---|---|
| Start the server directly and through the npm script | Both `node mcp-server/check.mjs -- node mcp-server/server.js` and `node mcp-server/check.mjs -- npm run --silent mcp` passed **12/12**. The start command is in the [MCP README](../mcp-server/README.md). |
| Initialize with the same request ID, a protocol version, server info and tool capabilities | The protocol checker and the recorded session cover the reply fields. |
| Ignore the initialized notification and use stdout for protocol replies | The checker and `test/mcp.test.mjs` verify notification silence and parse the stdout replies as JSON. |
| List the two lecture tools with input schemas and useful descriptions | `find_lecture` and `search_lectures` appear in the tool list. The latter reads the course lecture data by keyword. |
| Return lecture 5, treat lecture 99 as a tool failure, and recover after errors | The protocol tests cover a valid lecture result, an out-of-range tool result, error `-32602` for invalid calls, error `-32601` for an unknown method, and a successful call afterward. |
| Use a real agent without naming the tool and repeat with a changed description | Two isolated Codex CLI sessions independently discovered the lecture tools and successfully called `find_lecture({"number":7})`. The current and vague descriptions returned the same topics for this question. The vague description lived in a disposable copy. |
| Keep a transcript, experiment explanation, session log and usage | The [MCP README](../mcp-server/README.md), [agent log](../AGENT_LOG.md), and [usage log](../USAGE.md) contain the protocol session, real tool calls, observations, and recorded token counts. |
| Show the exercise to the course assistant | The course demonstration is the student's step. The repository has runnable evidence for it. |

[Official Lab 1 brief](https://webdev-course.tu-sofia.workers.dev/en/resources/exercises/1/)

## Lab 2 — Specification and first vertical slice

| Requirement | Evidence |
|---|---|
| Choose one project and write goals, non-goals and constraints | [SPEC.md](../SPEC.md) selects Club events and records its goals, four concrete non-goals and technical constraints. |
| Write eight project criteria and three slice-one criteria with IDs | The spec covers AC-1–AC-20, including AC-9–AC-11 for the first slice. It names tests and records changes in the Spec vs result section. |
| Define the model, auth, MCP tools and UI | The spec covers the model input, output and fallback, provider account linking, three project tools with descriptions, and three navigable screens. |
| Provide a real REST API and a relational many-to-many design | `src/routes/http.mjs` exposes the app API. Users and events connect through registrations in PostgreSQL. `clubs` supplies the club relation. |
| Enforce authentication and roles | The deployed password login opened the member screen. HTTP tests verify anonymous redirects, 401 API responses, 403 role and ownership refusals, session logout, and same-account provider linking. |
| Serve a protected list backed by real rows | The live member account displayed two upcoming events from Neon. The first-slice tests demonstrate sorting and the effect of deleting a seeded test row. |
| Supply startup commands and environment placeholders | [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md), the [README](../README.md), and [the environment example](../.env.example) cover setup. A fresh PostgreSQL instance applied the migrations twice successfully. |
| Keep the logs, pass the structural check and publish | `node checks/ex2.mjs` passed **32/32**. The repository, commits, and course evidence are on GitHub. |
| Show the slice and explain the specification | The formal Codespace demonstration and discussion belong to the student's review. |

[Official Lab 2 brief](https://webdev-course.tu-sofia.workers.dev/en/resources/exercises/2/)

## Lab 3 — Reservations feature

| Requirement | Evidence |
|---|---|
| Plan the feature and make at least five stepwise commits | The history includes the plan, migration, service, API, MCP, model, UI and evidence commits beginning with `523ccf9`. [The architecture note](feature-3.md) explains the request and identifies the intentionally combined browser view, state and fetch helper. |
| Add a numbered migration and run it from an empty database | The initial PostgreSQL migration provides the registrations relation and uniqueness constraint. A fresh PostgreSQL 17 database migrated twice successfully, and the PostgreSQL upgrade test preserved existing records. |
| Put the business rules in the service | `reservePlace`, `cancelReservation` and `myRegistrations` are shared by HTTP and MCP. The PostgreSQL path locks the relevant row inside its transaction. SQL is in the data layer. |
| Cover failure cases and owner authorization with real HTTP tests | Tests cover 409 for a full or duplicate reservation, 403 for another owner's reservation, 401 when signed out, 404 for a missing record, and 422 for invalid input. |
| Prove the tests catch removal of a rule | In an isolated copy with the capacity check removed, two targeted tests failed. The maintained source kept the rule, and the normal suite passed. |
| Trace implemented criteria to named tests | `node checks/ex3.mjs` passed **18/18**. The HTTP, service, MCP, migration and browser tests name the relevant AC IDs. |
| Include browser states and a safe model fallback | Chromium tests checked loading, empty, failure, success and retry, including cancellation from My reservations. Fake Gemini responses exercised a validated result, invalid output, and a missing-key fallback. |
| Record the plan, changes and usage, then review the diff | [AGENT_LOG.md](../AGENT_LOG.md), [USAGE.md](../USAGE.md), and [exercise evidence](exercise-3-evidence.md) record the work. The student still needs to explain the plan and the architecture in the review. |

[Official Lab 3 brief](https://webdev-course.tu-sofia.workers.dev/en/resources/exercises/3/)

## Lab 4 — Production readiness

| Requirement | Evidence |
|---|---|
| Build a Docker image, run CI on push and enforce coverage | GitHub Actions builds the Dockerfile and checks coverage, tests, MCP and the spec. The audit ran **26 tests with zero skips** against fresh PostgreSQL and SQLite fixtures. Coverage was 100% across service lines, branches and functions, and 95.60% across source lines. |
| Prove that CI can stop a deployment | Both the intentionally broken coverage check and a later deliberate test failure show red CI runs. The readiness report records the recovered release and rollback. [Coverage failure](https://github.com/clicmsf/webdev-273223027/actions/runs/46015314828) · [Test failure](https://github.com/clicmsf/webdev-273223027/actions/runs/46038590875) · [Recovered CI](https://github.com/clicmsf/webdev-273223027/actions/runs/46039439569) |
| Serve HTTPS with a health check, readable errors and a persistent database | The [Render app](https://webdev-273223027.onrender.com/health) returned HTTP 200 with Neon reachable. The audit verified a safe 404, a readable 400 for malformed data and 401 for a signed-out write. An isolated app using an unreachable PostgreSQL port returned 503. Earlier live evidence records a reservation surviving redeploy and rollback. |
| Keep configuration in the environment and scan for committed keys | The example has placeholders. A Git history scan inspected 7,087 added lines and found no matches for the tested Gemini, GitHub, Google OAuth, Neon credential and private-key patterns. The student performs their own secret check for the course review. |
| Show the UI's four states, keyboard access, responsiveness and contrast | The [UI checklist](UI.md) records browser assertions and screenshots on the three screens. Browser checks include 380, 768 and 1280 pixel viewports, keyboard actions and axe-core checks. |
| Explain screen rendering and provide a request waterfall | The architecture table covers all screens and waiting states. The throttled Chromium capture has **8** same-origin requests and finished in **778 ms** in the isolated audit run. The three data requests started after the JavaScript modules loaded. [Timing data](ui/waterfall.json) |
| Show working live linked sign-in | Google OAuth is configured for the Render origin. The organizer Google account was added as a test user, linked to the existing organizer, then signed out and back in through Google. The replacement secret was verified after the original was deleted. GitHub was also linked with the verified primary email and independently signed in to the same organizer account. Google Cloud remains in Testing status. |
| Describe and verify the model feature | The Gemini key is installed in Render. The readiness report names the data sent, pricing, timeout and behavior with the key unset. The browser test proves editable validated drafts and manual fallback. A live synthetic poster request returned a validated editable draft (title, future date and venue); the event was not published. |
| Verify ownership, document cookies and list what remains | The isolated API suite proved a 403 for a second account and a 401 when signed out. A live member session also received 403 `NotOwner` when it attempted to delete an organizer-owned test reservation. The owner canceled that reservation; a read-only database check confirmed the existing member registration remained. The readiness report records the cookie flags, live anonymous failures and the remaining waterfall limitation. |
| Provide the readiness report, environment files, deployment URL and logs | [READINESS.md](../READINESS.md) has nine sections, verification notes, ranked gaps, model and MCP details. `course.json` holds the live URL, and `node checks/ex4.mjs` passed **34/34**. |
| Show the running app to the course assistant | The student performs the live review. The logs distinguish demonstrated outcomes from course acceptance. |

[Official Lab 4 brief](https://webdev-course.tu-sofia.workers.dev/en/resources/exercises/4/)

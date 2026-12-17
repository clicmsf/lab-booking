> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# Club Events defence practice

Use this sheet to rehearse. Write your own decisions, evidence and gaps in [DEFENSE.md](../DEFENSE.md). The [course question bank](https://webdev-course.tu-sofia.workers.dev/en/guides/defense/) covers the defence format.

## Three files to open

| Open | Trace aloud | Check with |
| --- | --- | --- |
| [registrations.mjs](../src/services/registrations.mjs#L8) | Follow `reservePlace` from event lookup to insert. Explain how the transaction protects the capacity check and how `cancelReservation` verifies ownership. | [Service tests](../test/registrations.test.mjs) and the [HTTP lifecycle test](../test/reservations-api.test.mjs). |
| [http.mjs](../src/routes/http.mjs#L160) | Follow the HTTP registration route from session lookup to the response. Point out where domain rules run and where the route maps their errors to status codes. Compare the [MCP dispatch](../mcp-server/server.js#L158). | [HTTP lifecycle test](../test/reservations-api.test.mjs) and [AC-8 over MCP](../test/mcp.test.mjs). |
| [poster.mjs](../src/services/poster.mjs#L16) | Show what crosses the provider boundary, how the timeout works, which fields the service validates and when an event actually gets published. | [Poster tests](../test/poster.test.mjs) and the [browser suite](../browser-tests/ui.test.browser.mjs). |

## Five questions to practise

1. Two people reserve the last place at almost the same time. Which service, transaction and database operation keep the result correct?
2. How do a password login and a verified provider login reach the same account and session? Point to the [provider callback service](../src/services/provider-sign-in.mjs#L105) and the [session service](../src/services/auth.mjs#L14).
3. What does an organizer see when the model times out or returns an invalid date? Show the fallback and the fake-client test.
4. Who is the MCP server acting for? Trace one call to the shared service and explain how a signed-out request is refused.
5. Pick one acceptance criterion and run its test. Say what the assertion proves, what the coverage figures measure, and which remaining gap you would address first.

## Rehearse the demo

Use seeded accounts and sample event data. Sign in, reserve a place, open My reservations, then cancel. Show the organizer's editable poster draft and the manual fallback using a local run with the model key unset. Practise the core member flow with the keyboard. Review the ranked deployment gaps and recorded live evidence before writing your last two defence sections. [Readiness report](../READINESS.md)

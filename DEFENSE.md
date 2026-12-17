> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# Club Events defence notes

## What it does

Club Events lets people see what’s coming up and book a place. For the demo,
I’d book a place, open My reservations, then cancel it and show that the
place is available again. If there’s time, I’d show how an organizer can
use a poster to fill in a draft before publishing it.

## The three files I will open

1. `src/routes/http.mjs`. I’ll follow the request from the browser and
   show where the server gets the signed-in user.
2. `src/services/registrations.mjs`. I’ll show where the app checks
   capacity, duplicate bookings, and who owns a reservation.
3. `src/data/postgres.mjs`. I’ll point out where a transaction commits
   or rolls back and where the connection is released.

## Decisions I can defend

I kept the booking rules in the service so the website and the MCP tool
use the same capacity check. If I change the rule, there’s one place to
change it.

I’d also keep the poster suggestions editable. The model can get the date
or venue wrong. The organizer sees the suggested fields before publishing,
and the form still works when the model is unavailable.

## How I know it works

The booking tests check that a full event refuses another reservation
and that a member can’t cancel someone else’s booking. The browser test
covers signing in, booking, cancelling, and retrying after an error.

One peer finding was that a failed refresh left old buttons on screen.
The new test loads an event, forces the refresh to fail, and checks that
those buttons disappear. That test failed before the fix and passed after.

## What is wrong with it

Google sign-in is still in Testing, so only configured test users can
use it. I’d use password sign-in for the demo.

## The thing in this repository I did not write and cannot explain

The part I’d rehearse is the PostgreSQL transaction for the last free
place. I can explain why a unique constraint stops one person from booking
twice. I’m less confident tracing when the row lock is acquired and
released if two different people try to book the last place at once.
I’d open the transaction and walk through those two requests in order.

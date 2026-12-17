> Historical baseline: this document describes the original Club Events project. It is retained for reference, not as verification of the LabSpace adaptation.

# UI checklist

The evidence below comes from the isolated Club Events browser suite. The suite uses a disposable SQLite database, fresh Chromium browser profile, and fake model replies. The Render deployment is tracked in [READINESS.md](../READINESS.md).

## Layout and typography

- [x] **One spacing scale and one type scale.**
  - how I checked: Inspected the shared color, type, spacing and radius custom properties in [styles.css](../public/styles.css) and the sign-in, events and reservations screens that use them.
- [x] **Responsive at 380, 768 and 1280 pixels wide.**
  - how I checked: In Playwright, changed the sign-in, events and reservations screens to each required width and measured that document scroll width stayed within the viewport.
- [x] **Nothing jumps while the page loads.**
  - how I checked: Chromium's Layout Instability API measured 0.035 cumulative layout shift during a throttled events-page reload at 380 pixels, under the browser test's 0.10 budget.

## The four states

- [x] **Loading.**
  - how I checked: Held the sign-in, events and reservations requests in the browser suite to observe their loading states. The events refresh message changed within 100 ms of the click.
- [x] **Empty.**
  - how I checked: Verified blank sign-in fields, cancelled the last reservation and saw guidance to browse events, then cleared the isolated event table and verified its empty prompt.
- [x] **Error.**
  - how I checked: Verified the wrong-password message, the retry message for an HTML gateway error during sign-in, the full-event conflict and offline errors on both listing screens. Both listing screens offered a retry and recovered after restoring the connection.
- [x] **Success.**
  - how I checked: Signed in, reserved a place, and cancelled it from both the events and reservations screens. The status text and database rows changed together. Also published and edited an event through the organizer form.

## Keyboard and accessibility

- [x] **The main flow works with the keyboard alone.**
  - how I checked: Used Tab and Enter to enter credentials, reserve a place, and eventually reach and activate Sign out. Browser checks also exercised reservation cancellation.
- [x] **The focused element is visible.**
  - how I checked: Keyboard focus on the password input had a solid outline. The shared style also applies to focused buttons.
- [x] **Text contrast is at least 4.5:1.**
  - how I checked: axe-core in Playwright reported no WCAG A/AA violations on sign-in, the events screen with organizer controls visible, or My reservations. The lowest previously measured palette contrast was 6.43:1.
- [x] **Every input has a label.**
  - how I checked: axe-core reported no label violations. The browser test located fields by their associated labels.
- [x] **The page has a correct title and language.**
  - how I checked: Checked the three HTML entry points and axe-core passed their document-title and language rules.
- [x] **Touch targets are at least 44 pixels.**
  - how I checked: Measured event form controls and tested reservation-page buttons and navigation at all three viewport widths. Shared styles apply a 44-pixel minimum height.

## The model feature

- [x] **It shows that it is thinking.**
  - how I checked: Held the poster response in the browser test and observed the reading status while the request was pending.
- [x] **It shows failure and leaves manual entry available.**
  - how I checked: Released the request with the model key unset. The fallback explained that manual entry was available, the title field was editable, and no event was added.
- [x] **The user can tell a model suggestion from a confirmed event.**
  - how I checked: Enabled the fake client and observed the Gemini suggestion label and filled fields. The database stayed empty until the organizer explicitly chose Publish event.

## Decisions

- [x] **Dark mode, or a written decision on the theme.**
  - what I decided and why: Use one light theme so the course demo has a single tested contrast palette.

## Browser evidence

- [Events list](ui/events-content.png)
- [Loading](ui/events-loading.png)
- [Empty](ui/events-empty.png)
- [Offline error](ui/events-error.png)
- [Reservation success](ui/events-success.png)
- [My reservations](ui/reservations-content.png)
- [Poster request pending](ui/model-thinking.png)
- [Poster fallback](ui/model-failing.png)
- [Fixture-backed Gemini suggestion](ui/model-suggestion.png)
- [Throttled request waterfall](ui/waterfall.json)

![The organizer reviews a fixture-backed Gemini suggestion before publishing](ui/model-suggestion.png)

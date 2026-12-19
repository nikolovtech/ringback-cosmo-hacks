# Ringback | Cosmo Hacks build plan

A student needs a bike repair between classes. The neighborhood mechanic is helping a customer and misses the call. Give the caller a way to request the shop’s booking link without making either person wait on hold.

## Who benefits

A student team can set up the workflow with a participating shop, translate the prompt and test the booking journey. Customers who prefer a phone call can still leave without receiving a text. The business keeps its existing booking page. A neighborhood pilot could also serve tutors, repair shops or barbers.

## The smallest useful flow

1. A shop receives a call. If someone answers, end the automation.
2. After a missed call, play a short invitation. The caller may request a single text by pressing 1. Silence and declining both end the flow.
3. Check prior opt-out, repeated events and a 24-hour limit per caller. If allowed, send one named, non-promotional booking link in the selected language.
4. Let the customer open the link. Only the booking provider can confirm a real appointment. A request on the demo calendar is fictional.
5. Show the decision in the demo activity log. Honor STOP. Do not treat a later call as fresh permission after an opt-out.

## Build order and demo targets

| Milestone | Acceptance check |
|---|---|
| Shared policy | Automated tests cover answered, no consent, busy, failed, duplicate, blocked, cooldown and its 24-hour boundary. |
| Interactive demo | A judge can simulate a call, press 1, see the SMS and try a sample slot without a phone account. Settings, language and reset work on mobile and desktop. |
| Phone adapter | Test signed webhook requests with fictional numbers, no carrier delivery and no real shop data. Reject forged requests and replayed consent. |
| Handoff | Publish only demo data and code. Record a short walkthrough with the happy path and a case where no text goes out. |

## Pilot and evaluation

Before enabling delivery, get the shop's agreement on the public number, forwarding destination, booking page, language, opt-in script, carrier registration, privacy and retention. Start with staff numbers and review failures together. Measure eligible calls, explicit opt-ins, confirmed deliveries and bookings reported by the provider separately. Track accidental or duplicate sends as safety failures. No pilot numbers or impact estimates are claimed.

Stretch goals include bilingual voice selection per caller, provider delivery receipts, accessible voicemail fallback, and aggregate appointment conversion with business permission. Keep promotions and bulk texting out of scope.

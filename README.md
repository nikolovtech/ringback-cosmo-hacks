# Ringback

A student calls a bike shop between classes. The mechanic is helping another customer. Ringback gives the student a choice after a missed call. Press 1 to request one booking text, or hang up without getting a message.

**[Try the interactive demo](https://ringback-cosmo-hacks.burblingkitten512.chatgpt.site/)** · [Project plan](docs/PLAN.md) · [90-second video outline](docs/VIDEO.md) · [Phone adapter](phone/README.md)

![The caller’s phone shows the requested booking text after a missed call](docs/simulator.png)

## Try it in a minute

1. Choose **Missed** and **Simulate missed call**. Press 1 on the sample phone.
2. Open the message link, select a fictional time and request it. No real appointment is made.
3. Try again. Ringback limits the same caller to one booking text per shop in 24 hours.
4. Reply STOP and skip 24 hours. The opt-out still applies. START clears the block without sending a message.
5. Try **Answered** or hang up at the voice prompt. Check the activity log for the outcome.
6. Switch the caller or use **Shop settings** to try a barber, a tutor or Spanish caller prompts.

The public demo runs entirely in the browser with fictional contacts. It stores activity in memory until reset or refresh. The demo clock advances one minute per call. It never dials a number or sends a message.

## Run locally

Open `site/index.html` in a modern browser. No npm install or API key is needed for the simulator. Run `python3 standalone.py` to produce one self-contained HTML file.

The optional [phone service](phone/README.md) uses Node 22.13+, the official Twilio library and a persistent SQLite database. It validates incoming signed requests and returns TwiML. It is disabled by default. The demo and adapter share [the decision rules](site/policy.js). The browser's activity log is a simulation and does not read the phone service's database.

### Tests

From the repository root with Node 22.13 or newer, run

```sh
node --test tests/*.cjs
cd phone
npm ci
npm test
```

The tests cover missed and answered calls, consent, duplicate events, opt-outs, time limits, signed webhook handling and restart persistence. The webhook tests use a local server and synthetic payloads. Real Twilio routing, carrier delivery and booking completion need a separate pilot.

## Community use

A student group could partner with a neighborhood business to adapt the language, check accessibility and test the booking path. Start with the shop's permission and staff numbers. Count requests, actual deliveries and provider-confirmed bookings separately. No pilot results are claimed.

Built as a Cosmo Hacks project concept. The sample shops, callers and appointment times are fictional.

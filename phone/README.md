# Ringback phone adapter

Optional, single-shop Node service. The browser demo runs independently. This adapter imports the same decision and message functions from `../site/policy.js`. Keep the two folders together.

## Local setup

Use Node 22.13+ with built-in SQLite. From this folder run `npm ci`, then `npm test`. Tests sign synthetic webhooks, send requests to loopback and inspect the returned XML. They use no Twilio credentials, real calls or texts.

Copy `.env.example` to `.env` and supply the credentials from the Twilio account that owns the number. Use a fixed HTTPS origin with no trailing slash, a voice and SMS capable Twilio number and a separate direct shop number in E.164 format. Set the shop name, HTTPS booking link, a stable random hash key and language (`en` or `es`). Use a private persistent volume for the database. Keep secrets and database files outside the public site.

Run `npm start`. The server binds only to 127.0.0.1. The default disabled setting returns no dial or text instructions. It hangs up signed voice calls, so **do not point an active business number at a disabled service**. Signed STOP and START messages still update preferences.

## Routing if activated

Forward only these form-encoded POST routes through a TLS reverse proxy. The configured public origin and exact paths are used for Twilio SDK signature validation. Do not rewrite paths, add query strings or log request bodies.

| Route | Purpose |
| --- | --- |
| `/voice` | Incoming voice webhook. Dials the shop with a 20-second timeout. |
| `/result` | Dial callback. Only no-answer, busy or failed outcomes can offer the opt-in. |
| `/consent` | DTMF callback. An exact 1 on the same pending call and caller requests one booking SMS. |
| `/sms` | Incoming messaging webhook for STOP and START. No marketing or automatic follow-up. |

Only `RINGBACK_ENABLED=true` authorizes paid Dial and Sms instructions. Twilio executes the returned Voice TwiML. The adapter makes no REST sends. Before enabling, confirm provider support for Voice TwiML Sms, number capabilities, messaging registration, opt-out routing, consent language and local requirements. Confirm that STOP and START reach the webhook, including through any Messaging Service. Carrier and provider blocks may apply independently. Avoid forwarding loops and voicemail pickup on the shop line. An answering machine counts as an answered call.

## Operational limits

- One shop and one local SQLite ledger. Do not split traffic across independent databases. Use a stable key and durable storage. Losing either loses opt-outs and replay protection.
- Signed requests must match the configured account and receiving number. Caller ID is not proof of identity. Hidden or non-E.164 callers cannot receive a booking text.
- Keyed hashes replace raw caller numbers and call/message IDs. Pending entries expire after 15 minutes. Unblocked cooldown records expire after 24 hours. Cleanup occurs on subsequent requests. Opt-outs stay until START. Replay hashes remain for the life of the ledger. Restrict file and backup access.
- Each eligible request reserves the 24-hour allowance before returning XML, including across concurrent calls and restarts. Failed delivery or a lost HTTP response may consume the allowance. There are no delivery confirmations or automated retries. The cap counts booking messages, not carrier-generated keyword replies. START cannot bypass an active cooldown.

# WhatsApp OTP login (off by default)

Phone login by a 6-digit code sent through the WhatsApp Cloud API.

Nothing in here runs until `WHATSAPP_OTP_ENABLED=true` **and** the credentials exist.
Until then `POST /auth/otp/request` and `POST /auth/otp/verify` answer `503`
(`whatsapp_otp_disabled` / `whatsapp_otp_not_configured`) and every other auth route
behaves exactly as before: email + password.

## Endpoints

| Route | Body | Answers |
| --- | --- | --- |
| `POST /auth/otp/request` | `{ "phone": "01012345678" }` | `200 { ok, expiresInSeconds, resendAfterSeconds }` |
| `POST /auth/otp/verify` | `{ "phone": "01012345678", "code": "123456" }` | `200 { token }` (same JWT as `/login`, 24h) |

Errors carry a stable `code`: `invalid_phone`, `invalid_code`, `resend_too_soon`,
`too_many_requests`, `send_failed`, `code_expired`, `code_invalid` (with `attemptsLeft`),
`too_many_attempts`, `code_used`, `no_account`, `rate_limited`.

`/auth/otp/request` answers the same way whether the number has an account or not, so it
cannot be used to discover who is registered. `verify` reveals it only to whoever holds the
code, i.e. the person with the phone.

## Limits (all env-tunable)

- Code lifetime: 5 minutes (`WHATSAPP_OTP_TTL_MINUTES`, 1-90; keep it equal to the template's
  `code_expiration_minutes`).
- Wrong guesses per code: 5 (`WHATSAPP_OTP_MAX_ATTEMPTS`), then the code is dead.
- Resend cooldown: 60 s (`WHATSAPP_OTP_RESEND_SECONDS`).
- Codes per number per hour: 5 (`WHATSAPP_OTP_MAX_PER_HOUR`).
- Requests per IP: 10 per 15 min (`WHATSAPP_OTP_RATE_LIMIT`).

Codes are stored hashed (HMAC-SHA256 with `SECRET_KEY`) with a TTL index, compared in
constant time, and consumed atomically: a second request with the same code gets `409`.

## Env

```
WHATSAPP_OTP_ENABLED=true
WHATSAPP_TOKEN=EAA...              # permanent System User token, not the 24h one from API Setup
WHATSAPP_PHONE_NUMBER_ID=1234567890
WHATSAPP_OTP_TEMPLATE_NAME=elmokhdem_otp
WHATSAPP_OTP_TEMPLATE_LANG=ar
WHATSAPP_GRAPH_VERSION=v23.0
```

Local testing without sending anything: `WHATSAPP_OTP_SEND_MODE=log` prints the code to the
server console. It is refused when `NODE_ENV=production`.

## Who can log in this way

`verify` looks the account up by `User.phone`, so the number has to be on the account first.
`phone` is optional on `POST /register` and can be set from `PUT /profile`; both accept
`01012345678`, `+201012345678` or `201012345678` and store `+201012345678`. A number with no
account gets `404 no_account` and an Arabic message telling the user to register by email first.

If phone login should also create accounts, that is a product decision, not a wiring one: add
it deliberately, with the same verification gates as email signup.

## Meta side

See the owner-facing setup guide; in short: business portfolio, app with the WhatsApp product,
the number added in WhatsApp Manager and verified, registered through
`POST /<PHONE_NUMBER_ID>/register` with a 6-digit PIN, an approved `authentication` template
with a copy-code button, a payment method on the WhatsApp Business Account, and the app
switched to Live.

## Tests

`node test/whatsapp-otp.test.js` (part of `npm test`) covers: closed by default, enabled
without credentials, send + verify, single use, expiry, attempt limit, hourly cap, unknown
number, bad input, phone normalisation, the exact Cloud API payload, and a provider error
leaving no code behind. It sends nothing: the tests use log mode and a stubbed `fetch`.

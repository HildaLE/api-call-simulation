# api-call-simulation

A Cloudflare Worker that simulates API traffic against **lakisane.com** to demo
[Cloudflare API Shield](https://developers.cloudflare.com/api-shield/) capabilities.

## What it does

On each invocation the Worker fires **10 API calls to different endpoints, 2 seconds apart**,
using a mix of HTTP methods (`GET`, `POST`, `PUT`, `DELETE`) and JSON payloads. This generates
realistic API traffic so features like API discovery, schema validation, and sequence
analytics have something to work with.

### Endpoints exercised

| Method | Path |
| ------ | ---- |
| GET    | /api/users |
| GET    | /api/users/42 |
| POST   | /api/users |
| GET    | /api/products |
| GET    | /api/products/1001?include=reviews |
| POST   | /api/orders |
| GET    | /api/orders/9876 |
| PUT    | /api/users/42 |
| GET    | /api/inventory?warehouse=eu-west |
| DELETE | /api/orders/9876 |

## How it runs

- **Cron trigger** (`* * * * *`): runs automatically every minute. Each run performs the
  10 calls, spaced 2 seconds apart.
- **HTTP fetch**: visit the Worker URL to trigger a burst on demand and see the results as JSON.

> Cloudflare's minimum cron interval is 1 minute, so continuous "every 2 seconds" traffic is
> achieved by looping inside each invocation (10 calls × 2s ≈ 18s of activity per minute).

## Develop

```bash
npm install
npm run dev      # local dev server
npm run deploy   # deploy to Cloudflare
npm run tail     # stream live logs
```

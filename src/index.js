/**
 * API Call Simulation Worker
 *
 * Simulates traffic against lakisane.com to demo Cloudflare API Shield.
 * On each invocation it fires 10 API calls to different endpoints,
 * spaced 2 seconds apart.
 *
 * Two entry points:
 *  - scheduled(): runs on the cron trigger (every minute)
 *  - fetch():     lets you trigger a burst on demand via HTTP
 */

const BASE_URL = "https://lakisane.com";

// Different API endpoints to hit, with varied methods and payloads
// so API Shield has interesting traffic (schema validation, discovery, etc.)
const ENDPOINTS = [
  { method: "GET", path: "/api/users" },
  { method: "GET", path: "/api/users/42" },
  { method: "POST", path: "/api/users", body: { name: "Ada Lovelace", email: "ada@example.com" } },
  { method: "GET", path: "/api/products" },
  { method: "GET", path: "/api/products/1001?include=reviews" },
  { method: "POST", path: "/api/orders", body: { productId: 1001, quantity: 2 } },
  { method: "GET", path: "/api/orders/9876" },
  { method: "PUT", path: "/api/users/42", body: { email: "ada.updated@example.com" } },
  { method: "GET", path: "/api/inventory?warehouse=eu-west" },
  { method: "DELETE", path: "/api/orders/9876" },
];

const DELAY_MS = 2000; // 2 seconds between calls
const NUM_CALLS = 10;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function makeApiCall(endpoint, index, sessionId) {
  const url = `${BASE_URL}${endpoint.path}`;
  const init = {
    method: endpoint.method,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "api-call-simulation-worker/1.0",
      "X-Simulation": "cloudflare-api-shield-demo",
      "demo-api": sessionId,
    },
  };

  if (endpoint.body) {
    init.body = JSON.stringify(endpoint.body);
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(url, init);
    const ms = Date.now() - startedAt;
    console.log(
      `[${index + 1}/${NUM_CALLS}] ${endpoint.method} ${endpoint.path} -> ${res.status} (${ms}ms)`
    );
    return { endpoint: endpoint.path, method: endpoint.method, status: res.status, ms };
  } catch (err) {
    const ms = Date.now() - startedAt;
    console.error(
      `[${index + 1}/${NUM_CALLS}] ${endpoint.method} ${endpoint.path} -> ERROR ${err.message} (${ms}ms)`
    );
    return { endpoint: endpoint.path, method: endpoint.method, error: err.message, ms };
  }
}

async function runSimulation() {
  // One session identifier per run, sent as the "demo-api" header on every call
  const sessionId = crypto.randomUUID();
  console.log(
    `Starting API simulation [session ${sessionId}]: ${NUM_CALLS} calls every ${DELAY_MS / 1000}s against ${BASE_URL}`
  );
  const results = [];

  for (let i = 0; i < NUM_CALLS; i++) {
    const endpoint = ENDPOINTS[i % ENDPOINTS.length];
    const result = await makeApiCall(endpoint, i, sessionId);
    results.push(result);

    // Wait 2s before the next call (skip the wait after the final call)
    if (i < NUM_CALLS - 1) {
      await sleep(DELAY_MS);
    }
  }

  console.log(`Simulation complete [session ${sessionId}].`);
  return { sessionId, results };
}

export default {
  // Cron trigger entry point
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runSimulation());
  },

  // HTTP entry point for on-demand runs
  async fetch(request, env, ctx) {
    const { sessionId, results } = await runSimulation();
    return new Response(
      JSON.stringify(
        {
          message: `Ran ${NUM_CALLS} API calls against ${BASE_URL}, ${DELAY_MS / 1000}s apart`,
          sessionId,
          results,
        },
        null,
        2
      ),
      { headers: { "Content-Type": "application/json" } }
    );
  },
};

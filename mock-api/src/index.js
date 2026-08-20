/**
 * Mock API for lakisane.com
 *
 * Serves realistic 200-level JSON responses for /api/* endpoints so that
 * Cloudflare API Shield's API Discovery can catalog them as genuine API
 * traffic (Discovery ignores 404s to non-existent origin paths).
 *
 * Deployed on a route: lakisane.com/api/*
 */

const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Mock-Api": "lakisane-api-shield-demo",
      ...extraHeaders,
    },
  });

// Sample data
const USERS = {
  42: { id: 42, name: "Ada Lovelace", email: "ada@example.com", role: "engineer" },
};

const PRODUCTS = {
  1001: {
    id: 1001,
    name: "Quantum Widget",
    price: 49.99,
    currency: "USD",
    stock: 128,
  },
};

const ORDERS = {
  9876: { id: 9876, productId: 1001, quantity: 2, status: "shipped", total: 99.98 },
};

async function readBody(request) {
  try {
    const text = await request.text();
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    // ---- /api/users ----
    if (pathname === "/api/users") {
      if (method === "GET") {
        return json({ users: Object.values(USERS), total: Object.keys(USERS).length });
      }
      if (method === "POST") {
        const body = await readBody(request);
        const id = Math.floor(Math.random() * 100000);
        return json({ id, ...body, created: true }, 201);
      }
    }

    // ---- /api/users/:id ----
    const userMatch = pathname.match(/^\/api\/users\/(\d+)$/);
    if (userMatch) {
      const id = Number(userMatch[1]);
      if (method === "GET") {
        return json(USERS[id] || { id, name: "Unknown User", email: "unknown@example.com" });
      }
      if (method === "PUT") {
        const body = await readBody(request);
        return json({ id, ...USERS[id], ...body, updated: true });
      }
      if (method === "DELETE") {
        return json({ id, deleted: true });
      }
    }

    // ---- /api/products ----
    if (pathname === "/api/products" && method === "GET") {
      return json({ products: Object.values(PRODUCTS), total: Object.keys(PRODUCTS).length });
    }

    // ---- /api/products/:id ----
    const productMatch = pathname.match(/^\/api\/products\/(\d+)$/);
    if (productMatch && method === "GET") {
      const id = Number(productMatch[1]);
      const product = PRODUCTS[id] || { id, name: "Unknown Product", price: 0 };
      const include = url.searchParams.get("include");
      if (include === "reviews") {
        product.reviews = [
          { user: "ada", rating: 5, comment: "Excellent" },
          { user: "grace", rating: 4, comment: "Very good" },
        ];
      }
      return json(product);
    }

    // ---- /api/orders ----
    if (pathname === "/api/orders" && method === "POST") {
      const body = await readBody(request);
      const id = Math.floor(Math.random() * 100000);
      return json({ id, ...body, status: "created" }, 201);
    }

    // ---- /api/orders/:id ----
    const orderMatch = pathname.match(/^\/api\/orders\/(\d+)$/);
    if (orderMatch) {
      const id = Number(orderMatch[1]);
      if (method === "GET") {
        return json(ORDERS[id] || { id, status: "unknown" });
      }
      if (method === "DELETE") {
        return json({ id, cancelled: true });
      }
    }

    // ---- /api/inventory ----
    if (pathname === "/api/inventory" && method === "GET") {
      const warehouse = url.searchParams.get("warehouse") || "default";
      return json({
        warehouse,
        items: [
          { productId: 1001, quantity: 128 },
          { productId: 1002, quantity: 42 },
        ],
      });
    }

    // Fallback for any other /api/* path
    if (pathname.startsWith("/api/")) {
      return json({ error: "Not Found", path: pathname }, 404);
    }

    // Non-API paths shouldn't reach this Worker (route is /api/*), but just in case:
    return json({ message: "lakisane mock API. Try /api/users" });
  },
};

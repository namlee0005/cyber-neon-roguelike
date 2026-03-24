const CORS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

/** Basic server-side score validation — rejects impossible values. */
function validateScore(body) {
  const { name, score, level } = body ?? {};
  if (typeof name  !== "string" || name.trim().length < 1 || name.length > 24) return "Invalid name";
  if (typeof score !== "number" || score < 0 || score > 9_999_999) return "Invalid score";
  if (typeof level !== "number" || level < 1 || level > 999)        return "Invalid level";
  return null;
}

export default {
  async fetch(request, env) {
    const url    = new URL(request.url);
    const method = request.method.toUpperCase();

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    // GET /api/leaderboard
    if (method === "GET" && url.pathname === "/api/leaderboard") {
      const { results } = await env.DB.prepare(`
        SELECT rank() OVER (ORDER BY score DESC) AS rank,
               name, score, level, created_at AS createdAt
        FROM   scores
        ORDER  BY score DESC
        LIMIT  10
      `).all();
      return json(results);
    }

    // POST /api/scores
    if (method === "POST" && url.pathname === "/api/scores") {
      let body;
      try { body = await request.json(); }
      catch { return json({ error: "Invalid JSON" }, 400); }

      const err = validateScore(body);
      if (err) return json({ error: err }, 422);

      // Simple IP-based rate limiting via KV (1 submission per 10s per IP)
      const ip      = request.headers.get("CF-Connecting-IP") ?? "unknown";
      const rlKey   = `rl:${ip}`;
      const blocked = await env.RATE_KV?.get(rlKey);
      if (blocked) return json({ error: "Rate limit: wait 10s between submissions" }, 429);
      await env.RATE_KV?.put(rlKey, "1", { expirationTtl: 10 });

      const { name, score, level } = body;
      await env.DB.prepare(
        "INSERT INTO scores (name, score, level, created_at) VALUES (?, ?, ?, ?)"
      ).bind(name.trim(), score, level, new Date().toISOString()).run();

      const row = await env.DB.prepare(`
        SELECT rank() OVER (ORDER BY score DESC) AS rank,
               name, score, level, created_at AS createdAt
        FROM   scores
        WHERE  name = ? AND score = ?
        LIMIT  1
      `).bind(name.trim(), score).first();

      return json(row, 201);
    }

    return json({ error: "Not found" }, 404);
  },
};
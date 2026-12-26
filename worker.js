const ALLOWED_ORIGIN = "https://klover.github.io";
const FIREBASE_API_KEY = "AIzaSyAAkjXAyT787Z11IylmmBCZvSLvtuPaURo";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed" }, 403, origin);
    const url = new URL(request.url);
    if (url.pathname !== "/ice" || request.method !== "POST") return json({ error: "Not found" }, 404, origin);
    if (!env.TURNIX_API_TOKEN) return json({ error: "TURN service is not configured" }, 500, origin);

    const authHeader = request.headers.get("Authorization") || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) return json({ error: "Firebase sign-in required" }, 401, origin);

    // Verify the Firebase ID token with Firebase Identity Toolkit; never trust a client-supplied UID.
    const verify = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: match[1] })
    });
    if (!verify.ok) return json({ error: "Invalid or expired Firebase session" }, 401, origin);
    const identity = await verify.json();
    const account = identity.users && identity.users[0];
    if (!account || account.providerUserInfo?.length) return json({ error: "Guest account required" }, 403, origin);

    const headers = { "Authorization": `Bearer ${env.TURNIX_API_TOKEN}`, "Content-Type": "application/json" };
    const clientIp = request.headers.get("CF-Connecting-IP");
    if (clientIp) headers["X-TURN-CLIENT-IP"] = clientIp;
    const turnix = await fetch("https://turnix.io/api/v1/credentials/ice", {
      method: "POST", headers, body: JSON.stringify({ ttl: 3600 })
    });
    const payload = await turnix.json().catch(() => ({}));
    if (!turnix.ok) return json({ error: "Turnix credential request failed", status: turnix.status }, 502, origin);
    if (!Array.isArray(payload.iceServers)) return json({ error: "Invalid response from TURN provider" }, 502, origin);
    return json({ iceServers: payload.iceServers, expiresAt: payload.expiresAt }, 200, origin);
  }
};

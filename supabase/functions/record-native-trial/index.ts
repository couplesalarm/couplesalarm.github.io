const receiptPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function configuredKeys(value) {
  try { return Object.values(JSON.parse(value ?? "{}")).filter(key => typeof key === "string" && key); }
  catch { return []; }
}

export async function handleRequest(request, env = name => Deno.env.get(name), fetchImpl = fetch) {
  const respond = status => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (request.method !== "POST") return respond(405);
  if (request.headers.has("origin")) return respond(403);
  const key = request.headers.get("apikey");
  const keys = configuredKeys(env("SUPABASE_PUBLISHABLE_KEYS"));
  const legacyKey = env("SUPABASE_ANON_KEY");
  if (!key || (!keys.includes(key) && key !== legacyKey)) return respond(401);
  if (env("NATIVE_TRIAL_COUNTS_ENABLED") !== "true") return respond(503);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return respond(415);
  if (Number(request.headers.get("content-length")) > 200) return respond(413);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 200) return respond(413);
    body = JSON.parse(raw);
  } catch { return respond(400); }
  if (!body || Object.keys(body).length !== 2 ||
      !["ios", "android"].includes(body.platform) ||
      typeof body.receipt !== "string" || !receiptPattern.test(body.receipt)) return respond(400);

  const projectUrl = env("SUPABASE_URL");
  const serviceKey = configuredKeys(env("SUPABASE_SECRET_KEYS"))[0] || env("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !serviceKey) return respond(503);
  try {
    // This digest serves only as a replay guard for this one random receipt.
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.receipt));
    const receipt_hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const result = await fetchImpl(projectUrl + "/rest/v1/couples_alarm_native_trial_activations?on_conflict=receipt_hash", {
      method: "POST",
      headers: {
        apikey: serviceKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal,resolution=ignore-duplicates",
      },
      body: JSON.stringify({ platform: body.platform, receipt_hash }),
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    return respond(result.ok ? 204 : 503);
  } catch { return respond(503); }
}
if (typeof Deno !== "undefined") Deno.serve(request => handleRequest(request));

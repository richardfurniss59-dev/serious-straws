// Serious Straws worker: public catalogue API, photo serving and the owner's admin.
// Static pages come from ./public. /admin is protected by Cloudflare Access (one-time email code)
// and, as a second lock, this worker checks the Access token and the owner's email itself.

const CATEGORIES = ["Summer", "Winter", "Babies & kids", "Weddings & races", "Scarves & bags"];
const STATUSES = ["draft", "live", "sold_out", "hidden"];
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", ...extra } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (path === "/api/hats" && request.method === "GET") return publicHats(env);
      if (path.startsWith("/img/")) return servePhoto(path.slice(5), env);
      if (path === "/admin" || path.startsWith("/admin/")) {
        const who = await checkAdmin(request, env);
        if (!who.ok) return new Response(who.message, { status: who.status, headers: { "content-type": "text/plain; charset=utf-8" } });
        if (path.startsWith("/admin/api/")) return adminApi(request, env, path.slice(11), who.email);
        const res = await env.ASSETS.fetch(new Request(new URL("/admin/", url), request));
        const out = new Response(res.body, res);
        out.headers.set("cache-control", "no-store");
        out.headers.set("x-robots-tag", "noindex");
        return out;
      }
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error(err);
      return json({ error: "Something went wrong on the server. Try again in a minute." }, 500);
    }
  },
};

// ---------- public ----------

function nzDayNumber() {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Pacific/Auckland" }).format(new Date());
  return Math.floor(Date.parse(d) / 86400000);
}
function hash(n) { let x = n | 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return (x ^ (x >>> 16)) >>> 0; }

async function loadHats(env, where) {
  const hats = (await env.DB.prepare(`SELECT * FROM hats ${where} ORDER BY featured DESC, sort, id`).all()).results;
  const photos = (await env.DB.prepare("SELECT * FROM photos ORDER BY hat_id, position, id").all()).results;
  const byHat = {};
  for (const p of photos) (byHat[p.hat_id] ||= []).push({ id: p.id, thumb: "/img/" + p.thumb_key, large: "/img/" + p.large_key, alt: p.alt, width: p.width, height: p.height });
  return hats.map((h) => ({ ...h, featured: !!h.featured, for_sale_online: !!h.for_sale_online, photos: byHat[h.id] || [] }));
}

async function publicHats(env) {
  const all = await loadHats(env, "WHERE status IN ('live','sold_out')");
  // Featured hats first; the rest rotate daily (New Zealand time) so the rack looks fresh.
  const day = nzDayNumber();
  const featured = all.filter((h) => h.featured);
  const rest = all.filter((h) => !h.featured).sort((a, b) => hash(a.id * 7919 + day) - hash(b.id * 7919 + day));
  const live = [...featured, ...rest.filter((h) => h.status === "live"), ...rest.filter((h) => h.status === "sold_out")];
  const hats = live.map(({ id, name, category, description, price_cents, sizes, status, featured, art, tile_colour, photos }) =>
    ({ id, name, category, description, price_cents, sizes, status, featured, art, colour: tile_colour, photos }));
  return json({ hats }, 200, { "cache-control": "public, max-age=60" });
}

async function servePhoto(key, env) {
  if (!/^hats\/\d+\/[a-z0-9-]+\.(webp|jpg)$/.test(key)) return new Response("Not found", { status: 404 });
  const obj = await env.PHOTOS.get(key);
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, {
    headers: { "content-type": obj.httpMetadata?.contentType || "image/webp", "cache-control": "public, max-age=31536000, immutable", etag: obj.httpEtag },
  });
}

// ---------- admin auth ----------

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
let certCache = { at: 0, keys: [] };

async function checkAdmin(request, env) {
  // Local testing only (set in .dev.vars, never committed or deployed). Ignored once Access is configured.
  if (env.DEV_ADMIN === "1" && !env.ACCESS_AUD) return { ok: true, email: "dev@localhost" };
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD || !env.ADMIN_EMAIL)
    return { ok: false, status: 503, message: "The admin login hasn't been switched on yet. Set up Cloudflare Access for /admin, then add ACCESS_TEAM and ACCESS_AUD." };
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return { ok: false, status: 401, message: "Please sign in through the Serious Straws login page." };
  try {
    const [h, p, s] = token.split(".");
    const header = JSON.parse(new TextDecoder().decode(b64url(h)));
    const payload = JSON.parse(new TextDecoder().decode(b64url(p)));
    if (Date.now() - certCache.at > 3600_000 || !certCache.keys.some((k) => k.kid === header.kid)) {
      const r = await fetch(`https://${env.ACCESS_TEAM}.cloudflareaccess.com/cdn-cgi/access/certs`);
      certCache = { at: Date.now(), keys: (await r.json()).keys || [] };
    }
    const jwk = certCache.keys.find((k) => k.kid === header.kid);
    if (!jwk) throw new Error("unknown key");
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(s), new TextEncoder().encode(h + "." + p));
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    const allowed = env.ADMIN_EMAIL.toLowerCase().split(",").map((e) => e.trim());
    if (!valid || !aud.includes(env.ACCESS_AUD) || payload.exp * 1000 < Date.now()) throw new Error("bad token");
    if (!allowed.includes(String(payload.email || "").toLowerCase()))
      return { ok: false, status: 403, message: "This email address isn't allowed to manage the Serious Straws site." };
    return { ok: true, email: payload.email };
  } catch (e) {
    return { ok: false, status: 401, message: "Your login has expired. Refresh the page to sign in again." };
  }
}

// ---------- admin API ----------

function cleanHat(b) {
  const name = String(b.name || "").trim().slice(0, 80);
  if (!name) throw new UserError("Give the hat a name.");
  const price = b.price === "" || b.price == null ? null : Math.round(Number(b.price) * 100);
  if (price !== null && (!Number.isFinite(price) || price < 0)) throw new UserError("Price should be a number, like 89 or 89.50.");
  const stock = b.stock === "" || b.stock == null ? null : Math.max(0, parseInt(b.stock, 10) || 0);
  return {
    name,
    category: CATEGORIES.includes(b.category) ? b.category : "Summer",
    description: String(b.description || "").trim().slice(0, 600),
    price_cents: price,
    sizes: String(b.sizes || "").trim().slice(0, 120),
    status: STATUSES.includes(b.status) ? b.status : "draft",
    featured: b.featured ? 1 : 0,
    for_sale_online: b.for_sale_online ? 1 : 0,
    stock,
  };
}
class UserError extends Error {}

async function adminApi(request, env, route, email) {
  const m = request.method;
  try {
    if (route === "hats" && m === "GET") return json({ hats: await loadHats(env, ""), email, categories: CATEGORIES });
    if (route === "hats" && m === "POST") {
      const h = cleanHat(await request.json());
      const max = await env.DB.prepare("SELECT COALESCE(MAX(sort),0)+1 AS n FROM hats").first();
      const r = await env.DB.prepare(
        "INSERT INTO hats (name,category,description,price_cents,sizes,status,featured,for_sale_online,stock,sort) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id"
      ).bind(h.name, h.category, h.description, h.price_cents, h.sizes, h.status, h.featured, h.for_sale_online, h.stock, max.n).first();
      return json({ id: r.id });
    }
    let mt = route.match(/^hats\/(\d+)$/);
    if (mt && m === "PUT") {
      const h = cleanHat(await request.json());
      await env.DB.prepare(
        "UPDATE hats SET name=?,category=?,description=?,price_cents=?,sizes=?,status=?,featured=?,for_sale_online=?,stock=?,updated_at=datetime('now') WHERE id=?"
      ).bind(h.name, h.category, h.description, h.price_cents, h.sizes, h.status, h.featured, h.for_sale_online, h.stock, +mt[1]).run();
      return json({ ok: true });
    }
    if (mt && m === "DELETE") {
      const id = +mt[1];
      const ph = (await env.DB.prepare("SELECT large_key, thumb_key FROM photos WHERE hat_id=?").bind(id).all()).results;
      if (ph.length) await env.PHOTOS.delete(ph.flatMap((p) => [p.large_key, p.thumb_key]));
      await env.DB.batch([env.DB.prepare("DELETE FROM photos WHERE hat_id=?").bind(id), env.DB.prepare("DELETE FROM hats WHERE id=?").bind(id)]);
      return json({ ok: true });
    }
    mt = route.match(/^hats\/(\d+)\/photos$/);
    if (mt && m === "POST") {
      const id = +mt[1];
      const hat = await env.DB.prepare("SELECT id, name FROM hats WHERE id=?").bind(id).first();
      if (!hat) throw new UserError("That hat no longer exists.");
      const form = await request.formData();
      const large = form.get("large"), thumb = form.get("thumb");
      if (!(large instanceof File) || !(thumb instanceof File)) throw new UserError("The photo didn't come through. Try choosing it again.");
      if (large.size > 8_000_000) throw new UserError("That photo is too large even after shrinking. Try a different one.");
      const ext = large.type === "image/jpeg" ? "jpg" : "webp";
      const uid = crypto.randomUUID().slice(0, 13);
      const lk = `hats/${id}/${uid}-l.${ext}`, tk = `hats/${id}/${uid}-t.${ext}`;
      await env.PHOTOS.put(lk, large.stream(), { httpMetadata: { contentType: large.type } });
      await env.PHOTOS.put(tk, thumb.stream(), { httpMetadata: { contentType: thumb.type } });
      const pos = await env.DB.prepare("SELECT COALESCE(MAX(position),0)+1 AS n FROM photos WHERE hat_id=?").bind(id).first();
      await env.DB.prepare("INSERT INTO photos (hat_id,large_key,thumb_key,width,height,alt,position) VALUES (?,?,?,?,?,?,?)")
        .bind(id, lk, tk, parseInt(form.get("width")) || null, parseInt(form.get("height")) || null, String(form.get("alt") || hat.name).slice(0, 140), pos.n).run();
      return json({ ok: true });
    }
    mt = route.match(/^photos\/(\d+)$/);
    if (mt && m === "DELETE") {
      const p = await env.DB.prepare("SELECT * FROM photos WHERE id=?").bind(+mt[1]).first();
      if (p) { await env.PHOTOS.delete([p.large_key, p.thumb_key]); await env.DB.prepare("DELETE FROM photos WHERE id=?").bind(p.id).run(); }
      return json({ ok: true });
    }
    mt = route.match(/^photos\/(\d+)\/first$/);
    if (mt && m === "POST") {
      const p = await env.DB.prepare("SELECT hat_id FROM photos WHERE id=?").bind(+mt[1]).first();
      if (p) await env.DB.prepare("UPDATE photos SET position = CASE WHEN id=? THEN 0 ELSE position+1 END WHERE hat_id=?").bind(+mt[1], p.hat_id).run();
      return json({ ok: true });
    }
    mt = route.match(/^hats\/(\d+)\/move$/);
    if (mt && m === "POST") {
      const { dir } = await request.json();
      const ids = (await env.DB.prepare("SELECT id FROM hats ORDER BY sort, id").all()).results.map((r) => r.id);
      const i = ids.indexOf(+mt[1]), j = i + (dir === "up" ? -1 : 1);
      if (i >= 0 && j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
      await env.DB.batch(ids.map((id, k) => env.DB.prepare("UPDATE hats SET sort=? WHERE id=?").bind(k + 1, id)));
      return json({ ok: true });
    }
    return json({ error: "Not found" }, 404);
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, 400);
    throw e;
  }
}

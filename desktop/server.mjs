// REDHUE Desktop – privat udgave, der kører helt på din egen computer.
// Serverer appen på http://127.0.0.1:4747 og kører alle /api/-dele lokalt.
// Data (chat, feedback, deling) gemmes i mappen "data" ved siden af programmet.
// Nøgler læses fra filen ".env" i samme mappe. Kun din egen computer kan forbinde (127.0.0.1).
import http from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, dirname, extname, normalize, sep } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import * as agents from "../netlify/functions/agents.mjs";
import * as coach from "../netlify/functions/coach.mjs";
import * as chat from "../netlify/functions/chat.mjs";
import * as safe from "../netlify/functions/safe.mjs";
import * as feedback from "../netlify/functions/feedback.mjs";
import * as youtube from "../netlify/functions/youtube.mjs";
import * as weather from "../netlify/functions/weather.mjs";
import * as health from "../netlify/functions/health.mjs";

const HERE = process.env.REDHUE_HOME || dirname(fileURLToPath(import.meta.url));
const APP = existsSync(join(HERE, "app")) ? join(HERE, "app") : join(HERE, "..", "dist");
const DATA = join(HERE, "data");
const PORT = Number(process.env.REDHUE_PORT || 4747);

// ---------- .env (laves første gang, med en tilfældig ejer-nøgle) ----------
const ENV = join(HERE, ".env");
if (!existsSync(ENV)) {
  const owner = "REDHUE-" + Array.from({ length: 4 }, () => randomBytes(3).toString("hex").toUpperCase()).join("-");
  writeFileSync(ENV, [
    "# REDHUE Desktop – dine nøgler. Del aldrig denne fil.",
    "# AI (agenter, coach, mor/far): indsæt din nøgle fra console.anthropic.com efter =",
    "ANTHROPIC_API_KEY=",
    "# Din ejer-nøgle (indtast den i appen under Pro for fuld adgang + feedback-indbakke):",
    "REDHUE_DEV_KEY=" + owner,
    "# Valgfri: YouTube Data API-nøgle (starter med AIza)",
    "YOUTUBE_API_KEY=",
    ""
  ].join("\r\n"));
}
for (const line of readFileSync(ENV, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (m && !m[1].startsWith("#") && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

// ---------- Lokalt lager i stedet for Netlify Blobs ----------
const enc = (k) => k.split("/").map(encodeURIComponent).join(sep);
const dec = (p) => p.split(sep).map(decodeURIComponent).join("/");
function fileStore({ name }) {
  const base = join(DATA, encodeURIComponent(name));
  const path = (k) => join(base, enc(String(k)) + ".json");
  const walk = (dir, out = []) => {
    if (!existsSync(dir)) return out;
    for (const f of readdirSync(dir)) { const p = join(dir, f); statSync(p).isDirectory() ? walk(p, out) : f.endsWith(".json") && out.push(p); }
    return out;
  };
  return {
    async get(key, opts = {}) {
      const p = path(key); if (!existsSync(p)) return null;
      const raw = readFileSync(p, "utf8");
      if (opts.type === "json") { try { return JSON.parse(raw); } catch { return null; } }
      return raw;
    },
    async set(key, value) { const p = path(key); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, String(value)); },
    async setJSON(key, value) { const p = path(key); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(value)); },
    async delete(key) { rmSync(path(key), { force: true }); },
    async list({ prefix = "" } = {}) {
      const blobs = walk(base).map((p) => ({ key: dec(p.slice(base.length + 1, -5)), etag: "" })).filter((b) => b.key.startsWith(prefix));
      return { blobs, directories: [] };
    }
  };
}
for (const m of [chat, safe, feedback]) if (m.deps) m.deps.getStore = fileStore;

// ---------- Ruter ----------
const routes = {};
for (const m of [agents, coach, chat, safe, feedback, youtube, weather, health]) if (m.config?.path) routes[m.config.path] = m.default;

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };

async function handleApi(req, res, url, fn) {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = chunks.length && !["GET", "HEAD"].includes(req.method) ? Buffer.concat(chunks) : undefined;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  headers.set("x-nf-client-connection-ip", "127.0.0.1");
  const request = new Request("http://127.0.0.1:" + PORT + url.pathname + url.search, { method: req.method, headers, body });
  let r;
  try { r = await fn(request, { ip: "127.0.0.1", geo: {}, site: { url: "http://127.0.0.1:" + PORT } }); }
  catch (e) { console.error("Fejl i", url.pathname, e?.message || e); r = new Response(JSON.stringify({ error: "server_error" }), { status: 500, headers: { "content-type": "application/json" } }); }
  const out = {}; r.headers.forEach((v, k) => { out[k] = v; });
  res.writeHead(r.status, out);
  res.end(Buffer.from(await r.arrayBuffer()));
}

function serveFile(res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === "/" || p === "") p = "/index.html";
  if (p.startsWith("/netlify/") || p.includes("\0")) { res.writeHead(404); return res.end(); }
  const file = normalize(join(APP, p));
  if (!file.startsWith(APP) || !existsSync(file) || statSync(file).isDirectory()) {
    // Ukendte sider: send appen (den håndterer selv #-stier)
    if (!extname(p)) return serveFile(res, new URL("http://x/index.html"));
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); return res.end("Ikke fundet");
  }
  const h = { "content-type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", "x-content-type-options": "nosniff" };
  if (p.endsWith("/sw.js") || p.endsWith(".html")) h["cache-control"] = "no-cache";
  res.writeHead(200, h);
  res.end(readFileSync(file));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const fn = routes[url.pathname];
    if (fn) return await handleApi(req, res, url, fn);
    if (url.pathname.startsWith("/api/")) { res.writeHead(404, { "content-type": "application/json" }); return res.end('{"error":"not_found"}'); }
    if (url.pathname === "/desktop-info") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ desktop: true, data: DATA, ai: !!process.env.ANTHROPIC_API_KEY })); }
    serveFile(res, url);
  } catch (e) { res.writeHead(500); res.end(); }
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") { console.log("REDHUE kører allerede på http://127.0.0.1:" + PORT); process.exit(0); }
  console.error(e); process.exit(1);
});
server.listen(PORT, "127.0.0.1", () => {
  console.log("");
  console.log("  REDHUE Desktop kører:  http://127.0.0.1:" + PORT);
  console.log("  Data gemmes i:         " + DATA);
  console.log("  AI-nøgle:              " + (process.env.ANTHROPIC_API_KEY ? "sat" : "mangler (skriv den i .env)"));
  console.log("  Ejer-nøgle:            står i .env (REDHUE_DEV_KEY)");
  console.log("");
  console.log("  Luk dette vindue for at stoppe REDHUE.");
});

#!/usr/bin/env node
/**
 * OpenRev ops — agent-runnable, no dashboard UI.
 *
 * Auth: OPENREV_EMAIL + OPENREV_PASSWORD (session) OR D1 via wrangler (default).
 *
 * Usage:
 *   node scripts/openrev-ops.mjs <cmd> [--site <slug>] [--domain …] …
 *
 * Commands: login | ensure-site | mint-key | hostnames | kpi | social-hn |
 *           funnels | alerts | stripe-integrate | print-env | smoke-api |
 *           provision-wave1 | sync-social
 */

import {
  createHash,
  randomBytes,
  createCipheriv,
  randomUUID,
} from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const ORIGIN =
  process.env.OPENREV_PROXY_ORIGIN?.trim().replace(/\/$/, "") ||
  "https://openrev.kljr-dev.workers.dev";
const OWNER_ID =
  process.env.OPENREV_OWNER_USER_ID?.trim() ||
  "0cd9e7c7-5547-45ec-a112-e664b6d78a71";
const SECRET =
  process.env.OPENREV_SECRET?.trim() ||
  loadDotEnv().OPENREV_SECRET ||
  "";
const EMAIL = process.env.OPENREV_EMAIL?.trim() || loadDotEnv().OPENREV_EMAIL;
const PASSWORD =
  process.env.OPENREV_PASSWORD?.trim() || loadDotEnv().OPENREV_PASSWORD;
const DISCORD =
  process.env.OPENREV_ALERT_DISCORD_WEBHOOK?.trim() ||
  loadDotEnv().OPENREV_ALERT_DISCORD_WEBHOOK ||
  "";
const ACCOUNT =
  process.env.OPENREV_ACCOUNT_TOKEN?.trim() ||
  loadDotEnv().OPENREV_ACCOUNT_TOKEN ||
  "";
const SITES_FILE = join(ROOT, ".env.sites");
const COOKIE_FILE = join(ROOT, ".openrev-cookie");

/** @type {Record<string, { domain: string; name: string; kpi: string; keywords: string[]; funnels: string; stripe: boolean; www?: boolean }>} */
const CATALOG = {
  makerhunt: {
    domain: "makerhunt.space",
    name: "MakerHunt",
    kpi: "signup",
    keywords: ["MakerHunt", "makerhunt", "@MakerHunt"],
    funnels: "makerhunt.json",
    stripe: true,
  },
  sitefolio: {
    domain: "sitefolio.app",
    name: "SiteFolio",
    kpi: "payment",
    keywords: ["SiteFolio", "sitefolio", "@SiteFolio"],
    funnels: "sitefolio.json",
    stripe: true,
  },
  "shipsafe-web": {
    domain: "shipsafe.st",
    name: "ShipSafe",
    kpi: "payment",
    keywords: ["ShipSafe", "shipsafe", "@ShipSafe"],
    funnels: "shipsafe-web.json",
    stripe: true,
  },
  shipstreak: {
    domain: "shipstreak.space",
    name: "ShipStreak",
    kpi: "signup",
    keywords: ["ShipStreak", "shipstreak", "@ShipStreak"],
    funnels: "shipstreak.json",
    stripe: true,
  },
  timeleak: {
    domain: "timeleak.space",
    name: "TimeLeak",
    kpi: "see_the_year",
    keywords: ["TimeLeak", "timeleak"],
    funnels: "timeleak.json",
    stripe: false,
  },
};

function loadDotEnv() {
  const out = {};
  try {
    const raw = readFileSync(join(ROOT, ".env"), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) out[m[1]] = m[2];
    }
  } catch {
    /* missing */
  }
  return out;
}

function args() {
  const a = process.argv.slice(2);
  const cmd = a[0] || "help";
  const flags = {};
  for (let i = 1; i < a.length; i++) {
    if (a[i].startsWith("--")) {
      const k = a[i].slice(2);
      const v = a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : "true";
      flags[k] = v;
    }
  }
  return { cmd, flags };
}

function randomId(length = 16) {
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function randomToken(bytes = 24) {
  return randomBytes(bytes).toString("hex");
}

function sha256Hex(input) {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

function toBase64(buf) {
  return Buffer.from(buf).toString("base64");
}

function encryptString(secret, plaintext) {
  const key = createHash("sha256")
    .update("openrev-encryption:" + secret, "utf8")
    .digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const combined = Buffer.concat([enc, tag]);
  return `enc:v1:${toBase64(iv)}:${toBase64(combined)}`;
}

function loadSites() {
  if (!existsSync(SITES_FILE)) return {};
  const out = {};
  for (const line of readFileSync(SITES_FILE, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function saveSites(map) {
  const lines = Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`);
  writeFileSync(SITES_FILE, lines.join("\n") + "\n");
}

function siteKey(slug, field) {
  return `OPENREV_${slug.toUpperCase().replace(/-/g, "_")}_${field}`;
}

function resolveSite(flags) {
  const slug = flags.site || "makerhunt";
  const cat = CATALOG[slug];
  if (!cat && !flags.domain) throw new Error(`Unknown --site ${slug}; pass --domain`);
  const stored = loadSites();
  const id =
    flags.id ||
    stored[siteKey(slug, "SITE_ID")] ||
    (slug === "makerhunt" ? "kk4a58h4t5iy" : null);
  return {
    slug,
    id,
    domain: flags.domain || cat?.domain,
    name: flags.name || cat?.name || flags.domain,
    kpi: flags.kpi || cat?.kpi || "signup",
    keywords: flags.keywords
      ? flags.keywords.split(",").map((s) => s.trim())
      : cat?.keywords || [],
    funnelsFile: flags.funnels || cat?.funnels,
    stripe: flags.stripe === "true" || cat?.stripe === true,
  };
}

function d1(sql) {
  const r = spawnSync(
    "npx",
    ["wrangler", "d1", "execute", "openrev", "--remote", "--json", "--command", sql],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }
  );
  if (r.status !== 0) {
    throw new Error(`d1 failed: ${r.stderr || r.stdout}`);
  }
  const raw = r.stdout;
  const i = raw.indexOf("[");
  return JSON.parse(i >= 0 ? raw.slice(i) : raw);
}

function d1Results(sql) {
  const blocks = d1(sql);
  return blocks.map((b) => b.results || []);
}

async function login() {
  if (!EMAIL || !PASSWORD) throw new Error("Need OPENREV_EMAIL + OPENREV_PASSWORD");
  const res = await fetch(`${ORIGIN}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`login ${res.status}: ${text.slice(0, 300)}`);
  const setCookie = res.headers.getSetCookie?.() || [];
  const cookieHeader =
    setCookie.map((c) => c.split(";")[0]).join("; ") ||
    (res.headers.get("set-cookie") || "")
      .split(",")
      .map((c) => c.split(";")[0].trim())
      .filter(Boolean)
      .join("; ");
  if (!cookieHeader) throw new Error("login ok but no Set-Cookie");
  writeFileSync(COOKIE_FILE, cookieHeader);
  console.log("Logged in; cookie saved.");
  return cookieHeader;
}

function getCookie() {
  if (existsSync(COOKIE_FILE)) return readFileSync(COOKIE_FILE, "utf8").trim();
  return null;
}

async function api(path, { method = "GET", body, cookie } = {}) {
  const c = cookie || getCookie();
  if (!c) throw new Error("No session cookie — run login first");
  const res = await fetch(`${ORIGIN}${path}`, {
    method,
    headers: {
      Cookie: c,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  if (!res.ok) throw new Error(`${method} ${path} ${res.status}: ${text.slice(0, 400)}`);
  return json;
}

async function ensureSite(site) {
  // Lookup by domain
  const existing = d1Results(
    `SELECT id, domain, name FROM sites WHERE domain = '${site.domain.replace(/'/g, "''")}';`
  )[0];
  if (existing?.[0]) {
    console.log(`Site exists: ${existing[0].id} (${existing[0].domain})`);
    return existing[0].id;
  }
  if (EMAIL && PASSWORD) {
    try {
      const cookie = getCookie() || (await login());
      const created = await api("/api/sites", {
        method: "POST",
        cookie,
        body: {
          domain: site.domain,
          name: site.name,
          timezone: "Europe/Warsaw",
          currency: "EUR",
        },
      });
      const id = created.site?.id || created.id;
      console.log(`Created via API: ${id}`);
      return id;
    } catch (e) {
      console.warn("API create failed, falling back to D1:", e.message);
    }
  }
  const id = randomId(16);
  const now = Date.now();
  const settings = JSON.stringify({
    attribution: "last_non_direct",
    kpiGoal: site.kpi,
    allowedHostnames: [`www.${site.domain}`],
  });
  d1(
    `INSERT INTO sites (id, domain, name, timezone, currency, settings, created_by, created_at) VALUES ('${id}', '${site.domain}', '${site.name.replace(/'/g, "''")}', 'Europe/Warsaw', 'EUR', '${settings.replace(/'/g, "''")}', '${OWNER_ID}', ${now}); INSERT INTO site_members (site_id, user_id, role, created_at) VALUES ('${id}', '${OWNER_ID}', 'owner', ${now});`
  );
  console.log(`Created via D1: ${id}`);
  return id;
}

async function mintKey(siteId, name = "Cursor ops") {
  if (EMAIL && PASSWORD) {
    try {
      const cookie = getCookie() || (await login());
      const created = await api(`/api/sites/${siteId}/keys`, {
        method: "POST",
        cookie,
        body: { name },
      });
      const key = created.key || created.apiKey;
      if (key) {
        console.log(`Minted via API: ${key.slice(0, 10)}…`);
        return key;
      }
    } catch (e) {
      console.warn("API mint failed, D1:", e.message);
    }
  }
  const key = "or_" + randomToken(24);
  const id = randomUUID();
  const hash = sha256Hex(key);
  const prefix = key.slice(0, 9);
  const now = Date.now();
  d1(
    `INSERT INTO api_keys (id, key_hash, prefix, name, user_id, site_id, created_at) VALUES ('${id}', '${hash}', '${prefix}', '${name.replace(/'/g, "''")}', '${OWNER_ID}', '${siteId}', ${now});`
  );
  console.log(`Minted via D1: ${key.slice(0, 10)}…`);
  return key;
}

function patchHostnames(siteId, domain) {
  const rows = d1Results(`SELECT settings FROM sites WHERE id = '${siteId}';`)[0];
  const settings = JSON.parse(rows?.[0]?.settings || "{}");
  settings.allowedHostnames = [`www.${domain}`];
  const s = JSON.stringify(settings).replace(/'/g, "''");
  d1(`UPDATE sites SET settings = '${s}' WHERE id = '${siteId}';`);
  console.log(`Hostnames: www.${domain}`);
}

function patchKpi(siteId, kpi) {
  const rows = d1Results(`SELECT settings FROM sites WHERE id = '${siteId}';`)[0];
  const settings = JSON.parse(rows?.[0]?.settings || "{}");
  settings.kpiGoal = kpi;
  const s = JSON.stringify(settings).replace(/'/g, "''");
  d1(`UPDATE sites SET settings = '${s}' WHERE id = '${siteId}';`);
  console.log(`KPI: ${kpi}`);
}

function socialHn(siteId, keywords) {
  const now = Date.now();
  const kw = JSON.stringify(keywords).replace(/'/g, "''");
  const existing = d1Results(
    `SELECT site_id FROM social_config WHERE site_id = '${siteId}';`
  )[0];
  if (existing?.[0]) {
    d1(
      `UPDATE social_config SET keywords = '${kw}', hn = 1, hn_checked_at = NULL, last_error = NULL WHERE site_id = '${siteId}';`
    );
  } else {
    d1(
      `INSERT INTO social_config (site_id, config, keywords, handles, x_reads, x_monthly_cap, hn, created_at) VALUES ('${siteId}', NULL, '${kw}', '[]', 0, 2000, 1, ${now});`
    );
  }
  console.log(`HN on; keywords=${keywords.join(",")}`);
}

async function syncSocial(siteId) {
  if (EMAIL && PASSWORD) {
    const cookie = getCookie() || (await login());
    const res = await api(`/api/sites/${siteId}/social/sync`, {
      method: "POST",
      cookie,
    });
    console.log("Sync:", JSON.stringify(res));
    return;
  }
  console.log("No session — HN will sync on Worker cron (*/10).");
}

function upsertFunnels(siteId, funnelsFile) {
  const path = join(__dirname, "funnels", funnelsFile);
  const funnels = JSON.parse(readFileSync(path, "utf8"));
  const existing = d1Results(
    `SELECT id, name FROM funnels WHERE site_id = '${siteId}';`
  )[0];
  const names = new Set((existing || []).map((f) => f.name));
  const now = Date.now();
  for (const f of funnels) {
    if (names.has(f.name)) {
      console.log(`Skip funnel "${f.name}"`);
      continue;
    }
    const id = "fn_" + randomId(12);
    const steps = JSON.stringify(f.steps).replace(/'/g, "''");
    d1(
      `INSERT INTO funnels (id, site_id, name, steps, created_at) VALUES ('${id}', '${siteId}', '${f.name.replace(/'/g, "''")}', '${steps}', ${now});`
    );
    console.log(`Created funnel "${f.name}" → ${id}`);
  }
}

function createAlerts(siteId) {
  if (!DISCORD) {
    console.log("Skip alerts (no OPENREV_ALERT_DISCORD_WEBHOOK)");
    return;
  }
  const now = Date.now();
  const config = JSON.stringify({ url: DISCORD }).replace(/'/g, "''");
  const types = [
    ["goal", "discord"],
    ["payment", "discord"],
    ["traffic_spike", "discord"],
  ];
  for (const [type, channel] of types) {
    const id = "al_" + randomId(12);
    d1(
      `INSERT INTO alerts (id, site_id, type, channel, config, enabled, created_at) VALUES ('${id}', '${siteId}', '${type}', '${channel}', '${config}', 1, ${now});`
    );
    console.log(`Alert ${type}/${channel} → ${id}`);
  }
}

function stripeIntegrate(siteId, name) {
  if (!SECRET) throw new Error("Need OPENREV_SECRET for encrypting Stripe config");
  const existing = d1Results(
    `SELECT id FROM integrations WHERE site_id = '${siteId}' AND provider = 'stripe';`
  )[0];
  if (existing?.[0]) {
    const url = `${ORIGIN}/api/webhooks/${existing[0].id}`;
    console.log(`Stripe exists: ${existing[0].id}`);
    console.log(`Webhook URL: ${url}`);
    return { id: existing[0].id, url };
  }
  const id = randomId(24);
  const now = Date.now();
  // Empty config — webhook secret patched after Stripe endpoint create
  const config = encryptString(SECRET, JSON.stringify({})).replace(/'/g, "''");
  d1(
    `INSERT INTO integrations (id, site_id, provider, name, config, enabled, created_at) VALUES ('${id}', '${siteId}', 'stripe', '${(name + " Stripe").replace(/'/g, "''")}', '${config}', 1, ${now});`
  );
  const url = `${ORIGIN}/api/webhooks/${id}`;
  console.log(`Stripe integration: ${id}`);
  console.log(`Webhook URL: ${url}`);
  return { id, url };
}

function printEnv(site, key) {
  const slug = site.slug.toUpperCase().replace(/-/g, "_");
  console.log(`\n# ${site.name} (${site.domain})`);
  console.log(`OPENREV_PROXY_ORIGIN=${ORIGIN}`);
  console.log(`NEXT_PUBLIC_OPENREV_WEBSITE_ID=${site.id}`);
  console.log(`VITE_OPENREV_WEBSITE_ID=${site.id}`);
  if (key) console.log(`OPENREV_API_KEY=${key}`);
  console.log(`# slug=${site.slug} OPENREV_${slug}_SITE_ID=${site.id}`);
}

async function smokeApi(siteId, apiKey) {
  const key = apiKey || ACCOUNT;
  if (!key) throw new Error("Need or_ key or OPENREV_ACCOUNT_TOKEN");
  const headers = { Authorization: `Bearer ${key}` };
  const q = `websiteId=${siteId}&period=7d`;
  const paths = [
    `/api/v1/analytics/overview?${q}`,
    `/api/v1/analytics/country?${q}`,
    `/api/v1/analytics/crawlers?period=30d&websiteId=${siteId}`,
  ];
  for (const p of paths) {
    const res = await fetch(`${ORIGIN}${p}`, { headers });
    const body = await res.json().catch(() => null);
    console.log(`${res.status} ${p.split("?")[0]}`, body?.status || body?.error || "");
  }
}

async function provisionOne(slug) {
  const site = resolveSite({ site: slug });
  const id = await ensureSite(site);
  site.id = id;
  patchHostnames(id, site.domain);
  patchKpi(id, site.kpi);
  socialHn(id, site.keywords);
  if (site.funnelsFile) upsertFunnels(id, site.funnelsFile);
  createAlerts(id);
  let stripe = null;
  if (site.stripe) stripe = stripeIntegrate(id, site.name);
  const key = await mintKey(id, `${site.name} Cursor`);
  const map = loadSites();
  map[siteKey(slug, "SITE_ID")] = id;
  map[siteKey(slug, "API_KEY")] = key;
  if (stripe) {
    map[siteKey(slug, "STRIPE_INTEGRATION_ID")] = stripe.id;
    map[siteKey(slug, "STRIPE_WEBHOOK_URL")] = stripe.url;
  }
  saveSites(map);
  printEnv(site, key);
  return { site, key, stripe };
}

async function main() {
  const { cmd, flags } = args();
  switch (cmd) {
    case "help":
    case undefined:
      console.log(`Commands: login ensure-site mint-key hostnames kpi social-hn funnels alerts stripe-integrate print-env smoke-api sync-social provision-wave1 provision-one`);
      break;
    case "login":
      await login();
      break;
    case "ensure-site": {
      const site = resolveSite(flags);
      const id = await ensureSite(site);
      const map = loadSites();
      map[siteKey(site.slug, "SITE_ID")] = id;
      saveSites(map);
      console.log(id);
      break;
    }
    case "mint-key": {
      const site = resolveSite(flags);
      if (!site.id) throw new Error("Need site id — ensure-site first");
      const key = await mintKey(site.id, flags.name || "Cursor ops");
      const map = loadSites();
      map[siteKey(site.slug, "API_KEY")] = key;
      saveSites(map);
      console.log(key);
      break;
    }
    case "hostnames": {
      const site = resolveSite(flags);
      patchHostnames(site.id, site.domain);
      break;
    }
    case "kpi": {
      const site = resolveSite(flags);
      patchKpi(site.id, flags.kpi || site.kpi);
      break;
    }
    case "social-hn": {
      const site = resolveSite(flags);
      socialHn(site.id, site.keywords);
      break;
    }
    case "sync-social": {
      const site = resolveSite(flags);
      await syncSocial(site.id);
      break;
    }
    case "funnels": {
      const site = resolveSite(flags);
      upsertFunnels(site.id, site.funnelsFile || flags.file);
      break;
    }
    case "alerts": {
      const site = resolveSite(flags);
      createAlerts(site.id);
      break;
    }
    case "stripe-integrate": {
      const site = resolveSite(flags);
      const s = stripeIntegrate(site.id, site.name);
      const map = loadSites();
      map[siteKey(site.slug, "STRIPE_INTEGRATION_ID")] = s.id;
      map[siteKey(site.slug, "STRIPE_WEBHOOK_URL")] = s.url;
      saveSites(map);
      break;
    }
    case "print-env": {
      const site = resolveSite(flags);
      const map = loadSites();
      const key = map[siteKey(site.slug, "API_KEY")];
      if (!site.id) throw new Error("No site id stored");
      printEnv(site, key);
      break;
    }
    case "smoke-api": {
      const site = resolveSite(flags);
      const map = loadSites();
      const key = flags.key || map[siteKey(site.slug, "API_KEY")] || ACCOUNT;
      await smokeApi(site.id, key);
      break;
    }
    case "provision-one":
      await provisionOne(flags.site || "makerhunt");
      break;
    case "provision-wave1":
      for (const slug of ["sitefolio", "shipsafe-web", "shipstreak", "timeleak"]) {
        console.log(`\n=== ${slug} ===`);
        await provisionOne(slug);
      }
      console.log(`\nWrote ${SITES_FILE}`);
      break;
    default:
      console.error(`Unknown cmd: ${cmd}`);
      process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

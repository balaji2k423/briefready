import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

const TABLE = "brief_shares";
const REPLIES = "brief_share_replies";
const MAX_PAYLOAD = 150_000;
const SHARE_DAYS = 7;

type Request = { method?: string; body?: unknown; query?: Record<string, string | string[] | undefined>; headers?: Record<string, string | string[] | undefined> };
type Response = { status: (code: number) => Response; json: (body: unknown) => void; setHeader?: (key: string, value: string) => void };

function token() { return randomBytes(32).toString("base64url"); }
function tokenHash(value: string) { return createHash("sha256").update(value).digest("hex"); }
function matches(value: string, digest: unknown) {
  if (typeof digest !== "string" || !/^[a-f0-9]{64}$/i.test(digest)) return false;
  return timingSafeEqual(Buffer.from(tokenHash(value), "hex"), Buffer.from(digest, "hex"));
}
function bearer(req: Request) {
  const value = req.headers?.authorization;
  const header = Array.isArray(value) ? value[0] : value;
  return typeof header === "string" && header.startsWith("Bearer ") ? header.slice(7) : "";
}
function validProject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const state = value as Record<string, unknown>;
  const record = (entry: unknown) => !!entry && typeof entry === "object" && !Array.isArray(entry);
  const mapOf = (entry: unknown, valid: (value: unknown) => boolean) => entry === undefined || record(entry) && Object.values(entry).length <= 500 && Object.values(entry).every(valid);
  const historiesValid = state.replyHistory === undefined || Array.isArray(state.replyHistory) && state.replyHistory.length <= 100 && state.replyHistory.every((entry) => {
    if (!record(entry)) return false;
    const reply = entry as Record<string, unknown>;
    return typeof reply.id === "string" && reply.id.length <= 100 && typeof reply.text === "string" && reply.text.length <= 10_000 &&
      typeof reply.createdAt === "string" && Array.isArray(reply.items) && reply.items.length <= 500 &&
      reply.items.every((item) => record(item) && typeof item.id === "string" && typeof item.quote === "string") &&
      Array.isArray(reply.conflicts) && reply.conflicts.length <= 500 && reply.conflicts.every((id) => typeof id === "string") &&
      (reply.resolutions === undefined || mapOf(reply.resolutions, (item) => item === "accept" || item === "keep"));
  });
  return typeof state.request === "string" && state.request.length <= 10_000 &&
    typeof state.analysed === "string" && state.analysed.length <= 10_000 &&
    (state.reply === undefined || typeof state.reply === "string" && state.reply.length <= 10_000) &&
    (state.appliedReply === undefined || typeof state.appliedReply === "string" && state.appliedReply.length <= 10_000) &&
    mapOf(state.edits, (item) => typeof item === "string" && item.length <= 10_000) &&
    mapOf(state.overrides, (item) => item === "confirmed" || item === "unclear" || item === "missing") &&
    mapOf(state.checked, (item) => typeof item === "boolean") &&
    mapOf(state.qEdits, (item) => typeof item === "string" && item.length <= 10_000) && historiesValid;
}
function bodyOf(req: Request): Record<string, unknown> | null {
  try {
    const value = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}
function queryValue(req: Request, key: string) {
  const value = req.query?.[key];
  return Array.isArray(value) ? value[0] : value;
}

async function db(path: string, method = "GET", payload?: unknown, table = TABLE) {
  const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !secret) throw new Error("not_configured");
  const response = await fetch(`${base}/rest/v1/${table}${path}`, {
    method,
    headers: {
      apikey: secret,
      Authorization: `Bearer ${secret}`,
      "content-type": "application/json",
      Prefer: "return=representation",
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  if (!response.ok) throw new Error("storage_error");
  return response.status === 204 ? [] : response.json();
}

export default async function handler(req: Request, res: Response) {
  res.setHeader?.("Cache-Control", "no-store");
  if (req.method === "GET" && queryValue(req, "health") === "1") {
    try {
      await db("?select=id&limit=1");
      return res.status(200).json({ configured: true });
    } catch {
      return res.status(200).json({ configured: false });
    }
  }
  if (req.method === "GET") {
    const id = queryValue(req, "id");
    const accessToken = bearer(req);
    if (!id || !/^[0-9a-f-]{36}$/i.test(id) || !accessToken) return res.status(404).json({ error: "share_unavailable" });
    try {
      const rows = await db(`?select=id,share_hash,payload,expires_at,revoked_at&id=eq.${encodeURIComponent(id)}&limit=1`);
      const row = Array.isArray(rows) ? rows[0] : undefined;
      const expires = Date.parse(row?.expires_at);
      if (!row || row.revoked_at || !Number.isFinite(expires) || expires <= Date.now()) return res.status(404).json({ error: "share_unavailable" });
      if (queryValue(req, "responses") === "1") {
        if (!matches(accessToken, row.owner_hash)) return res.status(404).json({ error: "share_unavailable" });
        const replies = await db(`?select=id,text,created_at&share_id=eq.${encodeURIComponent(id)}&order=created_at.desc&limit=100`, "GET", undefined, REPLIES);
        return res.status(200).json({ replies });
      }
      if (!matches(accessToken, row.share_hash)) return res.status(404).json({ error: "share_unavailable" });
      return res.status(200).json({ project: row.payload, expiresAt: row.expires_at });
    } catch (error) {
      return res.status((error as Error).message === "not_configured" ? 503 : 502).json({ error: "sharing_unavailable" });
    }
  }
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });

  const originValue = req.headers?.origin;
  const hostValue = req.headers?.host;
  const origin = Array.isArray(originValue) ? originValue[0] : originValue;
  const host = Array.isArray(hostValue) ? hostValue[0] : hostValue;
  if (origin && host) {
    try { if (new URL(origin).host !== host) return res.status(403).json({ error: "origin_not_allowed" }); }
    catch { return res.status(403).json({ error: "origin_not_allowed" }); }
  }

  const body = bodyOf(req);
  if (!body) return res.status(400).json({ error: "invalid_request" });
  try {
    if (body.action === "reply") {
      const id = typeof body.id === "string" ? body.id : "";
      const replyToken = bearer(req);
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!/^[0-9a-f-]{36}$/i.test(id) || !replyToken || !text || text.length > 10_000) return res.status(400).json({ error: "invalid_reply" });
      const rows = await db(`?select=id,share_hash,expires_at,revoked_at&id=eq.${encodeURIComponent(id)}&limit=1`);
      const row = Array.isArray(rows) ? rows[0] : undefined;
      const expires = Date.parse(row?.expires_at);
      if (!row || row.revoked_at || !Number.isFinite(expires) || expires <= Date.now() || !matches(replyToken, row.share_hash)) return res.status(404).json({ error: "share_unavailable" });
      const existing = await db(`?select=id,text&share_id=eq.${encodeURIComponent(id)}&limit=100`, "GET", undefined, REPLIES);
      if (Array.isArray(existing) && existing.some((entry) => entry?.text === text)) return res.status(200).json({ received: true, duplicate: true });
      await db("", "POST", { share_id: id, text }, REPLIES);
      return res.status(201).json({ received: true });
    }
    if (body.action === "create") {
      if (!validProject(body.project)) return res.status(400).json({ error: "invalid_project" });
      const serialized = JSON.stringify(body.project);
      if (Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD) return res.status(413).json({ error: "project_too_large" });
      const shareToken = token(), ownerToken = token(), id = randomUUID();
      const expiresAt = new Date(Date.now() + SHARE_DAYS * 24 * 60 * 60 * 1000).toISOString();
      await db("", "POST", { id, share_hash: tokenHash(shareToken), owner_hash: tokenHash(ownerToken), payload: body.project, expires_at: expiresAt });
      return res.status(201).json({ id, shareToken, ownerToken, expiresAt });
    }
    if (body.action === "revoke") {
      const id = typeof body.id === "string" ? body.id : "";
      const ownerToken = bearer(req);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !ownerToken) return res.status(404).json({ error: "share_unavailable" });
      const rows = await db(`?select=id,owner_hash&id=eq.${encodeURIComponent(id)}&limit=1`);
      const row = Array.isArray(rows) ? rows[0] : undefined;
      if (!row || !matches(ownerToken, row.owner_hash)) return res.status(404).json({ error: "share_unavailable" });
      await db(`?id=eq.${encodeURIComponent(id)}`, "PATCH", { revoked_at: new Date().toISOString() });
      return res.status(200).json({ revoked: true });
    }
    return res.status(400).json({ error: "invalid_action" });
  } catch (error) {
    return res.status((error as Error).message === "not_configured" ? 503 : 502).json({ error: "sharing_unavailable" });
  }
}

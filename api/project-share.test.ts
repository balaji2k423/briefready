import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "./project-share";

type Row = { id: string; share_hash: string; owner_hash: string; payload: unknown; expires_at: string; revoked_at: string | null };
const rows = new Map<string, Row>();
const replies = new Map<string, { id: string; text: string; created_at: string }[]>();

function response() {
  return {
    code: 200,
    body: undefined as unknown,
    status(code: number) { this.code = code; return this; },
    json(body: unknown) { this.body = body; },
    setHeader() {},
  };
}

async function invoke(method: string, options: { query?: Record<string, string>; body?: unknown; headers?: Record<string, string> } = {}) {
  const res = response();
  await handler({ method, ...options }, res);
  return res;
}

beforeEach(() => {
  rows.clear();
  replies.clear();
  vi.stubEnv("SUPABASE_URL", "https://database.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-server-secret");
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const idFilter = url.searchParams.get("id")?.replace(/^eq\./, "");
    if (url.pathname.endsWith("/brief_share_replies")) {
      if (method === "POST") {
        const body = JSON.parse(String(init?.body)) as { share_id: string; text: string };
        const item = { id: `reply-${Date.now()}-${Math.random()}`, text: body.text, created_at: new Date().toISOString() };
        replies.set(body.share_id, [...(replies.get(body.share_id) ?? []), item]);
        return new Response(JSON.stringify([item]), { status: 201 });
      }
      const shareId = url.searchParams.get("share_id")?.replace(/^eq\./, "");
      return new Response(JSON.stringify(replies.get(shareId ?? "") ?? []), { status: 200 });
    }
    if (method === "POST") {
      const row = JSON.parse(String(init?.body)) as Row;
      rows.set(row.id, row);
      return new Response(JSON.stringify([row]), { status: 201 });
    }
    if (method === "PATCH") {
      const row = rows.get(idFilter ?? "");
      if (row) row.revoked_at = (JSON.parse(String(init?.body)) as { revoked_at: string }).revoked_at;
      return new Response(JSON.stringify(row ? [row] : []), { status: 200 });
    }
    const row = rows.get(idFilter ?? "");
    return new Response(JSON.stringify(row ? [row] : []), { status: 200 });
  });
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("private project share API", () => {
  it("creates a 7-day share and serves it only with its link token", async () => {
    const project = { request: "Build a site", analysed: "Build a site", replyHistory: [] };
    const created = await invoke("POST", { body: { action: "create", project }, headers: { origin: "https://briefready.test", host: "briefready.test" } });
    expect(created.code).toBe(201);
    const result = created.body as { id: string; shareToken: string; ownerToken: string; expiresAt: string };
    expect(result.shareToken).not.toBe(result.ownerToken);
    const stored = rows.get(result.id)!;
    expect(stored.share_hash).not.toBe(result.shareToken);
    expect(Date.parse(result.expiresAt) - Date.now()).toBeGreaterThan(6 * 24 * 60 * 60 * 1000);
    expect((await invoke("GET", { query: { id: result.id }, headers: { authorization: `Bearer ${result.shareToken}` } })).body).toEqual({ project, expiresAt: result.expiresAt });
    expect((await invoke("GET", { query: { id: result.id }, headers: { authorization: "Bearer wrong-token" } })).code).toBe(404);
  });

  it("allows the owner token to revoke a share, and rejects revoked links", async () => {
    const created = await invoke("POST", { body: { action: "create", project: { request: "x", analysed: "x" } } });
    const share = created.body as { id: string; shareToken: string; ownerToken: string };
    const revoked = await invoke("POST", { body: { action: "revoke", id: share.id }, headers: { authorization: `Bearer ${share.ownerToken}` } });
    expect(revoked.body).toEqual({ revoked: true });
    expect((await invoke("GET", { query: { id: share.id }, headers: { authorization: `Bearer ${share.shareToken}` } })).code).toBe(404);
    expect((await invoke("POST", { body: { action: "revoke", id: share.id }, headers: { authorization: "Bearer wrong-token" } })).code).toBe(404);
  });

  it("collects a client reply and exposes it only to the share owner", async () => {
    const created = await invoke("POST", { body: { action: "create", project: { request: "Build a site", analysed: "Build a site" } } });
    const share = created.body as { id: string; shareToken: string; ownerToken: string };
    const incoming = await invoke("POST", { body: { action: "reply", id: share.id, text: "Use six pages, not five." }, headers: { authorization: `Bearer ${share.shareToken}` } });
    expect(incoming.code).toBe(201);
    expect((await invoke("POST", { body: { action: "reply", id: share.id, text: "Use six pages, not five." }, headers: { authorization: `Bearer ${share.shareToken}` } })).body).toEqual({ received: true, duplicate: true });
    const mailbox = await invoke("GET", { query: { id: share.id, responses: "1" }, headers: { authorization: `Bearer ${share.ownerToken}` } });
    expect(mailbox.code).toBe(200);
    expect((mailbox.body as { replies: { text: string }[] }).replies.map((entry) => entry.text)).toEqual(["Use six pages, not five."]);
    expect((await invoke("GET", { query: { id: share.id, responses: "1" }, headers: { authorization: `Bearer ${share.shareToken}` } })).code).toBe(404);
    expect((await invoke("POST", { body: { action: "reply", id: share.id, text: "hello" }, headers: { authorization: "Bearer wrong-token" } })).code).toBe(404);
  });

  it("rejects invalid projects and cross-origin writes", async () => {
    expect((await invoke("POST", { body: { action: "create", project: { request: "" } } })).code).toBe(400);
    expect((await invoke("POST", { body: { action: "create", project: { request: "x", analysed: "x", edits: { field: 12 } } } })).code).toBe(400);
    expect((await invoke("POST", { body: { action: "create", project: { request: "x", analysed: "x" } }, headers: { origin: "https://attacker.test", host: "briefready.test" } })).code).toBe(403);
    expect(rows.size).toBe(0);
  });

  it("only reports cloud sharing ready when the database responds", async () => {
    expect((await invoke("GET", { query: { health: "1" } })).body).toEqual({ configured: true });
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
    expect((await invoke("GET", { query: { health: "1" } })).body).toEqual({ configured: false });
  });

  it("reports disabled setup without exposing configuration values", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect((await invoke("GET", { query: { health: "1" } })).body).toEqual({ configured: false });
  });
});

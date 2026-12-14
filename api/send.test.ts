import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "./send";

function response() {
  return { code: 200, body: undefined as unknown, status(code: number) { this.code = code; return this; }, json(body: unknown) { this.body = body; } };
}

async function invoke() {
  const res = response();
  await handler({ method: "POST", headers: { "x-forwarded-for": "test" }, body: { to: "client@example.com", replyTo: "owner@example.com", subject: "Project questions", body: "Please confirm scope.", confirm: true } }, res);
  return res;
}

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "test-resend-key");
  vi.stubEnv("FROM_EMAIL", "BriefReady <team@example.com>");
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("email sender API", () => {
  it("explains an invalid Resend key without exposing credentials", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("unauthorized", { status: 401 }));
    const result = await invoke();
    expect(result.code).toBe(502);
    expect(result.body).toEqual({ error: "Resend rejected its API key. Check RESEND_API_KEY in Vercel." });
  });

  it("explains an unverified sender", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("forbidden", { status: 403 }));
    const result = await invoke();
    expect(result.code).toBe(502);
    expect(result.body).toEqual({ error: "Resend rejected the sender. Verify the FROM_EMAIL domain in Resend." });
  });

  it("does not call Resend when mail configuration is missing", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetch = vi.spyOn(globalThis, "fetch");
    const result = await invoke();
    expect(result.code).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
});

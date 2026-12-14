import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const smtp = vi.hoisted(() => ({ createTransport: vi.fn(), sendMail: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: smtp.createTransport } }));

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
  smtp.createTransport.mockClear();
  smtp.sendMail.mockClear();
  vi.stubEnv("GMAIL_USER", "team@gmail.com");
  vi.stubEnv("GMAIL_APP_PASSWORD", "test-app-password");
  smtp.sendMail.mockResolvedValue({});
  smtp.createTransport.mockReturnValue({ sendMail: smtp.sendMail });
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("email sender API", () => {
  it("maps Gmail authentication failures without exposing credentials", async () => {
    smtp.sendMail.mockRejectedValue({ code: "EAUTH", responseCode: 535 });
    const result = await invoke();
    expect(result.code).toBe(502);
    expect(result.body).toEqual({ error: "Gmail rejected the app password. Check GMAIL_USER, create an app password with 2-Step Verification enabled, and update GMAIL_APP_PASSWORD in Vercel." });
  });

  it("uses Gmail SMTP with TLS and confirmed email details", async () => {
    const result = await invoke();
    expect(result.code).toBe(200);
    expect(smtp.createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: "smtp.gmail.com", port: 465, secure: true }));
    expect(smtp.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: "client@example.com", replyTo: "owner@example.com", text: "Please confirm scope." }));
  });

  it("does not connect when Gmail configuration is missing", async () => {
    vi.stubEnv("GMAIL_APP_PASSWORD", "");
    const result = await invoke();
    expect(result.code).toBe(503);
    expect(smtp.createTransport).not.toHaveBeenCalled();
  });
});


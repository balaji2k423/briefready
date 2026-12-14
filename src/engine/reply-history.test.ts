import { describe, expect, it } from "vitest";
import { analyse, verifyQuotes } from "./analyse";
import { applyReplyHistory, findReplyConflicts, replyEvidence, type ReplyHistoryEntry } from "./reply-history";

describe("multi-reply clarification history", () => {
  it("keeps earlier settlements when a later reply settles another field", () => {
    const analysis = analyse("Build a website.");
    const first = "We need five pages.";
    const second = "The deadline is 18 December 2026.";
    const history: ReplyHistoryEntry[] = [first, second].map((text, index) => ({ id: String(index), text, createdAt: "2026-12-13T00:00:00Z", items: replyEvidence(analysis, text), conflicts: [] }));
    const items = applyReplyHistory(analysis, history);
    expect(items.find((item) => item.id === "pages")?.quote).toBe("five pages");
    expect(items.find((item) => item.id === "deadline")?.quote).toBe("18 December 2026");
    expect(verifyQuotes(analysis, first)).toBe(true);
    expect(verifyQuotes(analysis, second)).toBe(true);
  });

  it("flags a later reply that changes a previously confirmed value", () => {
    const analysis = analyse("Build a website.");
    const earlier = replyEvidence(analysis, "We need five pages.");
    const later = replyEvidence(analysis, "Actually, we need six pages.");
    const history: ReplyHistoryEntry[] = [{ id: "one", text: "We need five pages.", createdAt: "2026-12-13T00:00:00Z", items: earlier, conflicts: [] }];
    expect(findReplyConflicts(analysis, history, later)).toContain("pages");
    history.push({ id: "two", text: "Actually, we need six pages.", createdAt: "2026-12-13T00:01:00Z", items: later, conflicts: ["pages"] });
    expect(applyReplyHistory(analysis, history).find((item) => item.id === "pages")?.quote).toBe("five pages");
    history[1].resolutions = { pages: "accept" };
    expect(applyReplyHistory(analysis, history).find((item) => item.id === "pages")?.quote).toBe("six pages");
    history[1].resolutions = { pages: "keep" };
    expect(applyReplyHistory(analysis, history).find((item) => item.id === "pages")?.quote).toBe("five pages");
  });

  it("flags a first client reply that contradicts the original request", () => {
    const analysis = analyse("Build a five-page website.");
    const correction = replyEvidence(analysis, "Correction: we need six pages.");
    const conflicts = findReplyConflicts(analysis, [], correction);
    expect(conflicts).toContain("pages");
    const history: ReplyHistoryEntry[] = [{ id: "correction", text: "Correction: we need six pages.", createdAt: "2026-12-14T00:00:00Z", items: correction, conflicts, resolutions: { pages: "accept" } }];
    expect(applyReplyHistory(analysis, history).find((item) => item.id === "pages")?.quote).toBe("six pages");
  });

  it("captures a negative feature as the actual requirement, not its opposite", () => {
    const result = analyse("Need a mobile app for iOS; no user accounts.");
    const feature = result.items.find((item) => item.id === "features");
    expect(feature?.status).toBe("confirmed");
    expect(feature?.quote).toBe("no user accounts");
    expect(verifyQuotes(result)).toBe(true);
  });
});

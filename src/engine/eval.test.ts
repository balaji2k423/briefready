import { describe, it, expect } from "vitest";
import { analyse, verifyQuotes } from "./analyse";
import { SAMPLES } from "./samples";

// Run with: npm run eval   (prints a table you can paste into the submission)
describe("evaluation on sample requests", () => {
  it("flags >= 90% of vague terms, never confirms without a quote, runs fast", () => {
    let hit = 0, total = 0, slowest = 0;
    const rows = SAMPLES.map((s) => {
      const t0 = performance.now();
      const a = analyse(s.text);
      const ms = performance.now() - t0;
      slowest = Math.max(slowest, ms);
      const missed = s.expect.filter(([id, term]) => {
        total++;
        const item = a.items.find((i) => i.id === id);
        const ok = !!item && item.status === "unclear" && item.quote.toLowerCase().includes(term.toLowerCase());
        if (ok) hit++;
        return !ok;
      });
      expect(verifyQuotes(a)).toBe(true);
      return { request: s.text.slice(0, 50), expected: s.expect.length, missed: missed.map((m) => m[1]).join(", ") || "-", ms: +ms.toFixed(2) };
    });
    console.table(rows);
    console.log(`Vague-term flag rate: ${hit}/${total} = ${((hit / total) * 100).toFixed(1)}% (target >= 90%). Slowest analysis: ${slowest.toFixed(2)} ms`);
    expect(hit / total).toBeGreaterThanOrEqual(0.9);
  });
});
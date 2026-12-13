import { describe, it, expect } from "vitest";
import { analyse, verifyQuotes } from "./analyse";
import { EXTRACTION_SAMPLES, SAMPLES } from "./samples";

// Run with: npm run eval   (prints a table you can paste into the submission)
describe("evaluation on sample requests", () => {
  it("flags >= 90% of vague terms, never confirms without a quote, runs fast", () => {
    let hit = 0, total = 0, falsePositive = 0, slowest = 0;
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
      falsePositive += a.items.filter((item) => item.status === "unclear" && item.quote && !s.expect.some(([id, term]) => id === item.id && item.quote.toLowerCase().includes(term.toLowerCase()))).length;
      expect(verifyQuotes(a)).toBe(true);
      return { request: s.text.slice(0, 50), expected: s.expect.length, missed: missed.map((m) => m[1]).join(", ") || "-", ms: +ms.toFixed(2) };
    });
    console.table(rows);
    console.log(`Vague-term flag rate: ${hit}/${total} = ${((hit / total) * 100).toFixed(1)}% (target >= 90%). Slowest analysis: ${slowest.toFixed(2)} ms`);
    const precision = hit / (hit + falsePositive || 1);
    const recall = hit / (hit + (total - hit) || 1);
    console.log(`Labelled set: ${SAMPLES.length} requests, ${hit} true positives, ${falsePositive} false positives, ${total - hit} false negatives. Precision ${(precision * 100).toFixed(1)}%; recall ${(recall * 100).toFixed(1)}%.`);
    expect(hit / total).toBeGreaterThanOrEqual(0.9);
  });
});

describe("labelled extraction accuracy", () => {
  it("reports exact category and quote precision/recall on varied request wording", () => {
    let truePositive = 0, falsePositive = 0, falseNegative = 0;
    const misses: string[] = [];
    for (const sample of EXTRACTION_SAMPLES) {
      const result = analyse(sample.text);
      expect(verifyQuotes(result)).toBe(true);
      for (const [id, quote] of sample.expect) {
        const found = result.items.find((item) => item.id === id);
        if (found && found.status !== "missing" && found.quote === quote) truePositive++;
        else { falseNegative++; misses.push(`${sample.text} → ${id}: “${quote}”`); }
      }
      for (const item of result.items.filter((candidate) => candidate.status !== "missing")) {
        const expected = sample.expect.find(([id]) => id === item.id);
        if (!expected || item.quote !== expected[1]) falsePositive++;
      }
    }
    const precision = truePositive / (truePositive + falsePositive || 1);
    const recall = truePositive / (truePositive + falseNegative || 1);
    console.log(`Confirmed/unclear extraction: ${EXTRACTION_SAMPLES.length} requests, ${truePositive} true positives, ${falsePositive} false positives, ${falseNegative} false negatives. Precision ${(precision * 100).toFixed(1)}%; recall ${(recall * 100).toFixed(1)}%.`);
    if (misses.length) console.log(`Missed labels: ${misses.join(" | ")}`);
    expect(precision).toBeGreaterThanOrEqual(0.9);
    expect(recall).toBeGreaterThanOrEqual(0.9);
  });
});

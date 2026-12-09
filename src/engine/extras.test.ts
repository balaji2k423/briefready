import { describe, it, expect } from "vitest";
import { analyse, EXAMPLES } from "./analyse";
import { verifyAi, clarityScore, contradictions } from "./extras";

describe("extras", () => {
  it("drops AI findings whose quote is not in the text", () => {
    const t = "Build a modern website quickly.";
    const r = verifyAi(t, [{ quote: "modern" }, { quote: "luxury feel" }]);
    expect(r.map((x) => x.quote)).toEqual(["modern"]);
    expect(t.slice(r[0].start, r[0].end)).toBe("modern");
  });
  it("scores the vague example below the bakery example", () => {
    expect(clarityScore(analyse(EXAMPLES[0].text).items)).toBeLessThan(clarityScore(analyse(EXAMPLES[1].text).items));
  });
  it("finds contradictions", () => {
    expect(contradictions("Cheap but premium site").length).toBe(1);
    expect(contradictions("Build a website").length).toBe(0);
  });
});
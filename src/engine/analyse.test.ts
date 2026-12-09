import { describe, it, expect } from "vitest";
import { analyse, verifyQuotes, EXAMPLES } from "./analyse";

describe("engine", () => {
  it("never confirms without an exact quote", () => {
    for (const ex of EXAMPLES) expect(verifyQuotes(analyse(ex.text))).toBe(true);
  });
  it("is repeatable", () => {
    const a = analyse(EXAMPLES[1].text), b = analyse(EXAMPLES[1].text);
    expect(a).toEqual(b);
  });
  it("flags vague words", () => {
    const a = analyse("Build a modern website quickly.");
    expect(a.items.find((i) => i.id === "design")?.status).toBe("unclear");
    expect(a.items.find((i) => i.id === "deadline")?.status).toBe("unclear");
  });
});
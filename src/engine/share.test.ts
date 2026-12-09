import { describe, it, expect } from "vitest";
import { encodeQuestions, decodeQuestions, formatAnswers } from "./share";

describe("client answer link", () => {
  it("round-trips questions, including Tamil text", () => {
    const q = ["How many pages?", "எப்போது தேவை?"];
    expect(decodeQuestions("#reply=" + encodeQuestions(q, "me@example.com"))).toEqual({ q, r: "me@example.com" });
  });
  it("rejects garbage and bad emails", () => {
    expect(decodeQuestions("#reply=%%%")).toBeNull();
    expect(decodeQuestions("#other")).toBeNull();
    expect(decodeQuestions("#reply=" + encodeQuestions(["x?"], "not-an-email"))?.r).toBeUndefined();
  });
  it("formats only answered questions", () => {
    expect(formatAnswers(["a?", "b?"], ["", "20 January"])).toBe("Q2: 20 January");
  });
});
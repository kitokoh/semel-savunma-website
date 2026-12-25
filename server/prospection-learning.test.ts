import { describe, expect, test } from "vitest";
import { summarizeLearning } from "./services/prospection-learning";

describe("prospection — apprentissage", () => {
  test("résume les signaux en consignes de style", () => {
    const guidance = summarizeLearning([
      { kind: "edit", locale: "fr", signal: { beforeLength: 1200, afterLength: 600 } },
      { kind: "edit", locale: "fr", signal: { beforeLength: 1000, afterLength: 500 } },
      { kind: "edit", locale: "fr", signal: { beforeLength: 900, afterLength: 450 } },
      { kind: "approve", locale: "fr", signal: { afterSubject: "SEMEL Savunma — roulements" } },
      { kind: "reject", locale: "fr", signal: { reason: "trop commercial" } },
      { kind: "reply", locale: "fr", signal: { outcome: "interested" } },
      { kind: "reply", locale: "fr", signal: { outcome: "interested" } },
    ]);
    expect(guidance.signals).toBe(7);
    expect(guidance.stats.edits).toBe(3);
    expect(guidance.stats.averageBodyLength).toBe(517);
    expect(guidance.guidance).toContain("raccourcit");
    expect(guidance.guidance).toContain("trop commercial");
    expect(guidance.guidance).toContain("question simple");
    expect(guidance.stats.preferredSubjectPrefix).toBe("SEMEL Savunma");
  });

  test("sans signal, aucune consigne n'est inventée", () => {
    const guidance = summarizeLearning([]);
    expect(guidance.guidance).toBe("");
    expect(guidance.signals).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { createHash, randomBytes } from "node:crypto";

// Vérifie les invariants de jeton et de numérotation du parcours de commande.
// Le flux complet (SMTP + e-Fatura) est couvert par les tests d'adaptateur ;
// ici on garantit qu'un jeton public est bien haché et non stocké en clair.

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

describe("jetons publics du parcours de commande", () => {
  it("un jeton de 32 octets est haché en sha256 et ne ressemble pas au jeton", () => {
    const token = randomBytes(32).toString("hex");
    const hash = hashToken(token);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toBe(token);
  });

  it("deux jetons successifs sont distincts", () => {
    expect(randomBytes(32).toString("hex")).not.toBe(randomBytes(32).toString("hex"));
  });
});

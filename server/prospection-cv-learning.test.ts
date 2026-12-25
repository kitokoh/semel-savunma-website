import { describe, expect, test } from "vitest";
import { deflateRawSync } from "node:zlib";
import { buildCvProfile, cvPromptContext, extractCv, extractCvText, extractDocxText, extractPdfText } from "./services/prospection-cv";
import { summarizeLearning } from "./services/prospection-learning";
import { templateDraft } from "./services/prospection-draft";

/** Construit un DOCX minimal (ZIP store) contenant word/document.xml. */
function makeDocx(text: string): Buffer {
  const xml = '<?xml version="1.0"?><w:document><w:body><w:p><w:r><w:t>' + text + "</w:t></w:r></w:p></w:body></w:document>";
  const name = Buffer.from("word/document.xml");
  const data = Buffer.from(xml, "utf8");
  const compressed = deflateRawSync(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
  central.writeUInt16LE(8, 10); central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28); central.writeUInt32LE(0, 42);
  const centralOffset = local.length + name.length + compressed.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(central.length + name.length, 12); eocd.writeUInt32LE(centralOffset, 16);
  return Buffer.concat([local, name, compressed, central, name, eocd]);
}

/** Construit un PDF minimal avec un flux non compressé. */
function makePdf(text: string): Buffer {
  const content = "BT /F1 12 Tf (" + text + ") Tj ET";
  return Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nstream\n" + content + "\nendstream\nendobj\n%%EOF", "latin1");
}

describe("prospection — CV", () => {
  test("extrait le texte d'un DOCX et d'un PDF", () => {
    expect(extractDocxText(makeDocx("Ingénieur mécanique, 8 ans d'expérience"))).toContain("Ingénieur mécanique");
    expect(extractPdfText(makePdf("Senior Python developer"))).toContain("Senior Python developer");
  });

  test("déduit un profil structuré (compétences, langues, expérience)", () => {
    const text = [
      "Jean Dupont",
      "Ingénieur mécanique senior",
      "Paris, France",
      "jean.dupont@example.com",
      "8 ans d'expérience en maintenance industrielle",
      "Compétences : autocad, solidworks, lean, six sigma, python",
      "Langues : français, anglais, turc",
    ].join("\n");
    const profile = buildCvProfile(text);
    expect(profile.name).toBe("Jean Dupont");
    expect(profile.title).toContain("Ingénieur");
    expect(profile.experienceYears).toBe(8);
    expect(profile.skills).toEqual(expect.arrayContaining(["autocad", "solidworks", "python"]));
    expect(profile.languages).toEqual(expect.arrayContaining(["français", "anglais", "turc"]));
    expect(profile.email).toBe("jean.dupont@example.com");
  });

  test("refuse un format inconnu et un CV vide", () => {
    expect(() => extractCvText("cv.exe", Buffer.from("x"))).toThrow("CV_INVALID_FORMAT");
    expect(() => extractCv("cv.txt", Buffer.from("trop court"))).toThrow("CV_EMPTY");
  });

  test("le contexte de prompt ne contient ni e-mail ni téléphone", () => {
    const profile = buildCvProfile("Jean Dupont\nIngénieur\njean@example.com\n+33 6 12 34 56 78\npython, docker");
    const context = cvPromptContext(profile, null);
    expect(context).toContain("python");
    expect(context).not.toContain("jean@example.com");
    expect(context).not.toContain("+33");
  });

  test("le gabarit de candidature mentionne le CV et reste dans la langue demandée", () => {
    const draft = templateDraft({ ownerName: "Alice", locale: "fr", mode: "recruitment", cvContext: "Ingénieur, 8 ans" });
    expect(draft.subject).toContain("Candidature");
    expect(draft.body).toContain("CV");
    expect(draft.body).toContain("Alice");
    expect(templateDraft({ locale: "en", mode: "recruitment" }).subject).toContain("Application");
  });
});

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

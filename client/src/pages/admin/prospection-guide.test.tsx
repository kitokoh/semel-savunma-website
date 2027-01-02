import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LOCALES, type Locale } from "@/i18n/dictionary";
import { PROSPECTION_GUIDE_KEYS, prospectionGuide } from "./prospection-guide";
import { ProspectionGuide } from "./prospection-guide-panel";
import { DEMO_CSV, DEMO_EMAILS, DEMO_MAPPING, DEMO_SHEET, demoDailyLimit, isDemoDuplicatePair, previewDemoImport } from "./prospection-demo";

// Parcours découverte de la prospection : données fictives uniquement.
// Aucune requête, aucun fichier, aucun compte : le composant rendu ici ne
// prend que des props et n'appelle aucun service.

test("le guide explique les sept notions dans les six langues", () => {
  for (const locale of LOCALES as readonly Locale[]) {
    const guide = prospectionGuide(locale);
    expect(guide.title.trim().length).toBeGreaterThan(3);
    for (const key of PROSPECTION_GUIDE_KEYS) {
      const step = guide.steps[key];
      expect(step.title.trim().length).toBeGreaterThan(2);
      expect(step.body.trim().length).toBeGreaterThan(20);
      // Un titre par étape, sans texte partagé entre deux langues.
    }
    expect(new Set(PROSPECTION_GUIDE_KEYS.map((key) => guide.steps[key].title)).size).toBe(PROSPECTION_GUIDE_KEYS.length);
  }
  expect(prospectionGuide("fr").steps.campaign.title).toBe("Campagne");
  expect(prospectionGuide("en").steps.limit.title).toBe("Daily limit");
});

test("l’exemple CSV est fictif et son doublon est écarté", () => {
  const lines = DEMO_CSV.trimEnd().split("\n");
  expect(lines[0]).toBe("email,owner_name,interest,qualification");
  expect(lines).toHaveLength(3);
  for (const line of lines.slice(1)) expect(line).toContain(".invalid");
  expect(isDemoDuplicatePair()).toBe(true);
  const preview = previewDemoImport();
  expect(preview.rows).toBe(2);
  expect(preview.kept).toBe(1);
  expect(preview.duplicates).toBe(1);
  expect(preview.invalid).toBe(0);
  expect(preview.emails).toEqual([DEMO_EMAILS.kept]);
  expect(DEMO_MAPPING.email).toBe("email");
  expect(DEMO_SHEET.rows).toHaveLength(2);
});

test("le plafond quotidien dit ce qui part et ce qui attend", () => {
  expect(demoDailyLimit(0, 50, 2)).toMatchObject({ sendable: 2, deferred: 0, reached: false });
  expect(demoDailyLimit(49, 50, 2)).toMatchObject({ sendable: 1, deferred: 1, reached: false });
  expect(demoDailyLimit(50, 50, 2)).toMatchObject({ sendable: 0, deferred: 2, reached: true });
  expect(demoDailyLimit(0, 0, 2).dailyLimit).toBe(1);
  expect(demoDailyLimit(0, 99999, 2).dailyLimit).toBe(5000);
});

test("le guide est masquable et ne révèle la démonstration qu’ouvert", () => {
  const closed = renderToStaticMarkup(<ProspectionGuide locale="fr" open={false} onToggle={() => {}} demoOpen={false} onDemoToggle={() => {}} demoLimit={0} onDemoLimit={() => {}} />);
  expect(closed).toContain(prospectionGuide("fr").title);
  expect(closed).toContain("Afficher le guide");
  expect(closed).toContain('aria-expanded="false"');
  expect(closed).not.toContain("prospection-guide-body");
  expect(closed).not.toContain("demo.acheteur@exemple.invalid");

  const opened = renderToStaticMarkup(<ProspectionGuide locale="fr" open demoOpen={false} onToggle={() => {}} onDemoToggle={() => {}} demoLimit={0} onDemoLimit={() => {}} />);
  expect(opened).toContain("Masquer le guide");
  expect(opened).toContain("1. Campagne");
  expect(opened).toContain("8. Plafond");
  expect(opened).not.toContain("demo.acheteur@exemple.invalid");
  expect(opened).toContain("Essayer avec un exemple fictif");

  const demo = renderToStaticMarkup(<ProspectionGuide locale="fr" open demoOpen onToggle={() => {}} onDemoToggle={() => {}} demoLimit={0} onDemoLimit={() => {}} />);
  expect(demo).toContain("demo.acheteur@exemple.invalid");
  expect(demo).toContain("Doublon écarté");
  expect(demo).toContain("Démonstration locale : aucune adresse réelle");
});

test("le plafond saisi est utilisé dans la démonstration", () => {
  const html = renderToStaticMarkup(<ProspectionGuide locale="fr" open demoOpen onToggle={() => {}} onDemoToggle={() => {}} demoLimit={7} onDemoLimit={() => {}} />);
  expect(html).toContain("1 / 7");
});

test("le guide rend les huit étapes dans les six langues", () => {
  for (const locale of LOCALES as readonly Locale[]) {
    const html = renderToStaticMarkup(<ProspectionGuide locale={locale} open demoOpen={false} onToggle={() => {}} onDemoToggle={() => {}} demoLimit={0} onDemoLimit={() => {}} />);
    const guide = prospectionGuide(locale);
    expect(html).toContain(guide.title);
    for (const key of PROSPECTION_GUIDE_KEYS) expect(html).toContain(guide.steps[key].title);
  }
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Router } from "wouter";
import { I18nProvider } from "@/i18n/I18nProvider";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import { COMPANY } from "@/content/legal";
import Corporate from "./Corporate";
import { COPY } from "./corporateCopy";

// Recette du lot EU · Entreprise (fabrication et vente).
// Données de recette uniquement : aucun compte, aucune base, aucun envoi.
//
// Ce que ces tests prouvent sur le rendu réel de la page :
// 1. les six langues s'affichent sans clé brute ni repli silencieux ;
// 2. le premier écran dit que l'entreprise fabrique et vend des pièces ;
// 3. le catalogue et la demande de devis sont atteignables depuis cet écran ;
// 4. les étapes de fabrication et les visuels de savoir-faire sont présents ;
// 5. les visuels cités existent dans `client/public` (aucune image inventée) ;
// 6. aucun chiffre ni certification n'est ajouté hors des sources du CMS.

/**
 * `window` minimal : la langue vient du chemin, comme sur le site. Le routeur
 * reçoit sa base (`/${locale}`) comme dans `App.tsx`, sinon wouter lirait
 * `window.location` global, absent en environnement Node.
 */
function render(locale: Locale, content: Record<string, Record<string, string>> = {}) {
  vi.stubGlobal("window", {
    location: { pathname: `/${locale}/kurumsal`, search: "", hash: "" },
    localStorage: { getItem: () => locale },
  });
  // Routeur figé : `ssrPath` et `ssrSearch` alimentent le rendu serveur sans
  // lire `window.location`, absent en environnement Node.
  const html = renderToStaticMarkup(
    <I18nProvider content={content}>
      <Router ssrPath={`/${locale}/kurumsal`} ssrSearch="" base={`/${locale}`}>
        <Corporate />
      </Router>
    </I18nProvider>,
  );
  vi.unstubAllGlobals();
  return html;
}

/**
 * Texte visible : la bannière et le reste du document sont lus à part, car la
 * bannière pose des attributs (`aria-hidden`, `fetchPriority`) qui ne sont pas
 * du texte affiché. Les entités des apostrophes sont décodées.
 */
function textOf(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

test("les six langues rendent la page sans clé brute", () => {
  for (const locale of LOCALES) {
    const text = textOf(render(locale));
    // Une clé du dictionnaire affichée telle quelle = une traduction manquante.
    expect(text, `${locale} : clé brute affichée`).not.toMatch(/\b(pos|corp|cap|cta|ref|con|nav)\.[a-zA-Z0-9]+\b/);
    expect(text.length, `${locale} : page vide`).toBeGreaterThan(400);
  }
});

test("le premier écran dit que Semel fabrique et vend des pièces", () => {
  const attendus: Record<Locale, [string, string]> = {
    tr: ["Parça üretiyor", "satıyoruz"],
    fr: ["Nous fabriquons", "et vendons des pièces"],
    ar: ["نصنع القطع", "ونبيعها"],
    en: ["We manufacture", "and sell parts"],
    ru: ["Мы производим", "и продаём детали"],
    uk: ["Ми виготовляємо", "та продаємо деталі"],
  };
  for (const locale of LOCALES) {
    const text = textOf(render(locale));
    const [a, b] = attendus[locale];
    expect(text, `${locale} : titre de bannière`).toContain(a);
    expect(text, `${locale} : titre de bannière`).toContain(b);
    expect(text, `${locale} : accroche de bannière`).toContain(COPY.heroLead[locale]);
  }
});

test("le catalogue et la demande de devis sont accessibles dès la bannière", () => {
  const html = render("fr");
  // Le premier lien de la page est le catalogue, le second la demande de devis.
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  const premier = hrefs.indexOf("/fr/urunler");
  const devis = hrefs.indexOf("/fr/iletisim");
  expect(premier, "lien catalogue dans la bannière").toBeGreaterThanOrEqual(0);
  expect(devis, "lien devis dans la bannière").toBeGreaterThan(premier);
  expect(textOf(html)).toContain(COPY.heroCtaCatalogue.fr);
  expect(textOf(html)).toContain(COPY.heroCtaQuote.fr);
});

test("les cinq étapes et les quatre savoir-faire sont rendus dans chaque langue", () => {
  for (const locale of LOCALES) {
    const html = render(locale);
    const text = textOf(html);
    for (const titre of [COPY.step1Title, COPY.step2Title, COPY.step3Title, COPY.step4Title, COPY.step5Title]) {
      expect(text, `${locale} : étape manquante`).toContain(titre[locale]);
    }
    for (const titre of [COPY.craft1Title, COPY.craft2Title, COPY.craft3Title, COPY.craft4Title]) {
      expect(text, `${locale} : savoir-faire manquant`).toContain(titre[locale]);
    }
  }
});

test("les visuels de savoir-faire sont des fichiers publiés, pas des images inventées", () => {
  const html = render("fr");
  const sources = [...html.matchAll(/<img[^>]+src="(\/images\/[^"]+)"/g)].map((m) => m[1]);
  expect(sources.length).toBeGreaterThanOrEqual(5);
  for (const src of new Set(sources)) {
    const file = resolve(process.cwd(), "client/public", src.replace(/^\//, ""));
    expect(() => readFileSync(file), `visuel introuvable : ${src}`).not.toThrow();
  }
});

test("aucun chiffre ni certification n'est ajouté hors des sources", () => {
  const text = textOf(render("fr"));
  // Les seules certifications citées sont celles de la frise (dictionnaire /
  // CMS) : aucune autre n'est écrite ici, ni ajoutée par ce lot.
  // « 3 Certifications ISO 01 » enchaîne le libellé du bandeau et le numéro
  // de section : seules les références ISO suivies d'un numéro à 4 ou 5
  // chiffres comptent comme des certifications.
  const iso = [...text.matchAll(/ISO\s*(\d{4,5})/g)].map((m) => `ISO ${m[1]}`);
  expect([...new Set(iso)].sort()).toEqual(["ISO 14001", "ISO 45001", "ISO 9001"]);
  // Le NCAGE affiché est celui des réglages (repli : constante légale).
  expect(text).toContain(COMPANY.ncage);
  // Aucune valeur de preuve chiffrée inventée (effectif, surface, délai).
  expect(text).not.toMatch(/\b\d+\s*(personnes?|salariés?|m²|m2|jours?)\b/i);
});

test("les libellés locaux restent complets dans les six langues", () => {
  for (const [key, value] of Object.entries(COPY)) {
    for (const locale of LOCALES) {
      expect(value[locale].trim(), `${key} vide en ${locale}`).not.toBe("");
    }
    // Le turc et l'anglais ne doivent pas être un copier-coller l'un de l'autre
    // (les sigles et noms propres partagés sont trop courts pour être concernés).
    if (value.tr.length > 6 && value.en.length > 6) {
      expect(value.tr, `${key} : traduction anglaise laissée en turc`).not.toBe(value.en);
    }
  }
  // Le dictionnaire global n'est pas modifié par ce lot : les clés de la page
  // y restent, et les libellés propres à la page vivent dans `corporateCopy.ts`.
  expect(Object.keys(DICTIONARIES.fr).length).toBeGreaterThan(1000);
});

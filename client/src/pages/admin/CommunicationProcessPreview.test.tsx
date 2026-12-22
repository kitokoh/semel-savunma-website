import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { communicationLocales } from "@shared/admin-communication";
import { CommunicationProcessPreviewView, defaultProcessSelection, processPreview, selectionFromDraft } from "./CommunicationProcessPreview";

test("the real panel starts with no rendered message and clearly states local simulation", () => {
  const html = renderToStaticMarkup(<CommunicationProcessPreviewView locale="fr" selection={defaultProcessSelection} shown={false} change={vi.fn()} show={vi.fn()} />);
  expect(html).toContain("Aperçu d’un processus");
  expect(html).toContain("Événement fictif");
  expect(html).toContain("aucune règle active");
  expect(html).toContain("L’aperçu ne sauvegarde rien.");
  expect(html).toContain('type="button"');
  expect(html).not.toContain("Test interne fictif");
  expect(html).not.toMatch(/type="(email|submit)"|<form|<textarea|Ajouter un destinataire/);
});

test("a scenario previews only a neutral existing template, timing and channel", () => {
  const html = renderToStaticMarkup(<CommunicationProcessPreviewView locale="fr" shown change={vi.fn()} show={vi.fn()}
    selection={{ model: "serviceStatus", channel: "email", timing: "eventExample" }} />);
  expect(html).toContain("État du service à vérifier · Au moment de l’événement fictif · E-mail");
  expect(html).toContain("Point sur le service");
  expect(html).toContain("aucun envoi ni notification réelle");
  expect(html).toContain('aria-live="polite"');
});

test("rejects commerce scenarios, other transports, invented timings and additional customer or rule fields", () => {
  for (const invalid of [
    undefined, null, [], "send", { ...defaultProcessSelection, model: "quoteReceived" },
    { ...defaultProcessSelection, model: "orderCreated" },
    { ...defaultProcessSelection, channel: "sms" }, { ...defaultProcessSelection, timing: "onDelivery" },
    { ...defaultProcessSelection, recipient: "example@example.invalid" },
    { ...defaultProcessSelection, enabled: true }, { ...defaultProcessSelection, body: "custom message" },
  ]) expect(processPreview("fr", invalid)).toBeNull();
  expect(processPreview("und", defaultProcessSelection)).toBeNull();
});

test("all supported locales have the same neutral allowlist and preview-only action", () => {
  const captions = new Set();
  for (const locale of communicationLocales) {
    const html = renderToStaticMarkup(<CommunicationProcessPreviewView locale={locale} selection={defaultProcessSelection} shown={false} change={vi.fn()} show={vi.fn()} />);
    for (const model of ["accountAccess", "serviceStatus", "internalCheck"]) expect(html).toContain('value="' + model + '"');
    const sample = processPreview(locale, defaultProcessSelection);
    expect(sample?.summary).toHaveLength(3);
    expect(sample?.subject).toBeTruthy();
    captions.add(sample?.subject);
  }
  expect(captions.size).toBe(communicationLocales.length);
});

test("a reloaded draft previews the saved choices; reset uses the inactive defaults without leaking metadata", () => {
  const draft = { status: "draft", model: "accountAccess", channel: "email", timing: "eventExample" } as const;
  const restored = selectionFromDraft(draft);
  expect(restored).toEqual({ model: "accountAccess", channel: "email", timing: "eventExample" });
  const html = renderToStaticMarkup(<CommunicationProcessPreviewView locale="fr" selection={restored} shown change={vi.fn()} show={vi.fn()} />);
  expect(html).toContain("Contrôle d’accès demandé · Au moment de l’événement fictif · E-mail");
  expect(html).toContain("Vérification de l’accès");
  expect(selectionFromDraft(null)).toEqual(defaultProcessSelection);
});

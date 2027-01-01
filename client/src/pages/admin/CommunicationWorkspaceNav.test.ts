import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { CAMPAIGNS_ENTRY, communicationWorkspaceItems, isWorkspaceItemActive, legacyCommunicationHref, resolveWorkspaceTab } from "./CommunicationWorkspaceNav";

it("opens the intended section for legacy bookmarks and new links", () => {
  for (const tab of ["models", "procedures", "plans", "tests", "history", "push", "bulletin"]) {
    expect(resolveWorkspaceTab("?tab=" + tab)).toBe("workflow");
  }
  expect(resolveWorkspaceTab("?tab=channels&panel=newsletter")).toBe("channels");
  expect(resolveWorkspaceTab("?tab=contacts")).toBe("contacts");
  expect(resolveWorkspaceTab("?tab=unknown")).toBe("mailbox");
});

describe("communication workspace navigation", () => {
  it("keeps the six communication areas under one menu with tabbed routes", () => {
    const items = communicationWorkspaceItems("fr");

    expect(items.map(({ href }) => href)).toEqual([
      "/admin/communication",
      "/admin/communication?tab=contacts",
      "/admin/communication?tab=templates",
      "/admin/communication?tab=workflow",
      "/admin/communication?tab=channels",
      "/admin/communication?tab=supports",
    ]);
    expect(items.map(({ label }) => label)).toEqual([
      "Boîte mail",
      "Contacts",
      "Modèles",
      "Suivi communication",
      "Newsletter, virements et avis",
      "Supports de communication",
    ]);
  });

  it("highlights the active tab, including when wouter omits the query string", () => {
    const items = communicationWorkspaceItems("fr");
    const mailbox = items[0]!;
    const contacts = items[1]!;
    const templates = items[2]!;

    expect(isWorkspaceItemActive("mailbox", mailbox, "/admin/communication")).toBe(true);
    expect(isWorkspaceItemActive("mailbox", contacts, "/admin/communication")).toBe(false);
    expect(isWorkspaceItemActive("contacts", contacts, "/admin/communication?tab=contacts")).toBe(true);
    // wouter useLocation() returns only the path; the active tab disambiguates.
    expect(isWorkspaceItemActive("contacts", contacts, "/admin/communication")).toBe(true);
    expect(isWorkspaceItemActive("contacts", contacts, "/admin/communication?tab=other")).toBe(false);
    expect(isWorkspaceItemActive("contacts", mailbox, "/admin/communication?tab=contacts")).toBe(false);
    expect(isWorkspaceItemActive("templates", templates, "/admin/communication?tab=templates")).toBe(true);
  });

  it("redirects legacy communication routes to the unified workspace tab", () => {
    expect(legacyCommunicationHref("/admin/mailbox", "")).toBe("/admin/communication");
    expect(legacyCommunicationHref("/admin/mailbox", "?tab=contacts")).toBe("/admin/communication?tab=contacts");
    expect(legacyCommunicationHref("/admin/emails", "")).toBe("/admin/communication?tab=templates");
    expect(legacyCommunicationHref("/admin/messages", "?tab=newsletter")).toBe("/admin/communication?tab=channels&panel=newsletter");
    expect(legacyCommunicationHref("/admin/communication", "?tab=history")).toBe("/admin/communication?tab=workflow&panel=history");
  });

  it("reserves the Campagnes entry for the DT component without adding a seventh destination", () => {
    // L'entrée existe comme point de raccordement unique pour DT.
    expect(CAMPAIGNS_ENTRY).toEqual({
      id: "campaigns", href: "/admin/communication?tab=campaigns", reservedFor: "DT",
    });
    // Tant que DT ne l'a pas livrée, elle n'est ni rendue ni routée.
    for (const locale of LOCALES) {
      expect(communicationWorkspaceItems(locale)).toHaveLength(6);
      expect(communicationWorkspaceItems(locale).some(({ id }) => (id as string) === "campaigns")).toBe(false);
    }
    expect(resolveWorkspaceTab("?tab=campaigns")).toBe("mailbox");
  });

  it("provides labels for every supported locale", () => {
    for (const locale of LOCALES) {
      const items = communicationWorkspaceItems(locale);
      expect(items).toHaveLength(6);
      expect(items.every(({ label }) => label.length > 0)).toBe(true);
    }
  });
});

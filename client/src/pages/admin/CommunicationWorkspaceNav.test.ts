import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { communicationWorkspaceItems } from "./CommunicationWorkspaceNav";

describe("communication workspace navigation", () => {
  it("keeps mailbox, contacts, templates, tracking and channels reachable", () => {
    const items = communicationWorkspaceItems("fr");

    expect(items.map(({ href }) => href)).toEqual([
      "/admin/mailbox",
      "/admin/mailbox?tab=contacts",
      "/admin/emails",
      "/admin/communication",
      "/admin/messages",
      "/admin/demandes-entrantes",
    ]);
    expect(items.map(({ label }) => label)).toEqual([
      "Boîte mail", "Contacts", "Modèles", "Suivi communication", "Messages et newsletter", "Tâches internes",
    ]);
  });

  it("provides labels for every supported locale", () => {
    for (const locale of LOCALES) {
      const items = communicationWorkspaceItems(locale);
      expect(items).toHaveLength(6);
      expect(items.every(({ label }) => label.length > 0)).toBe(true);
    }
  });
});

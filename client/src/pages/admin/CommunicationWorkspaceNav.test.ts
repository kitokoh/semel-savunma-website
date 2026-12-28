import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { communicationWorkspaceItems, isWorkspaceItemActive } from "./CommunicationWorkspaceNav";

describe("communication workspace navigation", () => {
  it("keeps mailbox, contacts, templates, tracking and channels reachable", () => {
    const items = communicationWorkspaceItems("fr");

    expect(items.map(({ href }) => href)).toEqual([
      "/admin/mailbox",
      "/admin/mailbox?tab=contacts",
      "/admin/emails",
      "/admin/communication",
      "/admin/messages",
    ]);
    expect(items.map(({ label }) => label)).toEqual([
      "Boîte mail", "Contacts", "Modèles", "Suivi communication", "Newsletter, virements et avis",
    ]);
  });

  it("highlights the right active tab including query-parameter routes", () => {
    const items = communicationWorkspaceItems("fr");
    const mailbox = items[0]!;
    const contacts = items[1]!;
    const templates = items[2]!;

    expect(isWorkspaceItemActive("mailbox", mailbox, "/admin/mailbox")).toBe(true);
    expect(isWorkspaceItemActive("mailbox", contacts, "/admin/mailbox")).toBe(false);
    expect(isWorkspaceItemActive("contacts", contacts, "/admin/mailbox?tab=contacts")).toBe(true);
    expect(isWorkspaceItemActive("contacts", contacts, "/admin/mailbox")).toBe(true);
    expect(isWorkspaceItemActive("contacts", contacts, "/admin/mailbox?tab=other")).toBe(false);
    expect(isWorkspaceItemActive("contacts", mailbox, "/admin/mailbox?tab=contacts")).toBe(false);
    expect(isWorkspaceItemActive("templates", templates, "/admin/emails")).toBe(true);
  });

  it("provides labels for every supported locale", () => {
    for (const locale of LOCALES) {
      const items = communicationWorkspaceItems(locale);
      expect(items).toHaveLength(5);
      expect(items.every(({ label }) => label.length > 0)).toBe(true);
    }
  });
});

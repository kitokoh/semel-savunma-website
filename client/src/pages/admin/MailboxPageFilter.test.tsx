import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { filterMailboxPage, MailboxPageFilter } from "./MailboxPageFilter";
import { mailboxUi } from "./mailbox-compose";
import { mailboxNavigationCopy } from "./MailboxNavigation";

const page = [
  { id: "mock-1", subject: "Échéance maintenance", from: "service@example.test", to: ["fixture@example.test"] },
  { id: "mock-2", subject: "Réunion", from: "fixture@example.test", to: ["service@example.test"] },
  { id: "mock-3", subject: null, from: null, to: undefined },
  { id: "mock-4", subject: "İzin dosyası", from: "fixture@example.test", to: [] },
  { id: "mock-5", subject: "їжа", from: null, to: [] },
] as const;

test("finds trimmed case and accent-insensitive words across subject and address on the supplied page", ()=>{
  expect(filterMailboxPage(page, "  ECHEANCE\tService@example.test ", "fr")).toEqual([page[0]]);
  expect(filterMailboxPage(page, "REUNION service@example.test", "en")).toEqual([page[1]]);
  expect(filterMailboxPage(page, "ECHEANCE nonmatching", "fr")).toEqual([]);
  expect(filterMailboxPage(page, " ", "fr")).toBe(page);
});

test("uses Turkish case fold and preserves distinct Ukrainian letters", ()=>{
  expect(filterMailboxPage(page, "izin dosyasi", "tr")).toEqual([]);
  expect(filterMailboxPage(page, "izin dosyası", "tr")).toEqual([page[3]]);
  expect(filterMailboxPage(page, "іжа", "uk")).toEqual([]);
  expect(filterMailboxPage(page, "ЇЖА", "uk")).toEqual([page[4]]);
});

test("all six locales render accessible scoped hint, live count and non-submit clear control", ()=>{
  const change = vi.fn();
  for (const locale of LOCALES) {
    const html = renderToStaticMarkup(<MailboxPageFilter locale={locale} filter="example" onFilter={change} shown={2} total={5}/>);
    expect(html).toContain(mailboxUi[locale].filter);
    expect(html).toContain(mailboxNavigationCopy[locale].clear);
    expect(html).toContain('type="search"');
    expect(html).toMatch(/aria-describedby="([^"]+)".*id="\1"/);
    expect(html).toContain('role="status" aria-atomic="true"');
    expect(html).toContain('type="button"');
    for(const count of [2,5]) expect(html).toContain(new Intl.NumberFormat(locale).format(count));
    const empty = renderToStaticMarkup(<MailboxPageFilter locale={locale} filter="example" onFilter={change} shown={0} total={5}/>);
    expect(empty).toContain(mailboxUi[locale].noMatch);
  }
  const blank = renderToStaticMarkup(<MailboxPageFilter locale="fr" filter="" onFilter={change} shown={5} total={5}/>);
  expect(blank).not.toContain('type="button"');
  expect(change).not.toHaveBeenCalled();
});

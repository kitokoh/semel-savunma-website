import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { MailboxBackButton, MailboxIssue, mailboxNavigationCopy, mailboxPane } from "./MailboxNavigation";

test("explicit active pane does not open a parked draft or previously selected message", () => {
  expect(mailboxPane("list", true, true)).toBe("list");
  expect(mailboxPane("reader", true, true)).toBe("reader");
  expect(mailboxPane("composer", true, true)).toBe("composer");
  expect(mailboxPane("reader", false, true)).toBe("list");
  expect(mailboxPane("composer", true, false)).toBe("list");
});

test("back control is localized, keyboard-operable, mirrors RTL, and is not a submit action", () => {
  const back = vi.fn();
  for (const locale of LOCALES) {
    const html = renderToStaticMarkup(<MailboxBackButton locale={locale} onBack={back}/>);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(mailboxNavigationCopy[locale].back);
    expect(html).toContain("rtl:rotate-180");
    expect(html).toContain("lg:hidden");
  }
  expect(back).not.toHaveBeenCalled();
});

test("friendly scoped errors have an explicit retry and disable it until the current check ends", () => {
  const retry = vi.fn();
  const fr = mailboxNavigationCopy.fr;
  const inbox = renderToStaticMarkup(<MailboxIssue locale="fr" text={fr.list} retry={retry}/>);
  const reader = renderToStaticMarkup(<MailboxIssue locale="fr" text={fr.read} retry={retry} pending />);
  expect(inbox).toContain('role="alert"');
  expect(inbox).toContain(fr.list);
  expect(inbox).not.toContain(fr.read);
  expect(reader).toContain(fr.read);
  expect(reader).toContain('aria-busy="true"');
  expect(reader).toContain('disabled=""');
  expect(reader).toContain(fr.retry);
  expect(retry).not.toHaveBeenCalled();
});

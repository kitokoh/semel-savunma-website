import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { moveFocusToPublicContent, PUBLIC_CONTENT_ID, PublicContentFrame } from "./PublicContentFrame";

test("all six public locales have a visible-on-focus skip link before navigation and a single focusable target", () => {
  for (const locale of LOCALES) {
    const html = renderToStaticMarkup(
      <PublicContentFrame locale={locale} header={<header>Navigation</header>} footer={<footer>Footer</footer>}>
        <main>Institutional content</main>
      </PublicContentFrame>,
    );
    const link = html.match(/<a[^>]*href="#public-page-content"[^>]*>([^<]+)<\/a>/);
    expect(link?.[1]).toBeTruthy();
    expect(html.indexOf(`href="#${PUBLIC_CONTENT_ID}"`)).toBeLessThan(html.indexOf("<header>"));
    expect(html).toContain(`id="${PUBLIC_CONTENT_ID}" tabindex="-1"`);
    expect(html).toContain("focus:not-sr-only");
    expect(html.match(/<main>/g)).toHaveLength(1);
    if (locale === "fr") expect(link?.[1]).toBe("Aller au contenu principal");
  }
});

test("normal activation moves keyboard focus and scrolls without navigation", () => {
  const event = { button: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, preventDefault: vi.fn() };
  const focus = vi.fn();
  const scrollIntoView = vi.fn();
  const target = { focus, scrollIntoView } as unknown as HTMLElement;
  moveFocusToPublicContent(event, target);
  expect(event.preventDefault).toHaveBeenCalledOnce();
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
});

test("modified clicks and any missing target preserve link behavior", () => {
  const event = { button: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, preventDefault: vi.fn() };
  const focus = vi.fn();
  const target = { focus, scrollIntoView: vi.fn() } as unknown as HTMLElement;
  moveFocusToPublicContent({ ...event, ctrlKey: true }, target);
  moveFocusToPublicContent({ ...event, button: 1 }, target);
  moveFocusToPublicContent(event, null);
  expect(event.preventDefault).not.toHaveBeenCalled();
  expect(focus).not.toHaveBeenCalled();
});

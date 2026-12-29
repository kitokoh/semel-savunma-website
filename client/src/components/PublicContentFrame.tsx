import { useRef, type MouseEvent, type ReactNode } from "react";
import type { Locale } from "@/i18n/dictionary";

export const PUBLIC_CONTENT_ID = "public-page-content";

const skipLabels = {
  tr: "Ana içeriğe geç",
  fr: "Aller au contenu principal",
  en: "Skip to main content",
  ar: "انتقل إلى المحتوى الرئيسي",
  ru: "Перейти к основному содержанию",
  uk: "Перейти до основного вмісту",
} satisfies Record<Locale, string>;

type SkipEvent = Pick<MouseEvent<HTMLAnchorElement>, "button" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "preventDefault">;

export function moveFocusToPublicContent(event: SkipEvent, target: HTMLElement | null) {
  if (!target || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}

export function PublicContentFrame({ locale, header, footer, children }: {
  locale: Locale;
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href={`#${PUBLIC_CONTENT_ID}`}
        onClick={event => moveFocusToPublicContent(event, content.current)}
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:max-w-[calc(100vw-1.5rem)] focus:rounded-lg focus:bg-slate-950 focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white focus:outline focus:outline-2 focus:outline-offset-2"
      >
        {skipLabels[locale]}
      </a>
      {header}
      <div id={PUBLIC_CONTENT_ID} ref={content} tabIndex={-1} className="flex-1 scroll-mt-24">{children}</div>
      {footer}
    </div>
  );
}

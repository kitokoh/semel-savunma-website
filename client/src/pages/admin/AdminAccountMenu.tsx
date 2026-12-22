import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, Cookie, ExternalLink, KeyRound, Languages, LogOut } from "lucide-react";
import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";

const accountLabels = {
  tr: "Hesap seçenekleri",
  fr: "Options du compte",
  en: "Account options",
  ar: "خيارات الحساب",
  ru: "Параметры аккаунта",
  uk: "Параметри облікового запису",
};

type Profile = { name?: string | null; email?: string | null; role?: string | null };

export function dismissAccountOnEscape(
  event: Pick<KeyboardEvent, "key" | "preventDefault" | "stopPropagation">,
  open: boolean,
  dismiss: () => void,
) {
  if (!open || event.key !== "Escape") return;
  event.preventDefault();
  event.stopPropagation();
  dismiss();
}

export default function AdminAccountMenu({ user, onLogout, onCookies, onLeave, onSecurity }: {
  user: Profile; onLogout: () => Promise<void>; onCookies: (trigger: HTMLButtonElement) => void;
  onLeave?: () => void;
  onSecurity?: (trigger: HTMLButtonElement) => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const firstAction = useRef<HTMLButtonElement>(null);
  const securityAction = useRef<HTMLButtonElement>(null);
  const groupId = useId();
  const name = user.name || user.email || accountLabels[locale];

  useEffect(() => {
    if (!open) return;
    (securityAction.current ?? firstAction.current)?.focus();
    function onOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, [open]);

  const action = "flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-sm font-medium leading-snug text-white/90 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-soft";

  return <div className="relative" ref={root}
    onKeyDown={event => dismissAccountOnEscape(event, open, () => {
      setOpen(false);
      trigger.current?.focus();
    })}
    onBlur={event => {
      const target = event.relatedTarget;
      if (target instanceof Node && !event.currentTarget.contains(target)) setOpen(false);
    }}>
    <button ref={trigger} type="button" aria-expanded={open} aria-controls={groupId}
      aria-label={`${accountLabels[locale]} : ${name}`}
      onClick={() => setOpen(value => !value)}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-white/[0.08] px-3 py-2 text-start text-paper transition hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/30 text-xs font-bold text-white" aria-hidden="true">
        {name.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-white" dir="auto" title={name}>{name}</span>
        {user.role && <span className="mt-0.5 block truncate font-mono text-[0.625rem] uppercase tracking-wider text-white/55">{user.role}</span>}
      </span>
      <ChevronDown className={`h-4 w-4 shrink-0 text-white/65 motion-safe:transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
    </button>
    <div id={groupId} role="group" aria-label={accountLabels[locale]} hidden={!open}
      className="absolute inset-x-0 bottom-full z-10 mb-2 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain scroll-py-2 rounded-xl border border-white/15 bg-[#172747] p-2 shadow-xl shadow-slate-950/40">
      {user.role === "admin" && onSecurity && <button ref={securityAction} type="button" className={action}
        onClick={() => {
          setOpen(false);
          if (trigger.current) onSecurity(trigger.current);
        }}>
        <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{t("profile.change")}</span>
      </button>}
      <button ref={firstAction} type="button" className={action} onClick={() => {
        setOpen(false);
        if (trigger.current) onCookies(trigger.current);
      }}>
        <Cookie className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{t("footer.cookies")}</span>
      </button>
      <label className="my-1 block rounded-lg px-2.5 py-1.5 text-sm text-white/90">
        <span className="mb-1 flex items-center gap-2 font-medium">
          <Languages className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{t("lang.label")}</span>
        </span>
        <select value={locale} onChange={event => {
          const next = event.currentTarget.value as Locale;
          if (LOCALES.includes(next) && next !== locale) {
            setOpen(false);
            onLeave?.();
            trigger.current?.focus();
            setLocale(next);
          }
        }} className="min-h-10 w-full rounded-lg border border-white/20 bg-[#101b33] px-2 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
          {LOCALES.map(value => <option value={value} key={value}>{LOCALE_META[value].label}</option>)}
        </select>
      </label>
      <Link href="/" onClick={onLeave} className={`${action} sm:hidden`}>
        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{t("adm.backToSite")}</span>
      </Link>
      <button type="button" className={`${action} border-t border-white/10`} onClick={() => {
        setOpen(false);
        trigger.current?.focus();
        void onLogout();
      }}>
        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{t("nav.logout")}</span>
      </button>
    </div>
  </div>;
}

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { updateAudienceMeasurement } from "./audienceMeasurement";
import { useI18n } from "@/i18n/I18nProvider";

const COOKIE = "semel_cookie_consent";
// Bump this when optional tracking purposes or providers change so old choices
// are asked again under the updated notice.
export const CONSENT_VERSION = 3;
const MAX_AGE = 60 * 60 * 24 * 180;

const COOKIE_PREFERENCES_EVENT = "semel:cookie-preferences";
const ProfileCookieAccess = createContext<(() => () => void) | undefined>(undefined);

/** The global notice remains mounted when the admin shell supplies its own button. */
export function CookiePreferencesProvider({ children }: { children: ReactNode }) {
  const [profileLinks, setProfileLinks] = useState(0);
  const register = useCallback(() => {
    setProfileLinks(count => count + 1);
    return () => setProfileLinks(count => Math.max(0, count - 1));
  }, []);
  return <ProfileCookieAccess.Provider value={register}>
    {children}
    <CookieConsent showFloatingShortcut={profileLinks === 0} />
  </ProfileCookieAccess.Provider>;
}

export function useProfileCookiePreferences(enabled: boolean) {
  const register = useContext(ProfileCookieAccess);
  useEffect(() => enabled ? register?.() : undefined, [enabled, register]);
}

export function openCookiePreferences(returnTo: HTMLElement) {
  window.dispatchEvent(new CustomEvent<HTMLElement>(COOKIE_PREFERENCES_EVENT, { detail: returnTo }));
}

export function cookieConsentPresentation(visible: boolean, hasChoice: boolean, showFloatingShortcut: boolean) {
  if (visible) return "notice";
  return hasChoice && showFloatingShortcut ? "shortcut" : "hidden";
}

export type Consent = { version: number; analytics: boolean; marketing: boolean; savedAt: number };
type Copy = {
  title: string; body: string; necessary: string; necessaryText: string;
  analytics: string; analyticsText: string; marketing: string; marketingText: string;
  accept: string; reject: string; customize: string; save: string; reopen: string; privacy: string;
};

const COPY: Record<string, Copy> = {
  tr: { title:"Çerez tercihleri", body:"Sitenin çalışması için gerekli çerezleri kullanıyoruz. İsteğe bağlı çerezler yalnızca izninizle etkinleştirilir. Tercihinizi daha sonra değiştirebilirsiniz.", necessary:"Zorunlu", necessaryText:"Güvenlik, oturum ve temel site işlevleri. Her zaman etkin.", analytics:"Analitik", analyticsText:"İsteğe bağlı ziyaret ölçümü. Şu anda hiçbir ölçüm aracı etkin değildir.", marketing:"Pazarlama", marketingText:"Kampanya ve reklam ölçümü. Şu anda pazarlama izleyicisi etkin değildir.", accept:"Tümünü kabul et", reject:"İsteğe bağlıları reddet", customize:"Tercihleri yönet", save:"Seçimimi kaydet", reopen:"Çerez tercihleri", privacy:"Gizlilik ve güvenlik" },
  fr: { title:"Préférences cookies", body:"Nous utilisons les cookies nécessaires au fonctionnement du site. Les cookies facultatifs ne sont activés qu’avec votre accord. Vous pourrez modifier votre choix à tout moment.", necessary:"Nécessaires", necessaryText:"Sécurité, session et fonctions essentielles du site. Toujours actifs.", analytics:"Mesure d’audience", analyticsText:"Mesure facultative des visites. Aucun outil de mesure externe n’est actuellement actif.", marketing:"Marketing", marketingText:"Mesure des campagnes et publicités. Aucun outil marketing n’est actuellement actif.", accept:"Tout accepter", reject:"Tout refuser sauf nécessaire", customize:"Personnaliser", save:"Enregistrer mon choix", reopen:"Préférences cookies", privacy:"Confidentialité et sécurité" },
  en: { title:"Cookie preferences", body:"We use cookies required for the site to work. Optional cookies are enabled only with your permission. You can change your choice at any time.", necessary:"Necessary", necessaryText:"Security, session and core site functions. Always active.", analytics:"Analytics", analyticsText:"Optional visit measurement. No external measurement tool is currently active.", marketing:"Marketing", marketingText:"Campaign and advertising measurement. No marketing tracker is currently active.", accept:"Accept all", reject:"Reject optional", customize:"Manage preferences", save:"Save my choice", reopen:"Cookie preferences", privacy:"Privacy and security" },
  ar: { title:"تفضيلات ملفات تعريف الارتباط", body:"نستخدم ملفات تعريف الارتباط اللازمة لعمل الموقع. لا تُفعّل الملفات الاختيارية إلا بموافقتكم، ويمكنكم تغيير اختياركم في أي وقت.", necessary:"ضرورية", necessaryText:"الأمان والجلسة والوظائف الأساسية للموقع. فعّالة دائمًا.", analytics:"التحليلات", analyticsText:"قياس الزيارات الاختياري. لا توجد أداة قياس خارجية مفعّلة حاليًا.", marketing:"التسويق", marketingText:"قياس الحملات والإعلانات. لا توجد أداة تسويق مفعّلة حاليًا.", accept:"قبول الكل", reject:"رفض الاختيارية", customize:"إدارة التفضيلات", save:"حفظ اختياري", reopen:"تفضيلات ملفات تعريف الارتباط", privacy:"الخصوصية والأمان" },
  ru: { title:"Настройки файлов cookie", body:"Мы используем cookie, необходимые для работы сайта. Необязательные cookie включаются только с вашего согласия. Вы можете изменить выбор в любое время.", necessary:"Обязательные", necessaryText:"Безопасность, сеанс и основные функции сайта. Всегда включены.", analytics:"Аналитика", analyticsText:"Необязательное измерение посещений. Внешние средства измерения сейчас не активны.", marketing:"Маркетинг", marketingText:"Измерение рекламных кампаний. Сейчас маркетинговые средства не активны.", accept:"Принять все", reject:"Отклонить необязательные", customize:"Настроить", save:"Сохранить выбор", reopen:"Настройки cookie", privacy:"Конфиденциальность и безопасность" },
  uk: { title:"Налаштування файлів cookie", body:"Ми використовуємо файли cookie, потрібні для роботи сайту. Необов’язкові файли вмикаються лише за вашою згодою. Ви можете змінити вибір у будь-який час.", necessary:"Обов’язкові", necessaryText:"Безпека, сеанс і основні функції сайту. Завжди активні.", analytics:"Аналітика", analyticsText:"Необов’язкове вимірювання відвідувань. Зовнішні засоби вимірювання зараз не активні.", marketing:"Маркетинг", marketingText:"Вимірювання рекламних кампаній. Зараз маркетингові засоби не активні.", accept:"Прийняти всі", reject:"Відхилити необов’язкові", customize:"Налаштувати", save:"Зберегти вибір", reopen:"Налаштування файлів cookie", privacy:"Конфіденційність і безпека" },
};

export function parseConsent(cookie: string, now = Date.now()): Consent | null {
  const raw = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!raw) return null;
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as Consent;
    if (value.version !== CONSENT_VERSION || typeof value.analytics !== "boolean" || typeof value.marketing !== "boolean" || !Number.isFinite(value.savedAt)) return null;
    if (value.savedAt > now || now - value.savedAt >= MAX_AGE * 1000) return null;
    return value;
  } catch { return null; }
}

function readConsent(): Consent | null {
  return typeof document === "undefined" ? null : parseConsent(document.cookie);
}

export default function CookieConsent({ showFloatingShortcut = true }: { showFloatingShortcut?: boolean } = {}) {
  const { locale, dir } = useI18n();
  const copy = COPY[locale] ?? COPY.en;
  const titleId = useId();
  const descriptionId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const reopenButton = useRef<HTMLButtonElement>(null);
  const focusHeading = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const restoreFocus = useRef(false);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [path] = useLocation();

  useEffect(() => {
    let expiry: number | undefined;
    function refresh() {
      window.clearTimeout(expiry);
      const saved = readConsent();
      updateAudienceMeasurement(saved?.analytics === true, window.location);
      if (saved && (!consent || saved.savedAt !== consent.savedAt || saved.analytics !== consent.analytics || saved.marketing !== consent.marketing)) {
        setConsent(saved); setAnalytics(saved.analytics); setMarketing(saved.marketing);
      }
      if (!saved && consent) {
        setConsent(null); setAnalytics(false); setMarketing(false); setVisible(true);
      }
      if (saved) {
        const remaining = saved.savedAt + MAX_AGE * 1000 - Date.now();
        expiry = window.setTimeout(refresh, Math.min(remaining, 24 * 60 * 60 * 1000));
      }
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(expiry);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [path, consent]);

  useEffect(() => {
    const saved = readConsent();
    if (saved) {
      setConsent(saved);
      setAnalytics(saved.analytics);
      setMarketing(saved.marketing);
    } else {
      // Let the initial page render first; the consent notice never blocks navigation.
      const timer = window.setTimeout(() => setVisible(true), 500);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const open = (event: Event) => {
      const explicitTarget: unknown = event instanceof CustomEvent ? event.detail : null;
      returnFocus.current = explicitTarget instanceof HTMLElement && explicitTarget.isConnected
        ? explicitTarget : document.activeElement instanceof HTMLElement ? document.activeElement : null;
      focusHeading.current = true;
      setExpanded(true);
      setVisible(true);
      if (heading.current) {
        focusHeading.current = false;
        heading.current.focus();
      }
    };
    window.addEventListener(COOKIE_PREFERENCES_EVENT, open);
    return () => window.removeEventListener(COOKIE_PREFERENCES_EVENT, open);
  }, []);

  useEffect(() => {
    if (visible && expanded && focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    } else if (!visible && restoreFocus.current) {
      restoreFocus.current = false;
      const target = returnFocus.current;
      returnFocus.current = null;
      if (target?.isConnected && target !== document.body) target.focus();
      else reopenButton.current?.focus();
    }
  }, [visible, expanded]);

  function save(nextAnalytics: boolean, nextMarketing: boolean) {
    restoreFocus.current = true;
    const value: Consent = { version: CONSENT_VERSION, analytics: nextAnalytics, marketing: nextMarketing, savedAt: Date.now() };
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure}`;
    updateAudienceMeasurement(nextAnalytics && readConsent()?.analytics === true, window.location);
    const persisted = readConsent();
    setConsent(persisted);
    setVisible(!persisted);
    setExpanded(false);
    if (persisted) window.dispatchEvent(new CustomEvent("semel:cookie-consent-updated", { detail: persisted }));
  }

  const presentation = cookieConsentPresentation(visible, consent !== null, showFloatingShortcut);
  if (presentation === "shortcut" && consent) return (
    <button ref={reopenButton} type="button" onClick={() => {
      setAnalytics(consent.analytics);
      setMarketing(consent.marketing);
      focusHeading.current = true;
      setExpanded(true);
      setVisible(true);
    }}
      className="fixed bottom-4 start-4 z-[70] rounded-full border border-paper/20 bg-ink px-4 py-2 text-xs font-semibold text-paper shadow-lg transition hover:border-brand hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" dir={dir}>
      <span aria-hidden="true">⚙</span> {copy.reopen}
    </button>
  );
  if (presentation !== "notice") return null;

  return (
    <section role="region" aria-labelledby={titleId} aria-describedby={descriptionId} aria-live="polite" dir={dir}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !consent) return;
        event.preventDefault();
        setAnalytics(consent.analytics);
        setMarketing(consent.marketing);
        restoreFocus.current = true;
        setExpanded(false);
        setVisible(false);
      }}
      className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-h-[min(85vh,42rem)] max-w-xl overflow-y-auto rounded-xl border border-ink/10 bg-paper p-4 text-ink shadow-[0_20px_80px_rgba(7,15,30,.28)] sm:inset-x-6 sm:bottom-6 sm:p-5">
      <div className="flex items-start justify-between gap-5">
        <div>
          <p className="mb-2 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brand">Semel Savunma</p>
          <h2 ref={heading} id={titleId} tabIndex={-1} className="font-display text-lg font-semibold sm:text-xl">{copy.title}</h2>
          <p id={descriptionId} className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{copy.body}</p>
          <Link href={`/${locale}/yasal/gizlilik-ve-guvenlik`} className="mt-2 inline-block text-xs font-medium text-brand underline underline-offset-4">{copy.privacy}</Link>
        </div>
        <button type="button" aria-label={copy.reject} onClick={() => save(false, false)} className="rounded p-2 text-xl text-muted-foreground hover:bg-ink/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">×</button>
      </div>
      {expanded && <div className="mt-3 grid gap-2">
        <Preference title={copy.necessary} description={copy.necessaryText} checked disabled />
        <Preference title={copy.analytics} description={copy.analyticsText} checked={analytics} onChange={setAnalytics} />
        <Preference title={copy.marketing} description={copy.marketingText} checked={marketing} onChange={setMarketing} />
      </div>}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button type="button" onClick={() => save(false, false)} className="btn btn--dark min-h-11">{copy.reject}</button>
        {expanded ? <button type="button" onClick={() => save(analytics, marketing)} className="btn btn--ghost min-h-11">{copy.save}</button> : <button type="button" onClick={() => { focusHeading.current = true; setExpanded(true); }} className="btn btn--ghost min-h-11">{copy.customize}</button>}
        <button type="button" onClick={() => save(true, true)} className="btn btn--dark min-h-11">{copy.accept}</button>
      </div>
    </section>
  );
}

function Preference({ title, description, checked, disabled, onChange }: { title: string; description: string; checked: boolean; disabled?: boolean; onChange?: (value: boolean) => void }) {
  return <label className="flex gap-3 border border-ink/10 bg-paper-2 p-3 text-sm">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange?.(event.target.checked)} className="mt-1 h-4 w-4 accent-brand disabled:opacity-70" />
    <span><span className="block font-semibold text-ink">{title}{disabled && <span className="ms-1 text-xs font-normal text-muted-foreground" aria-hidden="true">✓</span>}</span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{description}</span></span>
  </label>;
}

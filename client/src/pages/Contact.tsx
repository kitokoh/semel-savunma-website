import { useEffect, useState, useRef } from "react";
import { Link, useSearch } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { PageHero, Reveal } from "@/components/ui-kit";
import { companyContact } from "@/lib/company-contact";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";

const feedback = {
  tr: [
    "En az 2 karakter girin.",
    "Geçerli bir e-posta adresi girin.",
    "En az 10 karakter yazın.",
    "Birkaç dakika sonra tekrar deneyin.",
    "Talebimin alındığına dair e-posta istiyorum.",
    "En fazla 40 karakter.",
  ],
  fr: [
    "Indiquez au moins 2 caractères.",
    "Saisissez une adresse e-mail valide.",
    "Décrivez votre besoin en 10 caractères minimum.",
    "Réessayez dans quelques minutes.",
    "Recevoir un accusé de réception par e-mail.",
    "40 caractères maximum.",
  ],
  en: [
    "Enter at least 2 characters.",
    "Enter a valid email address.",
    "Enter at least 10 characters.",
    "Try again in a few minutes.",
    "Email me a confirmation of my request.",
    "40 characters maximum.",
  ],
  uk: [
    "Введіть принаймні 2 символи.",
    "Введіть дійсну адресу електронної пошти.",
    "Введіть принаймні 10 символів.",
    "Спробуйте ще раз за кілька хвилин.",
    "Надіслати мені підтвердження електронною поштою.",
    "До 40 символів.",
  ],
  ru: [
    "Введите не менее 2 символов.",
    "Введите действительный адрес электронной почты.",
    "Введите не менее 10 символов.",
    "Повторите попытку через несколько минут.",
    "Получить подтверждение по электронной почте.",
    "Не более 40 символов.",
  ],
  ar: [
    "أدخل حرفين على الأقل.",
    "أدخل عنوان بريد إلكتروني صالحًا.",
    "اكتب 10 أحرف على الأقل.",
    "حاول مجددًا بعد بضع دقائق.",
    "أرغب في تلقي تأكيد الاستلام عبر البريد الإلكتروني.",
    "40 حرفًا كحد أقصى.",
  ],
} as const;

type FormState = {
  fullName: string;
  company: string;
  email: string;
  phone: string;
  country: string;
  productCode: string;
  quantity: string;
  message: string;
};

const EMPTY: FormState = {
  fullName: "",
  company: "",
  email: "",
  phone: "",
  country: "",
  productCode: "",
  quantity: "",
  message: "",
};

export default function Contact() {
  const { t, locale } = useI18n();
  // Coordonnées saisies dans Admin → Réglages, repli sur les constantes.
  const { read } = useCompany();
  const {
    email,
    phone,
    phoneHref,
    address,
    hours,
    mapsHref,
    legalName,
    taxOffice,
    taxNumber,
    ncage,
    mersis,
    sicil,
  } = companyContact(read, t("con.addressValue"), t("footer.hours"));
  const [shortName, invalidEmail, shortMessage, slowDown, receiptLabel, longCode] =
    feedback[locale];
  const [contactReceipt, setContactReceipt] = useState(true);
  const notice = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const search = useSearch();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [result, setResult] = useState<{ reference: string; emailSent: boolean } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Un visiteur sans formulaire (ou dont l'envoi échoue) doit pouvoir joindre
  // l'équipe : le bouton copie l'adresse et confirme pendant deux secondes.
  const [copied, setCopied] = useState(false);

  const delivery = trpc.quotes.deliveryStatus.useQuery();
  const submit = trpc.quotes.submit.useMutation();

  useEffect(() => {
    if (result || submitError) notice.current?.focus();
  }, [result, submitError]);

  function resetForm() {
    setForm({ ...EMPTY, email: user?.email ?? "" });
    setErrors({});
    setSubmitError(null);
    setResult(null);
    submit.reset();
  }

  // Pre-fill the reference when arriving from a catalogue card (?ref=SM-…).
  useEffect(() => {
    const ref = new URLSearchParams(search).get("ref");
    if (ref) setForm((f) => ({ ...f, productCode: ref }));
  }, [search]);

  // Pre-fill the e-mail of a signed-in customer.
  useEffect(() => {
    if (user?.email) setForm((f) => (f.email ? f : { ...f, email: user.email ?? "" }));
  }, [user]);

  function set<K extends keyof FormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.productCode.trim().length > 40) next.productCode = longCode;
    if (form.fullName.trim().length < 2) next.fullName = shortName;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = invalidEmail;
    if (form.message.trim().length < 10) next.message = shortMessage;
    setErrors(next);
    const [first] = Object.keys(next);
    if (first) document.getElementById(first)?.focus();
    return !first;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submit.isPending) return;
    setSubmitError(null);
    if (!validate()) return;
    submit.mutate(
      {
        contactReceipt,
        fullName: form.fullName.trim(),
        company: form.company.trim() || null,
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        country: form.country.trim() || null,
        productCode: form.productCode.trim() || null,
        quantity: form.quantity.trim() || null,
        message: form.message.trim(),
        locale,
      },
      {
        onSuccess: (data) => {
          setResult({ reference: data.reference, emailSent: data.emailSent });
          setForm(EMPTY);
        },
        onError: (err) => {
          setSubmitError(err.data?.code === "TOO_MANY_REQUESTS" ? slowDown : t("con.errorGeneric"));
        },
      },
    );
  }
  const busy = submit.isPending;

  return (
    <main id="main-content" tabIndex={-1}>
      <PageHero
        crumb={t("con.crumb")}
        title={
          <>
            {t("con.title1")}
            <br />
            {t("con.title2")}
          </>
        }
        sub={t("con.sub")}
        image="/images/vehicle-detail.jpg"
      />

      <nav
        aria-label={t("con.directTitle")}
        className="border-b border-hairline bg-ink text-paper lg:hidden"
      >
        <div className="wrap grid grid-cols-4">
          {[
            { icon: Phone, label: t("con.phoneLabel"), href: "tel:" + phoneHref },
            { icon: Mail, label: t("con.emailLabel"), href: "mailto:" + email },
            { icon: MessageCircle, label: "WhatsApp", href: "https://wa.me/" + phoneHref.slice(1) },
            { icon: MapPin, label: t("con.mapLabel"), href: mapsHref },
          ].map(({ icon: Icon, label, href }) => (
            <a
              key={href}
              href={href}
              target={href.startsWith("https:") ? "_blank" : undefined}
              rel="noopener noreferrer"
              className="flex min-w-0 flex-col items-center gap-1.5 py-4 text-center text-[0.6875rem] leading-tight hover:bg-white/10"
            >
              <Icon size={19} aria-hidden="true" />
              <span className="max-w-full [overflow-wrap:anywhere]">{label}</span>
            </a>
          ))}
        </div>
      </nav>
      <section className="bg-paper-2 py-6 md:py-12">
        <div className="wrap grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          {/* ── FORM ── */}
          <Reveal>
            <div className="border border-hairline border-t-2 border-t-brand bg-white p-4 shadow-sm sm:p-7 md:p-8">
              <p className="eyebrow mb-2">{t("con.formEyebrow")}</p>
              <h2 className="display-sm mb-6 text-ink">{t("con.formTitle")}</h2>

              {result ? (
                <div
                  ref={notice}
                  tabIndex={-1}
                  role="status"
                  className="scroll-mt-28 border border-brand/40 bg-brand/5 p-6"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center border border-brand text-brand">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path d="m5 13 4 4L19 7" />
                    </svg>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-ink">
                    {t("con.successTitle")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t("con.successBody")}
                  </p>

                  <dl className="mt-4 border-t border-brand/25 pt-3">
                    <dt className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
                      {t("con.successRef")}
                    </dt>
                    <dd className="font-mono text-sm font-medium text-ink" dir="ltr">
                      {result.reference}
                    </dd>
                  </dl>

                  <p className="mt-4 border-t border-brand/25 pt-3 text-xs leading-relaxed text-muted-foreground">
                    {result.emailSent ? t("con.successMailed") : t("con.successStored")}
                  </p>

                  <button type="button" onClick={resetForm} className="btn btn--dark btn--sm mt-5">
                    {t("con.another")}
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate className="space-y-4">
                  {submitError && (
                    <div
                      ref={notice}
                      tabIndex={-1}
                      role="alert"
                      className="scroll-mt-28 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                    >
                      {submitError}
                    </div>
                  )}
                  <p className="step-mark">{t("con.step1")}</p>
                  <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                    <div className="field">
                      <label htmlFor="productCode">{t("con.productCode")}</label>
                      <input
                        id="productCode"
                        name="productCode"
                        maxLength={40}
                        dir="ltr"
                        value={form.productCode}
                        onChange={(e) => set("productCode", e.target.value)}
                        className="input font-mono"
                        placeholder="5945-00-768-7083"
                        aria-invalid={Boolean(errors.productCode)}
                        aria-describedby={errors.productCode ? "productCode-error" : undefined}
                      />
                      {errors.productCode && (
                        <span id="productCode-error" className="text-xs text-destructive">
                          {errors.productCode}
                        </span>
                      )}
                    </div>

                    <div className="field">
                      <label htmlFor="quantity">{t("con.quantity")}</label>
                      <input
                        id="quantity"
                        name="quantity"
                        maxLength={40}
                        value={form.quantity}
                        onChange={(e) => set("quantity", e.target.value)}
                        className="input"
                        placeholder="10"
                      />
                    </div>
                  </div>

                  <p className="step-mark">{t("con.step2")}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="field">
                      <label htmlFor="fullName">
                        {t("con.name")} <span className="text-brand">*</span>
                      </label>
                      <input
                        id="fullName"
                        name="fullName"
                        maxLength={160}
                        value={form.fullName}
                        onChange={(e) => set("fullName", e.target.value)}
                        className={`input ${errors.fullName ? "input--error" : ""}`}
                        autoComplete="name"
                        required
                        aria-describedby={errors.fullName ? "fullName-error" : undefined}
                        aria-invalid={Boolean(errors.fullName)}
                      />
                      {errors.fullName && (
                        <span id="fullName-error" className="text-xs text-destructive">
                          {errors.fullName}
                        </span>
                      )}
                    </div>

                    <div className="field">
                      <label htmlFor="company">{t("con.company")}</label>
                      <input
                        id="company"
                        name="company"
                        maxLength={160}
                        value={form.company}
                        onChange={(e) => set("company", e.target.value)}
                        className="input"
                        autoComplete="organization"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="email">
                        {t("con.email")} <span className="text-brand">*</span>
                      </label>
                      <input
                        id="email"
                        name="email"
                        maxLength={254}
                        type="email"
                        dir="ltr"
                        value={form.email}
                        onChange={(e) => set("email", e.target.value)}
                        className={`input ${errors.email ? "input--error" : ""}`}
                        autoComplete="email"
                        required
                        aria-describedby={errors.email ? "email-error" : undefined}
                        aria-invalid={Boolean(errors.email)}
                      />
                      {errors.email && (
                        <span id="email-error" className="text-xs text-destructive">
                          {errors.email}
                        </span>
                      )}
                    </div>

                    <div className="field">
                      <label htmlFor="phone">{t("con.phone")}</label>
                      <input
                        id="phone"
                        name="phone"
                        maxLength={60}
                        type="tel"
                        dir="ltr"
                        value={form.phone}
                        onChange={(e) => set("phone", e.target.value)}
                        className="input"
                        autoComplete="tel"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="country">{t("con.country")}</label>
                      <input
                        id="country"
                        name="country"
                        maxLength={80}
                        value={form.country}
                        onChange={(e) => set("country", e.target.value)}
                        className="input"
                        autoComplete="country-name"
                      />
                    </div>
                  </div>

                  <p className="step-mark">{t("con.step3")}</p>
                  <div className="field">
                    <label htmlFor="message">
                      {t("con.message")} <span className="text-brand">*</span>
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      value={form.message}
                      onChange={(e) => set("message", e.target.value)}
                      className={`textarea ${errors.message ? "input--error" : ""}`}
                      placeholder={t("con.messagePh")}
                      required
                      aria-describedby={errors.message ? "message-error" : undefined}
                      aria-invalid={Boolean(errors.message)}
                      maxLength={4000}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      {errors.message ? (
                        <span id="message-error" className="text-xs text-destructive">
                          {errors.message}
                        </span>
                      ) : (
                        <span className="text-[0.6875rem] text-muted-foreground">
                          {t("con.messagePh")}
                        </span>
                      )}
                      <span className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                        {form.message.trim().length} / 4000
                      </span>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 bg-brand/5 p-3 text-sm text-ink">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 shrink-0 accent-brand"
                      checked={contactReceipt}
                      onChange={(e) => setContactReceipt(e.target.checked)}
                    />
                    {receiptLabel}
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                    <span className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
                      * {t("con.required")}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={resetForm}
                        disabled={busy}
                        className="btn btn--ghost btn--sm text-ink"
                      >
                        {t("con.reset")}
                      </button>
                      <button type="submit" disabled={busy} className="btn btn--primary">
                        {busy ? t("con.sending") : t("con.submit")} <span className="arw">→</span>
                      </button>
                    </div>
                  </div>

                  {/* Honest status: says whether mail delivery is actually wired. */}
                  {delivery.data && (!delivery.data.configured || !delivery.data.enabled) && (
                    <p className="border-s-2 border-brand bg-paper-2 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      {
                        {
                          tr: "Otomatik e-posta kapalı. Gönderdiğiniz talep yönetim paneline kaydedilir.",
                          fr: "Envoi automatique désactivé. Votre demande sera enregistrée après validation.",
                          en: "Automatic email is off. Your request will be saved after submission.",
                          ru: "Автоматическая отправка почты отключена. После отправки запрос будет сохранён.",
                          ar: "البريد التلقائي متوقف. سيُحفظ طلبك بعد الإرسال.",
                          uk: "Після надсилання запит буде збережено.",
                        }[locale]
                      }
                    </p>
                  )}
                </form>
              )}
            </div>
          </Reveal>

          {/* ── SIDEBAR ── */}
          <Reveal>
            <div className="space-y-6">
              {/* Le premier bloc de la colonne est ce qu'un visiteur pressé
                  cherche : écrire, appeler, venir. Tout y est cliquable. */}
              <div className="border border-hairline bg-white p-6">
                <h3 className="mb-1 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                  {t("con.directTitle")}
                </h3>
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                  {t("con.directBody")}
                </p>
                <div className="grid gap-2">
                  <a href={`mailto:${email}`} className="contact-row" dir="ltr">
                    <span className="contact-row__k">{t("con.emailLabel")}</span>
                    <span className="contact-row__v">{email}</span>
                    <span aria-hidden="true" className="contact-row__a">
                      →
                    </span>
                  </a>
                  <a href={`tel:${phoneHref}`} className="contact-row" dir="ltr">
                    <span className="contact-row__k">{t("con.phoneLabel")}</span>
                    <span className="contact-row__v">{phone}</span>
                    <span aria-hidden="true" className="contact-row__a">
                      →
                    </span>
                  </a>
                  <a
                    href={`https://wa.me/${phoneHref.replace("+", "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-row"
                  >
                    <span className="contact-row__k">WhatsApp</span>
                    <span className="contact-row__v">{t("footer.whatsapp")}</span>
                    <span aria-hidden="true" className="contact-row__a">
                      ↗
                    </span>
                  </a>
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-row"
                  >
                    <span className="contact-row__k">{t("con.mapLabel")}</span>
                    <span className="contact-row__v">{t("con.mapCta")}</span>
                    <span aria-hidden="true" className="contact-row__a">
                      ↗
                    </span>
                  </a>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(email).then(
                        () => {
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 2000);
                        },
                        // Presse-papiers refusé (contexte non sécurisé) : le lien
                        // mailto au-dessus reste la voie normale.
                        () => setCopied(false),
                      );
                    }}
                    className="btn btn--ghost btn--sm text-ink"
                  >
                    {copied ? t("con.copied") : t("con.copyEmail")}
                  </button>
                  <span className="text-[0.6875rem] text-muted-foreground">
                    {t("con.hoursLabel")} · {hours}
                  </span>
                </div>
              </div>

              <div className="border border-hairline bg-paper-2 p-6">
                <h3 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                  {t("con.infoTitle")}
                </h3>
                <dl className="space-y-4 text-sm">
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
                      {t("con.address")}
                    </dt>
                    <dd className="mt-0.5 whitespace-pre-line font-medium text-ink">{address}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
                      {t("con.hoursLabel")}
                    </dt>
                    <dd className="mt-0.5 font-medium text-ink">{hours}</dd>
                  </div>
                </dl>

                {/* Identifiants légaux publiés par la société sur son site. */}
                <div className="mt-6 border-t border-hairline pt-4">
                  <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
                    {t("con.legalIds")}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-ink">{legalName}</p>
                  <dl className="mt-3 grid gap-2 text-xs text-muted-foreground">
                    {[
                      ["NCAGE", ncage],
                      ["MERSİS", mersis],
                      ["Sicil", sicil],
                    ].map(([label, value]) =>
                      value ? (
                        <div key={label} className="flex flex-wrap gap-1.5">
                          <dt>{label}</dt>
                          <dd className="font-mono text-ink" dir="ltr">
                            {value}
                          </dd>
                        </div>
                      ) : null,
                    )}
                    <div className="flex gap-1.5">
                      <dt>{t("legal.taxOffice")}</dt>
                      <dd className="font-mono text-ink">{taxOffice}</dd>
                    </div>
                    <div className="flex gap-1.5">
                      <dt>{t("legal.taxNumber")}</dt>
                      <dd className="font-mono text-ink" dir="ltr">
                        {taxNumber}
                      </dd>
                    </div>
                    {/* Inscription OTAN publiée par la société (issue #13). */}
                    <div className="flex gap-1.5">
                      <dt>{t("footer.nspa")}</dt>
                      <dd className="font-mono text-ink" dir="ltr">
                        NCAGE {ncage}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="border border-hairline bg-white p-6">
                <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                  {t("con.tipsTitle")}
                </h3>
                <ul className="space-y-2.5">
                  {[1, 2, 3, 4].map((i) => (
                    <li
                      key={i}
                      className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 bg-brand" aria-hidden="true" />
                      {t(`con.tip${i}` as "con.tip1")}
                    </li>
                  ))}
                </ul>
              </div>

              {!user && (
                <div className="border border-ink bg-ink p-6 text-paper">
                  <h3 className="font-display text-lg font-semibold text-paper">
                    {t("con.accountTitle")}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/60">
                    {t("con.accountBody")}
                  </p>
                  <Link href="/giris" className="btn btn--primary btn--sm mt-4">
                    {t("con.accountCta")} <span className="arw">→</span>
                  </Link>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  );
}

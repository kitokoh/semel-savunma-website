import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { PageHero, Reveal } from "@/components/ui-kit";
import { COMPANY } from "@/content/legal";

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
  const email = read("contact.email", COMPANY.email);
  const phone = read("contact.phone", COMPANY.phone);
  const phoneHref = read("contact.phone", COMPANY.phoneHref).replace(/\s/g, "");
  const taxOffice = read("contact.tax_office", COMPANY.taxOffice);
  const taxNumber = read("contact.tax_number", COMPANY.taxNumber);
  const ncage = read("company.ncage", COMPANY.ncage);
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
    if (form.fullName.trim().length < 2) next.fullName = t("con.required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = t("con.required");
    if (form.message.trim().length < 10) next.message = t("con.required");
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitError(null);
    submit.mutate(
      {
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
          setSubmitError(err.message || t("con.errorGeneric"));
        },
      },
    );
  }
  const busy = submit.isPending;

  return (
    <main>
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

      <section className="py-12 md:py-16">
        <div className="wrap grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          {/* ── FORM ── */}
          <Reveal>
            <div className="border border-hairline bg-white p-6 md:p-8">
              <p className="eyebrow mb-2">{t("con.formEyebrow")}</p>
              <h2 className="display-sm mb-6 text-ink">{t("con.formTitle")}</h2>

              {result ? (
                <div className="border border-brand/40 bg-brand/5 p-6">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center border border-brand text-brand">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="m5 13 4 4L19 7" />
                    </svg>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-ink">{t("con.successTitle")}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("con.successBody")}</p>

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

                  <button type="button" onClick={() => setResult(null)} className="btn btn--dark btn--sm mt-5">
                    {t("con.another")}
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate className="space-y-4">
                  {submitError && (
                    <div role="alert" className="border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                      {submitError}
                    </div>
                  )}
                  <p className="step-mark">{t("con.step2")}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="field">
                      <label htmlFor="fullName">
                        {t("con.name")} <span className="text-brand">*</span>
                      </label>
                      <input
                        id="fullName"
                        name="fullName"
                        value={form.fullName}
                        onChange={(e) => set("fullName", e.target.value)}
                        className={`input ${errors.fullName ? "input--error" : ""}`}
                        autoComplete="name"
                        aria-invalid={Boolean(errors.fullName)}
                      />
                      {errors.fullName && <span className="text-xs text-destructive">{errors.fullName}</span>}
                    </div>

                    <div className="field">
                      <label htmlFor="company">{t("con.company")}</label>
                      <input
                        id="company"
                        name="company"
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
                        type="email"
                        dir="ltr"
                        value={form.email}
                        onChange={(e) => set("email", e.target.value)}
                        className={`input ${errors.email ? "input--error" : ""}`}
                        autoComplete="email"
                        aria-invalid={Boolean(errors.email)}
                      />
                      {errors.email && <span className="text-xs text-destructive">{errors.email}</span>}
                    </div>

                    <div className="field">
                      <label htmlFor="phone">{t("con.phone")}</label>
                      <input
                        id="phone"
                        name="phone"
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
                        value={form.country}
                        onChange={(e) => set("country", e.target.value)}
                        className="input"
                        autoComplete="country-name"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="productCode">{t("con.productCode")}</label>
                      <input
                        id="productCode"
                        name="productCode"
                        dir="ltr"
                        value={form.productCode}
                        onChange={(e) => set("productCode", e.target.value)}
                        className="input font-mono"
                        placeholder="5945-00-768-7083"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="quantity">{t("con.quantity")}</label>
                      <input
                        id="quantity"
                        name="quantity"
                        value={form.quantity}
                        onChange={(e) => set("quantity", e.target.value)}
                        className="input"
                        placeholder="10"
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
                      aria-invalid={Boolean(errors.message)}
                      maxLength={4000}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      {errors.message ? (
                        <span className="text-xs text-destructive">{errors.message}</span>
                      ) : (
                        <span className="text-[0.6875rem] text-muted-foreground">{t("con.messagePh")}</span>
                      )}
                      <span className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                        {form.message.trim().length} / 4000
                      </span>
                    </div>
                  </div>

                  {submit.isError && (
                    <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                      {submit.error.message || t("con.errorGeneric")}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                    <span className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
                      * {t("con.required")}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setForm(EMPTY);
                          setErrors({});
                          setSubmitError(null);
                        }}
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
                      {({tr:"Otomatik e-posta kapalı. Gönderdiğiniz talep yönetim paneline kaydedilir.",fr:"Envoi automatique désactivé. Votre demande sera enregistrée après validation.",en:"Automatic email is off. Your request will be saved after submission.",ru:"Автоматическая отправка почты отключена. После отправки запрос будет сохранён.",ar:"البريد التلقائي متوقف. سيُحفظ طلبك بعد الإرسال.",uk:"Після надсилання запит буде збережено."})[locale]}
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
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">{t("con.directBody")}</p>
                <div className="grid gap-2">
                  <a href={`mailto:${email}`} className="contact-row" dir="ltr">
                    <span className="contact-row__k">{t("con.emailLabel")}</span>
                    <span className="contact-row__v">{email}</span>
                    <span aria-hidden="true" className="contact-row__a">→</span>
                  </a>
                  <a href={`tel:${phoneHref}`} className="contact-row" dir="ltr">
                    <span className="contact-row__k">{t("con.phoneLabel")}</span>
                    <span className="contact-row__v">{phone}</span>
                    <span aria-hidden="true" className="contact-row__a">→</span>
                  </a>
                  <a
                    href={`https://wa.me/${phoneHref.replace("+", "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-row"
                  >
                    <span className="contact-row__k">WhatsApp</span>
                    <span className="contact-row__v">{t("footer.whatsapp")}</span>
                    <span aria-hidden="true" className="contact-row__a">↗</span>
                  </a>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Tatl%C4%B1cak+Mahallesi+Mesnevi-1+Sokak+A+Blok+No+43+B+Karatay+Konya"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-row"
                  >
                    <span className="contact-row__k">{t("con.mapLabel")}</span>
                    <span className="contact-row__v">{t("con.mapCta")}</span>
                    <span aria-hidden="true" className="contact-row__a">↗</span>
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
                  <span className="text-[0.6875rem] text-muted-foreground">{t("con.hoursLabel")} · {t("footer.hours")}</span>
                </div>
              </div>

              <div className="border border-hairline bg-paper-2 p-6">
                <h3 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                  {t("con.infoTitle")}
                </h3>
                <dl className="space-y-4 text-sm">
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">{t("con.address")}</dt>
                    <dd className="mt-0.5 whitespace-pre-line font-medium text-ink">{t("con.addressValue")}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">{t("con.hoursLabel")}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{t("footer.hours")}</dd>
                  </div>
                </dl>

                {/* Identifiants légaux publiés par la société sur son site. */}
                <div className="mt-6 border-t border-hairline pt-4">
                  <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
                    {t("con.legalIds")}
                  </p>
                  <dl className="mt-2 grid gap-1 text-xs text-muted-foreground">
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
                <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">{t("con.tipsTitle")}</h3>
                <ul className="space-y-2.5">
                  {[1, 2, 3, 4].map((i) => (
                    <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
                      <span className="mt-1.5 h-1 w-1 shrink-0 bg-brand" aria-hidden="true" />
                      {t(`con.tip${i}` as "con.tip1")}
                    </li>
                  ))}
                </ul>
              </div>

              {!user && (
                <div className="border border-ink bg-ink p-6 text-paper">
                  <h3 className="font-display text-lg font-semibold text-paper">{t("con.accountTitle")}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/60">{t("con.accountBody")}</p>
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

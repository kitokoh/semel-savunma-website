import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { PageHero, Reveal } from "@/components/ui-kit";
import { COMPANY } from "@/content/legal";

type Kind = "panne" | "iade" | "iptal";

/**
 * Formulaire de retour / annulation — `/iade-ve-iptal-formu`.
 *
 * Le site d'origine demande exactement deux informations : l'e-mail et le
 * numéro de commande. On reprend ce formulaire tel quel, en ajoutant le type
 * de demande et un message facultatif. La demande est réellement enregistrée
 * et transmise au service commercial ; l'écran dit si l'e-mail est parti.
 */
export default function Returns() {
  // Coordonnées saisies dans Admin → Réglages, repli sur les constantes.
  const { read } = useCompany();
  const companyEmail = read("contact.email", COMPANY.email);
  const companyPhone = read("contact.phone", COMPANY.phone);
  const companyPhoneHref = read("contact.phone", COMPANY.phoneHref).replace(/\s/g, "");
  const { t, locale } = useI18n();
  const [email, setEmail] = useState("");
  const [orderReference, setOrderReference] = useState("");
  const [kind, setKind] = useState<Kind>("iade");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ email?: string; orderReference?: string }>({});
  const [result, setResult] = useState<{ reference: string; emailSent: boolean } | null>(null);

  const submit = trpc.returns.submit.useMutation();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = t("con.required");
    if (orderReference.trim().length < 3) next.orderReference = t("con.required");
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    submit.mutate(
      {
        email: email.trim(),
        orderReference: orderReference.trim(),
        kind,
        message: message.trim() || null,
        locale,
      },
      {
        onSuccess: (data) => {
          setResult({ reference: data.reference, emailSent: data.emailSent });
          setEmail("");
          setOrderReference("");
          setMessage("");
        },
      },
    );
  }

  const kinds: { id: Kind; label: string }[] = [
    { id: "panne", label: t("ret.kindPanne") },
    { id: "iade", label: t("ret.kindIade") },
    { id: "iptal", label: t("ret.kindIptal") },
  ];

  return (
    <main id="main-content" tabIndex={-1}>
      <PageHero
        crumb={t("ret.crumb")}
        title={t("ret.title")}
        sub={t("ret.sub")}
        image="/images/vehicle-detail.jpg"
      />

      <section className="py-12 md:py-16">
        <div className="wrap grid gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          <Reveal>
            <div className="border border-hairline bg-white p-6 md:p-8">
              <p className="eyebrow mb-2">{t("ret.formEyebrow")}</p>
              <h2 className="display-sm mb-6 text-ink">{t("ret.formTitle")}</h2>

              {result ? (
                <div className="border border-hairline bg-paper-2 p-6">
                  <p className="eyebrow mb-2">{t("ret.okEyebrow")}</p>
                  <h3 className="display-sm text-ink">{t("ret.okTitle")}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {t("ret.okBody")}
                  </p>
                  <p className="mt-4 font-mono text-sm text-ink" dir="ltr">
                    {result.reference}
                  </p>
                  {!result.emailSent && (
                    <p className="mt-4 border-s-2 border-brand bg-white px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      {t("ret.okStored")}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setResult(null)}
                    className="btn btn--ghost mt-6"
                  >
                    {t("ret.again")}
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate className="space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="field">
                      <label htmlFor="email">
                        {t("ret.email")} <span className="text-brand">*</span>
                      </label>
                      <input
                        id="email"
                        type="email"
                        dir="ltr"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setErrors((x) => ({ ...x, email: undefined }));
                        }}
                        className={`input ${errors.email ? "input--error" : ""}`}
                        autoComplete="email"
                      />
                      {errors.email && (
                        <span className="text-xs text-destructive">{errors.email}</span>
                      )}
                    </div>

                    <div className="field">
                      <label htmlFor="orderReference">
                        {t("ret.order")} <span className="text-brand">*</span>
                      </label>
                      <input
                        id="orderReference"
                        dir="ltr"
                        value={orderReference}
                        onChange={(e) => {
                          setOrderReference(e.target.value);
                          setErrors((x) => ({ ...x, orderReference: undefined }));
                        }}
                        className={`input font-mono ${errors.orderReference ? "input--error" : ""}`}
                        placeholder="SIP-2026-000123"
                      />
                      {errors.orderReference && (
                        <span className="text-xs text-destructive">{errors.orderReference}</span>
                      )}
                    </div>
                  </div>

                  <fieldset className="field">
                    <legend className="mb-2">{t("ret.kind")}</legend>
                    <div className="flex flex-wrap gap-2">
                      {kinds.map((k) => (
                        <label
                          key={k.id}
                          className={`cursor-pointer border px-3 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors ${
                            kind === k.id
                              ? "border-ink bg-ink text-paper"
                              : "border-hairline bg-white text-muted-foreground hover:border-ink hover:text-ink"
                          }`}
                        >
                          <input
                            type="radio"
                            name="kind"
                            value={k.id}
                            checked={kind === k.id}
                            onChange={() => setKind(k.id)}
                            className="sr-only"
                          />
                          {k.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div className="field">
                    <label htmlFor="message">{t("ret.message")}</label>
                    <textarea
                      id="message"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="textarea"
                      placeholder={t("ret.messagePh")}
                    />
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
                    <button type="submit" disabled={submit.isPending} className="btn btn--primary">
                      {submit.isPending ? t("con.sending") : t("ret.submit")}{" "}
                      <span className="arw">→</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </Reveal>

          <Reveal>
            <div className="space-y-6">
              <div className="border border-hairline bg-paper-2 p-6">
                <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                  {t("ret.helpTitle")}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{t("ret.helpBody")}</p>
                <dl className="mt-5 space-y-3 text-sm">
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
                      {t("con.emailLabel")}
                    </dt>
                    <dd className="mt-0.5">
                      <a
                        href={`mailto:${companyEmail}`}
                        dir="ltr"
                        className="font-medium text-ink hover:text-brand"
                      >
                        {companyEmail}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
                      {t("con.phoneLabel")}
                    </dt>
                    <dd className="mt-0.5">
                      <a
                        href={`tel:${companyPhoneHref}`}
                        dir="ltr"
                        className="font-medium text-ink hover:text-brand"
                      >
                        {companyPhone}
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="border border-hairline bg-white p-6">
                <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                  {t("ret.legalTitle")}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("ret.legalBody")}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Link
                    href="/yasal/mesafeli-satis-sozlesmesi"
                    className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink hover:text-brand"
                  >
                    {t("ret.legalDistance")} →
                  </Link>
                  <Link
                    href="/yasal/iptal-ve-iade"
                    className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink hover:text-brand"
                  >
                    {t("ret.legalWithdrawal")} →
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  );
}

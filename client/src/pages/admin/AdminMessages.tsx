import { useState } from "react";
import { Link, useSearch } from "wouter";
import { Copy, ExternalLink, Mail } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { safeGoogleReviewUrl } from "@shared/public-settings";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { CommunicationFrame } from "./CommunicationFrame";
import { cn } from "@/lib/utils";

const TABS = ["reviews", "transfers", "newsletter"] as const;
type MessagesTab = (typeof TABS)[number];

const reviewInviteCopy = {
  fr: {
    tabLabel: "Invitations aux avis",
    heading: "Invitations aux avis externes",
    policy: "Les avis clients ont été retirés du catalogue public. Aucune note externe n’est inventée ni affichée comme vérifiée sans source et accord. Utilisez ce panneau pour copier une invitation neutre et l’envoyer manuellement.",
    configured: "Lien Google vérifié (HTTPS)",
    missing: "Aucun lien Google valide configuré. Ajoutez une URL Google HTTPS dans les réglages.",
    configure: "Configurer dans Réglages",
    openLink: "Ouvrir Google",
    copyMessage: "Copier l’invitation",
    copied: "Message d’invitation copié.",
    copyFailed: "Copie impossible. Sélectionnez le texte ci-dessous.",
    openMailbox: "Rédiger dans Mailbox",
    manualNote: "Aucun envoi automatique : relisez et envoyez manuellement depuis Mailbox.",
    inviteTemplate: "Bonjour,\n\nMerci pour votre commande auprès de Semel Savunma. Si vous souhaitez partager librement votre retour d’expérience, vous pouvez laisser un avis ici :\n{url}\n\nCordialement,\nL’équipe Semel Savunma",
    archiveHeading: "Archives historiques (non publiées dans le catalogue)",
    archiveNote: "Les anciens avis restent conservés pour traçabilité mais ne sont plus affichés sur les fiches produits et ne peuvent plus être republiés.",
    archiveHide: "Archiver (masquer)",
    archiveStatus: "Archivé",
    legacyPublished: "Anciennement publié",
  },
  en: {
    tabLabel: "Review invitations",
    heading: "External review invitations",
    policy: "Customer reviews have been removed from the public catalogue. No third-party rating is invented or shown as verified without source and consent. Use this panel to copy a neutral invitation and send it manually.",
    configured: "Verified Google link (HTTPS)",
    missing: "No valid Google review link configured. Add a Google HTTPS URL in Settings.",
    configure: "Configure in Settings",
    openLink: "Open Google",
    copyMessage: "Copy invitation",
    copied: "Invitation message copied.",
    copyFailed: "Could not copy. Select the text below.",
    openMailbox: "Compose in Mailbox",
    manualNote: "No automatic sending: review and send manually from Mailbox.",
    inviteTemplate: "Hello,\n\nThank you for your order with Semel Savunma. If you wish to freely share your experience, you can leave a review here:\n{url}\n\nBest regards,\nSemel Savunma Team",
    archiveHeading: "Historical archive (not published in catalogue)",
    archiveNote: "Legacy reviews remain stored for traceability but are no longer shown on product pages and cannot be republished.",
    archiveHide: "Archive (hide)",
    archiveStatus: "Archived",
    legacyPublished: "Previously published",
  },
  tr: {
    tabLabel: "Yorum davetleri",
    heading: "Harici yorum davetleri",
    policy: "Müşteri yorumları herkese açık katalogdan kaldırıldı. Kaynak ve onay olmadan hiçbir üçüncü taraf puanı uydurulmaz veya doğrulanmış olarak gösterilmez. Tarafsız bir daveti kopyalayıp manuel göndermek için bu paneli kullanın.",
    configured: "Doğrulanmış Google bağlantısı (HTTPS)",
    missing: "Geçerli bir Google yorum bağlantısı yapılandırılmadı. Ayarlar bölümünden bir Google HTTPS adresi ekleyin.",
    configure: "Ayarlarda yapılandır",
    openLink: "Google’ı aç",
    copyMessage: "Daveti kopyala",
    copied: "Davet metni kopyalandı.",
    copyFailed: "Kopyalanamadı. Aşağıdaki metni seçin.",
    openMailbox: "Posta kutusunda yaz",
    manualNote: "Otomatik gönderim yok: posta kutusundan inceleyip manuel gönderin.",
    inviteTemplate: "Merhaba,\n\nSemel Savunma siparişiniz için teşekkür ederiz. Deneyiminizi özgürce paylaşmak isterseniz buradan yorum bırakabilirsiniz:\n{url}\n\nSaygılarımızla,\nSemel Savunma Ekibi",
    archiveHeading: "Geçmiş arşiv (katalogda yayımlanmıyor)",
    archiveNote: "Eski yorumlar kayıt amacıyla saklanır ancak ürün sayfalarında gösterilmez ve yeniden yayımlanamaz.",
    archiveHide: "Arşivle (gizle)",
    archiveStatus: "Arşivlendi",
    legacyPublished: "Önceden yayımlandı",
  },
  ar: {
    tabLabel: "دعوات التقييم",
    heading: "دعوات التقييم الخارجية",
    policy: "تمت إزالة تقييمات العملاء من الكتالوج العام. لا يتم اختلاق أي تقييم خارجي أو عرضه كموثق دون مصدر وموافقة. استخدم هذه اللوحة لنسخ دعوة محايدة وإرسالها يدويًا.",
    configured: "رابط Google موثق (HTTPS)",
    missing: "لم يتم إعداد رابط تقييم Google صالح. أضف رابط Google HTTPS من الإعدادات.",
    configure: "الإعداد في الإعدادات",
    openLink: "فتح Google",
    copyMessage: "نسخ الدعوة",
    copied: "تم نسخ نص الدعوة.",
    copyFailed: "تعذّر النسخ. حدد النص أدناه.",
    openMailbox: "إنشاء في البريد",
    manualNote: "لا يوجد إرسال تلقائي: راجع الرسالة وأرسلها يدويًا من صندوق البريد.",
    inviteTemplate: "مرحبًا،\n\nشكرًا لطلبكم من Semel Savunma. إذا رغبتم في مشاركة تجربتكم بحرية، يمكنكم ترك تقييم هنا:\n{url}\n\nمع التحية،\nفريق Semel Savunma",
    archiveHeading: "أرشيف تاريخي (غير منشور في الكتالوج)",
    archiveNote: "تُحفظ التقييمات السابقة للتوثيق فقط ولا تظهر في صفحات المنتجات ولا يمكن إعادة نشرها.",
    archiveHide: "أرشفة (إخفاء)",
    archiveStatus: "مؤرشف",
    legacyPublished: "منشور سابقًا",
  },
  ru: {
    tabLabel: "Приглашения к отзывам",
    heading: "Приглашения к внешним отзывам",
    policy: "Отзывы клиентов убраны из публичного каталога. Никакие сторонние оценки не придумываются и не показываются как подтверждённые без источника и согласия. Используйте эту панель, чтобы скопировать нейтральное приглашение и отправить его вручную.",
    configured: "Проверенная ссылка Google (HTTPS)",
    missing: "Допустимая ссылка на отзывы Google не настроена. Добавьте HTTPS-ссылку Google в настройках.",
    configure: "Настроить в параметрах",
    openLink: "Открыть Google",
    copyMessage: "Копировать приглашение",
    copied: "Текст приглашения скопирован.",
    copyFailed: "Не удалось скопировать. Выделите текст ниже.",
    openMailbox: "Написать в почте",
    manualNote: "Автоматической отправки нет: проверьте и отправьте вручную через почту.",
    inviteTemplate: "Здравствуйте,\n\nБлагодарим за заказ в Semel Savunma. Если вы хотите свободно поделиться впечатлениями, вы можете оставить отзыв здесь:\n{url}\n\nС уважением,\nКоманда Semel Savunma",
    archiveHeading: "Исторический архив (не публикуется в каталоге)",
    archiveNote: "Прежние отзывы сохраняются для истории, но больше не отображаются на карточках товаров и не могут быть опубликованы повторно.",
    archiveHide: "Архивировать (скрыть)",
    archiveStatus: "В архиве",
    legacyPublished: "Ранее опубликован",
  },
  uk: {
    tabLabel: "Запрошення до відгуків",
    heading: "Запрошення до зовнішніх відгуків",
    policy: "Відгуки клієнтів прибрано з публічного каталогу. Жодні сторонні оцінки не вигадуються і не відображаються як підтверджені без джерела та згоди. Використовуйте цю панель, щоб скопіювати нейтральне запрошення та надіслати його вручну.",
    configured: "Перевірене посилання Google (HTTPS)",
    missing: "Коректне посилання на відгуки Google не налаштовано. Додайте HTTPS-посилання Google у налаштуваннях.",
    configure: "Налаштувати в параметрах",
    openLink: "Відкрити Google",
    copyMessage: "Копіювати запрошення",
    copied: "Текст запрошення скопійовано.",
    copyFailed: "Не вдалося скопіювати. Виділіть текст нижче.",
    openMailbox: "Написати в пошті",
    manualNote: "Автоматичного надсилання немає: перевірте й надішліть вручну через пошту.",
    inviteTemplate: "Вітаємо,\n\nДякуємо за замовлення у Semel Savunma. Якщо бажаєте вільно поділитися враженнями, можете залишити відгук тут:\n{url}\n\nЗ повагою,\nКоманда Semel Savunma",
    archiveHeading: "Історичний архів (не публікується в каталозі)",
    archiveNote: "Попередні відгуки зберігаються для історії, але більше не відображаються на сторінках товарів і не можуть бути опубліковані повторно.",
    archiveHide: "Архівувати (приховати)",
    archiveStatus: "В архіві",
    legacyPublished: "Раніше опубліковано",
  },
} satisfies Record<Locale, Record<string, string>>;

function parseMessagesTab(search: string): MessagesTab {
  const params = new URLSearchParams(search);
  const raw = params.get("panel") ?? params.get("tab");
  return raw === "transfers" || raw === "newsletter" || raw === "reviews" ? raw : "reviews";
}

/**
 * Notifications / canaux : invitations aux avis externes (avec archives historiques
 * non republiées), notifications de virement (« Havale Bildirim ») et abonnés à
 * la lettre d'information.
 */
export default function AdminMessages({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, locale } = useI18n();
  const inv = reviewInviteCopy[locale];
  const search = useSearch();
  const [tab, setTab] = useState<MessagesTab>(() => parseMessagesTab(search));

  const reviews = trpc.admin.reviews.useQuery();
  const transfers = trpc.admin.transfers.useQuery();
  const subscribers = trpc.admin.newsletter.useQuery();
  const publicSettings = trpc.cms.publicSettings.useQuery();
  const googleReviewUrl = safeGoogleReviewUrl(publicSettings.data?.["reviews.googleUrl"]);
  const invitationText = googleReviewUrl ? inv.inviteTemplate.replace("{url}", googleReviewUrl) : "";

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const utils = trpc.useUtils();
  const setReview = trpc.admin.setReviewStatus.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("adm.updated") });
      void reviews.refetch();
      void utils.admin.analytics.invalidate();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message || t("adm.error") }),
  });
  const setTransfer = trpc.admin.setTransferStatus.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("adm.updated") });
      void transfers.refetch();
      void utils.admin.analytics.invalidate();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message || t("adm.error") }),
  });

  async function copyInvitation() {
    if (!invitationText) return;
    try {
      await navigator.clipboard.writeText(invitationText);
      setFeedback({ ok: true, text: inv.copied });
    } catch {
      setFeedback({ ok: false, text: inv.copyFailed });
    }
  }

  const labels: Record<MessagesTab, string> = {
    reviews: inv.tabLabel,
    transfers: t("adm.transfers"),
    newsletter: t("adm.newsletter"),
  };

  // Compteurs : seuls les virements à confirmer demandent une action ; les avis
  // historiques sont archivés et ne sont plus publiés dans le catalogue.
  const counts: Record<MessagesTab, number | null> = {
    reviews: null,
    transfers: transfers.data ? transfers.data.filter((r) => r.status !== "confirmed").length : null,
    newsletter: subscribers.data ? subscribers.data.length : null,
  };

  const queries = { reviews, transfers, newsletter: subscribers } as const;
  const active = queries[tab];

  return (
    <CommunicationFrame embedded={embedded} active="channels">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={cn(
                "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                tab === key ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
              )}
            >
              {labels[key]}
              {counts[key] !== null && counts[key]! > 0 && (
                <span
                  className={cn(
                    "ms-1.5 inline-block min-w-4 px-1 text-center text-[0.5625rem]",
                    tab === key ? "bg-white/25 text-white" : "bg-paper/15 text-paper/70",
                  )}
                >
                  {counts[key]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className={cn(
            "mb-4 border px-3 py-2 text-sm",
            feedback.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-red-200",
          )}
        >
          {feedback.text}
        </p>
      )}

      {active.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void active.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {tab === "reviews" && (
        <div className="space-y-6">
          <section aria-labelledby="review-invites-heading" className="rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-5">
            <h2 id="review-invites-heading" className="font-display text-lg font-semibold">{inv.heading}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-paper/70">{inv.policy}</p>
            {googleReviewUrl ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs font-medium uppercase tracking-[0.08em] text-emerald-300">{inv.configured}</p>
                <p className="break-all rounded-lg border border-paper/15 bg-ink/60 px-3 py-2 font-mono text-xs text-paper/85" dir="ltr">
                  <bdi dir="ltr">{googleReviewUrl}</bdi>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => void copyInvitation()}>
                    <Copy size={14} aria-hidden="true" />{inv.copyMessage}
                  </button>
                  <Link href="/admin/communication" className="btn btn--ghost btn--sm text-paper">
                    <Mail size={14} aria-hidden="true" />{inv.openMailbox}
                  </Link>
                  <a href={googleReviewUrl} target="_blank" rel="noopener noreferrer" className="btn btn--ghost btn--sm text-paper">
                    <ExternalLink size={14} aria-hidden="true" />{inv.openLink}
                  </a>
                </div>
                <pre dir="auto" className="whitespace-pre-wrap rounded-lg border border-paper/15 bg-ink/40 p-3 font-sans text-xs leading-relaxed text-paper/80">{invitationText}</pre>
                <p className="text-xs text-paper/55">{inv.manualNote}</p>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">
                <p>{inv.missing}</p>
                <Link href="/admin/reglages" className="mt-2 inline-block text-xs font-semibold underline underline-offset-2">
                  {inv.configure}
                </Link>
              </div>
            )}
          </section>

          <section aria-labelledby="legacy-reviews-heading" className="space-y-2">
            <h3 id="legacy-reviews-heading" className="font-display text-base font-semibold text-paper">{inv.archiveHeading}</h3>
            <p className="max-w-3xl text-xs leading-relaxed text-paper/60">{inv.archiveNote}</p>
            {reviews.isLoading && <Spinner label={t("adm.loading")} />}
            {reviews.isSuccess && (reviews.data ?? []).length === 0 && (
              <EmptyState title={t("adm.noReviews")} hint={inv.archiveNote} />
            )}
            {(reviews.data ?? []).length > 0 && (
              <div className="overflow-x-auto border border-paper/15 bg-steel">
                <table className="dtable text-paper">
                  <thead>
                    <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                      <th>{t("adm.received")}</th>
                      <th>{t("adm.products")}</th>
                      <th>{t("adm.contact")}</th>
                      <th>{t("acc.status")}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
                    {(reviews.data ?? []).map((r) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                          {new Date(r.createdAt).toLocaleDateString(locale)}
                        </td>
                        <td className="max-w-[16rem]">
                          <p className="font-mono text-[0.625rem] text-brand" dir="ltr">
                            {r.productCode ?? "—"}
                          </p>
                          <p className="text-sm text-paper/80">{r.productName ?? ""}</p>
                          <p className="mt-1 text-[0.75rem] text-paper/55">
                            {"★".repeat(r.rating)} {r.body}
                          </p>
                        </td>
                        <td>
                          <p className="text-sm text-paper">{r.authorName}</p>
                          {r.email && (
                            <p className="font-mono text-[0.625rem] text-paper/45" dir="ltr">
                              {r.email}
                            </p>
                          )}
                        </td>
                        <td>
                          <span className="inline-block rounded border border-paper/20 px-2 py-0.5 font-mono text-[0.625rem] text-paper/70">
                            {r.status === "published" ? inv.legacyPublished : inv.archiveStatus}
                          </span>
                        </td>
                        <td className="text-end">
                          {r.status === "published" && (
                            <button
                              type="button"
                              disabled={setReview.isPending}
                              onClick={() => setReview.mutate({ id: r.id, status: "hidden" })}
                              className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/70 hover:text-paper hover:underline disabled:opacity-40"
                            >
                              {inv.archiveHide}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "transfers" && (
        <>
          {transfers.isLoading && <Spinner label={t("adm.loading")} />}
          {transfers.isSuccess && (transfers.data ?? []).length === 0 && (
            <EmptyState title={t("adm.noTransfers")} hint={t("trf.lead")} />
          )}
          {(transfers.data ?? []).length > 0 && (
            <div className="overflow-x-auto border border-paper/15 bg-steel">
              <table className="dtable text-paper">
                <thead>
                  <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                    <th>{t("adm.received")}</th>
                    <th>{t("trf.order")}</th>
                    <th>{t("trf.payer")}</th>
                    <th>{t("trf.amount")}</th>
                    <th>{t("acc.status")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
                  {(transfers.data ?? []).map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="font-mono text-[0.75rem] text-paper" dir="ltr">
                        {r.orderReference}
                      </td>
                      <td>
                        <p className="text-sm text-paper">{r.payerName}</p>
                        <p className="font-mono text-[0.625rem] text-paper/45" dir="ltr">
                          {r.email ?? ""}
                        </p>
                        {r.bank && <p className="text-[0.6875rem] text-paper/40">{r.bank}</p>}
                      </td>
                      <td className="whitespace-nowrap font-mono text-sm text-paper" dir="ltr">
                        {r.amount}
                        {r.transferDate && (
                          <span className="block text-[0.625rem] text-paper/40">{r.transferDate}</span>
                        )}
                      </td>
                      <td>
                        <StatusPill status={r.status === "confirmed" ? "delivered" : r.status === "read" ? "review" : "new"} />
                      </td>
                      <td className="text-end">
                        <div className="flex justify-end gap-3">
                          {r.status === "new" && (
                            <button
                              type="button"
                              onClick={() => setTransfer.mutate({ id: r.id, status: "read" })}
                              className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/60 hover:text-paper"
                            >
                              {t("adm.markRead")}
                            </button>
                          )}
                          {r.status !== "confirmed" && (
                            <button
                              type="button"
                              onClick={() => setTransfer.mutate({ id: r.id, status: "confirmed" })}
                              className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline"
                            >
                              {t("adm.confirmTransfer")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === "newsletter" && (
        <>
          {subscribers.isLoading && <Spinner label={t("adm.loading")} />}
          {subscribers.isSuccess && (subscribers.data ?? []).length === 0 && (
            <EmptyState title={t("adm.noSubscribers")} hint={t("home.newsBody")} />
          )}
          {(subscribers.data ?? []).length > 0 && (
            <div className="overflow-x-auto border border-paper/15 bg-steel">
              <table className="dtable text-paper">
                <thead>
                  <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                    <th>{t("adm.received")}</th>
                    <th>E-mail</th>
                    <th>{t("lang.label")}</th>
                  </tr>
                </thead>
                <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
                  {(subscribers.data ?? []).map((s) => (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                        {new Date(s.createdAt).toLocaleDateString()}
                      </td>
                      <td className="font-mono text-[0.75rem] text-paper" dir="ltr">
                        {s.email}
                      </td>
                      <td className="font-mono text-[0.625rem] uppercase text-paper/50">{s.locale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </CommunicationFrame>
  );
}

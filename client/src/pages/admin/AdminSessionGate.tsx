import type { ReactNode } from "react";
import { Redirect } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";

const copy = {
  fr: { title: "Session indisponible", detail: "Impossible de vérifier votre session pour le moment. Vérifiez votre connexion, puis réessayez." },
  en: { title: "Session unavailable", detail: "We couldn’t verify your session right now. Check your connection, then try again." },
  tr: { title: "Oturum doğrulanamadı", detail: "Oturumunuz şu anda doğrulanamıyor. Bağlantınızı kontrol edip tekrar deneyin." },
  ar: { title: "تعذّر التحقق من الجلسة", detail: "لم نتمكن من التحقق من جلستك الآن. تحقّق من اتصالك ثم أعد المحاولة." },
  ru: { title: "Сеанс недоступен", detail: "Сейчас не удалось проверить сеанс. Проверьте подключение и повторите попытку." },
  uk: { title: "Сеанс недоступний", detail: "Не вдалося перевірити ваш сеанс. Перевірте з’єднання та спробуйте ще раз." },
} satisfies Record<Locale, { title: string; detail: string }>;

export function AdminSessionGate({ children, loading, denied }: {
  children: ReactNode; loading: ReactNode; denied: ReactNode;
}) {
  const { user, isLoading, adminSessionUnavailable, adminSessionChecking, retryAdminSession } = useAuth();
  const { locale, t } = useI18n();
  if (adminSessionUnavailable) {
    const message = copy[locale];
    return (
      <main className="grid min-h-screen place-items-center bg-[#eef1f6] p-4 text-ink">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="mb-2 font-display text-xl font-semibold">{message.title}</h1>
          <p role="alert" className="mb-5 text-sm text-slate-700">{message.detail}</p>
          <button type="button" disabled={adminSessionChecking} onClick={retryAdminSession}
            className="min-h-11 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60">
            {t("adm.retry")}
          </button>
          {adminSessionChecking && <p role="status" className="mt-2 text-sm text-slate-700">{t("adm.loading")}</p>}
        </div>
      </main>
    );
  }
  if (isLoading) return <>{loading}</>;
  if (!user) return <Redirect to="/giris" />;
  if (user.role !== "admin") return <>{denied}</>;
  return <>{children}</>;
}

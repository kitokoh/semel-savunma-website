import { useId, useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";

const cannotConfirm = {
  fr: "Impossible de confirmer la modification. Vérifiez votre mot de passe actuel. Si vous utilisez un autre fournisseur pour vous connecter, gérez votre mot de passe auprès de celui-ci.",
  en: "The change could not be confirmed. Check your current password. If you sign in through another provider, manage your password there.",
  tr: "Değişiklik doğrulanamadı. Mevcut şifrenizi kontrol edin. Başka bir sağlayıcıyla giriş yapıyorsanız şifrenizi orada yönetin.",
  ar: "تعذّر تأكيد التغيير. تحقّق من كلمة المرور الحالية. إذا كنت تسجّل الدخول عبر مزوّد آخر، فأدر كلمة المرور لديه.",
  ru: "Не удалось подтвердить изменение. Проверьте текущий пароль. Если вы входите через другой сервис, управляйте паролем в нём.",
  uk: "Не вдалося підтвердити зміну. Перевірте поточний пароль. Якщо ви входите через інший сервіс, керуйте паролем у ньому.",
} as const;

/** Same authenticated, current-password-verified RPC for the two self-service screens. */
export default function SelfPasswordForm() {
  const { t, locale } = useI18n();
  const prefix = useId();
  const submitting = useRef(false);
  const [status, setStatus] = useState<"success" | "unconfirmed" | null>(null);
  const mutation = trpc.auth.changePassword.useMutation({ gcTime: 0 });

  return <form aria-labelledby={prefix + "-title"} aria-busy={mutation.isPending}
    action="#" method="post" autoComplete="on" className="border border-hairline bg-white p-5 text-ink"
    onSubmit={async (event) => {
      event.preventDefault();
      if (submitting.current) return;
      const form = event.currentTarget;
      const values = new FormData(form);
      const previousPassword = values.get("current");
      const newPassword = values.get("next");
      if (typeof previousPassword !== "string" || !previousPassword ||
          typeof newPassword !== "string" || newPassword.length < 8) return;

      submitting.current = true;
      setStatus(null);
      form.reset();
      try {
        await mutation.mutateAsync({ current: previousPassword, next: newPassword });
        setStatus("success");
      } catch {
        // Do not show raw error details, or keep passwords in a local draft.
        setStatus("unconfirmed");
      } finally {
        mutation.reset();
        submitting.current = false;
      }
    }}>
    <h2 id={prefix + "-title"} className="text-lg font-semibold">{t("profile.password")}</h2>
    <fieldset disabled={mutation.isPending} className="mt-4 space-y-3">
      <div className="field">
        <label htmlFor={prefix + "-current"}>{t("profile.current")}</label>
        <input id={prefix + "-current"} name="current" type="password" required
          className="input w-full" autoComplete="current-password" />
      </div>
      <div className="field">
        <label htmlFor={prefix + "-next"}>{t("profile.next")}</label>
        <input id={prefix + "-next"} name="next" type="password" required minLength={8}
          className="input w-full" autoComplete="new-password" />
      </div>
    </fieldset>
    {status === "success" && <p role="status" className="mt-4 text-sm text-emerald-800">{t("profile.passwordChanged")}</p>}
    {status === "unconfirmed" && <p role="alert" className="mt-4 text-sm text-destructive">{cannotConfirm[locale]}</p>}
    <button type="submit" disabled={mutation.isPending} className="btn btn--dark mt-5">
      {mutation.isPending ? t("cms.saving") : t("profile.change")}
    </button>
  </form>;
}

import { useEffect, useId, useRef } from "react";
import SelfPasswordForm from "@/components/SelfPasswordForm";
import SelfEmailChangeForm from "@/components/SelfEmailChangeForm";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  name?: string | null;
  email: string;
  onDismiss: () => void;
  /** Jeton de confirmation lu dans l'URL après le clic sur le lien reçu. */
  emailChangeToken?: string | null;
  /** Appelé quand la confirmation a réussi (toutes les sessions sont closes). */
  onEmailConfirmed?: (email: string) => void;
  /** En-tête personnalisé : l'écran public de profil n'affiche pas le titre admin. */
  heading?: string;
};

export default function AdminAccountSecurity({ name, email, onDismiss, emailChangeToken, onEmailConfirmed, heading }: Props) {
  const { t } = useI18n();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    panel.showModal();
    panel.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')?.focus();
    return () => { if (panel.open) panel.close(); };
  }, []);

  function dismiss() {
    if (dialog.current?.open) dialog.current.close();
    onDismiss();
  }

  return <dialog ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); dismiss(); }}
    className="m-auto max-h-[85dvh] w-[min(94vw,34rem)] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-0 text-ink shadow-xl backdrop:bg-slate-950/60">
    <div className="space-y-3 p-3 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="font-display text-xl font-semibold">{heading ?? t("profile.title")}</h2>
        <button type="button" className="btn btn--ghost btn--sm min-h-10 text-ink" onClick={dismiss}>{t("cms.close")}</button>
      </div>
      <dl className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm">
        {name && <div>
          <dt className="font-semibold">{t("profile.name")}</dt>
          <dd className="break-words"><bdi>{name}</bdi></dd>
        </div>}
        <div>
          <dt className="font-semibold">{t("adm.email")}</dt>
          <dd className="break-all"><bdi>{email}</bdi></dd>
        </div>
      </dl>
      <SelfEmailChangeForm email={email} token={emailChangeToken} onConfirmed={onEmailConfirmed} />
      <SelfPasswordForm />
    </div>
  </dialog>;
}

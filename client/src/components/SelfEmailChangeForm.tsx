import { useId, useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { normalizeEmailChangeAddress, sameEmailChangeAddress } from "@shared/email-change";

type Props = {
  /** Adresse actuelle du compte, en lecture seule dans le récapitulatif. */
  email: string;
  /** Jeton reçu par courrier, lu dans l'URL par l'écran parent. */
  token?: string | null;
  /** Appelé quand la confirmation a réussi : toutes les sessions sont closes. */
  onConfirmed?: (email: string) => void;
};

type Status =
  | { kind: "idle" }
  | { kind: "sent"; email: string }
  | { kind: "error"; message: string }
  | { kind: "confirmed"; email: string };

/**
 * Changement de sa propre adresse e-mail.
 *
 * Deux temps : la demande (mot de passe actuel + nouvelle adresse saisie deux
 * fois) puis la confirmation par le lien reçu sur la nouvelle boîte. L'écran
 * ne renvoie jamais le jeton à l'utilisateur : il vient de l'URL, et le
 * serveur seul décide s'il est valable.
 */
export default function SelfEmailChangeForm({ email, token, onConfirmed }: Props) {
  const { t } = useI18n();
  const prefix = useId();
  const submitting = useRef(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const request = trpc.emailChange.request.useMutation({ gcTime: 0 });
  const confirm = trpc.emailChange.confirm.useMutation({ gcTime: 0 });

  function messageFor(reason: string | undefined): string {
    switch (reason) {
      case "CONFLICT": return t("profile.emailTaken");
      case "TOO_MANY_REQUESTS": return t("profile.emailThrottled");
      case "FORBIDDEN": return t("profile.emailWrongAccount");
      case "BAD_GATEWAY": return t("profile.emailMailFailed");
      case "UNAUTHORIZED": return t("profile.emailRecentAuth");
      case "BAD_REQUEST": return token ? t("profile.emailTokenExpired") : t("profile.emailInvalid");
      case "same-address": return t("profile.emailSame");
      case "address-taken": return t("profile.emailTaken");
      case "recent-auth": return t("profile.emailRecentAuth");
      case "resend-too-soon": return t("profile.emailThrottled");
      case "expired": return t("profile.emailTokenExpired");
      case "used": return t("profile.emailTokenUsed");
      case "wrong-account": return t("profile.emailWrongAccount");
      case "mail-not-sent": return t("profile.emailMailFailed");
      case "invalid": return t("profile.emailInvalid");
      default: return t("profile.emailInvalid");
    }
  }

  const busy = request.isPending || confirm.isPending;

  return <form aria-labelledby={prefix + "-title"} aria-busy={busy}
    action="#" method="post" autoComplete="on" noValidate
    className="border border-hairline bg-white p-5 text-ink"
    onSubmit={async (event) => {
      event.preventDefault();
      if (token || submitting.current) return;
      const form = event.currentTarget;
      const values = new FormData(form);
      const newEmail = String(values.get("newEmail") ?? "");
      const confirmEmail = String(values.get("confirmEmail") ?? "");
      const currentPassword = String(values.get("currentPassword") ?? "");
      const normalized = normalizeEmailChangeAddress(newEmail);
      if (!normalized) { setStatus({ kind: "error", message: t("profile.emailInvalid") }); return; }
      if (!sameEmailChangeAddress(newEmail, confirmEmail)) {
        setStatus({ kind: "error", message: t("profile.emailMismatch") });
        return;
      }
      if (!currentPassword) { setStatus({ kind: "error", message: t("profile.emailRecentAuth") }); return; }

      submitting.current = true;
      setStatus({ kind: "idle" });
      try {
        await request.mutateAsync({ newEmail: normalized, confirmEmail: normalized, currentPassword });
        form.reset();
        setStatus({ kind: "sent", email: normalized });
      } catch (error) {
        const reason = (error as { data?: { code?: string } } | undefined)?.data?.code;
        setStatus({ kind: "error", message: messageFor(reason) });
      } finally {
        request.reset();
        submitting.current = false;
      }
    }}>
    <h2 id={prefix + "-title"} className="text-lg font-semibold">{t("profile.email")}</h2>
    {!token && <p className="mt-1 text-sm text-slate-600">{t("profile.emailHint")}</p>}

    <dl className="mt-3 rounded-lg border border-slate-200 p-3 text-sm">
      <dt className="font-semibold">{t("profile.emailCurrent")}</dt>
      <dd className="break-all"><bdi>{email}</bdi></dd>
    </dl>

    {!token && <fieldset disabled={busy} className="mt-4 space-y-3">
      <div className="field">
        <label htmlFor={prefix + "-new"}>{t("profile.emailNew")}</label>
        <input id={prefix + "-new"} name="newEmail" type="email" required
          inputMode="email" autoComplete="email" dir="ltr"
          maxLength={254} className="input w-full" />
      </div>
      <div className="field">
        <label htmlFor={prefix + "-confirm"}>{t("profile.emailConfirm")}</label>
        <input id={prefix + "-confirm"} name="confirmEmail" type="email" required
          inputMode="email" autoComplete="email" dir="ltr"
          maxLength={254} className="input w-full" />
      </div>
      <div className="field">
        <label htmlFor={prefix + "-password"}>{t("profile.emailPassword")}</label>
        <input id={prefix + "-password"} name="currentPassword" type="password" required
          autoComplete="current-password" className="input w-full" />
      </div>
    </fieldset>}

    {status.kind === "sent" && <p role="status" className="mt-4 text-sm text-emerald-800">
      {t("profile.emailPending").replace("{email}", status.email).replace("{minutes}", "30")}
    </p>}
    {status.kind === "confirmed" && <p role="status" className="mt-4 text-sm text-emerald-800">
      {t("profile.emailChanged")}
      <a className="btn btn--primary mt-3" href="/login">{t("auth.login")}</a>
    </p>}
    {status.kind === "error" && <p role="alert" className="mt-4 text-sm text-destructive">{status.message}</p>}

    {!token && <button type="submit" disabled={busy} className="btn btn--dark mt-5">
      {busy ? t("cms.saving") : t("profile.emailSend")}
    </button>}

    {token && status.kind !== "confirmed" && <button type="button" disabled={busy}
      className="btn btn--primary mt-4"
      onClick={async () => {
        if (submitting.current) return;
        submitting.current = true;
        try {
          const result = await confirm.mutateAsync({ token });
          setStatus({ kind: "confirmed", email: result.email });
          onConfirmed?.(result.email);
        } catch (error) {
          const reason = (error as { data?: { code?: string } } | undefined)?.data?.code;
          setStatus({ kind: "error", message: messageFor(reason) });
        } finally {
          confirm.reset();
          submitting.current = false;
        }
      }}>
      {t("profile.emailChange")}
    </button>}
  </form>;
}

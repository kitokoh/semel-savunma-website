import { useState } from "react";
import { trpc } from "@/_core/trpc";

// Fournisseurs de connexion proposés d'emblée. Les identifiants se saisissent
// ici et sont stockés chiffrés : un fournisseur n'apparaît sur la page de
// connexion que lorsque son identifiant client ET son secret sont enregistrés.
const SUGGESTIONS = [
  { provider: "google", label: "Google", hint: "console.cloud.google.com → Identifiants OAuth 2.0" },
  { provider: "facebook", label: "Facebook", hint: "developers.facebook.com → Connexion Facebook" },
  { provider: "microsoft", label: "Microsoft", hint: "entra.microsoft.com → Inscriptions d'applications" },
  { provider: "apple", label: "Apple", hint: "developer.apple.com → Identifiers → Services ID" },
  { provider: "github", label: "GitHub", hint: "github.com/settings/developers → OAuth Apps" },
  { provider: "linkedin", label: "LinkedIn", hint: "linkedin.com/developers → Auth" },
  { provider: "twitter", label: "X", hint: "developer.x.com → Apps → OAuth 2.0" },
  { provider: "yandex", label: "Yandex", hint: "oauth.yandex.com → Créer une application" },
  { provider: "custom", label: "Autre fournisseur", hint: "Adresses OIDC saisies à la main" },
] as const;

type ProviderRow = {
  provider: string;
  label: string;
  configured: boolean;
  enabled: boolean;
  clientId: string;
  hasSecret: boolean;
  scope: string;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  redirectUri: string;
};

export default function AdminLoginProviders() {
  const utils = trpc.useUtils();
  const providers = trpc.oauth.providers.useQuery();
  const save = trpc.oauth.save.useMutation({
    onSuccess: async () => {
      await utils.oauth.providers.invalidate();
    },
  });

  const rows = (providers.data ?? []) as ProviderRow[];
  const known = new Set(rows.map((r) => r.provider));
  const all = [
    ...SUGGESTIONS.map((s) => ({ ...s, row: rows.find((r) => r.provider === s.provider) })),
    ...rows.filter((r) => !SUGGESTIONS.some((s) => s.provider === r.provider)).map((r) => ({ provider: r.provider, label: r.label, hint: "", row: r })),
  ];

  return (
    <div className="space-y-4 text-paper">
      <div className="border border-paper/15 bg-steel p-5">
        <h2 className="font-display text-lg font-semibold">Connexion des clients</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-paper/60">
          Un client peut créer un compte avec son adresse e-mail, ou se connecter avec un fournisseur
          ci-dessous. Les identifiants sont chiffrés en base et ne quittent jamais le serveur. Un fournisseur
          apparaît sur la page de connexion dès que son identifiant client et son secret sont enregistrés.
        </p>
        {known.size === 0 && !providers.isLoading && (
          <p className="mt-3 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            Aucun fournisseur configuré pour l'instant : seule la connexion par e-mail fonctionne.
          </p>
        )}
      </div>

      {all.map((entry) => (
        <ProviderCard
          key={entry.provider}
          provider={entry.provider}
          label={entry.label}
          hint={entry.hint}
          row={entry.row}
          saving={save.isPending}
          onSave={(values) => save.mutateAsync({ provider: entry.provider, ...values })}
        />
      ))}
    </div>
  );
}

function ProviderCard({
  provider,
  label,
  hint,
  row,
  saving,
  onSave,
}: {
  provider: string;
  label: string;
  hint: string;
  row?: ProviderRow;
  saving: boolean;
  onSave: (values: {
    clientId?: string;
    secret?: string;
    enabled?: boolean;
    scope?: string;
    authorizeUrl?: string;
    tokenUrl?: string;
    userInfoUrl?: string;
    redirectUri?: string;
  }) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [clientId, setClientId] = useState(row?.clientId ?? "");
  const [secret, setSecret] = useState("");
  const [scope, setScope] = useState(row?.scope ?? "");
  const [authorizeUrl, setAuthorizeUrl] = useState(row?.authorizeUrl ?? "");
  const [tokenUrl, setTokenUrl] = useState(row?.tokenUrl ?? "");
  const [userInfoUrl, setUserInfoUrl] = useState(row?.userInfoUrl ?? "");
  const [redirectUri, setRedirectUri] = useState(row?.redirectUri ?? "");
  const [done, setDone] = useState<string | null>(null);

  const configured = Boolean(row?.configured);
  const redirect = row?.redirectUri ?? `/api/auth/${provider}/callback`;

  async function submit() {
    setDone(null);
    try {
      await onSave({
        clientId,
        ...(secret.trim() ? { secret: secret.trim() } : {}),
        scope,
        authorizeUrl,
        tokenUrl,
        userInfoUrl,
        redirectUri,
      });
      setSecret("");
      setDone("Enregistré.");
    } catch (e) {
      setDone(e instanceof Error ? e.message : "Échec de l'enregistrement.");
    }
  }

  async function toggle() {
    await onSave({ enabled: !row?.enabled });
  }

  return (
    <div className="border border-paper/15 bg-steel/60">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-paper/10 font-display text-sm font-bold">{label.slice(0, 1).toUpperCase()}</span>
          <div>
            <p className="text-sm font-semibold">{label}</p>
            <p className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-paper/40">
              {configured ? (row?.enabled ? "actif" : "enregistré, désactivé") : "non configuré"}
            </p>
          </div>
        </div>
        <span className={`h-2 w-2 rounded-full ${configured ? (row?.enabled ? "bg-emerald-400" : "bg-amber-400") : "bg-paper/20"}`} />
      </button>

      {open && (
        <div className="space-y-3 border-t border-paper/10 px-5 py-4">
          {hint && <p className="text-xs text-paper/40">{hint}</p>}

          <label className="block text-xs text-paper/60">
            Identifiant client (client id)
            <input value={clientId} onChange={(e) => setClientId(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 text-sm text-paper" />
          </label>

          <label className="block text-xs text-paper/60">
            Secret client {row?.hasSecret && <span className="text-emerald-300">(enregistré — laissez vide pour le conserver)</span>}
            <input value={secret} onChange={(e) => setSecret(e.target.value)} type="password" dir="ltr" autoComplete="off" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 text-sm text-paper" />
          </label>

          <label className="block text-xs text-paper/60">
            Adresse de retour à déclarer chez le fournisseur
            <input value={redirectUri} onChange={(e) => setRedirectUri(e.target.value)} placeholder={redirect} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
          </label>

          {provider === "custom" && (
            <>
              <label className="block text-xs text-paper/60">
                Adresse d'autorisation
                <input value={authorizeUrl} onChange={(e) => setAuthorizeUrl(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
              </label>
              <label className="block text-xs text-paper/60">
                Adresse du jeton
                <input value={tokenUrl} onChange={(e) => setTokenUrl(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
              </label>
              <label className="block text-xs text-paper/60">
                Adresse du profil
                <input value={userInfoUrl} onChange={(e) => setUserInfoUrl(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
              </label>
            </>
          )}

          <label className="block text-xs text-paper/60">
            Portées demandées
            <input value={scope} onChange={(e) => setScope(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="button" onClick={submit} disabled={saving} className="btn btn--primary btn--sm">
              Enregistrer
            </button>
            {configured && (
              <button type="button" onClick={toggle} disabled={saving} className="border border-paper/25 px-3 py-2 text-xs text-paper/70 hover:border-paper/40 hover:text-paper">
                {row?.enabled ? "Désactiver" : "Activer"}
              </button>
            )}
            {done && <span className="text-xs text-paper/60">{done}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { DISPLAY_KEY, parseDisplay, VEHICLES, type Display, type Vehicle } from "@shared/vehicle-display";
import { Assembly } from "@/components/VehicleExplorer";
import { DocumentSettings } from "./DocumentSettings";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "../AdminDashboard";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

/**
 * Réglages dont une valeur vide casserait l'affichage public : ils sont
 * signalés dans l'écran et le compteur d'enregistrement les distingue.
 */
const REQUIRED_KEYS = new Set([
  "company.legal",
  "company.ncage",
  "contact.email",
  "contact.phone",
  "contact.address",
]);

type SettingRow = {
  id: string;
  key: string;
  value: string;
  label: string | null;
  group: string;
  kind: string;
};

const GROUP_LABELS: Record<string, string> = {
  contact: "Coordonnées",
  social: "Réseaux sociaux",
  company: "Entreprise",
  email: "E-mails et notifications",
  general: "Général",
  seo: "Référencement et vérification du domaine",
  reviews: "Avis clients",
  commercial: "Parcours commercial",
};


const viewText = {
  fr:["Véhicules interactifs","Accueil classique","Vue éclatée","Les deux au choix","Véhicule à la une","Activer aussi sur les pages et catégories sélectionnées","Enregistrer la présentation","Présentation enregistrée","Enregistrement impossible. Réessayez.","Aperçu interactif","Les deux à la suite","Rendu du véhicule"],
  en:["Interactive vehicles","Classic home","Exploded view","Let visitors switch","Featured vehicle","Also enable on selected pages and categories","Save display","Display saved","Could not save. Try again.","Interactive preview","Show both in sequence","Vehicle rendering"],
  tr:["Etkileşimli araçlar","Klasik ana sayfa","Patlatılmış görünüm","Ziyaretçi seçsin","Öne çıkan araç","Seçilen sayfa ve kategorilerde de etkinleştir","Görünümü kaydet","Görünüm kaydedildi","Kaydedilemedi. Tekrar deneyin.","Etkileşimli önizleme","İkisini alt alta göster","Araç görünümü"],
  ru:["Интерактивная техника","Обычная главная","Разнесённый вид","Оба варианта","Главная модель","Включить для выбранных страниц и категорий","Сохранить вид","Вид сохранён","Ошибка. Повторите попытку.","Предпросмотр","Оба друг под другом","Вид техники"],
  uk:["Інтерактивна техніка","Звичайна головна","Рознесений вигляд","Обидва варіанти","Головна модель","Увімкнути для вибраних сторінок і категорій","Зберегти вигляд","Вигляд збережено","Помилка. Спробуйте ще раз.","Попередній перегляд","Обидва один під одним","Вигляд техніки"],
  ar:["المركبات التفاعلية","الرئيسية التقليدية","عرض تفكيكي","يختار الزائر","المركبة الرئيسية","التفعيل أيضًا على الصفحات والفئات المحددة","حفظ العرض","تم حفظ العرض","تعذر الحفظ. أعد المحاولة.","معاينة تفاعلية","العرضان بالتتابع","عرض المركبة"],
};

function VehicleOptions({raw}:{raw?:string}) {
  const {locale} = useI18n();
  const permissions = trpc.admin.privileges.useQuery();
  const utils = trpc.useUtils();
  const [draft, setDraft] = useState<Display>();
  const save = trpc.cms.saveVehicleDisplay.useMutation({
    onSuccess:async()=>{
      await Promise.all([utils.cms.publicSettings.invalidate(),utils.cms.adminSettings.invalidate()]);
      setDraft(undefined);
    }
  });
  if(!permissions.data?.superAdmin) return null;
  const options = draft ?? parseDisplay(raw);
  const l = viewText[locale] ?? viewText.en;
  const modes = ["classic","interactive","both","stacked"] as const;
  const modeLabel = (mode: Display["mode"]) => mode === "stacked" ? l[10] : l[1+modes.indexOf(mode)];
  const vehicle = VEHICLES.find(v=>v.id===options.featured) ?? VEHICLES[0];
  const change = (patch:Partial<Display>) => { save.reset();setDraft({...options,...patch}); };
  return <details id="vehicle-options" className="mb-5 rounded-lg border border-white/15 bg-white/[0.03] text-paper">
    <summary className="cursor-pointer px-4 py-4 font-medium">{l[0]} <span className="ms-2 text-xs text-cyan-200">{modeLabel(options.mode)}</span></summary>
    <div className="grid gap-5 px-4 pb-5 lg:grid-cols-2">
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        <div className="flex flex-wrap gap-2">
          {modes.map(mode=><button key={mode} type="button"
            data-mode={mode} aria-pressed={mode===options.mode}
            onClick={()=>change({mode})}
            className="rounded border border-white/20 px-3 py-2 text-sm aria-pressed:border-cyan-200 aria-pressed:bg-cyan-200 aria-pressed:text-slate-950">{modeLabel(mode)}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label={l[11]}>
          <span className="me-1">{l[11]}</span>
          {(["diagram","studio"] as const).map(renderer=><button key={renderer} type="button" data-renderer={renderer}
            className="rounded border border-white/20 px-4 py-2 aria-pressed:bg-cyan-200 aria-pressed:text-slate-950"
            aria-pressed={(options.renderer??"diagram")===renderer} onClick={()=>change({renderer})}>
            {renderer==="studio"?"3D":"2D"}
          </button>)}
        </div>
        <label className="block text-sm">{l[4]}
          <select value={vehicle.id} onChange={e=>change({featured:e.currentTarget.value as Vehicle["id"]})}
            className="mt-1 block w-full rounded border border-white/25 bg-slate-900 px-3 py-2 text-white">
            {VEHICLES.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </label>
        <fieldset>
          <legend className="mb-2 text-sm text-slate-300">{l[5]}</legend>
          <div className="grid gap-1 sm:grid-cols-2">
            {VEHICLES.map(v=><label className="flex items-center gap-2 py-1 text-sm" key={v.id}>
              <input type="checkbox" value={v.id} checked={options.enabled.includes(v.id)}
                onChange={e=>change({enabled:e.target.checked?[...options.enabled,v.id]:options.enabled.filter(id=>id!==v.id)})}/>
              <bdi>{v.name}</bdi></label>)}
          </div>
        </fieldset>
        <button type="button" data-save-vehicles disabled={!draft||save.isPending}
          onClick={()=>save.mutate(options)} className="rounded bg-cyan-200 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{l[6]}</button>
        <p role="status" className={save.isError?"text-red-200":"text-emerald-200"}>{save.isError?l[8]:save.isSuccess?l[7]:""}</p>
      </fieldset>
      <div className="min-w-0">
        <p className="mb-2 text-sm text-slate-300">{l[9]} · {vehicle.name}</p>
        <Assembly key={vehicle.id} vehicle={vehicle} renderer={options.renderer??"diagram"}/>
      </div>
    </div>
  </details>;
}

export default function AdminSettings() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.cms.adminSettings.useQuery();
  const emailStatus = trpc.cms.emailDeliveryStatus.useQuery();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");

  const save = trpc.cms.saveSettings.useMutation({
    onSuccess: (r) => {
      setMsg({ ok: true, text: `${t("cms.settingsSaved")} (${r.changed})` });
      setDraft({});
      utils.cms.adminSettings.invalidate();
      utils.cms.publicSettings.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });
  const savePublicSearch = trpc.cms.savePublicSearchSettings.useMutation({
    onSuccess: (r) => {
      setMsg({ ok: true, text: `${t("cms.settingsSaved")} (${r.changed})` });
      setDraft({});
      utils.cms.adminSettings.invalidate();
      utils.cms.publicSettings.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });
  const saveCommercial = trpc.cms.saveCommercialSettings.useMutation({
    onSuccess: (r) => {
      setMsg({ ok: true, text: `${t("cms.settingsSaved")} (${r.changed})` });
      setDraft({});
      utils.cms.adminSettings.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });
  const testEmail = trpc.cms.sendTestEmail.useMutation({
    onSuccess: (r) => setMsg({ ok: r.sent, text: r.sent ? "E-mail de test envoyé." : r.detail }),
    onError: (e) => setMsg({ ok: false, text: e.message || "Impossible d'envoyer l'e-mail de test." }),
  });

  const rows = ((list.data ?? []) as SettingRow[]).filter(row => row.key !== DISPLAY_KEY);

  // Initialise le brouillon quand les données arrivent.
  useEffect(() => {
    if (!list.data) return;
    setDraft(Object.fromEntries(list.data.map((r) => [r.key, r.value])));
  }, [list.data]);

  const groups = useMemo(() => {
    const map = new Map<string, SettingRow[]>();
    for (const r of rows) {
      const arr = map.get(r.group) ?? [];
      arr.push(r);
      map.set(r.group, arr);
    }
    return [...map.entries()];
  }, [rows]);

  const dirty = rows.filter((r) => (draft[r.key] ?? r.value) !== r.value);
  // Champs requis vidés dans le brouillon : le site retombera sur la constante
  // compilée, ce qui n'est presque jamais voulu — on le dit avant d'enregistrer.
  const emptiedRequired = dirty.filter((r) => REQUIRED_KEYS.has(r.key) && !(draft[r.key] ?? r.value).trim());

  // Recherche sur le libellé, la clé et la valeur : « telefon » doit trouver le
  // champ même quand son libellé est dans une autre langue.
  const matches = (r: SettingRow) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.label ?? "").toLowerCase().includes(q) ||
      r.key.toLowerCase().includes(q) ||
      (draft[r.key] ?? r.value).toLowerCase().includes(q)
    );
  };

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("cms.settingsTitle")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/50">{t("cms.settingsHint")}</p>
          {list.isSuccess && (
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
              {rows.length} {t("cms.settingsCount")}
              {dirty.length > 0 && (
                <span className="ms-2 text-amber-200/80">
                  · {dirty.length} {t("cms.settingsDirty")}
                </span>
              )}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adm.search")}
            aria-label={t("adm.search")}
            className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
          />
          {dirty.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDraft(Object.fromEntries(rows.map((r) => [r.key, r.value])));
                setMsg(null);
              }}
              className="btn btn--ghost btn--sm text-paper"
            >
              {t("cms.settingsReset")}
            </button>
          )}
          <button
          type="button"
          onClick={() => {
            const publicKeys = new Set([
              "seo.googleVerification", "seo.bingVerification", "reviews.googleUrl",
              "mobile.playStoreUrl", "mobile.appStoreUrl",
            ]);
            const commercialKeys = new Set(["commercial.offerValidityDays", "commercial.quoteDelayMinMinutes", "commercial.quoteDelayMaxMinutes"]);
            const commercialOnly = dirty.length > 0 && dirty.every((row) => commercialKeys.has(row.key));
            const publicOnly = dirty.length > 0 && dirty.every((row) => publicKeys.has(row.key));
            const items = dirty.map((r) => ({
                key: r.key,
                value: draft[r.key] ?? r.value,
                label: r.label,
                group: r.group,
                kind: r.kind as "text" | "textarea" | "email" | "tel" | "url" | "toggle",
              }));
            if (commercialOnly) {
              const value = (key: string) => Number(draft[key] ?? rows.find((row) => row.key === key)?.value);
              const offerValidityDays = value("commercial.offerValidityDays");
              const quoteDelayMinMinutes = value("commercial.quoteDelayMinMinutes");
              const quoteDelayMaxMinutes = value("commercial.quoteDelayMaxMinutes");
              if (!Number.isInteger(offerValidityDays) || offerValidityDays < 1 || offerValidityDays > 180) {
                setMsg({ ok: false, text: "La validité doit être un nombre entier entre 1 et 180 jours." });
              } else if (!Number.isInteger(quoteDelayMinMinutes) || !Number.isInteger(quoteDelayMaxMinutes) ||
                quoteDelayMinMinutes < 1 || quoteDelayMaxMinutes > 30 || quoteDelayMaxMinutes < quoteDelayMinMinutes) {
                setMsg({ ok: false, text: "Le délai doit être compris entre 1 et 30 minutes, avec un maximum supérieur ou égal au minimum." });
              } else saveCommercial.mutate({ offerValidityDays, quoteDelayMinMinutes, quoteDelayMaxMinutes });
            } else if (publicOnly) savePublicSearch.mutate({
              items: items.map((item) => ({ ...item, key: item.key as "seo.googleVerification" | "seo.bingVerification" | "reviews.googleUrl" | "mobile.playStoreUrl" | "mobile.appStoreUrl" })),
            });
            else save.mutate({ items });
          }}
          disabled={dirty.length === 0 || save.isPending || savePublicSearch.isPending || saveCommercial.isPending}
          className="btn btn--primary btn--sm disabled:opacity-40"
        >
          {save.isPending || savePublicSearch.isPending || saveCommercial.isPending ? t("cms.saving") : t("cms.save")}
          {dirty.length > 0 && <span className="ms-2 font-mono text-[0.625rem]">({dirty.length})</span>}
          </button>
        </div>
      </div>

      {emptiedRequired.length > 0 && (
        <p className="mb-4 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
          {emptiedRequired.map((r) => r.label ?? r.key).join(", ")} : champ requis laissé vide.
        </p>
      )}

      {msg && (
        <p
          className={cn(
            "mb-4 border px-3 py-2 text-sm",
            msg.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-red-200",
          )}
        >
          {msg.text}
        </p>
      )}

      {list.isSuccess && <VehicleOptions raw={list.data?.find(row=>row.key===DISPLAY_KEY)?.value}/>}
      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void list.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {/*
        Accès direct aux trois groupes qui portent l'identité publiée sur le
        site : sans eux, il faut chercher « ncage » dans 40 champs pour changer
        un numéro fiscal.
      */}
      <nav className="mb-6 flex flex-wrap items-center gap-2" aria-label="Groupes de réglages">
        {groups.map(([group, all]) => (
          <button
            key={group}
            type="button"
            onClick={() => {
              setSearch("");
              document
                .getElementById(`settings-group-${group}`)
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="border border-paper/15 px-3 py-1.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-paper/60 transition-colors hover:border-brand/50 hover:text-paper"
          >
            {GROUP_LABELS[group] ?? group}
            <span className="ms-1.5 text-paper/30">{all.length}</span>
          </button>
        ))}
      </nav>

      <section className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-paper/12 bg-steel p-4">
        <div>
          <p className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-paper/45">Connexion au service d’e-mail</p>
          <p className={cn("mt-1 text-sm font-medium", emailStatus.data?.configured ? "text-emerald-300" : "text-amber-200")}>
            {emailStatus.isLoading ? "Vérification…" : emailStatus.data?.configured ? "Relais VDS configuré" : "Relais VDS manquant"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-paper/50">
            {emailStatus.data?.configured
              ? `Les alertes sont envoyées à ${emailStatus.data.recipient}.`
              : "Activez le relais local sur le VDS."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => testEmail.mutate()}
          disabled={!emailStatus.data?.configured || testEmail.isPending}
          className="btn btn--ghost btn--sm text-paper disabled:opacity-40"
        >
          {testEmail.isPending ? "Envoi…" : "Envoyer un e-mail de test"}
        </button>
      </section>

      {list.isSuccess && rows.length === 0 && (
        <EmptyState title={t("cms.settingsEmpty")} hint={t("cms.settingsHint")} />
      )}

      <div className="space-y-6">
        {groups.map(([group, all]) => {
          const items = all.filter(r=>r.key!=="email.from").filter(matches);
          if (items.length === 0) return null;
          return (
          <section key={group} id={`settings-group-${group}`} className="scroll-mt-24">
            <h3 className="mb-2 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-brand/80">
              {GROUP_LABELS[group] ?? group}
            </h3>
          {group === "email" && (
            <p className="mb-3 max-w-3xl text-xs leading-relaxed text-paper/45">
              Expéditeurs locaux fixes sur le VDS. Resend est réservé aux campagnes.
            </p>
          )}
          {group === "commercial" && (
            <p className="mb-3 max-w-3xl text-xs leading-relaxed text-paper/45">
              La validité s’applique aux nouvelles offres sans date choisie. Le suivi tarifé est envoyé après un délai aléatoire dans la plage configurée; s’il manque un prix, la demande attend dans la file. Les documents déjà envoyés gardent leur date.
            </p>
          )}
            <div className="space-y-3">
              {items.map((r) => {
                const value = draft[r.key] ?? r.value;
                const isDirty = value !== r.value;
                const multiline = r.kind === "textarea" || value.includes("\n");
                return (
                  <div
                    key={r.key}
                    className={cn("border bg-steel p-3", isDirty ? "border-brand/60" : "border-paper/12")}
                  >
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-sm text-paper/80">
                        {r.label ?? r.key}
                        {REQUIRED_KEYS.has(r.key) && (
                          <span className="ms-1.5 font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-brand/70">
                            requis
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[0.5625rem] text-paper/30" dir="ltr">
                        {r.key}
                      </span>
                    </div>
                    {REQUIRED_KEYS.has(r.key) && !value.trim() && (
                      <p className="mb-1.5 text-xs text-amber-200">
                        Vide : la page publique gardera la valeur compilée du site.
                      </p>
                    )}
                    {r.kind === "toggle" ? (
                      <label className="flex min-h-11 items-center justify-between gap-4 text-sm text-paper/70">
                        <span>{value === "true" ? "Activé" : "Désactivé"}</span>
                        <input
                          type="checkbox"
                          checked={value === "true"}
                          onChange={(e) => setDraft((d) => ({ ...d, [r.key]: String(e.target.checked) }))}
                          className="h-5 w-5 accent-[var(--brand)]"
                        />
                      </label>
                    ) : multiline ? (
                      <textarea
                        value={value}
                        onChange={(e) => setDraft((d) => ({ ...d, [r.key]: e.target.value }))}
                        rows={3}
                        className="w-full resize-y border border-paper/20 bg-ink px-2.5 py-2 text-sm text-paper"
                      />
                    ) : (
                      <input
                        type={r.key.startsWith("commercial.") ? "number" : r.kind === "email" ? "email" : r.kind === "tel" ? "tel" : r.kind === "url" ? "url" : "text"}
                        min={r.key === "commercial.offerValidityDays" ? 1 : r.key.startsWith("commercial.quoteDelay") ? 1 : undefined}
                        max={r.key === "commercial.offerValidityDays" ? 180 : r.key.startsWith("commercial.quoteDelay") ? 30 : undefined}
                        step={r.key.startsWith("commercial.") ? 1 : undefined}
                        value={value}
                        onChange={(e) => setDraft((d) => ({ ...d, [r.key]: e.target.value }))}
                        dir={r.kind === "email" || r.kind === "tel" || r.kind === "url" ? "ltr" : undefined}
                        className="w-full border border-paper/20 bg-ink px-2.5 py-2 text-sm text-paper"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
          );
        })}
        <DocumentSettings />
      </div>
    </AdminShell>
  );
}

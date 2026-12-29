import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";

const labels = {
  fr: {
    title: "Sauvegardes", loading: "Chargement…", unavailable: "Le statut est indisponible. Réessaie dans un instant.",
    enabled: "Programmation activée", disabled: "Programmation en pause",
    ready: "Connexion au stockage vérifiée", notReady: "Configuration du serveur ou du stockage à vérifier",
    help: "Le serveur doit d’abord vérifier Backblaze B2 et les plafonds de dépenses. Les clés restent sur le serveur et dans GitHub, jamais dans cet écran.",
    schedule: "Tous les jours à 01 h 23 UTC. Conservation : 30 jours. Mettre en pause ne supprime aucune copie.",
    activate: "Activer les sauvegardes", pause: "Mettre en pause", restricted: "Seul le super-administrateur peut modifier ce réglage.",
    lastSuccess: "Dernière sauvegarde déclarée terminée", noSuccess: "Aucun succès de sauvegarde déclaré dans le registre.",
    evidence: "Ce statut provient du registre des exécutions, pas d’une restauration vérifiée. La couverture des 30 jours doit être contrôlée séparément.",
    health: { paused: "Programmation en pause", missing: "Alerte : aucune exécution enregistrée", invalid: "Alerte : état ou date de sauvegarde incohérente", running: "Sauvegarde en cours", overdue: "Alerte : exécution en cours depuis au moins 2 h", failed: "Alerte : dernière sauvegarde en échec", skipped: "Alerte : dernière sauvegarde non exécutée", stale: "Alerte : aucun succès depuis au moins 36 h", recent: "Dernière exécution déclarée terminée il y a moins de 36 h" },
    checked: "Dernier contrôle", history: "Historique", empty: "Aucune activité enregistrée.", date: "Date et heure",
    outcome: "Résultat", detail: "Détail", failedSave: "Le réglage n’a pas été enregistré. Actualise et réessaie.",
    events: { running: "En cours", success: "Terminée", failed: "Échec", skipped: "Non exécutée", enabled: "Activée par l’administration", disabled: "Mise en pause par l’administration" },
    reasons: { setup: "Connexion non prête", paused: "Programmation en pause", external_media: "Source des fichiers externes à configurer", budget: "Plafond de stockage atteint", run_failed: "Vérifier les journaux du workflow" },
  },
  en: {
    title: "Backups", loading: "Loading…", unavailable: "Status unavailable. Please try again.",
    enabled: "Schedule enabled", disabled: "Schedule paused",
    ready: "Storage connection verified", notReady: "Server or storage setup needs verification",
    help: "The server must first verify Backblaze B2 and spending caps. Keys stay on the server and in GitHub, not in this screen.",
    schedule: "Daily at 01:23 UTC. Retention: 30 days. Pausing never removes a backup.",
    activate: "Enable backups", pause: "Pause backups", restricted: "Only the super administrator can change this setting.",
    lastSuccess: "Last reported completed backup", noSuccess: "No successful backup reported in the activity ledger.",
    evidence: "This status comes from the execution ledger, not a verified restore. Check 30-day coverage separately.",
    health: { paused: "Schedule paused", missing: "Alert: no execution recorded", invalid: "Alert: inconsistent backup state or date", running: "Backup running", overdue: "Alert: execution running for at least 2 hours", failed: "Alert: last backup failed", skipped: "Alert: last backup was skipped", stale: "Alert: no success for at least 36 hours", recent: "Last execution reported completed less than 36 hours ago" },
    checked: "Last check", history: "History", empty: "No activity recorded.", date: "Date and time",
    outcome: "Result", detail: "Details", failedSave: "The setting was not saved. Refresh and try again.",
    events: { running: "Running", success: "Completed", failed: "Failed", skipped: "Skipped", enabled: "Enabled by administration", disabled: "Paused by administration" },
    reasons: { setup: "Connection not ready", paused: "Schedule paused", external_media: "External file source needs setup", budget: "Storage limit reached", run_failed: "Check workflow logs" },
  },
  tr: {
    title: "Yedeklemeler", loading: "Yükleniyor…", unavailable: "Durum alınamadı. Tekrar deneyin.",
    enabled: "Zamanlama etkin", disabled: "Zamanlama duraklatıldı",
    ready: "Depolama bağlantısı doğrulandı", notReady: "Sunucu veya depolama yapılandırması doğrulanmalı",
    help: "Sunucu önce Backblaze B2 bağlantısını ve harcama sınırlarını doğrulamalıdır. Anahtarlar sunucuda ve GitHub’da kalır.",
    schedule: "Her gün 01:23 UTC. Saklama süresi: 30 gün. Duraklatmak yedekleri silmez.",
    activate: "Yedeklemeyi etkinleştir", pause: "Duraklat", restricted: "Bu ayarı yalnızca üst düzey yönetici değiştirebilir.",
    lastSuccess: "Tamamlandığı bildirilen son yedekleme", noSuccess: "Etkinlik kayıtlarında başarılı yedekleme bildirilmedi.",
    evidence: "Bu durum yürütme kayıtlarına dayanır, doğrulanmış bir geri yükleme değildir. 30 günlük kapsamı ayrıca kontrol edin.",
    health: { paused: "Zamanlama duraklatıldı", missing: "Uyarı: kayıtlı yürütme yok", invalid: "Uyarı: tutarsız yedekleme durumu veya tarihi", running: "Yedekleme sürüyor", overdue: "Uyarı: yürütme en az 2 saattir sürüyor", failed: "Uyarı: son yedekleme başarısız", skipped: "Uyarı: son yedekleme atlandı", stale: "Uyarı: en az 36 saattir başarı yok", recent: "Son yürütmenin 36 saatten kısa süre önce tamamlandığı bildirildi" },
    checked: "Son kontrol", history: "Geçmiş", empty: "Henüz kayıt yok.", date: "Tarih ve saat",
    outcome: "Sonuç", detail: "Ayrıntı", failedSave: "Ayar kaydedilmedi. Sayfayı yenileyip tekrar deneyin.",
    events: { running: "Sürüyor", success: "Tamamlandı", failed: "Başarısız", skipped: "Atlandı", enabled: "Yönetim tarafından etkinleştirildi", disabled: "Yönetim tarafından duraklatıldı" },
    reasons: { setup: "Bağlantı hazır değil", paused: "Zamanlama duraklatıldı", external_media: "Harici dosya kaynağı yapılandırılmalı", budget: "Depolama sınırına ulaşıldı", run_failed: "İş akışı günlüklerini kontrol edin" },
  },
  uk: {
    title: "Резервні копії", loading: "Завантаження…", unavailable: "Статус недоступний. Спробуйте ще раз.",
    enabled: "Розклад увімкнено", disabled: "Розклад призупинено",
    ready: "З'єднання зі сховищем перевірено", notReady: "Потрібно перевірити налаштування сервера або сховища",
    help: "Спочатку сервер має перевірити Backblaze B2 і ліміти витрат. Ключі залишаються на сервері та в GitHub, а не в цьому екрані.",
    schedule: "Щодня о 01:23 UTC. Зберігання: 30 днів. Призупинення не видаляє жодної копії.",
    activate: "Увімкнути резервне копіювання", pause: "Призупинити", restricted: "Лише суперадміністратор може змінити це налаштування.",
    lastSuccess: "Остання резервна копія, позначена як завершена", noSuccess: "У журналі подій немає успішно завершеної резервної копії.",
    evidence: "Цей статус походить із журналу виконань, а не з перевіреного відновлення. Покриття за 30 днів потрібно перевіряти окремо.",
    health: { paused: "Розклад призупинено", missing: "Попередження: виконань не зафіксовано", invalid: "Попередження: некоректний стан або дата резервної копії", running: "Резервне копіювання триває", overdue: "Попередження: виконання триває щонайменше 2 години", failed: "Попередження: остання резервна копія завершилася помилкою", skipped: "Попередження: останню резервну копію пропущено", stale: "Попередження: немає успіху щонайменше 36 годин", recent: "Останнє виконання позначено як завершене менш ніж 36 годин тому" },
    checked: "Остання перевірка", history: "Історія", empty: "Подій ще немає.", date: "Дата й час",
    outcome: "Результат", detail: "Деталі", failedSave: "Налаштування не збережено. Оновіть сторінку й спробуйте знову.",
    events: { running: "Виконується", success: "Завершено", failed: "Помилка", skipped: "Пропущено", enabled: "Увімкнено адміністратором", disabled: "Призупинено адміністратором" },
    reasons: { setup: "З'єднання не готове", paused: "Розклад призупинено", external_media: "Потрібно налаштувати зовнішнє джерело файлів", budget: "Досягнуто ліміту сховища", run_failed: "Перевірте журнали workflow" },
  },
} as const;

export function productionBackupTabLabel(locale: string) {
  return (labels[locale as keyof typeof labels] ?? labels.en).title;
}

export default function ProductionBackupPanel() {
  const { locale } = useI18n();
  const copy = labels[locale as keyof typeof labels] ?? labels.en;
  const utils = trpc.useUtils();
  const status = trpc.integrations.productionBackupStatus.useQuery(undefined, { refetchInterval: 30_000 });
  const save = trpc.integrations.setProductionBackupEnabled.useMutation({
    onSettled: () => utils.integrations.productionBackupStatus.invalidate(),
  });
  if (status.isLoading) return <p role="status" className="text-paper/60">{copy.loading}</p>;
  if (!status.data || status.isError) return <p role="alert" className="text-amber-200">{copy.unavailable}</p>;
  const { enabled, ready, canManage, checkedAt, activity, executionHealth } = status.data;
  const state = executionHealth?.state ?? "invalid";
  const needsAttention = state !== "recent" && state !== "running" && state !== "paused";
  const format = (date: Date) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(date));

  return (
    <section className="space-y-4 border border-paper/15 bg-steel p-5 text-paper">
      <h3 className="font-display text-xl">{copy.title}</h3>
      <p className="text-sm text-paper/75">{copy.schedule}</p>
      <p role="status" className="text-sm">{enabled ? copy.enabled : copy.disabled} · {ready ? copy.ready : copy.notReady}</p>
      <div className="space-y-2 border border-paper/15 p-3 text-sm">
        <p role={needsAttention ? "alert" : "status"} className={needsAttention ? "font-semibold text-amber-200" : "font-semibold"}>{copy.health[state]}</p>
        {executionHealth?.lastReportedSuccessAt ? <p>{copy.lastSuccess} : <time dateTime={new Date(executionHealth.lastReportedSuccessAt).toISOString()}>{format(executionHealth.lastReportedSuccessAt)}</time></p> : <p>{copy.noSuccess}</p>}
        <p className="text-paper/65">{copy.evidence}</p>
      </div>
      <p className="text-sm text-paper/65">{copy.help}</p>
      {checkedAt && <p className="text-sm text-paper/65">{copy.checked} : <time dateTime={new Date(checkedAt).toISOString()}>{format(checkedAt)}</time></p>}
      {canManage ? (
        <button type="button" className="btn btn--primary btn--sm" disabled={save.isPending || (!enabled && !ready)}
          onClick={() => save.mutate({ enabled: !enabled })}>{enabled ? copy.pause : copy.activate}</button>
      ) : <p className="text-sm text-paper/65">{copy.restricted}</p>}
      {save.isError && <p role="alert" className="text-amber-200">{copy.failedSave}</p>}
      <h4 className="pt-3 font-semibold">{copy.history}</h4>
      {activity.length === 0 ? <p className="text-sm text-paper/65">{copy.empty}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <caption className="sr-only">{copy.history}</caption>
            <thead><tr>{[copy.date, copy.outcome, copy.detail].map((label) => <th scope="col" key={label} className="border-b border-paper/15 p-2 text-start">{label}</th>)}</tr></thead>
            <tbody>{activity.map((item) => (
              <tr key={item.id}>
                <td className="border-b border-paper/10 p-2"><time dateTime={new Date(item.startedAt).toISOString()}>{format(item.startedAt)}</time></td>
                <td className="border-b border-paper/10 p-2">{copy.events[item.status]}</td>
                <td className="border-b border-paper/10 p-2">{item.reason ? copy.reasons[item.reason] : ""}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

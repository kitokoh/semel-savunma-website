import { useMemo, useState } from "react";
import { Download, FileText, Search, Trash2, Upload } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { downloadBase64File } from "@/lib/downloadXlsx";
import { EmptyState, Spinner } from "@/components/ui-kit";

const MAX = 5 * 1024 * 1024;

const copy = {
  fr: { title: "Supports de communication", intro: "Déposez des documents PDF (procédures, présentations, modèles) pour les retrouver rapidement.", search: "Rechercher un support…", category: "Catégorie", all: "Toutes les catégories", name: "Titre", file: "Fichier PDF", upload: "Ajouter le PDF", uploading: "Envoi…", download: "Télécharger", remove: "Supprimer", confirm: "Supprimer ce support PDF ?", empty: "Aucun support de communication pour le moment.", none: "Aucun résultat.", size: "Taille", date: "Ajouté le", tooBig: "Le fichier dépasse 5 Mo.", badType: "Seuls les fichiers PDF sont acceptés.", pick: "Choisissez un fichier PDF.", saved: "Support enregistré.", deleted: "Support supprimé." },
  en: { title: "Communication documents", intro: "Upload PDF documents (procedures, presentations, templates) so you can find and download them quickly.", search: "Search documents…", category: "Category", all: "All categories", name: "Title", file: "PDF file", upload: "Add PDF", uploading: "Uploading…", download: "Download", remove: "Delete", confirm: "Delete this PDF document?", empty: "No communication documents yet.", none: "No results.", size: "Size", date: "Added", tooBig: "The file is larger than 5 MB.", badType: "Only PDF files are accepted.", pick: "Choose a PDF file.", saved: "Document saved.", deleted: "Document deleted." },
  tr: { title: "İletişim belgeleri", intro: "Prosedür, sunum ve şablon gibi PDF belgeleri yükleyip gerektiğinde hızlıca bulun.", search: "Belge ara…", category: "Kategori", all: "Tüm kategoriler", name: "Başlık", file: "PDF dosyası", upload: "PDF ekle", uploading: "Yükleniyor…", download: "İndir", remove: "Sil", confirm: "Bu PDF belge silinsin mi?", empty: "Henüz iletişim belgesi yok.", none: "Sonuç yok.", size: "Boyut", date: "Eklenme", tooBig: "Dosya 5 MB'den büyük.", badType: "Yalnızca PDF dosyaları kabul edilir.", pick: "Bir PDF dosyası seçin.", saved: "Belge kaydedildi.", deleted: "Belge silindi." },
  ar: { title: "مستندات التواصل", intro: "ارفع مستندات PDF (إجراءات، عروض، قوالب) لتجدها وتنزّلها بسرعة عند الحاجة.", search: "ابحث عن مستند…", category: "الفئة", all: "كل الفئات", name: "العنوان", file: "ملف PDF", upload: "إضافة PDF", uploading: "جارٍ الرفع…", download: "تنزيل", remove: "حذف", confirm: "حذف مستند PDF هذا؟", empty: "لا توجد مستندات تواصل بعد.", none: "لا توجد نتائج.", size: "الحجم", date: "تاريخ الإضافة", tooBig: "الملف أكبر من 5 ميغابايت.", badType: "ملفات PDF فقط مقبولة.", pick: "اختر ملف PDF.", saved: "تم حفظ المستند.", deleted: "تم حذف المستند." },
  ru: { title: "Документы для коммуникаций", intro: "Загружайте PDF-документы (процедуры, презентации, шаблоны), чтобы быстро находить и скачивать их.", search: "Искать документ…", category: "Категория", all: "Все категории", name: "Название", file: "Файл PDF", upload: "Добавить PDF", uploading: "Загрузка…", download: "Скачать", remove: "Удалить", confirm: "Удалить этот PDF-документ?", empty: "Документов пока нет.", none: "Нет результатов.", size: "Размер", date: "Добавлен", tooBig: "Файл больше 5 МБ.", badType: "Принимаются только PDF-файлы.", pick: "Выберите PDF-файл.", saved: "Документ сохранён.", deleted: "Документ удалён." },
  uk: { title: "Документи для комунікацій", intro: "Завантажуйте PDF-документи (процедури, презентації, шаблони), щоб швидко знаходити й завантажувати їх.", search: "Шукати документ…", category: "Категорія", all: "Усі категорії", name: "Назва", file: "Файл PDF", upload: "Додати PDF", uploading: "Завантаження…", download: "Завантажити", remove: "Видалити", confirm: "Видалити цей PDF-документ?", empty: "Документів поки немає.", none: "Немає результатів.", size: "Розмір", date: "Додано", tooBig: "Файл більший за 5 МБ.", badType: "Приймаються лише PDF-файли.", pick: "Виберіть PDF-файл.", saved: "Документ збережено.", deleted: "Документ видалено." },
} as const;

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? "").split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error ?? new Error("read"));
    reader.readAsDataURL(file);
  });
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export default function CommunicationSupports() {
  const { locale } = useI18n();
  const t = copy[locale];
  const utils = trpc.useUtils();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Général");
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const list = trpc.communicationSupports.list.useQuery(
    { query: query || undefined, category: categoryFilter || undefined },
    { staleTime: 10_000 },
  );
  const upload = trpc.communicationSupports.upload.useMutation({
    onSuccess: () => {
      setTitle(""); setFile(null); setNotice({ ok: true, text: t.saved });
      void utils.communicationSupports.list.invalidate();
    },
    onError: (e) => setNotice({ ok: false, text: e.message }),
  });
  const download = trpc.communicationSupports.download.useMutation({
    onError: (e) => setNotice({ ok: false, text: e.message }),
  });
  const remove = trpc.communicationSupports.remove.useMutation({
    onSuccess: () => { setNotice({ ok: true, text: t.deleted }); void utils.communicationSupports.list.invalidate(); },
    onError: (e) => setNotice({ ok: false, text: e.message }),
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const row of list.data ?? []) set.add(row.category);
    if (category.trim()) set.add(category.trim());
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [list.data, category]);

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!file) { setNotice({ ok: false, text: t.pick }); return; }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setNotice({ ok: false, text: t.badType }); return;
    }
    if (file.size > MAX) { setNotice({ ok: false, text: t.tooBig }); return; }
    const dataBase64 = await readAsBase64(file);
    await upload.mutateAsync({
      title: title.trim() || file.name.replace(/\.pdf$/i, ""),
      category: category.trim() || "Général",
      filename: file.name,
      dataBase64,
    });
  }

  async function onDownload(id: string) {
    setBusyId(id); setNotice(null);
    try {
      const row = await download.mutateAsync({ id });
      downloadBase64File(row.filename, row.pdfBase64, "application/pdf");
    } finally { setBusyId(null); }
  }

  async function onRemove(id: string) {
    if (!window.confirm(t.confirm)) return;
    setBusyId(id); setNotice(null);
    try { await remove.mutateAsync({ id }); } finally { setBusyId(null); }
  }

  const input = "min-h-11 w-full rounded-lg border border-paper/15 bg-ink/60 px-3 py-2 text-sm text-paper placeholder:text-paper/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

  return <div className="space-y-5">
    <div>
      <h2 className="text-lg font-semibold text-paper">{t.title}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-paper/65">{t.intro}</p>
    </div>

    <form onSubmit={(e) => void onUpload(e)} className="rounded-xl border border-paper/15 bg-paper/[0.03] p-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <label className="block text-sm text-paper/80">
          <span className="mb-1 block text-xs font-medium uppercase tracking-[0.06em] text-paper/55">{t.name}</span>
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.name} maxLength={160} />
        </label>
        <label className="block text-sm text-paper/80">
          <span className="mb-1 block text-xs font-medium uppercase tracking-[0.06em] text-paper/55">{t.category}</span>
          <input className={input} value={category} onChange={(e) => setCategory(e.target.value)} list="communication-support-categories" maxLength={60} />
          <datalist id="communication-support-categories">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </label>
        <label className="block text-sm text-paper/80 md:col-span-2 xl:col-span-1">
          <span className="mb-1 block text-xs font-medium uppercase tracking-[0.06em] text-paper/55">{t.file}</span>
          <input className={cnFileInput} type="file" accept="application/pdf,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={upload.isPending}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-50">
            {upload.isPending ? <Spinner /> : <><Upload size={16} aria-hidden="true" />{t.upload}</>}
          </button>
        </div>
      </div>
      {notice && <p role="status" className={`mt-3 text-sm ${notice.ok ? "text-emerald-300" : "text-amber-200"}`}>{notice.text}</p>}
    </form>

    <div className="flex flex-col gap-3 sm:flex-row">
      <label className="relative block flex-1">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-paper/40" />
        <input className={`${input} ps-9`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} />
      </label>
      <label className="block sm:w-64">
        <span className="sr-only">{t.category}</span>
        <select className={input} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">{t.all}</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
    </div>

    {list.isLoading ? <div className="py-8"><Spinner /></div>
      : list.isError ? <p role="alert" className="text-sm text-amber-200">{list.error.message}</p>
      : (list.data ?? []).length === 0 ? <EmptyState icon={<FileText size={22} />} title={query || categoryFilter ? t.none : t.empty} />
      : <div className="overflow-x-auto rounded-xl border border-paper/15">
          <table className="min-w-full text-left text-sm text-paper">
            <thead className="bg-paper/[0.04] text-xs uppercase tracking-[0.06em] text-paper/55">
              <tr>
                <th className="px-3 py-3">{t.name}</th>
                <th className="px-3 py-3">{t.category}</th>
                <th className="px-3 py-3">{t.size}</th>
                <th className="px-3 py-3">{t.date}</th>
                <th className="px-3 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((row: NonNullable<typeof list.data>[number]) => (
                <tr key={row.id} className="border-t border-paper/10 align-top">
                  <td className="px-3 py-3">
                    <div className="flex items-start gap-2">
                      <FileText size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-soft" />
                      <div className="min-w-0">
                        <p className="font-medium text-paper [overflow-wrap:anywhere]">{row.title}</p>
                        <p className="text-xs text-paper/45 [overflow-wrap:anywhere]">{row.filename}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-paper/75">{row.category}</td>
                  <td className="px-3 py-3 tabular-nums text-paper/75">{formatSize(row.size)}</td>
                  <td className="px-3 py-3 text-paper/75">{new Date(row.createdAt).toLocaleDateString(locale)}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busyId === row.id} onClick={() => void onDownload(row.id)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-paper/20 px-2.5 py-1.5 text-xs text-paper/80 hover:bg-paper/5 disabled:opacity-50">
                        <Download size={14} aria-hidden="true" />{t.download}
                      </button>
                      <button type="button" disabled={busyId === row.id} onClick={() => void onRemove(row.id)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-400/25 px-2.5 py-1.5 text-xs text-red-200 hover:bg-red-500/10 disabled:opacity-50">
                        <Trash2 size={14} aria-hidden="true" />{t.remove}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
  </div>;
}

const cnFileInput = "block w-full rounded-lg border border-paper/15 bg-ink/60 px-3 py-2 text-sm text-paper file:me-3 file:rounded file:border-0 file:bg-paper/10 file:px-3 file:py-1.5 file:text-xs file:text-paper";

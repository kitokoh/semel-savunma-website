// Filtres, recherche et pagination de la liste des contacts de prospection.
export type ContactLike = {
  id: string;
  email: string;
  ownerName?: string | null;
  interest?: string | null;
  status: string;
  qualification?: string | null;
};

export const CONTACT_STATUSES = ["candidate", "pending", "drafted", "approved", "sending", "sent", "failed", "skipped"] as const;

export type ContactFilter = {
  query?: string;
  status?: string;
  qualification?: string;
};

/** Filtre par texte (e-mail, propriétaire, domaine), état et qualification. */
export function filterContacts<T extends ContactLike>(rows: readonly T[], filter: ContactFilter): T[] {
  const query = (filter.query ?? "").trim().toLowerCase();
  return rows.filter((row) => {
    if (filter.status && filter.status !== "all" && row.status !== filter.status) return false;
    if (filter.qualification && filter.qualification !== "all" && (row.qualification ?? "") !== filter.qualification) return false;
    if (!query) return true;
    return [row.email, row.ownerName ?? "", row.interest ?? ""].some((value) => value.toLowerCase().includes(query));
  });
}

export const CONTACTS_PAGE_SIZE = 25;

/** Découpe une liste en pages ; la page est bornée à [1, total]. */
export function paginate<T>(rows: readonly T[], page: number, pageSize = CONTACTS_PAGE_SIZE): { items: T[]; page: number; pages: number; total: number } {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (current - 1) * pageSize;
  return { items: rows.slice(start, start + pageSize), page: current, pages, total };
}

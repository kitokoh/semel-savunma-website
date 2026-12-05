import { useMemo, type ReactNode } from "react";
import { trpc } from "@/_core/trpc";
import { I18nProvider, type ContentMap } from "./I18nProvider";
import { LOCALES, type Locale } from "./dictionary";

/**
 * Charge le contenu éditorial depuis la base et l'injecte dans l'i18n.
 *
 * Le site ne doit jamais rester blanc parce que l'API est lente ou indisponible :
 * tant que la requête n'a pas répondu (ou si elle échoue), `content` est vide et
 * chaque `t()` retombe sur le dictionnaire compilé. C'est aussi ce qui rend le
 * premier rendu instantané — pas d'écran de chargement sur les pages publiques.
 */
export function ContentProvider({ children }: { children: ReactNode }) {
  const query = trpc.cms.publicContent.useQuery(undefined, {
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const content = useMemo<ContentMap>(() => {
    const map: ContentMap = {};
    for (const row of query.data ?? []) {
      if (!(LOCALES as readonly string[]).includes(row.locale)) continue;
      const locale = row.locale as Locale;
      (map[locale] ??= {})[row.key] = row.value;
    }
    return map;
  }, [query.data]);

  return <I18nProvider content={content}>{children}</I18nProvider>;
}

import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { addToBasket, getBasket, isInBasket, removeFromBasket } from "@/lib/basket";
import { cn } from "@/lib/utils";

/**
 * « Ajouter à ma sélection » — la liste de demande du catalogue, comme le
 * « Check your List » de la boutique de référence : un clic ajoute la pièce,
 * un second la retire, et le compteur du bandeau donne accès à la liste
 * complète (quantités, note, envoi de la demande).
 *
 * La sélection reste locale (localStorage) tant que le visiteur n'est pas
 * connecté : elle le suit jusqu'au formulaire de commande, qui demandera la
 * connexion au bon moment — jamais avant, pour ne pas le bloquer en visitant.
 */
export function SelectionButton({ productId, className = "" }: { productId: string; className?: string }) {
  const { t } = useI18n();
  const [inList, setInList] = useState(false);

  useEffect(() => {
    const sync = () => setInList(isInBasket(productId));
    sync();
    window.addEventListener("semel:basket", sync);
    return () => window.removeEventListener("semel:basket", sync);
  }, [productId]);

  return (
    <button
      type="button"
      onClick={() => {
        if (inList) removeFromBasket(productId);
        else addToBasket(productId, 1);
        setInList(isInBasket(productId));
      }}
      aria-pressed={inList}
      className={cn("btn btn--sm", inList ? "btn--dark" : "btn--ghost text-ink", className)}
    >
      {inList ? t("acc.pickAdded") : t("acc.pickAdd")}
    </button>
  );
}

/**
 * Compteur du bandeau : « Ma sélection (3) ». Il n'apparaît que lorsqu'une
 * pièce a été ajoutée ; il mène à la liste (ou à la connexion, qui ramène
 * ensuite sur la liste).
 */
export function SelectionLink({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(getBasket().reduce((n, line) => n + line.quantity, 0));
    sync();
    window.addEventListener("semel:basket", sync);
    return () => window.removeEventListener("semel:basket", sync);
  }, []);

  if (count === 0) return null;

  return (
    <Link
      href="/hesabim/yeni-siparis"
      aria-label={`${t("acc.pickView")} (${count})`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-[0.75rem] font-semibold text-brand transition-colors hover:bg-paper-2",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
      </svg>
      {t("acc.pickCount")}
      <span className="min-w-5 rounded-full bg-brand px-1.5 text-center font-mono text-[0.625rem] leading-5 text-white">
        {count}
      </span>
    </Link>
  );
}

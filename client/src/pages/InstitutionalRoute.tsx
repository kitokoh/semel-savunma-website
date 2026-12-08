import { useRoute } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import Institutional from "./Institutional";
import { INSTITUTIONAL } from "@/content/institutional";

/**
 * Route unique `/kurumsal/:slug` pour les 5 pages institutionnelles du site
 * d'origine : ar-ge, uretim, tedarik, sertifikalar, referanslar.
 */
export default function InstitutionalRoute() {
  const { locale } = useI18n();
  const [, params] = useRoute("/kurumsal/:slug");
  // Quatre langues rédigées (TR/FR/AR/EN) ; le russe, non traduit, retombe sur le TR.
  const pages = INSTITUTIONAL[locale as "tr" | "fr" | "ar" | "en"] ?? INSTITUTIONAL.tr;
  const page = pages.find((p) => p.slug === params?.slug) ?? pages[0];
  return <Institutional page={page} />;
}

import { normalizeTerm, type TermEntry } from "./catalogue-terminologie";

export const languages = ["fr","en","ar","ru","uk"] as const;
type Language = typeof languages[number];
export const field = {fr:"nameFr",en:"nameEn",ar:"nameAr",ru:"nameRu",uk:"nameUk"} as const;
export type Proposal = {code:string; locale:Language; source:string; current:string|null; proposed:string};

// The old Ukrainian dictionary contains Russian and mixed translations.
// Only use reviewed technical terms until the source data is reconciled.
const ukrainian = new Map([
  ["PARÇA KITI", "Набір деталей"],
  ["PANEL VEH", "Панель транспортного засобу"],
  ["SILINDIR", "Циліндр"],
  ["SEAL,PLAIN ENCASED", "Просте ущільнення в обоймі"],
  ["HOSE ASSEMB", "Шланг у зборі"],
  ["HOSE ASSY", "Шланг у зборі"],
  ["HORTUM TERTIBATI, METALIK OLMAYAN", "Неметалевий шланг у зборі"],
  ["HORTUM MONTAJI, METALIK OLMAYAN", "Неметалевий шланг у зборі"],
  ["GEAR,HELICAL", "Косозубе колесо"],
  ["CABLE ASSEM", "Кабель у зборі"],
  ["VALVE,CHECK", "Зворотний клапан"],
  ["FILTRE, SIVI", "Фільтр рідини"],
].map(([key,value]) => [normalizeTerm(key),value] as const));

// Only whole entries are evidence of a verified translation. Even a complete
// word-by-word rendering may reverse the meaning of a technical name.
export function propose(code:string, locale:Language, source:string, current:string|null, terms: Map<string,TermEntry>): Proposal | null {
  const key = normalizeTerm(source);
  const proposed = locale === "uk"
    ? (code === "2520123038636" && key === normalizeTerm("SILINDIR")
      ? "Головний циліндр зчеплення" : ukrainian.get(key))
    : terms.get(key)?.[field[locale]]?.trim();
  if (!source.trim() || !proposed || proposed === current?.trim() || proposed === source.trim()) return null;
  return {code,locale,source,current,proposed};
}
export function reviewKey(p:Proposal) {
  return JSON.stringify([p.code,p.locale,p.source,p.current,p.proposed]);
}
export function canApply(p:Proposal, approved:ReadonlySet<string>) {
  return !p.current?.trim() || approved.has(reviewKey(p));
}

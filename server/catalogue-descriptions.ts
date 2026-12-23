import { FAMILLES, PLATEFORMES } from "../drizzle/data/lexique-catalogue";
import { buildDescription } from "../shared/catalogue-terminologie";

const locales = ["tr","fr","en","ar","ru","uk"] as const;
const families = new Map(Object.entries(FAMILLES));
families.set("transmission", {tr:"Aktarma organları",fr:"Transmission",en:"Transmission",ar:"نقل الحركة",ru:"Трансмиссия",uk:"Трансмісія"});
const platforms = new Map(Object.entries(PLATEFORMES));
type Language = Capitalize<(typeof locales)[number]>;
type Entry = {code:string; category:string; platform:string|null; nsn:string|null; partNumber:string|null}
  & Partial<Record<`name${Language}` | `spec${Language}`,string|null>>;

// Presentation only. Never persist a generated summary over an operator's copy.
export function describeProduct<T extends Entry>(item:T):T {
  const result = {...item};
  const family = families.get(item.category);
  const platform = item.platform?.trim() ?? "";
  const nsn = item.nsn?.trim();
  const reference = nsn && /^\d{4}-\d{2}-\d{3}-\d{4}$/.test(nsn)
    ? "NSN " + nsn : item.partNumber?.trim() ? "P/N " + item.partNumber.trim() : item.code;
  const fields:Entry = result;
  for(const locale of locales){
    const lang = (locale[0].toUpperCase()+locale[1]) as Language;
    if (item[`spec${lang}`]?.trim()) continue;
    fields[`spec${lang}`] = buildDescription({
      name:item[`name${lang}`]?.trim() ?? "",
      family:family?.[locale] ?? "",
      platform:platforms.get(platform)?.[locale] ?? (/^[A-Z0-9./ -]*\d[A-Z0-9./ -]*$/.test(platform) ? platform : ""),
      reference,
    },locale);
  }
  return result;
}

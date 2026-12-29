/** Local catalogue audit only. No credentials, downloads or DML. */
import { execFileSync } from "node:child_process";
import { existsSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { classifyImageProvenance, hasUsablePhoto } from "../shared/catalogue-audit";

const languages = ["fr", "en", "tr", "ar", "ru", "uk"] as const;
type Row = {
  code: string; nsn: string | null; part_number: string | null; image_key: string | null;
  media_present: boolean; descriptions: Array<string | null>; names: Array<string | null>;
};
export const query = `
BEGIN TRANSACTION READ ONLY;
SELECT json_build_object(
  'code',p.code,'nsn',p.nsn,'part_number',p.part_number,'image_key',p.image_key,
  'names',array[p.name_fr,p.name_en,p.name_tr,p.name_ar,p.name_ru,p.name_uk],
  'descriptions',array[p.spec_fr,p.spec_en,p.spec_tr,p.spec_ar,p.spec_ru,p.spec_uk],
  'media_present',exists(SELECT 1 FROM media_blobs m WHERE
     '/media/'||m.media_id::text=p.image_key AND m.content_type LIKE 'image/%' AND length(m.data_base64)>0)
) FROM products p WHERE p.active ORDER BY p.code;
ROLLBACK;
`;

function inside(root: string, path: string) {
  const rel = relative(root, path);
  return rel && !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
}

export function filePresent(root: string, key: string) {
  if (!key.startsWith("/images/") || /[\\:\0?#]/.test(key)) return false;
  const path = resolve(root, key.slice("/images/".length));
  if (!inside(root, path) || !existsSync(path)) return false;
  try {
    const real = realpathSync(path);
    if (!inside(root, real)) return false;
    const stat = statSync(real);
    return stat.isFile() && stat.size > 0;
  } catch { return false; }
}

function counts(values: string[]) {
  const map = new Map<string, number>();
  for (const value of values) if (value) map.set(value, (map.get(value) ?? 0) + 1);
  return map;
}

const normalizedNsn = (value: string | null) => value?.replace(/[-\s]/g, "") ?? "";

export function audit(rows: Row[], present: (key: string) => boolean) {
  const images = counts(rows.map(r => r.image_key?.trim() ?? ""));
  const nsns = counts(rows.map(r => normalizedNsn(r.nsn)));
  const details = rows.map(row => {
    const key = row.image_key?.trim() ?? "";
    const nsn = normalizedNsn(row.nsn);
    const provenance = classifyImageProvenance(key);
    const state = !key ? "missing" :
      key.startsWith("/media/") ? (row.media_present ? "media" : "broken") :
      !key.startsWith("/images/") ? "unverified_path" : present(key) ? "file" : "broken";
    // A filename and the existence of bytes can never prove what is pictured.
    const flags: string[] = [];
    if (!row.code?.trim()) flags.push("code");
    if (!nsn) flags.push("nsn");
    else if (!/^\d{13}$/.test(nsn)) flags.push("nsn_format");
    if ((nsns.get(nsn) ?? 0) > 1) flags.push("shared_nsn");
    if (!row.part_number?.trim()) flags.push("part_number");
    if ((images.get(key) ?? 0) > 1) flags.push("shared_image");
    if (state !== "media" && state !== "file") flags.push(state);
    if (key && !hasUsablePhoto(key)) flags.push("generic_or_hidden");
    if (key && ["kkairis","wbparts","nsnlookup","bing","logo_marque"].includes(provenance.source)) flags.push("brand_to_review");
    for (const [i, locale] of languages.entries()) {
      if (!row.names[i]?.trim()) flags.push("name_" + locale);
      if (!row.descriptions[i]?.trim()) flags.push("description_" + locale);
    }
    return { code: row.code, source: provenance.source, state, flags };
  });
  const byFlag = counts(details.flatMap(row => row.flags));
  const summary = {
    active: rows.length,
    withPhotoOrNsnGap: details.filter(d => d.flags.includes("nsn") || d.state === "missing").length,
    storage: Object.fromEntries(counts(details.map(row => row.state))),
    flags: Object.fromEntries([...byFlag].sort()),
    missingByLanguage: Object.fromEntries(languages.map(language => [language, {
      names: byFlag.get("name_" + language) ?? 0,
      descriptions: byFlag.get("description_" + language) ?? 0,
    }])),
  };
  return { summary, details };
}

export function encodeCsv(values: string[][]) {
  function escape(value: string) {
    const safe = /^\s*[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replace(/[\r\n\t]/g, " ").replaceAll('"', '""') + '"';
  }
  return "\uFEFF" + values.map(row => row.map(escape).join(";")).join("\r\n") + "\r\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== "--csv")) throw Error("Usage: audit-catalogue-local.ts [--csv]");
  const root = realpathSync(resolve(import.meta.dirname, "../client/public/images"));
  const output = execFileSync("docker", [
    "--context", "default", "exec", "-i", "messavunma-db", "sh", "-c",
    'psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d messavunma',
  ], { input: query, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const rows: Row[] = output.trim() ? output.trim().split(/\r?\n/).map(line => JSON.parse(line)) : [];
  const report = audit(rows, key => filePresent(root, key));
  if (args.includes("--csv")) {
    // A new local file only, kept outside the repository.
    const { homedir } = await import("node:os");
    const file = resolve(homedir(), "semel-catalogue-" + Date.now() + ".csv");
    writeFileSync(file, encodeCsv([["code","source","stockage","controles"],
      ...report.details.map(row => [row.code, row.source, row.state, row.flags.join("|")])]),
    { flag: "wx", mode: 0o600 });
    console.error(file);
  }
  console.log(JSON.stringify(report.summary, null, 2));
}

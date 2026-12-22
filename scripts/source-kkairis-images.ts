/**
 * Récupère les photos produit manquantes chez le fournisseur kkairis.com.
 *
 * Le catalogue d'origine vient de kkairis.com : chaque fiche NSN y a une page
 * produit (`/product/<slug>-nsn<NSN>/`) avec sa ou ses photos. Les fiches
 * encore sans image sont rapprochées par NSN, la photo est téléchargée, passée
 * par la charte du catalogue (`scripts/python/visuel_upload.py` : carré 760 px,
 * fond commun, filigrane, détourage prudent), puis publiée :
 *   - la première photo devient `products.image_key` ;
 *   - les photos suivantes vont dans la galerie de la fiche (table `media`,
 *     dossier `produit-<code stock>`), comme un envoi depuis Admin → Produits.
 *
 * Rien est écrasé : seules les fiches dont `image_key` est vide sont touchées,
 * et un fichier déjà présent sur le disque n'est pas retéléchargé.
 *
 * Filigrane : le fichier « original » de kkairis porte le logo « KK AIRIS
 * PARTS » en mosaïque (et le NSN en noir). Les tailles intermédiaires
 * (768, 1024, 1038 px…) générées par WordPress avant le filigrane, elles, sont
 * propres : on télécharge donc la plus grande variante non « full » (entre 600
 * et 1100 px de large), lue dans l'API média WordPress de kkairis.
 *
 *   npx tsx scripts/source-kkairis-images.ts [--limite N] [--dry-run]
 *   npx tsx scripts/source-kkairis-images.ts --refaire   (retélécharge en propre
 *     les photos kkairis déjà publiées, mêmes noms de fichiers)
 */
import "../server/_core/load-env";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { and, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "../server/_core/db";
import { media, products } from "../drizzle/schema";

const ROOT = resolve(process.cwd());
const OUT_DIR = join(ROOT, "client", "public", "images", "products");
const SCRIPT = join(ROOT, "scripts", "python", "visuel_upload.py");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const SITEMAPS = [
  "https://kkairis.com/product-sitemap.xml",
  "https://kkairis.com/product-sitemap2.xml",
  "https://kkairis.com/product-sitemap3.xml",
  "https://kkairis.com/product-sitemap4.xml",
];

const args = process.argv.slice(2);
const limiteArg = args.indexOf("--limite");
const LIMITE = limiteArg >= 0 ? Number(args[limiteArg + 1]) || 0 : 0;
const DRY = args.includes("--dry-run");
const REFAIRE = args.includes("--refaire");

type Produit = {
  code: string;
  nsn: string;
  stockCode: string | null;
  nameFr: string;
  nameTr: string;
  nameEn: string | null;
  nameAr: string;
  nameRu: string | null;
  nameUk: string | null;
};

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchTexte(url: string, essais = 3): Promise<string | null> {
  for (let i = 0; i < essais; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow" });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch {
      /* nouvel essai */
    }
    await pause(400 * (i + 1));
  }
  return null;
}

/** Carte NSN → page produit kkairis, lue dans les sitemaps du fournisseur. */
async function chargerPages(): Promise<Map<string, string>> {
  const cache = join(tmpdir(), "kkairis-pages.json");
  const map = new Map<string, string>();
  const xmls: string[] = [];
  for (const url of SITEMAPS) {
    const xml = await fetchTexte(url);
    if (xml) xmls.push(xml);
    else console.warn(`sitemap illisible : ${url}`);
  }
  for (const xml of xmls) {
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const page = m[1];
      const n = page.match(/nsn[-_ ]*(\d{4}-\d{2}-\d{3}-\d{4})/i);
      if (n) map.set(n[1], page);
      else {
        // NSN « collé » (0021548406) : kkairis ne publie pas de tirets sur ces
        // fiches ; la clé est la valeur telle quelle, comme dans products.nsn.
        const colle = page.match(/nsn[-_ ]*(\d{10,13})(?:\/|$)/i);
        if (colle) map.set(colle[1], page);
      }
    }
  }
  writeFileSync(cache, JSON.stringify([...map]));
  console.log(`kkairis : ${map.size} pages produit avec NSN`);
  return map;
}

/** Photos de la galerie d'une page produit (pleine taille, jamais les vignettes). */
function photosDeLaPage(html: string, nsn: string): string[] {
  const urls: string[] = [];
  for (const m of html.matchAll(/data-large_image="([^"]+)"/g)) urls.push(m[1]);
  const og = html.match(/property="og:image"\s+content="([^"]+)"/i)?.[1] ?? html.match(/og:image"\s+content="([^"]+)"/i)?.[1];
  if (og) urls.push(og);
  const vues = new Set<string>();
  const garder: string[] = [];
  for (const brut of urls) {
    const url = brut.replace(/&amp;/g, "&");
    if (!/^https:\/\/kkairis\.com\/wp-content\/uploads\//i.test(url)) continue;
    if (/-\d+x\d+\.(jpe?g|png|webp)$/i.test(url)) continue;
    if (/\/(logo|icon|banner|placeholder|avatar|payment|flag)[^/]*$/i.test(url)) continue;
    if (/noImage|not[-_ ]?available/i.test(url)) continue;
    if (vues.has(url)) continue;
    vues.add(url);
    garder.push(url);
  }
  // La photo principale porte en général le NSN : on la met en tête.
  garder.sort((a, b) => Number(b.includes(nsn)) - Number(a.includes(nsn)));
  return garder.slice(0, 6);
}

/** Cache des tailles par image d'origine (API média WordPress de kkairis). */
const CACHE_MEDIA = join(tmpdir(), "kkairis-media-cache.json");
const taillesParOrigine = new Map<string, string>(
  existsSync(CACHE_MEDIA)
    ? (JSON.parse(readFileSync(CACHE_MEDIA, "utf8")) as [string, string][]).map(([k, v]) => [k, v] as const)
    : [],
);
let cacheModifie = false;

/**
 * Variante propre (sans mosaïque « KK AIRIS PARTS ») d'une photo kkairis.
 * Seul le fichier « full » porte le filigrane ; on prend la plus grande taille
 * intermédiaire de 600 à 1100 px de large. Si l'API ne répond pas ou ne
 * connaît pas l'image, on renvoie l'URL d'origine.
 */
async function variantePropre(urlOrigine: string): Promise<string> {
  const connu = taillesParOrigine.get(urlOrigine);
  if (connu) return connu;
  let choix = urlOrigine;
  await pause(300);
  for (let essai = 0; essai < 6 && choix === urlOrigine; essai++) {
    try {
      const base = (urlOrigine.split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "");
      const r = await fetch(
        `https://kkairis.com/wp-json/wp/v2/media?search=${encodeURIComponent(base)}&per_page=20`,
        { headers: { "user-agent": UA } },
      );
      if (r.ok) {
        const items = (await r.json()) as {
          source_url?: string;
          media_details?: { sizes?: Record<string, { width?: number; source_url?: string }> };
        }[];
        const item = items.find((it) => it.source_url === urlOrigine);
        const tailles = Object.values(item?.media_details?.sizes ?? {});
        const candidates = tailles
          .filter((t) => t.source_url && (t.width ?? 0) >= 600 && (t.width ?? 0) <= 1100)
          .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
        if (candidates[0]?.source_url) choix = candidates[0].source_url;
      }
    } catch {
      /* nouvel essai */
    }
    if (choix === urlOrigine) await pause(1000 * (essai + 1));
  }
  // seul un vrai résultat est mis en cache : un échec sera retenté au prochain passage
  if (choix !== urlOrigine) {
    taillesParOrigine.set(urlOrigine, choix);
    cacheModifie = true;
  }
  return choix;
}

async function telecharger(url: string): Promise<Buffer | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow" });
    if (!r.ok) return null;
    const type = r.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 8 * 1024) return null;
    return buf;
  } catch {
    return null;
  }
}

/** Passe le fichier par la charte du catalogue ; renvoie le JPEG final. */
function uniformiser(chemin: string): { jpeg: Buffer; poids: number } | null {
  const r = spawnSync("python", ["-W", "ignore", SCRIPT, chemin], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    timeout: 60_000,
  });
  if (r.status !== 0) return null;
  try {
    const ligne = (r.stdout ?? "").trim().split("\n").pop() ?? "";
    const out = JSON.parse(ligne) as { ok?: boolean; dataUrl?: string; poids?: number; message?: string };
    if (!out.ok || !out.dataUrl) return null;
    const jpeg = Buffer.from(out.dataUrl.replace(/^data:image\/[a-z]+;base64,/, ""), "base64");
    if (jpeg.length < 4 * 1024) return null;
    return { jpeg, poids: out.poids ?? jpeg.length };
  } catch {
    return null;
  }
}

async function principal() {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

  const condition = REFAIRE
    ? sql`${products.imageKey} like '/images/products/kkairis-nsn-%'`
    : and(
        or(isNull(products.imageKey), sql`btrim(${products.imageKey}) = ''`),
        sql`coalesce(btrim(${products.nsn}), '') <> ''`,
      );
  const vides = await db
    .select({
      code: products.code,
      nsn: products.nsn,
      stockCode: products.stockCode,
      nameFr: products.nameFr,
      nameTr: products.nameTr,
      nameEn: products.nameEn,
      nameAr: products.nameAr,
      nameRu: products.nameRu,
      nameUk: products.nameUk,
    })
    .from(products)
    .where(condition)
    .orderBy(products.code);

  const list: Produit[] = vides.map((p) => ({ ...p, nsn: (p.nsn ?? "").trim() }));
  console.log(REFAIRE ? `fiches à photo kkairis à reprendre : ${list.length}` : `fiches NSN sans image : ${list.length}`);

  const pages = await chargerPages();

  // Regroupe par NSN : une photo sert toutes les fiches qui portent le même NSN.
  const parNsn = new Map<string, Produit[]>();
  for (const p of list) {
    if (!pages.has(p.nsn)) continue;
    parNsn.set(p.nsn, [...(parNsn.get(p.nsn) ?? []), p]);
  }
  let nsnCibles = [...parNsn.keys()];
  if (LIMITE > 0) nsnCibles = nsnCibles.slice(0, LIMITE);
  console.log(`NSN avec page kkairis : ${parNsn.size}, traités maintenant : ${nsnCibles.length}`);

  const rapport: { nsn: string; code: string; fichier: string; galerie: number }[] = [];
  const echecs: { nsn: string; raison: string }[] = [];
  const tmp = join(tmpdir(), `kkairis-${process.pid}`);
  mkdirSync(tmp, { recursive: true });

  let fait = 0;
  const CONCURRENCE = 2;
  async function traiter(nsn: string) {
    const fiches = parNsn.get(nsn) ?? [];
    const page = pages.get(nsn)!;
    fait++;
    const html = await fetchTexte(page);
    if (!html) {
      echecs.push({ nsn, raison: "page produit illisible" });
      return;
    }
    const photos = photosDeLaPage(html, nsn);
    if (photos.length === 0) {
      echecs.push({ nsn, raison: "aucune photo sur la page" });
      return;
    }

    const noms: string[] = [];
    for (let i = 0; i < photos.length; i++) {
      const nom = `kkairis-nsn-${nsn}${i === 0 ? "" : `-${i + 1}`}.jpg`;
      const cheminPublic = join(OUT_DIR, nom);
      const url = `/images/products/${nom}`;
      noms.push(url);
      if (!REFAIRE && existsSync(cheminPublic)) continue;
      if (REFAIRE && !existsSync(cheminPublic)) continue;
      try {
        const propre = await variantePropre(photos[i]);
        if (DRY) {
          console.log(`[dry] ${nsn} → ${url} (${propre})`);
          noms[noms.length - 1] = url;
          continue;
        }
        const brut = (await telecharger(propre)) ?? (propre === photos[i] ? null : await telecharger(photos[i]));
        if (!brut) {
          noms.pop();
          if (i === 0 && !REFAIRE) echecs.push({ nsn, raison: "téléchargement refusé" });
          continue;
        }
        mkdirSync(tmp, { recursive: true });
        const entree = join(tmp, `${nsn.replace(/-/g, "")}-${i}.img`);
        writeFileSync(entree, brut);
        const fini = uniformiser(entree);
        try {
          unlinkSync(entree);
        } catch {
          /* rien */
        }
        if (!fini) {
          noms.pop();
          if (i === 0 && !REFAIRE) echecs.push({ nsn, raison: "image refusée par la charte" });
          continue;
        }
        writeFileSync(cheminPublic, fini.jpeg);
        if (REFAIRE) await pause(60);
      } catch (e) {
        noms.pop();
        echecs.push({ nsn, raison: e instanceof Error ? e.message : String(e) });
        continue;
      }
    }
    if (noms.length === 0) return;

    if (DRY || REFAIRE) {
      rapport.push({ nsn, code: fiches[0].code, fichier: noms[0], galerie: Math.max(0, noms.length - 1) });
      return;
    }

    try {
      const [principalUrl, ...galerie] = noms;
      const codes = fiches.map((f) => f.code);
      await db
        .update(products)
        .set({ imageKey: principalUrl, updatedAt: new Date() })
        .where(
          and(
            inArray(products.code, codes),
            or(isNull(products.imageKey), sql`btrim(${products.imageKey}) = ''`),
          ),
        );

      for (const f of fiches) {
        const dossier = `produit-${f.stockCode ?? f.code}`;
        for (const url of galerie) {
          const nom = url.split("/").pop() ?? "photo.jpg";
          await db
            .insert(media)
            .values({
              storageKey: url,
              url,
              filename: nom,
              contentType: "image/jpeg",
              size: existsSync(join(OUT_DIR, nom)) ? readFileSync(join(OUT_DIR, nom)).length : null,
              width: 760,
              height: 760,
              altFr: f.nameFr,
              altTr: f.nameTr,
              altEn: f.nameEn ?? f.nameFr,
              altAr: f.nameAr,
              altRu: f.nameRu ?? f.nameEn ?? f.nameFr,
              altUk: f.nameUk ?? f.nameEn ?? f.nameFr,
              folder: dossier,
            })
            .onConflictDoNothing({ target: media.storageKey });
        }
      }
      rapport.push({ nsn, code: fiches[0].code, fichier: principalUrl, galerie: galerie.length });
    } catch (e) {
      echecs.push({ nsn, raison: e instanceof Error ? e.message : String(e) });
    }

    if (fait % 25 === 0) console.log(`  ${fait}/${nsnCibles.length} — ${rapport.length} publiées, ${echecs.length} échecs`);
  }

  for (let i = 0; i < nsnCibles.length; i += CONCURRENCE) {
    await Promise.all(nsnCibles.slice(i, i + CONCURRENCE).map((nsn) => traiter(nsn)));
  }

  if (cacheModifie) writeFileSync(CACHE_MEDIA, JSON.stringify([...taillesParOrigine]));
  const bilan = { traites: nsnCibles.length, publiees: rapport.length, echecs: echecs.length, rapport, echecs };
  const cheminBilan = join(tmpdir(), "kkairis-bilan.json");
  writeFileSync(cheminBilan, JSON.stringify(bilan, null, 1));
  console.log(`\nterminé : ${rapport.length} NSN publiés (${rapport.reduce((n, r) => n + 1 + r.galerie, 0)} photos), ${echecs.length} échecs`);
  console.log(`bilan : ${cheminBilan}`);
}

principal()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

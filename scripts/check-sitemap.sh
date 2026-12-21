#!/bin/sh
# ── Vérification du sitemap, fichier par fichier ─────────────────────────────
#
# Lit /sitemap.xml (l'index), puis chaque fichier qu'il déclare, et contrôle :
#   1. le statut HTTP et le type de contenu (200 + application/xml) ;
#   2. le nombre d'URL et la ou les premières URL du fichier ;
#   3. qu'un fichier de langue ne contient QUE sa langue ;
#   4. que les fichiers du catalogue totalisent le nombre de fiches actives ;
#   5. qu'aucune URL ne dépasse 50 000 entrées par fichier (limite Google) ;
#   6. que les fichiers d'un type inconnu répondent 404.
#
# Usage :
#   ./scripts/check-sitemap.sh                                  # production
#   ./scripts/check-sitemap.sh http://127.0.0.1:4178            # local
#   ./scripts/check-sitemap.sh https://semelsavunma.com.tr 3564 # + fiches attendues
#   SITE_URL=http://127.0.0.1:4178 ./scripts/check-sitemap.sh   # lit les fichiers
#                                                               # sur la base testée
#
# Sortie : une ligne par fichier, `OK` ou `KO`, puis un bilan. Code de sortie 1
# si au moins un contrôle échoue — utilisable tel quel en CI ou après déploiement.
set -u

BASE="${1:-https://semelsavunma.com.tr}"
BASE="${BASE%/}"
EXPECTED_PRODUCTS="${2:-}"
TMP="${TMPDIR:-/tmp}/semel-sitemap.$$"
mkdir -p "$TMP"
trap 'rm -rf "$TMP"' EXIT

fail=0
ok()   { printf '  OK   %s\n' "$1"; }
ko()   { printf '  KO   %s\n' "$1"; fail=1; }

# Hôte des URL de l'index. En production c'est `BASE` ; sur une préversion
# locale, les URL de l'index portent l'hôte canonique — d'où `SITE_URL`, qui
# dit où demander les fichiers que l'index déclare.
FILE_HOST="${SITE_URL:-$BASE}"
FILE_HOST="${FILE_HOST%/}"

echo "Base : $BASE"
[ "$FILE_HOST" = "$BASE" ] || echo "Fichiers lus sur : $FILE_HOST (SITE_URL)"
echo

# ── 1. Fichier annoncé et index multilingue ─────────────────────────────────
echo "Portes d'entrée"
for p in /robots.txt /sitemap-informations.xml /sitemap.xml /llms.txt; do
  code=$(curl -s -o "$TMP/head" -w '%{http_code}' "$BASE$p")
  if [ "$code" = "200" ]; then ok "$p → 200"; else ko "$p → $code (attendu 200)"; fi
done
# Examiner toutes les directives, y compris une éventuelle seconde annonce.
canonical="${CANONICAL_ORIGIN:-https://semelsavunma.com.tr}"
canonical="${canonical%/}"
expected_map="$canonical/sitemap-informations.xml"
robots_sitemap=$(curl -fsS "$BASE/robots.txt" | tr -d '\r' | awk '
  tolower($0) ~ /^[[:space:]]*sitemap[[:space:]]*:/ {
    sub(/^[^:]*:[[:space:]]*/, "")
    sub(/[[:space:]]+$/, "")
    print length($0) ? $0 : "invalid"
  }')
if [ "$robots_sitemap" = "$expected_map" ]; then
  ok "robots.txt déclare uniquement $expected_map"
else
  ko "robots.txt doit déclarer uniquement $expected_map"
fi
curl -fsS "$BASE/sitemap-informations.xml" | grep -o '<loc>[^<]*</loc>' | LC_ALL=C sort > "$TMP/information.txt"
for locale in ar en fr ru tr uk; do
  for slug in gizlilik-ve-guvenlik kisisel-veriler-politikasi; do
    printf '<loc>%s/%s/yasal/%s</loc>\n' "$canonical" "$locale" "$slug"
  done
done | LC_ALL=C sort > "$TMP/expected.txt"
if cmp -s "$TMP/information.txt" "$TMP/expected.txt"; then
  ok "12 pages d'information canoniques dans les six langues"
else
  ko "Liste inattendue dans /sitemap-informations.xml"
fi
echo

# ── 2. L'index ───────────────────────────────────────────────────────────────
echo "Index"
curl -s -o "$TMP/index.xml" -w '' "$BASE/sitemap.xml"
# Ancien format (un seul <urlset> de 21 000 URL) : on le signale, mais on continue
# quand même à lire les URL — le reste des contrôles reste utile.
if grep -q "<sitemapindex" "$TMP/index.xml"; then
  ok "/sitemap.xml est un <sitemapindex>"
elif grep -q "<urlset" "$TMP/index.xml"; then
  ko "/sitemap.xml est encore l'ancien fichier unique (<urlset>) — le découpage n'est pas déployé"
else
  ko "/sitemap.xml n'est ni un <sitemapindex> ni un <urlset>"
fi
# Les URL de l'index sont absolues et portent l'hôte canonique : on ne garde
# que le chemin, puis on le demande à la base testée (locale ou production).
grep -o '<loc>[^<]*</loc>' "$TMP/index.xml" \
  | sed 's|</*loc>||g' \
  | sed 's|^https\?://[^/]*||' > "$TMP/locs.txt"
# Les fichiers (chemin contenant /sitemap) et les pages (le reste).
grep '/sitemap' "$TMP/locs.txt" > "$TMP/paths.txt" || true
grep -v '/sitemap' "$TMP/locs.txt" > "$TMP/pageurls.txt" || true
page_count=$(grep -c . "$TMP/pageurls.txt" || true)
file_count=$(grep -c . "$TMP/paths.txt" || true)
if [ "$page_count" -gt 0 ] && [ "$file_count" -eq 0 ]; then
  echo "  info index en fichier unique : $page_count URL de pages à contrôler une par une"
  echo "       (mode lent, échantillonné plus bas si besoin)"
fi
total_files=$file_count
if [ "$file_count" -eq 0 ]; then
  : # ancien format : pas de fichiers à compter, le contrôle des pages suit
elif [ "$total_files" -ge 30 ]; then
  ok "$total_files fichiers déclarés"
else
  ko "$total_files fichiers déclarés (30 attendus : 6 langues × 5 types)"
fi
if [ "$(sort "$TMP/paths.txt" | uniq -d | grep -c .)" -eq 0 ]; then
  ok "aucun fichier déclaré deux fois"
else
  ko "fichiers déclarés deux fois : $(sort "$TMP/paths.txt" | uniq -d | tr '\n' ' ')"
fi
echo

# ── 3. Chaque fichier ────────────────────────────────────────────────────────
echo "Fichiers (statut, nombre d'URL, langue)"
total_urls=0
products_urls=0
while IFS= read -r path; do
  [ -n "$path" ] || continue
  name=$(basename "$path")
  out="$TMP/$name"
  meta=$(curl -s -o "$out" -w '%{http_code} %{content_type}' "$FILE_HOST$path")
  code=${meta%% *}
  ctype=${meta#* }
  count=$(grep -o '<loc>' "$out" | grep -c . )
  total_urls=$((total_urls + count))

  if [ "$code" != "200" ]; then
    ko "$name → HTTP $code"
    continue
  fi
  case "$ctype" in
    application/xml*) : ;;
    *) ko "$name → content-type $ctype (attendu application/xml)"; continue ;;
  esac

  # La langue du nom doit être la seule langue des URL du fichier.
  # « pages-fr.xml » → fr : on retire le suffixe .xml puis le type de fichier,
  # ce qui laisse la langue seule ; « urunler-tr-1.xml » n'en a pas dans son nom.
  base=${name%.xml}
  # urunler-tr-1 → retirer le numéro de tranche, il reste urunler-tr
  case "$base" in
    *-[0-9]*) base=${base%-*} ;;
  esac
  lang=${base##*-}
  case "$lang" in
    [a-z][a-z]) : ;;
    *) lang="" ;;
  esac
  if [ -n "$lang" ] && [ "$count" -gt 0 ]; then
    foreign=$(grep -o '<loc>[^<]*</loc>' "$out" \
      | sed 's|</*loc>||g' \
      | sed -n 's|^https\?://[^/]*/\([a-z][a-z]\)\(/\|$\)|\1|p' \
      | grep -v "^$lang$" | sort -u | tr '\n' ' ')
    if [ -n "$foreign" ]; then
      ko "$name → contient d'autres langues : $foreign"
      continue
    fi
  fi

  if [ "$count" -gt 50000 ]; then
    ko "$name → $count URL (limite 50 000)"
    continue
  fi
  case "$name" in
    urunler-*) products_urls=$((products_urls + count)) ;;
  esac
  ok "$name → $count URL (${lang:-?})"
done < "$TMP/paths.txt"
echo

# ── 3 bis. Ancien format : un seul fichier de 21 000 URL ─────────────────────
# On ne teste pas les 21 000 pages (ce serait 21 000 requêtes) : un échantillon
# par famille, qui suffit à savoir si le site sert bien ces URL.
if [ "$page_count" -gt 0 ] && [ "$file_count" -eq 0 ]; then
  echo "Pages (échantillon de l'ancien sitemap unique)"
  for family in '/tr$' '/kurumsal/' '/yasal/' '/blog/' '/urun/'; do
    url=$(grep "$family" "$TMP/pageurls.txt" | head -1)
    [ -n "$url" ] || continue
    code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$url")
    if [ "$code" = "200" ]; then ok "$url → 200"; else ko "$url → $code"; fi
  done
  echo
fi

# ── 4. Cohérence du catalogue ────────────────────────────────────────────────
echo "Catalogue"

if [ "$file_count" -eq 0 ]; then
  # Ancien format : les URL produit sont dans le fichier unique.
  products_urls=$(grep -c '/urun/' "$TMP/pageurls.txt" || true)
fi
if [ -n "$EXPECTED_PRODUCTS" ]; then
  want=$((EXPECTED_PRODUCTS * 6))
  if [ "$products_urls" -eq "$want" ]; then
    ok "$products_urls URL produit = $EXPECTED_PRODUCTS fiches × 6 langues"
  else
    ko "$products_urls URL produit (attendu $want = $EXPECTED_PRODUCTS × 6)"
  fi
else
  per=$( [ "$products_urls" -gt 0 ] && echo $((products_urls / 6)) || echo 0)
  echo "  info $products_urls URL produit, soit $per fiches × 6 langues"
  echo "       (relancer avec le nombre de fiches actives en 2e argument pour un contrôle strict)"
fi
if [ "$file_count" -eq 0 ]; then
  echo "  info $page_count URL de pages au total (ancien fichier unique)"
else
  echo "  info $total_urls URL au total, tous fichiers confondus"
fi
echo

# ── 5. Un nom inconnu ne sert pas de fichier vide ────────────────────────────
echo "Garde-fou"
code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/sitemap-xml/nimporte-quoi.xml")
if [ "$code" = "404" ]; then ok "nom inconnu → 404"; else ko "nom inconnu → $code (attendu 404)"; fi
echo

if [ "$fail" -eq 0 ]; then
  echo "Bilan : tout est conforme."
else
  echo "Bilan : au moins un contrôle a échoué (voir les lignes KO)."
fi
exit "$fail"

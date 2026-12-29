# Lot A — 376 pièces avec NSN et sans image (#187)

- Branche locale : `catalogue/187-a-photos-par-nsn`
- Dossier de travail : `D:\Codex-Semel\187-a-photos-par-nsn`
- Base : `origin/catalogue/187-a-photos-par-nsn` @ `451da3b9` (Merge PR #247)
- Date : 2026-12-29

## Périmètre demandé

- Traiter les 376 pièces avec NSN et sans image (lot A, fichier `*A-photo-nsn.csv`).
- Chercher la photo exacte avec le NSN complet ; vérifier la variante et la référence fabricant quand connue.
- Écarter logos, vues de famille et images non identifiables.
- Commencer par 20 fiches.
- Donner le lien source, la justification de la correspondance et les droits à confirmer.
- Ne modifier ni base, ni images existantes, ni migrations, ni pages partagées. Aucune donnée client/secret/courriel réel.

## Méthode prévue (lecture seule)

1. Obtenir le CSV privé du lot A (`--lots` via `scripts/qa-catalogue-187.mjs` sur base locale autorisée, ou fichier fourni par le chef de projet). Aucun export nominatif publié sur GitHub.
2. Prendre les 20 premières fiches (ordre croissant code produit) avec NSN complet.
3. Pour chaque NSN : rechercher la photo par **NSN complet** (pas par ressemblance seule) ; recouper variante/référence fabricant quand disponible.
4. Accepter seulement une photo identifiable du bon article (pas logo, pas vue de famille, pas image ambiguë).
5. Pour chaque correspondance retenue : consigner lien source, date de consultation, justification (NSN/PN/variante), degré de certitude, et mention "droits à confirmer" (pas de réutilisation sans autorisation).
6. Les cas ambigus restent en attente (aucune attribution déduite).

## Statut

**Bloqué (données d’entrée manquantes).** Le fichier lot A (`*A-photo-nsn.csv`) n’est pas présent dans le dépôt/worktree et ne peut pas être généré ici sans accès base locale autorisée. L’outil `scripts/qa-catalogue-187.mjs` (présent sur `main`, PR #249) requiert une base locale en lecture seule ; aucun accès DB n’a été utilisé.

Aucune fiche traitée, aucune image téléchargée/modifiée, aucune écriture en base.

## Blocage à lever

- Fournir au Dev A, par voie privée, le CSV local `lot-A-photo-nsn.csv` (ou autoriser l’exécution locale de `node --env-file=.env scripts/qa-catalogue-187.mjs --images client/public --out docs/qualite-catalogue --lots` sur une base autorisée).

## Prochain rendu (dès CSV reçu)

- Tableau des 20 premières fiches (code, NSN, statut) avec pour les correspondances confirmées : source URL, justification, certitude, droits à confirmer ; et pour les autres : motif "en attente / ambigu / source non confirmée".

# ADR 0002 — Facturation turque (e-Fatura / e-Arşiv) et périmètre de paiement pour la bêta

- **Statut** : Proposée — à valider par le fondateur et le comptable
- **Date** : 2026-12-26
- **Issue** : #192 (P1 — Turkish B2B invoicing and payment decision)
- **Portée** : bêta B2B, Turquie et clients étrangers

> Ce document est une **proposition de décision**. Aucune validation du fondateur
> ni du comptable n'a été obtenue à ce jour : les points marqués « à confirmer »
> restent ouverts et doivent être tranchés avant toute émission fiscale réelle.

## Contexte

État actuel du dépôt (branche `main`, avant cette ADR) :

- **Documents commerciaux** : `server/services/order-flow.ts` gère le parcours
  `received → offer_sent → accepted → proforma_sent → proforma_signed → invoiced`.
  La numérotation est produite par `docNumber()` : `OFF-…` (offre), `PRO-…`
  (proforma), `FAC-…` (facture), dérivée de la référence de commande `CMD-…`.
- **PDF** : `server/services/invoice-pdf.ts` génère un PDF A4 informatif dans les
  cinq langues. Le pied de page indique déjà qu'il ne tient pas lieu de facture
  fiscale (`INVOICE.footer` dans `server/services/email-i18n.ts`). Le nom de
  fichier proposé par `invoiceFilename()` est `facture-<numéro>.pdf`, y compris
  pour une proforma — à corriger (voir Conséquences).
- **e-Fatura GİB** : `server/services/efatura.ts` émet via un prestataire
  agréé (entegratör) configurable (URL, clé chiffrée, VKN, mode test/prod).
  L'émission de production est **verrouillée** tant que `productionApproved`
  n'est pas explicitement vrai (`server/services/efatura-profile.ts`, issue #151).
  Le profil UBL-TR (`EARSIVFATURA` / `TICARIFATURA` / `TEMELFATURA`), le type de
  facture (`SATIS`, `IADE`, `TEVKIFAT`, `ISTISNA`) et la règle de TVA (taux,
  TTC/TVA, code d'exonération) viennent uniquement de la configuration validée
  par le comptable — aucune valeur n'est déduite automatiquement.
- **Paiement** : aucun prestataire de paiement par carte n'est intégré. Le
  paiement se fait par virement bancaire avec justificatif. L'audit global
  (`AUDIT_GLOBAL_SEMEL_SAVUNMA.md`, lignes 33 et 47-48) liste comme décisions
  attendues du fondateur : « e-Fatura GİB via un prestataire agréé ou export
  comptable mensuel » et « confirmation que le paiement par virement reste le
  seul moyen accepté en B2B ».
- **Export** : il n'existe pas d'export comptable des commandes/documents. Le
  helper CSV `csvCell()` (`server/prospection-veille.ts`) et la neutralisation
  des formules CSV (commit `c75ab14`) existent et peuvent être réutilisés.

## Décision recommandée pour la bêta

1. **Paiement** : virement bancaire + justificatif **uniquement**. Aucune carte
   bancaire, aucun iyzico/PayTR en bêta. Les coordonnées bancaires sont vérifiées
   sur le devis ou la proforma (déjà mentionné dans les textes légaux).
2. **e-Fatura / e-Arşiv de production** : reste **verrouillé**
   (`productionApproved = false`) tant que le comptable n'a pas validé le profil
   GİB, le type de facture, la règle de TVA et la numérotation, et que la
   nécessité d'un intégrateur agréé GİB n'est pas confirmée par écrit.
3. **En attendant** : un **export comptable traçable (CSV)** est produit depuis
   l'admin. Il est explicitement **non fiscal** et ne remplace jamais une
   facture e-Fatura/e-Arşiv.

## Spécification de l'export comptable (à implémenter — issue de suite)

- **Accès** : administrateur uniquement (`adminProcedure`), chaque export est
  tracé dans le journal d'audit via `q.writeAudit` (acteur, date, période,
  nombre de lignes).
- **Colonnes** (une ligne par document `PRO-…` / `FAC-…`, rattachée à la
  commande) :
  - référence de commande (`CMD-…`) ;
  - numéro de document (`PRO-…` / `FAC-…`) et type (`proforma` / `facture`) ;
  - date d'émission, date d'envoi, date de signature/acceptation ;
  - client : nom, société, e-mail, pays, VKN/TCKN, bureau des impôts ;
  - devise ;
  - montant HT, TVA, TTC (ou montant unique si la TVA n'est pas ventilée) ;
  - statut de la commande ;
  - statut du justificatif de virement (reçu / non reçu / à vérifier) ;
  - identifiant d'export et date d'export.
- **Mention obligatoire** dans le fichier (première ligne ou colonne dédiée) :
  `DOCUMENT NON FISCAL — export comptable, ne remplace pas une facture
  e-Fatura/e-Arşiv`.
- **Sécurité CSV** : réutiliser `csvCell()` et neutraliser les formules
  (préfixe `'` sur les cellules commençant par `=`, `+`, `-`, `@`, tabulation
  ou retour chariot), comme pour l'export de prospection.
- **Libellés** : une proforma est toujours appelée « proforma » (jamais
  « facture ») dans l'interface, les e-mails, les noms de fichiers et l'export.
- **Historique** : l'export est en lecture seule ; il ne modifie ni ne
  réécrit aucun document ni statut de commande.

## Questions ouvertes — à trancher par le fondateur et le comptable

- [ ] e-Fatura ou e-Arşiv est-il obligatoire pour SEMEL SAVUNMA selon le chiffre
      d'affaires et le type de client (société assujettie vs particulier) ?
- [ ] Un intégrateur agréé GİB (entegratör) est-il requis, et lequel ?
- [ ] Profil GİB retenu (`EARSIVFATURA` / `TICARIFATURA` / `TEMELFATURA`),
      type de facture par défaut (`SATIS`), taux de TVA et code d'exonération
      éventuel.
- [ ] Règle de numérotation fiscale (série, préfixe, continuité) et conservation
      des numéros déjà émis (`FAC-…`).
- [ ] Devise : facturation en EUR/USD pour les clients étrangers — quel taux de
      change et quelle mention légale ?
- [ ] Confirmation que la carte bancaire (iyzico / PayTR) est **hors périmètre**
      de la bêta et que le virement + justificatif est le seul mode accepté.
- [ ] Identité légale à imprimer sur les documents (raison sociale, VKN, bureau
      des impôts, adresse, NCAGE) — vérifier la cohérence avec
      `client/src/content/legal.ts`.
- [ ] Durée de conservation des documents et des justificatifs de virement
      (obligation légale turque) et lieu de stockage.
- [ ] Rapprochement proforma ↔ commande ↔ facture ↔ justificatif de virement :
      quel statut de paiement suivre et où ?

## Conséquences

- **Aucune émission fiscale réelle** n'est possible avant validation : le
  verrou `productionApproved` reste en place.
- **Correction de libellé à faire** : `invoiceFilename()` produit
  `facture-…pdf` même pour une proforma ; il faut un préfixe distinct
  (`proforma-…pdf` / `facture-…pdf`) pour ne jamais appeler une proforma
  « facture ».
- **Issues de suite à ouvrir** :
  1. Implémenter l'export comptable CSV (admin, audit, colonnes ci-dessus,
     mention non fiscale, neutralisation des formules) + test d'échantillon
     sans écrasement d'historique.
  2. Corriger le nom de fichier PDF des proformas.
  3. Intégration e-Fatura de production une fois le comptable et l'intégrateur
     validés (profil, TVA, numérotation, test en mode test puis production).
  4. Suivi du justificatif de virement et rapprochement avec les commandes.

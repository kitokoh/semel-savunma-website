# Recette 79 — Stock hors ligne et double reconnexion (lot J)

Révision testée : `4188d1af` (base de la branche `qa/79-stock-offline`).

## Ce qui a été fait

Ajout de deux cas au test existant `mobile/test/queue_test.dart` :

1. **Deux reconnexions successives** — une entrée et une sortie enregistrées
   hors ligne (2 mouvements en attente), puis `syncOperations()` deux fois de
   suite : la file revient à zéro, la seconde reconnexion ne renvoie rien, et
   chaque identifiant d'opération n'est appliqué qu'une fois.
2. **Redémarrage entre les deux reconnexions** — même scénario avec une
   nouvelle instance de l'application (comme un redémarrage du téléphone) :
   les deux mouvements partent au premier retour du réseau, rien ne repart au
   second.

Le point de non-doublon est l'`operationId` (UUID généré au moment de la
saisie) : le serveur applique un mouvement par identifiant, la file ne
réémet jamais un identifiant déjà confirmé.

## Ce qui n'a pas pu être exécuté ici

Le dépôt contient l'application Flutter (`mobile/`), mais `flutter test` n'a
pas pu être lancé dans cet environnement : le lanceur Linux de Flutter refuse
le shell fourni (`bad substitution`) et le lanceur Windows réclame `pwsh`, absent.
Les deux cas ajoutés suivent exactement le style et l'API des tests voisins
(`TestApi`, `syncOperations`, `pendingOperations`, `applied`), mais **ils n'ont
pas été exécutés**. Commande à lancer sur un poste équipé :

```bash
cd mobile
flutter test test/queue_test.dart
```

## Recette sur appareil (à faire, non faite ici)

1. Compte et base de test avec plus de 200 soldes.
2. Rechercher une pièce sans mouvement et une pièce hors première page ;
   vérifier photo, emplacement et scan.
3. Couper le réseau, enregistrer une entrée et une sortie.
4. Relancer l'application, reconnecter deux fois.
5. Prouver : zéro mouvement en attente, solde modifié une seule fois.

## Blocages

- Exécution des tests Flutter impossible dans cet environnement (ni `pwsh`, ni
  shell compatible avec le lanceur Flutter). Aucune preuve d'exécution n'est
  donc fournie pour les deux cas ajoutés.
- La coupure réseau réelle et le solde réel exigent un appareil et la base de
  test : non réalisables ici, aucune donnée personnelle.

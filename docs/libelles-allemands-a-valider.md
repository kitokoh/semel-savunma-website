# Libellés allemands sans nom anglais — à valider

Ce relevé partiel vient de la base locale `products` de 5 494 fiches actives.
Il décrivait les essais locaux avant la revue des migrations 0065 et 0066.
Les quantités en production peuvent différer.

Ces **35 fiches** portent un libellé source allemand et n'ont donc **pas** de `name_en` :
la règle du projet interdit de recopier un libellé qui n'est pas dans la langue demandée.
Elles s'affichent aujourd'hui en anglais par repli sur `name_tr`, et en français/russe
via `name_fr`/`name_ru` (déjà présents, souvent partiellement traduits par le lexique).

Après revue, les migrations 0065 et 0066 utilisent deux listes fermées de
1 573 et 11 lignes de l’import 0061. Une fiche doit conserver son code, son
code stock, son rang et son libellé d’origine. Sa date de modification doit
correspondre à sa création et `name_en` doit être NULL. Les deux listes
fixent un maximum de 1 584 fiches. Aucun changement n’est prévu pour les
noms anglais déjà saisis, y compris ceux de la base d’essai.

Le libellé mixte `PULLEY, SCHEIBE, GERILLT` (3020123484395) reste à vérifier
en plus du tableau ci-dessous. Les 11 références contenant un numéro NSN ou
P/N restent également hors de la sélection. Le test PostgreSQL vérifie aussi
le cas de `GEBER`, que le premier filtre avait classé à tort en anglais.

Trois issues possibles, à choisir ligne par ligne :

1. **Recopier** le libellé dans `name_en` (si c'est en fait un terme technique anglais) ;
2. **Traduire** en anglais (proposition à écrire, jamais inventée par l'agent) ;
3. **Laisser vide** (le libellé reste en langue source).

| # | Code | Libellé source | name_fr actuel | name_ru actuel | NSN | Catégorie | Décision |
|---|---|---|---|---|---|---|---|
| 1 | 2930121436906 | `ANTRIEB` | Entraînement | Привод | 2930-12-143-6906 | moteur |  |
| 2 | 1285121661194 | `ANTRIEB, ANTENNE` | Entraînement, Antenne | Привод, Антенна | 1285-12-166-1194 | electronique |  |
| 3 | 1240121496028 | `ANTRIEBSBAUGRUPPE` | ANTRIEBSBAUGRUPPE | — | 1240-12-149-6028 | electronique |  |
| 4 | 3040121969313 | `BREMSE, MEHRSCHEIBE` | BREMSE, MEHRSCHEIBE | — | 3040-12-196-9313 | mecanique |  |
| 5 | 2530121430254 | `BREMSKLOTZ, SCHEIBE` | BREMSKLOTZ, Rondelle | BREMSKLOTZ, Шайба | 2530-12-143-0254 | mecanique |  |
| 6 | 2540121854027 | `DAEMPFUNGSZYLINDER` | DAEMPFUNGSZYLINDER | — | 2540-12-185-4027 | mecanique |  |
| 7 | 1290121847305 | `DECKEL` | DECKEL | — | 1290-12-184-7305 | electronique |  |
| 8 | 2510121461939 | `DECKEL` | DECKEL | — | 2510-12-146-1939 | structure |  |
| 9 | 5330121455702 | `DICHTUNGSBAUGRUPPE` | DICHTUNGSBAUGRUPPE | — | 5330-12-145-5702 | mecanique |  |
| 10 | 1290121845914 | `FENSTER, BEOBACHTUN` | FENSTER, BEOBACHTUN | — | 1290-12-184-5914 | electronique |  |
| 11 | 1285121661200 | `GEBERBAUGRUPPE` | GEBERBAUGRUPPE | — | 1285-12-166-1200 | electronique |  |
| 12 | 1290121810742 | `GEHAEUSE, ELEKTRISC` | GEHAEUSE, ELEKTRISC | — | 1290-12-181-0742 | electronique |  |
| 13 | 2520121468635 | `GETRIEBE, RICHT- UN` | GETRIEBE, RICHT- Unité | GETRIEBE, RICHT- Узел | 2520-12-146-8635 | mecanique |  |
| 14 | 5961121786629 | `HALBLEITERBAUGRUPPE` | HALBLEITERBAUGRUPPE | — | 5961-12-178-6629 | electromecanique |  |
| 15 | 1285121785161 | `HANDANTRIEB` | HANDANTRIEB | — | 1285-12-178-5161 | electronique |  |
| 16 | 2815121428647 | `KIPPHEBEL, VENTIL` | KIPPHEBEL, Vanne | KIPPHEBEL, Клапан | 2815-12-142-8647 | moteur |  |
| 17 | 3010121791178 | `KUPPLUNG, WELLE, BE` | KUPPLUNG, WELLE, BE | — | 3010-12-179-1178 | mecanique |  |
| 18 | 4730121810756 | `KUPPLUNGSBAUGRUPPE` | KUPPLUNGSBAUGRUPPE | — | 4730-12-181-0756 | hydraulique |  |
| 19 | 2990123265972 | `LADER, VERBRENNUNGS` | LADER, VERBRENNUNGS | — | 2990-12-326-5972 | moteur |  |
| 20 | 2815121428890 | `LAGERBUCHSE GETEILT` | LAGERBUCHSE GETEILT | — | 2815-12-142-8890 | moteur |  |
| 21 | 2815121428754 | `LAGERBUCHSE GLEIT` | LAGERBUCHSE GLEIT | — | 2815-12-142-8754 | moteur |  |
| 22 | 1240121699553 | `LAGERUNG` | LAGERUNG | — | 1240-12-169-9553 | electronique |  |
| 23 | 1240121537805 | `OPTIKBLOCK` | OPTIKBLOCK | — | 1240-12-153-7805 | electronique |  |
| 24 | 6635121247436 | `PRUEFGERAET, FEDERK` | PRUEFGERAET, FEDERK | — | 6635-12-124-7436 | electronique |  |
| 25 | 1240121515854 | `RICHTAUFSATZ` | RICHTAUFSATZ | — | 1240-12-151-5854 | electronique |  |
| 26 | 5355123088373 | `SKALENSCHEIBE, ABLE` | SKALENSCHEIBE, ABLE | — | 5355-12-308-8373 | mecanique |  |
| 27 | 2815121475394 | `VENTIL, VERBRENNUNG` | Vanne, VERBRENNUNG | Клапан, VERBRENNUNG | 2815-12-147-5394 | moteur |  |
| 28 | 4240121770757 | `VENTILATOR MIT MOTO` | VENTILATOR MIT Moteur | VENTILATOR MIT Двигатель | 4240-12-177-0757 | hydraulique |  |
| 29 | 1285121655576 | `VENTILATOR, ZENTRIF` | VENTILATOR, ZENTRIF | — | 1285-12-165-5576 | electronique |  |
| 30 | 1290121783413 | `VENTILBAUGRUPPE` | VENTILBAUGRUPPE | — | 1290-12-178-3413 | electronique |  |
| 31 | 4810121969941 | `VENTILBAUGRUPPE, DU` | VENTILBAUGRUPPE, DU | — | 4810-12-196-9941 | hydraulique |  |
| 32 | 2520121495920 | `ZAHNRAD MIT LABYRIN` | ZAHNRAD MIT LABYRIN | — | 2520-12-149-5920 | mecanique |  |
| 33 | 3020121526163 | `ZAHNRAD, STIRN-, GE` | ZAHNRAD, STIRN-, Génie | ZAHNRAD, STIRN-, Инженерный | 3020-12-152-6163 | mecanique |  |
| 34 | 1285121655587 | `ZYLINDER, ANTRIEBS` | ZYLINDER, ANTRIEBS | — | 1285-12-165-5587 | electronique |  |
| 35 | 2910123222631 | `ZYLINDERBAUGRUPPE` | Ensemble cylindre | Цилиндр в сборе | 2910-12-322-2631 | moteur |  |

**Total : 35 fiches.** CSV joint : `docs/libelles-allemands-a-valider.csv` (séparateur `;`, BOM).

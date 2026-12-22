# Libellés allemands sans nom anglais — à valider

Source : base locale `products` (5 494 fiches actives), filtre de la migration 0065.

Ces **58 fiches** portent un libellé source allemand et n'ont donc **pas** reçu de `name_en` :
la règle du projet interdit de recopier un libellé qui n'est pas dans la langue demandée.
Elles s'affichent aujourd'hui en anglais par repli sur `name_tr`, et en français/russe
via `name_fr`/`name_ru` (déjà présents, souvent partiellement traduits par le lexique).

Trois issues possibles, à choisir ligne par ligne :

1. **Recopier** le libellé dans `name_en` (si c'est en fait un terme technique anglais, ex. `PULLEY, SCHEIBE, GERILLT`) ;
2. **Traduire** en anglais (proposition à écrire, jamais inventée par l'agent) ;
3. **Laisser vide** (le libellé reste en langue source).

| # | Code | Libellé source | name_fr actuel | name_ru actuel | NSN | Catégorie | Décision |
|---|---|---|---|---|---|---|---|
| 1 | 2930121436906 | `ANTRIEB` | Entraînement | Привод | 2930-12-143-6906 | moteur |  |
| 2 | 1285121661194 | `ANTRIEB, ANTENNE` | Entraînement, Antenne | Привод, Антенна | 1285-12-166-1194 | electronique |  |
| 3 | 1240121496028 | `ANTRIEBSBAUGRUPPE` | ANTRIEBSBAUGRUPPE | — | 1240-12-149-6028 | electronique |  |
| 4 | 3040121969313 | `BREMSE, MEHRSCHEIBE` | BREMSE, MEHRSCHEIBE | — | 3040-12-196-9313 | mecanique |  |
| 5 | 2530121430254 | `BREMSKLOTZ, SCHEIBE` | BREMSKLOTZ, Rondelle | BREMSKLOTZ, Шайба | 2530-12-143-0254 | mecanique |  |
| 6 | 6150123377703 | `CABLE` | Câble | Кабель | 6150-12-337-7703 | electromecanique |  |
| 7 | 5995010934307 | `CABLE ASSEMBLY,POWER` | Câble Ensemble, Puissance | Кабель Узел в сборе,Мощность | 5995-01-093-4307 | electromecanique |  |
| 8 | 6150121782211 | `CABLE ASSEMBLY,POWER,ELECTRICAL` | Câble Ensemble, Puissance, Électrique | Кабель Узел в сборе,Мощность,Электрический | 6150-12-178-2211 | electromecanique |  |
| 9 | 1005006072402 | `CABLE ASSEMBLY,SPECIAL PURPOSE,E` | Câble Ensemble, SPECIAL PURPOSE, E | Кабель Узел в сборе, SPECIAL PURPOSE, E | 1005-00-607-2402 | mecanique |  |
| 10 | 5995010249296 | `CABLE ASSEMBLY,SPECIAL PURPOSE,E` | Câble Ensemble, SPECIAL PURPOSE, E | Кабель Узел в сборе, SPECIAL PURPOSE, E | 5995-01-024-9296 | electromecanique |  |
| 11 | 6150011117786 | `CABLE ASSEMBLY-SWITCH,ELECTRICAL` | Câble Ensemble-Interrupteur, Électrique | Кабель Узел в сборе-Выключатель,Электрический | 6150-01-111-7786 | electromecanique |  |
| 12 | A11649 | `CABLE ASSY NSN:W16VS8204G021` | Câble Ensemble NSN:W16VS8204G021 | Кабель Узел NSN:W16VS8204G021 | — | electromecanique |  |
| 13 | A11650 | `CABLE ASSY NSN:W17VS8204G022` | Câble Ensemble NSN:W17VS8204G022 | Кабель Узел NSN:W17VS8204G022 | — | electromecanique |  |
| 14 | A11651 | `CABLE ASSY NSN:W19VS8204G024` | Câble Ensemble NSN:W19VS8204G024 | Кабель Узел NSN:W19VS8204G024 | — | electromecanique |  |
| 15 | A11652 | `CABLE ASSY NSN:W21VS8204G012` | Câble Ensemble NSN:W21VS8204G012 | Кабель Узел NSN:W21VS8204G012 | — | electromecanique |  |
| 16 | A11653 | `CABLE ASSY NSN:W24VS8204G026` | Câble Ensemble NSN:W24VS8204G026 | Кабель Узел NSN:W24VS8204G026 | — | electromecanique |  |
| 17 | A11654 | `CABLE ASSY NSN:W2VS8204G014` | Câble Ensemble NSN:W2VS8204G014 | Кабель Узел NSN:W2VS8204G014 | — | electromecanique |  |
| 18 | A11655 | `CABLE ASSY NSN:W4VS8204G016` | Câble Ensemble NSN:W4VS8204G016 | Кабель Узел NSN:W4VS8204G016 | — | electromecanique |  |
| 19 | A11656 | `CABLE ASSY NSN:W5VS8204G017` | Câble Ensemble NSN:W5VS8204G017 | Кабель Узел NSN:W5VS8204G017 | — | electromecanique |  |
| 20 | A11657 | `CABLE ASSY NSN:W6VS8204G018` | Câble Ensemble NSN:W6VS8204G018 | Кабель Узел NSN:W6VS8204G018 | — | electromecanique |  |
| 21 | A11658 | `CABLE ASSY NSN:W9VS8204G028` | Câble Ensemble NSN:W9VS8204G028 | Кабель Узел NSN:W9VS8204G028 | — | electromecanique |  |
| 22 | 6760012577297 | `CABLE ASSY,CAMERA` | Câble Ensemble, CAMERA | Кабель Узел, CAMERA | 6760-01-257-7297 | electromecanique |  |
| 23 | 6145231125328 | `CABLE.` | Câble | Кабель | 6145-23-112-5328 | electromecanique |  |
| 24 | 2590009711556 | `CABLEASSEMBLY,SPEC` | CABLEASSEMBLY, SPEC | — | 2590-00-971-1556 | mecanique |  |
| 25 | 5935011836492 | `CLAMP,CABLE,ELECTRICAL CONNECTOR` | Collier, Câble, Électrique Connecteur | Хомут,Кабель,Электрический Соединитель | 5935-01-183-6492 | electromecanique |  |
| 26 | 2540121854027 | `DAEMPFUNGSZYLINDER` | DAEMPFUNGSZYLINDER | — | 2540-12-185-4027 | mecanique |  |
| 27 | 1290121847305 | `DECKEL` | DECKEL | — | 1290-12-184-7305 | electronique |  |
| 28 | 2510121461939 | `DECKEL` | DECKEL | — | 2510-12-146-1939 | structure |  |
| 29 | 5330121455702 | `DICHTUNGSBAUGRUPPE` | DICHTUNGSBAUGRUPPE | — | 5330-12-145-5702 | mecanique |  |
| 30 | 4730009374264 | `ELBOW,AIR VENTILATOR` | Coude, Air VENTILATOR | Угольник,Воздух VENTILATOR | 4730-00-937-4264 | hydraulique |  |
| 31 | A11000 | `ELECTRIC CABLE P/N:462 540 0008` | ELECTRIC Câble P/N:462 540 0008 | ELECTRIC Кабель P/N:462 540 0008 | — | electromecanique |  |
| 32 | 1290121845914 | `FENSTER, BEOBACHTUN` | FENSTER, BEOBACHTUN | — | 1290-12-184-5914 | electronique |  |
| 33 | 1285121661200 | `GEBERBAUGRUPPE` | GEBERBAUGRUPPE | — | 1285-12-166-1200 | electronique |  |
| 34 | 1290121810742 | `GEHAEUSE, ELEKTRISC` | GEHAEUSE, ELEKTRISC | — | 1290-12-181-0742 | electronique |  |
| 35 | 2520121468635 | `GETRIEBE, RICHT- UN` | GETRIEBE, RICHT- Unité | GETRIEBE, RICHT- Узел | 2520-12-146-8635 | mecanique |  |
| 36 | 5961121786629 | `HALBLEITERBAUGRUPPE` | HALBLEITERBAUGRUPPE | — | 5961-12-178-6629 | electromecanique |  |
| 37 | 1285121785161 | `HANDANTRIEB` | HANDANTRIEB | — | 1285-12-178-5161 | electronique |  |
| 38 | 2815121428647 | `KIPPHEBEL, VENTIL` | KIPPHEBEL, Vanne | KIPPHEBEL, Клапан | 2815-12-142-8647 | moteur |  |
| 39 | 3010121791178 | `KUPPLUNG, WELLE, BE` | KUPPLUNG, WELLE, BE | — | 3010-12-179-1178 | mecanique |  |
| 40 | 4730121810756 | `KUPPLUNGSBAUGRUPPE` | KUPPLUNGSBAUGRUPPE | — | 4730-12-181-0756 | hydraulique |  |
| 41 | 2990123265972 | `LADER, VERBRENNUNGS` | LADER, VERBRENNUNGS | — | 2990-12-326-5972 | moteur |  |
| 42 | 2815121428890 | `LAGERBUCHSE GETEILT` | LAGERBUCHSE GETEILT | — | 2815-12-142-8890 | moteur |  |
| 43 | 2815121428754 | `LAGERBUCHSE GLEIT` | LAGERBUCHSE GLEIT | — | 2815-12-142-8754 | moteur |  |
| 44 | 1240121699553 | `LAGERUNG` | LAGERUNG | — | 1240-12-169-9553 | electronique |  |
| 45 | 1240121537805 | `OPTIKBLOCK` | OPTIKBLOCK | — | 1240-12-153-7805 | electronique |  |
| 46 | 6635121247436 | `PRUEFGERAET, FEDERK` | PRUEFGERAET, FEDERK | — | 6635-12-124-7436 | electronique |  |
| 47 | 3020123484395 | `PULLEY, SCHEIBE, GERILLT` | Poulie, Rondelle, GERILLT | Шкив, Шайба, GERILLT | 3020-12-348-4395 | mecanique |  |
| 48 | 1240121515854 | `RICHTAUFSATZ` | RICHTAUFSATZ | — | 1240-12-151-5854 | electronique |  |
| 49 | 5355123088373 | `SKALENSCHEIBE, ABLE` | SKALENSCHEIBE, ABLE | — | 5355-12-308-8373 | mecanique |  |
| 50 | 2815121475394 | `VENTIL, VERBRENNUNG` | Vanne, VERBRENNUNG | Клапан, VERBRENNUNG | 2815-12-147-5394 | moteur |  |
| 51 | 4240121770757 | `VENTILATOR MIT MOTO` | VENTILATOR MIT Moteur | VENTILATOR MIT Двигатель | 4240-12-177-0757 | hydraulique |  |
| 52 | 1285121655576 | `VENTILATOR, ZENTRIF` | VENTILATOR, ZENTRIF | — | 1285-12-165-5576 | electronique |  |
| 53 | 1290121783413 | `VENTILBAUGRUPPE` | VENTILBAUGRUPPE | — | 1290-12-178-3413 | electronique |  |
| 54 | 4810121969941 | `VENTILBAUGRUPPE, DU` | VENTILBAUGRUPPE, DU | — | 4810-12-196-9941 | hydraulique |  |
| 55 | 2520121495920 | `ZAHNRAD MIT LABYRIN` | ZAHNRAD MIT LABYRIN | — | 2520-12-149-5920 | mecanique |  |
| 56 | 3020121526163 | `ZAHNRAD, STIRN-, GE` | ZAHNRAD, STIRN-, Génie | ZAHNRAD, STIRN-, Инженерный | 3020-12-152-6163 | mecanique |  |
| 57 | 1285121655587 | `ZYLINDER, ANTRIEBS` | ZYLINDER, ANTRIEBS | — | 1285-12-165-5587 | electronique |  |
| 58 | 2910123222631 | `ZYLINDERBAUGRUPPE` | Ensemble cylindre | Цилиндр в сборе | 2910-12-322-2631 | moteur |  |

**Total : 58 fiches.** CSV joint : `docs/libelles-allemands-a-valider.csv` (séparateur `;`, BOM).

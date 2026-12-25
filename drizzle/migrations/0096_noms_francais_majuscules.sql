-- DATA-SAFETY-REVIEWED: 114 noms francais tout en majuscules remplaces par leur
-- libelle francais traduit (source: docs/noms-francais-majuscules-corriges.md).
-- Chaque UPDATE est limite au code exact ET a l'ancienne valeur exacte : une fiche
-- deja modifiee, renommee ou inactive n'est jamais touchee. Le turc name_tr n'est
-- pas modifie. Sauvegarde pg_dump avant deploiement. Retour arriere : restaurer la
-- sauvegarde, ou reinjecter l'ancienne valeur par code apres controle.

UPDATE products SET name_fr = 'Coussin', updated_at = now()
 WHERE active IS TRUE AND code = '1015121820503' AND name_fr = 'CUSHION';
UPDATE products SET name_fr = 'Ensemble calculateur', updated_at = now()
 WHERE active IS TRUE AND code = '6605123273876' AND name_fr = 'RECHNERTEILBAUGRUPP';
UPDATE products SET name_fr = 'Appareil de commutation', updated_at = now()
 WHERE active IS TRUE AND code = '6680123212929' AND name_fr = 'SCHALTGERAET, DREHZ';
UPDATE products SET name_fr = 'Tête d''observation', updated_at = now()
 WHERE active IS TRUE AND code = '1240121408579' AND name_fr = 'AUSBLICKKOPF';
UPDATE products SET name_fr = 'Ensemble cellules', updated_at = now()
 WHERE active IS TRUE AND code = '1240121458316' AND name_fr = 'ZELLENEAUGRU';
UPDATE products SET name_fr = 'Indicateur de vitesse', updated_at = now()
 WHERE active IS TRUE AND code = '6680123295315' AND name_fr = 'SPEEDMETER';
UPDATE products SET name_fr = 'Protection des yeux', updated_at = now()
 WHERE active IS TRUE AND code = '1240121516386' AND name_fr = 'AUGENSCHUTZ, OPTISC';
UPDATE products SET name_fr = 'Dispositif d''éclairage', updated_at = now()
 WHERE active IS TRUE AND code = '1240121537785' AND name_fr = 'BELEUCHTUNGSVORRICH';
UPDATE products SET name_fr = 'Support', updated_at = now()
 WHERE active IS TRUE AND code = '1240121537797' AND name_fr = 'HALTER';
UPDATE products SET name_fr = 'Bloc optique', updated_at = now()
 WHERE active IS TRUE AND code = '1240121537805' AND name_fr = 'OPTIKBLOCK';
UPDATE products SET name_fr = 'Prisme', updated_at = now()
 WHERE active IS TRUE AND code = '1240121537806' AND name_fr = 'PRISMA, GEFASZT, OP';
UPDATE products SET name_fr = 'Pièce intermédiaire', updated_at = now()
 WHERE active IS TRUE AND code = '1240121537864' AND name_fr = 'ZWISCHENSTUECK';
UPDATE products SET name_fr = 'Prisme', updated_at = now()
 WHERE active IS TRUE AND code = '1240121787718' AND name_fr = 'PRISMA';
UPDATE products SET name_fr = 'Cliquet de blocage', updated_at = now()
 WHERE active IS TRUE AND code = '1240121937798' AND name_fr = 'SPERRKLINKE';
UPDATE products SET name_fr = 'Récepteur', updated_at = now()
 WHERE active IS TRUE AND code = '1265121406984' AND name_fr = 'EMPFAENGER';
UPDATE products SET name_fr = 'Cylindre', updated_at = now()
 WHERE active IS TRUE AND code = '1285121655587' AND name_fr = 'ZYLINDER, ANTRIEBS';
UPDATE products SET name_fr = 'Entraînement manuel', updated_at = now()
 WHERE active IS TRUE AND code = '1285121785161' AND name_fr = 'HANDANTRIEB';
UPDATE products SET name_fr = 'Jeu de contacts', updated_at = now()
 WHERE active IS TRUE AND code = '1285121785175' AND name_fr = 'KONTAKTSATZ, SCHLEI';
UPDATE products SET name_fr = 'Composant électronique', updated_at = now()
 WHERE active IS TRUE AND code = '1285121792592' AND name_fr = 'ELEKTRONISCHE BAUTE';
UPDATE products SET name_fr = 'Installation d''air comprimé', updated_at = now()
 WHERE active IS TRUE AND code = '1285121792601' AND name_fr = 'DRUCKLUFTANLAGE';
UPDATE products SET name_fr = 'Groupe pompe', updated_at = now()
 WHERE active IS TRUE AND code = '1290121783410' AND name_fr = 'PUMPENAGGREGAT';
UPDATE products SET name_fr = 'Ensemble de vannes', updated_at = now()
 WHERE active IS TRUE AND code = '1290121783413' AND name_fr = 'VENTILBAUGRUPPE';
UPDATE products SET name_fr = 'Boîtier', updated_at = now()
 WHERE active IS TRUE AND code = '1290121810742' AND name_fr = 'GEHAEUSE, ELEKTRISC';
UPDATE products SET name_fr = 'Fenêtre', updated_at = now()
 WHERE active IS TRUE AND code = '1290121845914' AND name_fr = 'FENSTER, BEOBACHTUN';
UPDATE products SET name_fr = 'Allumeur pyrotechnique', updated_at = now()
 WHERE active IS TRUE AND code = '1377121456263' AND name_fr = 'SQUIB,ELECTRIC';
UPDATE products SET name_fr = 'Reniflard', updated_at = now()
 WHERE active IS TRUE AND code = '2520004467518' AND name_fr = 'BREATHER';
UPDATE products SET name_fr = 'Pignon', updated_at = now()
 WHERE active IS TRUE AND code = '2520007767599' AND name_fr = 'PINION';
UPDATE products SET name_fr = 'Jeu de pièces de rechange', updated_at = now()
 WHERE active IS TRUE AND code = '2520123122862' AND name_fr = 'ERSATZTEILSATZ, DIC';
UPDATE products SET name_fr = 'Butée', updated_at = now()
 WHERE active IS TRUE AND code = '2520123219461' AND name_fr = 'AUSRUECKER, REIBUNG';
UPDATE products SET name_fr = 'Soufflet', updated_at = now()
 WHERE active IS TRUE AND code = '2530006798008' AND name_fr = 'BELLOWS,PROTECTION';
UPDATE products SET name_fr = 'Disque', updated_at = now()
 WHERE active IS TRUE AND code = '2520123230820' AND name_fr = 'DISC, REAR';
UPDATE products SET name_fr = 'Dispositif de commutation', updated_at = now()
 WHERE active IS TRUE AND code = '5930121780069' AND name_fr = 'SCHALTVORRICHTUNG';
UPDATE products SET name_fr = 'Capteur', updated_at = now()
 WHERE active IS TRUE AND code = '0085425717' AND name_fr = 'GEBER';
UPDATE products SET name_fr = 'Bras oscillant', updated_at = now()
 WHERE active IS TRUE AND code = '2530121990041' AND name_fr = 'SCHWINGARM, GLEISKE';
UPDATE products SET name_fr = 'Appareil de chauffage', updated_at = now()
 WHERE active IS TRUE AND code = '2540121730345' AND name_fr = 'HEIZGERAET, FAHRZEU';
UPDATE products SET name_fr = 'Faisceau de câbles', updated_at = now()
 WHERE active IS TRUE AND code = '2590009711556' AND name_fr = 'CABLEASSEMBLY,SPEC';
UPDATE products SET name_fr = 'Accouplement', updated_at = now()
 WHERE active IS TRUE AND code = '5985121655582' AND name_fr = 'KOPPLER, DREHBAR, H';
UPDATE products SET name_fr = 'Ensemble de vannes', updated_at = now()
 WHERE active IS TRUE AND code = '4810121969941' AND name_fr = 'VENTILBAUGRUPPE, DU';
UPDATE products SET name_fr = 'Culasse', updated_at = now()
 WHERE active IS TRUE AND code = '2815123483727' AND name_fr = 'CYLINDERHEAD';
UPDATE products SET name_fr = 'Flotteur', updated_at = now()
 WHERE active IS TRUE AND code = '2910007539031' AND name_fr = 'FLOAT,CARBURETOR';
UPDATE products SET name_fr = 'Jeu de pièces de rechange', updated_at = now()
 WHERE active IS TRUE AND code = '2910121916109' AND name_fr = 'ERSATZTEILSATZ';
UPDATE products SET name_fr = 'Injecteur', updated_at = now()
 WHERE active IS TRUE AND code = '2910123039048' AND name_fr = 'INJECTOR';
UPDATE products SET name_fr = 'Bougie de préchauffage', updated_at = now()
 WHERE active IS TRUE AND code = '2920121725656' AND name_fr = 'GLUEHKERZE';
UPDATE products SET name_fr = 'Régulateur', updated_at = now()
 WHERE active IS TRUE AND code = '2930121676434' AND name_fr = 'REGLER';
UPDATE products SET name_fr = 'Indicateur', updated_at = now()
 WHERE active IS TRUE AND code = '2940123198673' AND name_fr = 'ANZEIGER, FILTERWAR';
UPDATE products SET name_fr = 'Arbre d''engrenage', updated_at = now()
 WHERE active IS TRUE AND code = '3040007223619' AND name_fr = 'GEARSHAFT,SPUR';
UPDATE products SET name_fr = 'Roulement', updated_at = now()
 WHERE active IS TRUE AND code = '3110121468484' AND name_fr = 'LAGER, ROLLEN-, ZYL';
UPDATE products SET name_fr = 'Rosace', updated_at = now()
 WHERE active IS TRUE AND code = '6220121784675' AND name_fr = 'ROSETTE';
UPDATE products SET name_fr = 'Raccord', updated_at = now()
 WHERE active IS TRUE AND code = '4730000807042' AND name_fr = 'RACOR';
UPDATE products SET name_fr = 'Bougie de préchauffage', updated_at = now()
 WHERE active IS TRUE AND code = '2920121436408' AND name_fr = 'GLUEHKERZE';
UPDATE products SET name_fr = 'Ensemble semi-conducteur', updated_at = now()
 WHERE active IS TRUE AND code = '5961121786629' AND name_fr = 'HALBLEITERBAUGRUPPE';
UPDATE products SET name_fr = 'Composants électroniques', updated_at = now()
 WHERE active IS TRUE AND code = '5999140404609' AND name_fr = 'COMPOSANTS ELECTRON';
UPDATE products SET name_fr = 'Échangeur de chaleur', updated_at = now()
 WHERE active IS TRUE AND code = '6020700070079' AND name_fr = 'HEAT EXCHANGER P/N:6020700079';
UPDATE products SET name_fr = 'Boîte de distribution', updated_at = now()
 WHERE active IS TRUE AND code = '6110121413161' AND name_fr = 'VERTEILERKASTEN';
UPDATE products SET name_fr = 'Alimentation électrique', updated_at = now()
 WHERE active IS TRUE AND code = '6130121619869' AND name_fr = 'STROMVERSORGUNGSGER';
UPDATE products SET name_fr = 'Câble', updated_at = now()
 WHERE active IS TRUE AND code = '6150123306101' AND name_fr = 'KABEL';
UPDATE products SET name_fr = 'Câble', updated_at = now()
 WHERE active IS TRUE AND code = '6150123337514' AND name_fr = 'KABEL';
UPDATE products SET name_fr = 'Ensemble d''entraînement', updated_at = now()
 WHERE active IS TRUE AND code = '1240121496028' AND name_fr = 'ANTRIEBSBAUGRUPPE';
UPDATE products SET name_fr = 'Prisme', updated_at = now()
 WHERE active IS TRUE AND code = '1240121496056' AND name_fr = 'PRISMA, GEFASZT, OP';
UPDATE products SET name_fr = 'Viseur de pointage', updated_at = now()
 WHERE active IS TRUE AND code = '1240121515854' AND name_fr = 'RICHTAUFSATZ';
UPDATE products SET name_fr = 'Servovalve', updated_at = now()
 WHERE active IS TRUE AND code = '4810123077093' AND name_fr = 'SERVOVALVE';
UPDATE products SET name_fr = 'Couvercle', updated_at = now()
 WHERE active IS TRUE AND code = '1290121847305' AND name_fr = 'DECKEL';
UPDATE products SET name_fr = 'Lentille', updated_at = now()
 WHERE active IS TRUE AND code = '1240121537804' AND name_fr = 'LINSE, OPTISCHES IN';
UPDATE products SET name_fr = 'Lentille', updated_at = now()
 WHERE active IS TRUE AND code = '1240121537822' AND name_fr = 'LINSE, OPTISCHES IN';
UPDATE products SET name_fr = 'Palier', updated_at = now()
 WHERE active IS TRUE AND code = '1240121699553' AND name_fr = 'LAGERUNG';
UPDATE products SET name_fr = 'Différentiel', updated_at = now()
 WHERE active IS TRUE AND code = '2520007539886' AND name_fr = 'DIFFERENTIAL';
UPDATE products SET name_fr = 'Ventilateur', updated_at = now()
 WHERE active IS TRUE AND code = '1285121655576' AND name_fr = 'VENTILATOR, ZENTRIF';
UPDATE products SET name_fr = 'Circuit imprimé', updated_at = now()
 WHERE active IS TRUE AND code = '1285121785180' AND name_fr = 'GEDRUCKTE SCHALTKRE';
UPDATE products SET name_fr = 'Alimentation électrique', updated_at = now()
 WHERE active IS TRUE AND code = '1290121810737' AND name_fr = 'STROMVERSORGUNGSTEI';
UPDATE products SET name_fr = 'Ensemble calculateur', updated_at = now()
 WHERE active IS TRUE AND code = '6605123273065' AND name_fr = 'RECHNERTEILBAUGRUPP';
UPDATE products SET name_fr = 'Appareil de commutation', updated_at = now()
 WHERE active IS TRUE AND code = '6680121429967' AND name_fr = 'SCHALTGERAET, DREHZ';
UPDATE products SET name_fr = 'Appareil de mesure', updated_at = now()
 WHERE active IS TRUE AND code = '6685121417535' AND name_fr = 'MESZGERAET, DRUCK';
UPDATE products SET name_fr = 'Appareil de mesure', updated_at = now()
 WHERE active IS TRUE AND code = '6685121783658' AND name_fr = 'MESZGERAET, DRUCK';
UPDATE products SET name_fr = 'Thermomètre à distance', updated_at = now()
 WHERE active IS TRUE AND code = '6685123265326' AND name_fr = 'FERNTHERMOMETER';
UPDATE products SET name_fr = 'Ventilateur', updated_at = now()
 WHERE active IS TRUE AND code = '4140143405218' AND name_fr = 'VENTILATEUR';
UPDATE products SET name_fr = 'Élément chauffant', updated_at = now()
 WHERE active IS TRUE AND code = '4540121934950' AND name_fr = 'HEIZELEMENT, ELEKTR';
UPDATE products SET name_fr = 'Ensemble d''embrayage', updated_at = now()
 WHERE active IS TRUE AND code = '4730121810756' AND name_fr = 'KUPPLUNGSBAUGRUPPE';
UPDATE products SET name_fr = 'Réduction', updated_at = now()
 WHERE active IS TRUE AND code = '4730123124467' AND name_fr = 'REDUZIERSTUECK';
UPDATE products SET name_fr = 'Servovalve', updated_at = now()
 WHERE active IS TRUE AND code = '4810123767463' AND name_fr = 'SERVOVALVE';
UPDATE products SET name_fr = 'Vanne régulatrice de pression', updated_at = now()
 WHERE active IS TRUE AND code = '4820121521220' AND name_fr = 'DRUCKREGLERVENTIL';
UPDATE products SET name_fr = 'Garniture', updated_at = now()
 WHERE active IS TRUE AND code = '2520006799244' AND name_fr = 'LINING';
UPDATE products SET name_fr = 'Engrenage', updated_at = now()
 WHERE active IS TRUE AND code = '2520121495920' AND name_fr = 'ZAHNRAD MIT LABYRIN';
UPDATE products SET name_fr = 'Capteur de direction', updated_at = now()
 WHERE active IS TRUE AND code = '2530121462472' AND name_fr = 'LENKGEBER';
UPDATE products SET name_fr = 'Garniture', updated_at = now()
 WHERE active IS TRUE AND code = '2530121489220' AND name_fr = 'LINING FRICTION';
UPDATE products SET name_fr = 'Régulateur de pression', updated_at = now()
 WHERE active IS TRUE AND code = '2530121657451' AND name_fr = 'DRUCKREGELGERAET';
UPDATE products SET name_fr = 'Pêne', updated_at = now()
 WHERE active IS TRUE AND code = '2540000401120' AND name_fr = 'STRIKER';
UPDATE products SET name_fr = 'Cylindre amortisseur', updated_at = now()
 WHERE active IS TRUE AND code = '2540121854027' AND name_fr = 'DAEMPFUNGSZYLINDER';
UPDATE products SET name_fr = 'Embrayage', updated_at = now()
 WHERE active IS TRUE AND code = '3010121791178' AND name_fr = 'KUPPLUNG, WELLE, BE';
UPDATE products SET name_fr = 'Frein', updated_at = now()
 WHERE active IS TRUE AND code = '3040121969313' AND name_fr = 'BREMSE, MEHRSCHEIBE';
UPDATE products SET name_fr = 'Jeu de coussinets', updated_at = now()
 WHERE active IS TRUE AND code = '3120121428745' AND name_fr = 'LAGERSCHALENSATZ';
UPDATE products SET name_fr = 'Dispositif de décharge', updated_at = now()
 WHERE active IS TRUE AND code = '1040010950091' AND name_fr = 'DISCHARGER,SMOKE';
UPDATE products SET name_fr = 'Ensemble d''étanchéité', updated_at = now()
 WHERE active IS TRUE AND code = '5330121455702' AND name_fr = 'DICHTUNGSBAUGRUPPE';
UPDATE products SET name_fr = 'Correcteur d''injection', updated_at = now()
 WHERE active IS TRUE AND code = '2815121428762' AND name_fr = 'SPRITZVERSTELLER';
UPDATE products SET name_fr = 'Roulement', updated_at = now()
 WHERE active IS TRUE AND code = '2815121428890' AND name_fr = 'LAGERBUCHSE GETEILT';
UPDATE products SET name_fr = 'Injecteurs', updated_at = now()
 WHERE active IS TRUE AND code = '2910121428555' AND name_fr = 'INJECTORS';
UPDATE products SET name_fr = 'Dispositif d''arrêt', updated_at = now()
 WHERE active IS TRUE AND code = '2915121910310' AND name_fr = 'ABSTELLVORRICHTUNG';
UPDATE products SET name_fr = 'Turbocompresseur', updated_at = now()
 WHERE active IS TRUE AND code = '2990007363576' AND name_fr = 'TURBOCHARGER';
UPDATE products SET name_fr = 'Compresseur', updated_at = now()
 WHERE active IS TRUE AND code = '2990123265972' AND name_fr = 'LADER, VERBRENNUNGS';
UPDATE products SET name_fr = 'Couvercle', updated_at = now()
 WHERE active IS TRUE AND code = '2510121461939' AND name_fr = 'DECKEL';
UPDATE products SET name_fr = 'Silencieux', updated_at = now()
 WHERE active IS TRUE AND code = '2990010706278' AND name_fr = 'MUFFLER,EXHAUST';
UPDATE products SET name_fr = 'Arbre d''engrenage', updated_at = now()
 WHERE active IS TRUE AND code = '3040010529054' AND name_fr = 'GEARSHAFT,MULTIPLE GEARS';
UPDATE products SET name_fr = 'Bande', updated_at = now()
 WHERE active IS TRUE AND code = '5340001554871' AND name_fr = 'BAND,RETAINING';
UPDATE products SET name_fr = 'Lunettes', updated_at = now()
 WHERE active IS TRUE AND code = '8465013288268' AND name_fr = 'GOGGLES,SUN,WIND AN';
UPDATE products SET name_fr = 'Appareil de contrôle', updated_at = now()
 WHERE active IS TRUE AND code = '6635121247436' AND name_fr = 'PRUEFGERAET, FEDERK';
UPDATE products SET name_fr = 'Ensemble capteur', updated_at = now()
 WHERE active IS TRUE AND code = '1285121661200' AND name_fr = 'GEBERBAUGRUPPE';
UPDATE products SET name_fr = 'Circuit imprimé', updated_at = now()
 WHERE active IS TRUE AND code = '1285121785179' AND name_fr = 'GEDRUCKTE SCHALTKRE';
UPDATE products SET name_fr = 'Cadran gradué', updated_at = now()
 WHERE active IS TRUE AND code = '5355123088373' AND name_fr = 'SKALENSCHEIBE, ABLE';
UPDATE products SET name_fr = 'Boîtier de relais', updated_at = now()
 WHERE active IS TRUE AND code = '5945121521227' AND name_fr = 'RELAISKASTEN';
UPDATE products SET name_fr = 'Ensemble transformateur', updated_at = now()
 WHERE active IS TRUE AND code = '5950121524386' AND name_fr = 'TRANSFORMATORBAUGRU';
UPDATE products SET name_fr = 'Roulement', updated_at = now()
 WHERE active IS TRUE AND code = '2815121428754' AND name_fr = 'LAGERBUCHSE GLEIT';
UPDATE products SET name_fr = 'Pompe', updated_at = now()
 WHERE active IS TRUE AND code = '2530121340527' AND name_fr = 'PUMPE,OEL,LENKUNG';
UPDATE products SET name_fr = 'Combiné', updated_at = now()
 WHERE active IS TRUE AND code = '5965000433463' AND name_fr = 'HANDSET';
UPDATE products SET name_fr = 'Isolateur', updated_at = now()
 WHERE active IS TRUE AND code = '5970121851029' AND name_fr = 'ISOLATOR, DURCHFUEH';
UPDATE products SET name_fr = 'Régulateur', updated_at = now()
 WHERE active IS TRUE AND code = '6110121598363' AND name_fr = 'REGLER, SPANNUNG';

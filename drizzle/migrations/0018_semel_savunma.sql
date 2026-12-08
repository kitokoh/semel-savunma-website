-- Renommage de la marque : le site s'appelle désormais « Semel Savunma ».
-- Les seeds historiques (0004) restent inchangés — une migration déjà appliquée
-- ne se réécrit pas — donc cette mise à jour est la seule source de vérité du
-- nouveau nom, pour les bases existantes comme pour une installation neuve.
-- La raison sociale (« MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LTD. ŞTİ. ») et
-- les coordonnées ne sont pas touchées : ce sont des données factuelles.

UPDATE content_entries
   SET value = replace(value, 'MES Savunma', 'Semel Savunma')
 WHERE value LIKE '%MES Savunma%';

UPDATE site_settings
   SET value = replace(value, 'MES Savunma', 'Semel Savunma')
 WHERE value LIKE '%MES Savunma%';

-- Catalogue de référence MES Savunma.
-- Remplace les références fictives « SM-* » par les NSN réellement publiés
-- sur messavunma.com. Contenu trilingue (TR / FR / AR).
DELETE FROM products WHERE code LIKE 'SM-%';

INSERT INTO products (code, nsn, category, platform, material, name_tr, name_fr, name_ar, spec_tr, spec_fr, spec_ar, image_key, sort_order) VALUES
('5945007687083','5945-00-768-7083','electromecanique','M939 / HMMWV','Röle grubu',
 'Elektromanyetik röle','Relais électromagnétique','مرحل كهرومغناطيسي',
 '24 V DC · kapalı muhafaza','24 V DC · boîtier étanche','24 فولت مستمر · غلاف محكم',
 '/images/components.jpg',10),

('2920011887438','2920-01-188-7438','electromecanique','M939 / M923','Marş motoru',
 'Elektrikli marş motoru','Démarreur électrique','بادئ تشغيل كهربائي',
 '24 V · motor grubu','24 V · groupe moteur','24 فولت · مجموعة محرك',
 '/images/components.jpg',20),

('6110000688409','6110-00-068-8409','electronique','M60 / M48A5','Sensör grubu',
 'Taret dönüş hızı sensörü','Capteur de taux de rotation, tourelle','مستشعر معدل دوران البرج',
 'Analog çıkış · MIL tipi konnektör','Sortie analogique · connecteur MIL','خرج تماثلي · موصل MIL',
 '/images/metrology.jpg',30),

('6645004205072','6645-00-420-5072','electronique','M113 / M577','Ölçüm cihazı',
 'Zaman sayacı (totalizatör)','Compteur horaire totalisateur','عداد زمني تراكمي',
 'P/N 11640392','P/N 11640392','P/N 11640392',
 '/images/metrology.jpg',40),

('6110000688498','6110-00-068-8498','electronique','M60 / M48A5','Kontrol ünitesi',
 'Nişancı seçici kontrol grubu','Groupe de sélection tireur','مجموعة اختيار الرامي',
 'P/N 11608361','P/N 11608361','P/N 11608361',
 '/images/components.jpg',50),

('5977004718632','5977-00-471-8632','electromecanique','M113 / M577','Kolektör grubu',
 'Elektrik kontak halkası grubu','Ensemble bague de contact électrique','مجموعة حلقة تلامس كهربائية',
 'Montaj grubu','Sous-ensemble monté','مجموعة فرعية مجمّعة',
 '/images/components.jpg',60),

('5945000798667','5945-00-079-8667','electromecanique','M113 / M577','Röle grubu',
 'Röle grubu (10922694)','Ensemble relais (10922694)','مجموعة مرحل (10922694)',
 'P/N 10922694','P/N 10922694','P/N 10922694',
 '/images/components.jpg',70),

('1025008329218','1025-00-832-9218','mecanique','M109 / M110','Kontrol grubu',
 'Rammer kontrol grubu','Ensemble de commande de refouloir','مجموعة تحكم بالمطرقة',
 'Mekanik kontrol grubu','Groupe de commande mécanique','مجموعة تحكم ميكانيكية',
 '/images/apc.jpg',80),

('2510008016691','2510-00-801-6691','mecanique','M113 / M577','Süspansiyon',
 'Doğrudan etkili amortisör','Amortisseur à action directe','ممتص صدمات مباشر',
 'Süspansiyon grubu','Groupe de suspension','مجموعة تعليق',
 '/images/hero-m113.jpg',90),

('4820010206083','4820-01-020-6083','hydraulique','M113 / M577','Valf grubu',
 'Dört yollu kontrol valfi','Vanne de commande à quatre voies','صمام تحكم رباعي المسار',
 'Hidrolik valf grubu','Groupe de vanne hydraulique','مجموعة صمام هيدروليكي',
 '/images/hydraulic-assembly.jpg',100),

('4320006799159','4320-00-679-9159','hydraulique','M113 / M577','Pompa',
 'Döner pompa','Pompe rotative','مضخة دوارة',
 'Hidrolik pompa grubu','Groupe de pompe hydraulique','مجموعة مضخة هيدروليكية',
 '/images/hydraulic-assembly.jpg',110),

('1015010103284','1015-01-010-3284','electronique','M60 / M48A5','Amplifikatör grubu',
 'Amplifikatör demodülatör grubu','Ensemble amplificateur démodulateur','مجموعة مضخم ومفكك تضمين',
 'P/N 11608338','P/N 11608338','P/N 11608338',
 '/images/components.jpg',120)
ON CONFLICT (code) DO NOTHING;

-- DATA-SAFETY-REVIEWED: 42 exact Latin prefixes of mixed Latin/Greek catalogue labels.
-- Only untouched active records with matching source data and a null English name.
-- Pre-deploy PostgreSQL dump required. For a rollback, restore it separately and
-- reconcile by ID only where both the original and applied values still match.
UPDATE products AS p
SET name_en = v.en
FROM (VALUES
  ('2510123559771', 3606, 'INSTRUMENT PANEL (ΤΑΜΠΛΩ ΟΡΓΑΝΩΝ)', 'INSTRUMENT PANEL'),
  ('2520121819076', 5406, 'PUMP (ΑΝΤΛΙΑ ΣΥΜΠΛΕΚΤΗ)', 'PUMP'),
  ('2520121922616', 3769, 'SHAFT (ΑΡΘΡΩΤΟΣ ΑΞΟΝΑΣ ΚΙΒΩΤΙΟΥ)', 'SHAFT'),
  ('2520121996721', 3770, 'SHAFT (ΑΡΘΡΩΤΟΣ ΑΞΟΝΑΣ ΚΙΒΩΤΙΟΥ ΟΠΙΣ.)', 'SHAFT'),
  ('2520123069371', 3771, 'BOOT (ΕΛΑΣΤΙΚΗ ΚΑΛΥΠΤΡΑ ΜΟΧΛΟΥ ΖΕΥΞΗΣ)', 'BOOT'),
  ('2520123554605', 3784, 'ELBOW HOSE (ΑΝΑΘΥΜΙΑΣΤΙΚΟ)', 'ELBOW HOSE'),
  ('2520123557606', 3786, 'PLANETARY WHEEL CARRIER (ΦΟΡΕΑΣ ΠΛΑΝΗΤΩΝ)', 'PLANETARY WHEEL CARRIER'),
  ('2520123558062', 3788, 'PRESSURE REGULATOR (ΡΥΘΜΙΣΤΗΣ ΠΙΕΣΗΣ)', 'PRESSURE REGULATOR'),
  ('2520123558067', 3789, 'SEAL (ΑΠΟΣΤΑΤΗΣ, ΔΑΚΤΥΛΙΟΣ)', 'SEAL'),
  ('2530014602439', 3842, 'PUMP ASSEMBLY,POWER STEERING (AΠΛO)', 'PUMP ASSEMBLY,POWER STEERING'),
  ('2530121921366', 3866, 'VACUUM PUMP (ΑΝΤΛΙΑ ΥΠΟΠΙΕΣΗ ΕΜΒΟΛΟΥ)', 'VACUUM PUMP'),
  ('2530123279058', 3873, 'SHAFT (ΑΞΟΝΑΣ ΣΥΣΤΗΜΑΤΟΣ ΔΙΕΥΘΥΝΣΗΣ)', 'SHAFT'),
  ('2530123377841', 3877, 'MASTER CYLINDER (ΚΥΛΙΝΔΡΟΣ ΚΥΡΙΟΣ ΠΕΔΗΣ (ΚΑΦ))', 'MASTER CYLINDER'),
  ('2530123377842', 3878, 'BRAKE CYLINDER (ΚΥΛΙΝΔΡΑΚΙ ΦΡΕΝΩΝ)', 'BRAKE CYLINDER'),
  ('2530123557604', 3879, 'CONVERTER (ΜΕΤΑΤΡΟΠΕΑΣ ΡΟΠΗΣ)', 'CONVERTER'),
  ('2530123557900', 3880, 'SEAL RING (ΣΥΓΚΡΑΤΗΤΗΡΑΣ)', 'SEAL RING'),
  ('2530123557903', 3882, 'SEAL RING (ΣΥΓΚΡΑΤΗΤΗΡΑΣ Β1)', 'SEAL RING'),
  ('2540123008968', 3918, 'MIRROR (ΚΑΘΡΕΠΤΗΣ ΟΠΙΣΘΙΑΣ ΠΑΡΑΤΗΡΗΣΗΣ)', 'MIRROR'),
  ('2590121794797', 3976, 'HANDLE (ΧΕΙΡΟΛΑΒΗ)', 'HANDLE'),
  ('2815013026972', 4098, 'INSERT DRIVE VALVE (ΟΔΗΓΟΣ ΒΑΛΒΙΔΑΣ ΕΙΣΑΓΩΓΗΣ)', 'INSERT DRIVE VALVE'),
  ('2910123198648', 4193, 'FILTER (ΠΕΡΙΒΛΗΜΑ ΦΙΛΤΡΟΥ ΝΕΡΟΠΑΓΙΔΑΣ)', 'FILTER'),
  ('2910123355681', 4199, 'FUEL PUMP (ΑΝΤΛΙΑ ΕΓΧΥΣΕΩΣ)', 'FUEL PUMP'),
  ('2920123279766', 4255, 'GENERATOR 55 AMP (ΔΥΝΑΜΟ 55 AMP)', 'GENERATOR 55 AMP'),
  ('2990123235163', 4382, 'SLIDING ARM (ΒΡΑΧΙΟΝΑΣ ΟΛΙΣΘΗΣΗΣ)', 'SLIDING ARM'),
  ('2990123264486', 4384, 'EXHAUST MUFFLER (ΣΙΓΑΣΤΗΡΑΣ ΕΞΑΤΜΙΣΗΣ ΕΜΠΡ.)', 'EXHAUST MUFFLER'),
  ('3020014442311', 4440, 'PULLEY,GROOVE (AΠΛO)', 'PULLEY,GROOVE'),
  ('3040123231365', 4509, 'SLIDING ARM (ΑΝΑΒΟΛΕΑΣ ΤΑΝΥΣΗΣ)', 'SLIDING ARM'),
  ('3110123553140', 4567, 'NEEDLE BEARING (ΤΡΙΒΕΑΣ)', 'NEEDLE BEARING'),
  ('3110123553141', 4568, 'NEEDLE BEARING (ΤΡΙΒΕΑΣ)', 'NEEDLE BEARING'),
  ('4621082101009', 5411, 'LIGHT (ΦΑΝΑΡΙ ΛΕΥΚΟ ΟΠΙΣΘΕΝ)', 'LIGHT'),
  ('4710123554126', 4708, 'OIL HOSE (ΣΩΛΗΝΑΣ ΠΛΗΡΩΣΕΩΣ ΕΛΑΙΟΥ)', 'OIL HOSE'),
  ('5325121913897', 4944, 'O-RING (ΔΑΚΤΥΛΙΟΣ)', 'O-RING'),
  ('5330013015004', 5011, 'O-RING (ΔΑΚΤΥΛΙΟΣ)', 'O-RING'),
  ('5330123064510', 5037, 'O-RING (ΔΑΚΤΥΛΙΟΣ ΣΤΕΓΑΝΟΠΟΙΗΣΗΣ)', 'O-RING'),
  ('5330123236303', 5041, 'O-RING SET (ΣΕΙΡΑ ΠΑΡΕΜΒΥΣΜΑΤΩΝ ΑΥΤ. ΚΙΒΩΤΙΟΥ)', 'O-RING SET'),
  ('5330123487728', 5045, 'GASKET (ΦΛΑΝΤΖΑ ΚΑΡΤΕΡ)', 'GASKET'),
  ('5340121917315', 5101, 'RUBBER ROD BEARING (ΕΛΑΣΤΙΚΟ ΕΔΡΑΝΟ ΡΑΒΔΟΥ ΩΘΗΣΗΣ)', 'RUBBER ROD BEARING'),
  ('5340123289264', 5113, 'WATER CAP (ΤΑΠΑ ΝΕΡΟΥ)', 'WATER CAP'),
  ('5365123200830', 5151, 'O-RING (ΠΕΡΙΒΛΗΜΑ (ΤΑΠΑ ΑΝΤΛΙΑΣ))', 'O-RING'),
  ('5930121911062', 5190, 'SWITCH PRESSURE, OIL (ΒΑΛΒΙΔΑ ΛΑΔΙΟΥ)', 'SWITCH PRESSURE, OIL'),
  ('5930123231379', 5193, 'SWITCH, OIL PRESSURE ( ΔΙΑΚΟΠΤΗΣ ΠΙΕΣΗΣ ΛΑΔΙΟΥ)', 'SWITCH, OIL PRESSURE'),
  ('6220231112245', 5312, 'REAR LIGHT (ΟΠΙΣΘΙΟ ΦΑΝΑΡΙ)', 'REAR LIGHT')
) AS v(code, original_order, source_label, en)
WHERE p.active
  AND p.name_en IS NULL
  AND p.code = v.code
  AND p.stock_code = v.code
  AND p.name_tr = v.source_label
  AND p.sort_order = v.original_order
  AND p.updated_at = p.created_at;

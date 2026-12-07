-- ── Admin → Pages : pages institutionnelles et légales éditables ──────────────
-- Leur gabarit et leur contenu restent dans le code, mais le titre SEO et la
-- description se saisissent désormais dans Admin → Pages, comme pour les pages
-- fixes : le rendu fait correspondre `site_pages.path` à l'URL de la page.
-- Les colonnes seo_* restent NULL tant que personne ne saisit rien, et le
-- serveur retombe alors sur le texte rédigé.
--
-- `system = true` : le gabarit reste dans le code, seul le SEO s'édite.
-- `in_nav = false` : ces pages ne sont pas des entrées de menu.
-- Chaque ligne est ignorée si le slug OU le chemin existe déjà (création
-- manuelle depuis l'admin).

INSERT INTO site_pages (slug, path, title_fr, title_tr, title_ar, system, published, in_nav, sort_order)
SELECT v.slug, v.path, v.title_fr, v.title_tr, v.title_ar, true, true, false, v.sort_order
FROM (VALUES
  ('arge', '/kurumsal/arge', 'R&D', 'Ar-Ge', 'البحث والتطوير', 10),
  ('uretim', '/kurumsal/uretim', 'Production', 'Üretim', 'الإنتاج', 11),
  ('tedarik', '/kurumsal/tedarik', 'Approvisionnement', 'Tedarik', 'التوريد', 12),
  ('sertifikalar', '/kurumsal/sertifikalar', 'Certifications', 'Sertifikalar', 'الشهادات', 13),
  ('referanslar', '/kurumsal/referanslar', 'Références', 'Referanslar', 'المراجع', 14),
  ('mesafeli-satis-sozlesmesi', '/yasal/mesafeli-satis-sozlesmesi',
   'Contrat de vente à distance', 'Mesafeli Satış Sözleşmesi', 'عقد البيع عن بُعد', 15),
  ('kisisel-veriler-politikasi', '/yasal/kisisel-veriler-politikasi',
   'Politique de données personnelles (KVKK)', 'Kişisel Veriler Politikası', 'سياسة البيانات الشخصية (KVKK)', 16),
  ('gizlilik-ve-guvenlik', '/yasal/gizlilik-ve-guvenlik',
   'Confidentialité et sécurité', 'Gizlilik ve Güvenlik', 'الخصوصية والأمان', 17),
  ('iptal-ve-iade', '/yasal/iptal-ve-iade',
   'Annulation, retour et droit de rétractation', 'İptal ve İade Koşulları', 'شروط الإلغاء والإرجاع', 18)
) AS v(slug, path, title_fr, title_tr, title_ar, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM site_pages p WHERE p.slug = v.slug OR p.path = v.path
)
ON CONFLICT (slug) DO NOTHING;

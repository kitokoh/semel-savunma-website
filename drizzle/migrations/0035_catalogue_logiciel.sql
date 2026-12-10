-- Ajoute une famille Software au catalogue avec trois offres indicatives.
-- Ces fiches décrivent des prestations à cadrer selon le projet ; elles ne
-- revendiquent ni NSN, ni compatibilité ou certification non confirmée.
INSERT INTO "product_categories" ("slug", "name_tr", "name_fr", "name_en", "name_ar", "image_key", "sort_order")
VALUES (
  'yazilim-cozumleri',
  'Yazılım Çözümleri',
  'Solutions logicielles',
  'Software Solutions',
  'حلول برمجية',
  NULL,
  900
)
ON CONFLICT ("slug") DO UPDATE SET
  "name_tr" = EXCLUDED."name_tr",
  "name_fr" = EXCLUDED."name_fr",
  "name_en" = EXCLUDED."name_en",
  "name_ar" = EXCLUDED."name_ar",
  "sort_order" = EXCLUDED."sort_order";

INSERT INTO "products" (
  "code", "stock_code", "category", "platform", "category_slugs",
  "name_fr", "name_tr", "name_en", "name_ar", "name_ru",
  "spec_fr", "spec_tr", "spec_en", "spec_ar", "spec_ru",
  "image_key", "active", "sort_order"
)
VALUES
  (
    'SSW-EMB-001', 'SSW-EMB-001', 'logiciel', 'Software Solutions', ARRAY['yazilim-cozumleri']::text[],
    'Développement de logiciels embarqués', 'Gömülü Yazılım Geliştirme', 'Embedded Software Development', 'تطوير البرمجيات المضمنة', 'Разработка встроенного ПО',
    'Conception ou adaptation de logiciel embarqué et firmware selon le cahier des charges. Périmètre et intégration à confirmer avec le client.',
    'Proje gereksinimlerine göre gömülü yazılım ve firmware geliştirme veya uyarlama. Kapsam ve entegrasyon müşteriyle netleştirilir.',
    'Embedded software and firmware development or adaptation to project requirements. Scope and integration are defined with the customer.',
    'تطوير البرمجيات المضمنة والبرامج الثابتة أو تكييفها وفق متطلبات المشروع. يحدد النطاق والتكامل مع العميل.',
    'Разработка или адаптация встроенного ПО и прошивок по требованиям проекта. Объем и интеграция согласуются с заказчиком.',
    NULL, TRUE, 910
  ),
  (
    'SSW-DIAG-002', 'SSW-DIAG-002', 'logiciel', 'Software Solutions', ARRAY['yazilim-cozumleri']::text[],
    'Outils de configuration et de diagnostic', 'Yapılandırma ve Tanılama Araçları', 'Configuration and Diagnostics Tools', 'أدوات التهيئة والتشخيص', 'Средства настройки и диагностики',
    'Outils logiciels destinés à la configuration et au diagnostic de sous-systèmes électroniques. Interfaces et fonctions à définir selon le besoin.',
    'Elektronik alt sistemlerin yapılandırılması ve tanılanması için yazılım araçları. Arayüzler ve işlevler ihtiyaca göre belirlenir.',
    'Software tools for configuring and diagnosing electronic subsystems. Interfaces and functions are scoped to the project need.',
    'أدوات برمجية لتهيئة الأنظمة الإلكترونية الفرعية وتشخيصها. تحدد الواجهات والوظائف وفق احتياجات المشروع.',
    'Программные средства настройки и диагностики электронных подсистем. Интерфейсы и функции определяются задачей проекта.',
    NULL, TRUE, 920
  ),
  (
    'SSW-TEST-003', 'SSW-TEST-003', 'logiciel', 'Software Solutions', ARRAY['yazilim-cozumleri']::text[],
    'Intégration et validation logicielle', 'Yazılım Entegrasyonu ve Doğrulama', 'Software Integration and Verification', 'تكامل البرمجيات والتحقق منها', 'Интеграция и проверка программного обеспечения',
    'Accompagnement logiciel pour l’intégration, les essais fonctionnels et la documentation de validation. Moyens et critères convenus avant réalisation.',
    'Entegrasyon, işlevsel testler ve doğrulama dokümantasyonu için yazılım desteği. Yöntem ve ölçütler çalışma öncesinde kararlaştırılır.',
    'Software support for integration, functional testing and verification documentation. Methods and acceptance criteria are agreed before work begins.',
    'دعم برمجي للتكامل والاختبارات الوظيفية ووثائق التحقق. يتم الاتفاق على الأساليب ومعايير القبول قبل التنفيذ.',
    'Программное сопровождение интеграции, функциональных испытаний и документации. Методы и критерии согласуются до начала работ.',
    NULL, TRUE, 930
  )
ON CONFLICT ("code") DO UPDATE SET
  "stock_code" = EXCLUDED."stock_code",
  "category" = EXCLUDED."category",
  "platform" = EXCLUDED."platform",
  "category_slugs" = EXCLUDED."category_slugs",
  "name_fr" = EXCLUDED."name_fr",
  "name_tr" = EXCLUDED."name_tr",
  "name_en" = EXCLUDED."name_en",
  "name_ar" = EXCLUDED."name_ar",
  "name_ru" = EXCLUDED."name_ru",
  "spec_fr" = EXCLUDED."spec_fr",
  "spec_tr" = EXCLUDED."spec_tr",
  "spec_en" = EXCLUDED."spec_en",
  "spec_ar" = EXCLUDED."spec_ar",
  "spec_ru" = EXCLUDED."spec_ru",
  "image_key" = EXCLUDED."image_key",
  "active" = EXCLUDED."active",
  "sort_order" = EXCLUDED."sort_order",
  "updated_at" = now();

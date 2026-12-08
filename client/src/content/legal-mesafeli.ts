import type { LegalDoc } from "./legal";
import { bodyEn } from "./legal-mesafeli.en";

/**
 * Mesafeli Satış Sözleşmesi — contrat de vente à distance.
 * Texte intégral repris du site d'origine (9 articles).
 */
export const mesafeliSatis: LegalDoc = {
  slug: "mesafeli-satis-sozlesmesi",
  eyebrow: "Müşteri Bilgilendirme",
  titleFr: "Contrat de vente à distance",
  titleTr: "Mesafeli Satış Sözleşmesi",
  titleAr: "عقد البيع عن بُعد",
  introFr:
    "Conditions générales applicables aux commandes passées à distance. Les informations propres à chaque commande sont présentées et acceptées avant le paiement.",
  introTr:
    "Mesafeli olarak verilen siparişlere uygulanan genel sözleşme koşulları. Siparişe özel bilgiler ödeme öncesinde alıcıya sunulur ve kabul edilir.",
  introAr:
    "الشروط العامة المطبقة على الطلبات المبرمة عن بُعد. تُعرض المعلومات الخاصة بكل طلب ويتم قبولها قبل الدفع.",

  titleEn: "Distance sales contract",
  introEn:
    "General terms applicable to orders placed at a distance. The information specific to each order is presented to the buyer and accepted before payment.",

  bodyTr: [
    { kind: "h", text: "1. Taraflar ve kapsam" },
    {
      kind: "p",
      text: "Satıcı: MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ. MERSİS: 0619118706600001. Vergi dairesi: Meram. Vergi numarası: 6191187066. Adres ve iletişim bilgileri aşağıdadır.",
    },
    {
      kind: "p",
      text: "Alıcı: Siparişe ait ön bilgilendirme ve sipariş kaydında adı, iletişim, fatura ve teslimat bilgileri belirtilen kişidir. Bu sayfa genel sözleşme koşullarını açıklar; siparişe özel bilgiler, ödeme öncesinde alıcıya sunulan ve kabul edilen sipariş belgeleriyle birlikte değerlendirilir.",
    },
    {
      kind: "p",
      text: "Ticari veya mesleki olmayan amaçlarla yapılan tüketici işlemlerinde 6502 sayılı Kanun ve Mesafeli Sözleşmeler Yönetmeliğinin zorunlu hükümleri uygulanır. Ticari alımlarda tarafların yazılı anlaşması ve ilgili mevzuat esas alınır; tüketiciye tanınan haklar ticari sipariş şartlarıyla daraltılamaz.",
    },

    { kind: "h", text: "2. Teklif ve siparişin oluşması" },
    {
      kind: "p",
      text: "Ürün incelemek veya teklif talebi göndermek tek başına sipariş, sözleşme kabulü ya da ödeme yükümlülüğü oluşturmaz. Teklife bağlı alımlarda ürün kapsamı ve fiyat yazılı olarak netleştirilir. Alıcı, kendisine sunulan ürün ve ticari koşulları inceleyerek siparişini onaylar.",
    },

    { kind: "h", text: "3. Ürün ve bedel bilgileri" },
    {
      kind: "p",
      text: "Sipariş belgelerinde ürün adı, NSN/P/N, miktar, birim fiyat, para birimi, vergi, toplam bedel, varsa nakliye ve diğer masraflar açıklanır. Teknik resim, revizyon veya numuneye bağlı üretimlerde kabul edilecek kapsam ayrıca yazılı olarak belirlenir. Alıcıya açıklanmamış ek masraflar tüketiciye yüklenemez.",
    },

    { kind: "h", text: "4. Ödeme ve teslimat" },
    {
      kind: "p",
      text: "Ödeme yöntemi ve varsa ödeme aşamaları sipariş öncesinde belirtilir. Banka hesabı bilgileri siparişe ait teklif veya proforma üzerinden kontrol edilmelidir. Teslim yeri, sevk yöntemi, termin ve nakliye masrafı paylaşımı yazılı olarak açıklanır. Site kataloğu anında teslim edilebilir stok garantisi değildir.",
    },
    {
      kind: "p",
      text: "Tüketici satışlarında zorunlu teslim süreleri ve gecikme halinde kanuni başvuru hakları saklıdır. Özel üretim için kararlaştırılan süre, standart ürün satışlarının zorunlu teslim hükümlerini ortadan kaldırmaz. Satıcı, ürünü kararlaştırılan özelliklere uygun ve eksiksiz teslim etmekle yükümlüdür.",
    },

    { kind: "h", text: "5. Teslimat kontrolü ve uygunsuzluk" },
    {
      kind: "p",
      text: "Eksik, yanlış veya hasarlı ürün bildiriminde sipariş numarası, ilgili parça ve fotoğrafların paylaşılması incelemeyi kolaylaştırır. Teslim almak, ayıplı ürünü kabul etmek veya kanuni haklardan vazgeçmek anlamına gelmez. Uygunsuzlukla ilgili talep info@semelsavunma.com adresine iletilebilir.",
    },

    { kind: "h", text: "6. Cayma, iptal ve iade" },
    {
      kind: "p",
      text: "Tüketicinin cayma hakkı, süreler, bildirim, geri gönderim, bedel iadesi ve özel üretim istisnası İptal, İade ve Cayma Hakkı sayfasında açıklanır. Sipariş öncesinde bu bilgiler alıcıya sunulmalı ve siparişe ilişkin ön bilgilendirmeyle birlikte saklanmalıdır. Sonraki sayfa güncellemeleri kurulmuş sözleşmelerin koşullarını tek taraflı değiştirmez.",
    },

    { kind: "h", text: "7. Kişisel veriler ve iletişim" },
    {
      kind: "p",
      text: "Siparişin yürütülmesine ilişkin iletişim ile pazarlama mesajları farklı amaçlardır. Sözleşmenin kabulü, süresiz veri işleme veya sınırsız pazarlama izni yerine geçmez. Ayrıntılar Kişisel Veriler Politikası ve Gizlilik ve Güvenlik sayfalarında yer alır.",
    },

    { kind: "h", text: "8. Uyuşmazlık ve başvuru" },
    {
      kind: "p",
      text: "Tüketici uyuşmazlıklarında yürürlükteki görev ve parasal sınırlar kapsamında tüketici hakem heyetleri ve tüketici mahkemelerine başvurulabilir. Uygulanabildiği ölçüde dava şartı arabuluculuk hükümleri gözetilir. Ticari siparişlerde ilgili anlaşma ve mevzuat uygulanır.",
    },

    { kind: "h", text: "9. Siparişe özel kayıt" },
    {
      kind: "p",
      text: "Alıcının kimliği, fatura/teslimat adresi, sipariş tarihi, ürün ve bedelleri, ödeme ve teslim koşulları genel metne ek olarak sipariş bazında gösterilir. Genel sayfanın okunması, eksik sipariş bilgilerinin tamamlandığı veya zorunlu ön bilgilendirmenin yapıldığı anlamına gelmez.",
    },
  ],

  bodyFr: [
    { kind: "h", text: "1. Parties et périmètre" },
    {
      kind: "p",
      text: "Vendeur : MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ. MERSIS : 0619118706600001. Centre fiscal : Meram. Numéro fiscal : 6191187066. L'adresse et les coordonnées figurent ci-dessous.",
    },
    {
      kind: "p",
      text: "Acheteur : la personne dont le nom, les coordonnées, les informations de facturation et de livraison sont indiqués dans l'information préalable et l'enregistrement de la commande. Cette page expose les conditions générales ; les informations propres à la commande s'apprécient avec les documents de commande présentés et acceptés avant paiement.",
    },
    {
      kind: "p",
      text: "Les opérations de consommation sans but commercial sont soumises aux dispositions impératives de la loi n° 6502 et du règlement sur les contrats à distance. Pour les achats commerciaux, l'accord écrit des parties et la réglementation applicable prévalent ; les droits reconnus au consommateur ne peuvent être réduits par les conditions commerciales.",
    },

    { kind: "h", text: "2. Offre et formation de la commande" },
    {
      kind: "p",
      text: "Consulter un produit ou envoyer une demande de devis ne constitue en soi ni une commande, ni une acceptation du contrat, ni une obligation de paiement. Pour les achats sur devis, le périmètre du produit et le prix sont précisés par écrit. L'acheteur approuve sa commande après avoir examiné le produit et les conditions commerciales qui lui sont présentées.",
    },

    { kind: "h", text: "3. Produit et prix" },
    {
      kind: "p",
      text: "Les documents de commande précisent la désignation, le NSN/P/N, la quantité, le prix unitaire, la devise, les taxes, le montant total ainsi que, le cas échéant, le transport et les autres frais. Pour les fabrications sur plan, révision ou échantillon, le périmètre accepté est fixé séparément par écrit. Aucun frais supplémentaire non communiqué à l'acheteur ne peut être mis à sa charge.",
    },

    { kind: "h", text: "4. Paiement et livraison" },
    {
      kind: "p",
      text: "Le mode de paiement et, le cas échéant, les échéances sont indiqués avant la commande. Les coordonnées bancaires doivent être vérifiées sur le devis ou la facture proforma de la commande. Le lieu de livraison, le mode d'expédition, le délai et la répartition des frais de transport sont précisés par écrit. Le catalogue du site ne constitue pas une garantie de stock disponible immédiatement.",
    },
    {
      kind: "p",
      text: "Pour les ventes aux consommateurs, les délais de livraison impératifs et les recours légaux en cas de retard sont réservés. Le délai convenu pour une fabrication spéciale n'écarte pas les règles impératives de livraison applicables aux produits standard. Le vendeur est tenu de livrer le produit conforme et complet.",
    },

    { kind: "h", text: "5. Contrôle à la livraison et non-conformité" },
    {
      kind: "p",
      text: "En cas de produit manquant, erroné ou endommagé, communiquer le numéro de commande, la pièce concernée et des photos facilite l'examen. La réception ne vaut ni acceptation d'un produit défectueux ni renonciation aux droits légaux. Toute réclamation de non-conformité peut être adressée à info@semelsavunma.com.",
    },

    { kind: "h", text: "6. Rétractation, annulation et retour" },
    {
      kind: "p",
      text: "Le droit de rétractation du consommateur, les délais, la notification, le renvoi, le remboursement et l'exception pour fabrication spéciale sont exposés sur la page Annulation, retour et droit de rétractation. Ces informations doivent être présentées avant la commande et conservées avec l'information préalable. Une mise à jour ultérieure de la page ne modifie pas unilatéralement les contrats déjà conclus.",
    },

    { kind: "h", text: "7. Données personnelles et communication" },
    {
      kind: "p",
      text: "Les échanges nécessaires à l'exécution de la commande et les messages marketing poursuivent des finalités distinctes. L'acceptation du contrat ne vaut ni consentement à un traitement illimité des données ni autorisation de prospection sans limite. Les détails figurent dans la Politique de données personnelles et sur la page Confidentialité et sécurité.",
    },

    { kind: "h", text: "8. Litiges et recours" },
    {
      kind: "p",
      text: "Pour les litiges de consommation, les commissions et tribunaux de consommation peuvent être saisis dans les limites de compétence et de montant en vigueur. La médiation préalable obligatoire s'applique dans la mesure prévue. Pour les commandes commerciales, l'accord conclu et la réglementation applicable s'appliquent.",
    },

    { kind: "h", text: "9. Mentions propres à la commande" },
    {
      kind: "p",
      text: "L'identité de l'acheteur, l'adresse de facturation et de livraison, la date, les produits et montants ainsi que les conditions de paiement et de livraison sont indiqués pour chaque commande, en complément du présent texte général. La lecture de cette page ne vaut pas information préalable obligatoire ni complétion des données manquantes de la commande.",
    },
  ],

  bodyAr: [
    { kind: "h", text: "١. الأطراف والنطاق" },
    {
      kind: "p",
      text: "البائع: MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ. رقم MERSIS: 0619118706600001. دائرة الضرائب: مرام. الرقم الضريبي: 6191187066. العنوان وبيانات الاتصال مدرجة أدناه.",
    },
    {
      kind: "p",
      text: "المشتري: الشخص المذكور اسمه وبيانات اتصاله وفوترته وتسليمه في الإشعار المسبق وسجل الطلب. توضح هذه الصفحة الشروط العامة؛ وتُقرأ المعلومات الخاصة بالطلب مع مستندات الطلب المقدمة والمقبولة قبل الدفع.",
    },
    {
      kind: "p",
      text: "تخضع المعاملات الاستهلاكية غير التجارية للأحكام الإلزامية للقانون رقم 6502 ولائحة العقود عن بُعد. وفي المشتريات التجارية يُعتمد اتفاق الأطراف المكتوب والتشريع المعمول به؛ ولا يجوز تقليص حقوق المستهلك بشروط الطلب التجاري.",
    },

    { kind: "h", text: "٢. العرض وتكوّن الطلب" },
    {
      kind: "p",
      text: "لا يُعد تصفح منتج أو إرسال طلب عرض سعر بحد ذاته طلبًا أو قبولًا للعقد أو التزامًا بالدفع. وفي المشتريات المرتبطة بعرض يُحدَّد نطاق المنتج والسعر كتابيًا. ويوافق المشتري على طلبه بعد مراجعة المنتج والشروط التجارية المعروضة عليه.",
    },

    { kind: "h", text: "٣. بيانات المنتج والسعر" },
    {
      kind: "p",
      text: "تُبيَّن في مستندات الطلب تسمية المنتج ورقم NSN/P/N والكمية وسعر الوحدة والعملة والضريبة والإجمالي، وكذلك أجور النقل والمصاريف الأخرى إن وجدت. وفي التصنيع وفق رسم أو مراجعة أو عيّنة يُحدَّد النطاق المقبول كتابيًا بشكل منفصل. ولا يجوز تحميل المشتري أي تكاليف إضافية لم تُعلَن له.",
    },

    { kind: "h", text: "٤. الدفع والتسليم" },
    {
      kind: "p",
      text: "تُعلَن طريقة الدفع ومراحله إن وجدت قبل الطلب. ويجب التحقق من بيانات الحساب البنكي من خلال عرض السعر أو الفاتورة الأولية الخاصة بالطلب. ويُبيَّن مكان التسليم وطريقة الشحن والمدة وتوزيع تكاليف النقل كتابيًا. ولا يُعد كتالوج الموقع ضمانًا لتوفر مخزون فوري.",
    },
    {
      kind: "p",
      text: "في مبيعات المستهلكين تُحفظ مدد التسليم الإلزامية وحقوق اللجوء القانوني عند التأخير. ولا تُلغي المدة المتفق عليها للتصنيع الخاص أحكام التسليم الإلزامية لمبيعات المنتجات القياسية. ويلتزم البائع بتسليم المنتج مطابقًا وكاملًا للخصائص المتفق عليها.",
    },

    { kind: "h", text: "٥. فحص التسليم وعدم المطابقة" },
    {
      kind: "p",
      text: "عند الإبلاغ عن منتج ناقص أو خاطئ أو تالف، يسهّل تقديم رقم الطلب والقطعة المعنية والصور عملية الفحص. ولا يُعد الاستلام قبولًا لمنتج معيب أو تنازلًا عن الحقوق القانونية. ويمكن إرسال الطلبات المتعلقة بعدم المطابقة إلى info@semelsavunma.com.",
    },

    { kind: "h", text: "٦. الإلغاء والإرجاع وحق العدول" },
    {
      kind: "p",
      text: "يُبيَّن حق المستهلك في العدول والمدد والإشعار والإعادة واسترداد الثمن واستثناء التصنيع الخاص في صفحة الإلغاء والإرجاع وحق العدول. ويجب تقديم هذه المعلومات قبل الطلب وحفظها مع الإشعار المسبق. ولا تُعدّل التحديثات اللاحقة للصفحة شروط العقود المبرمة من طرف واحد.",
    },

    { kind: "h", text: "٧. البيانات الشخصية والاتصال" },
    {
      kind: "p",
      text: "الاتصال الخاص بتنفيذ الطلب والرسائل التسويقية غرضان مختلفان. ولا يُعد قبول العقد موافقة على معالجة غير محددة للبيانات أو إذنًا غير محدود بالتسويق. وتفاصيل ذلك في سياسة البيانات الشخصية وصفحة الخصوصية والأمان.",
    },

    { kind: "h", text: "٨. المنازعات واللجوء" },
    {
      kind: "p",
      text: "في منازعات المستهلك يمكن اللجوء إلى هيئات التحكيم الاستهلاكي ومحاكم المستهلك في حدود الاختصاص والحدود المالية المعمول بها. ويُراعى شرط الوساطة المسبقة بالقدر الذي ينطبق. وفي الطلبات التجارية يُطبَّق الاتفاق والتشريع المعنيان.",
    },

    { kind: "h", text: "٩. سجل خاص بالطلب" },
    {
      kind: "p",
      text: "تُبيَّن هوية المشتري وعنوان الفاتورة والتسليم وتاريخ الطلب والمنتجات والأسعار وشروط الدفع والتسليم لكل طلب، إضافة إلى النص العام. ولا تعني قراءة هذه الصفحة استكمال بيانات الطلب أو القيام بالإشعار المسبق الإلزامي.",
    },
  ],

  bodyEn,
};

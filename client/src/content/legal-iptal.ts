import type { LegalDoc } from "./legal";
import { bodyEn } from "./legal-iptal.en";
import { titleRu, introRu, bodyRu } from "./legal-iptal.ru";
import { titleUk, introUk, bodyUk } from "./legal-iptal.uk";

/**
 * İptal ve İade Koşulları — annulation, retour et droit de rétractation.
 * Texte intégral repris du site d'origine, y compris le délai légal de 14 jours.
 */
export const iptalIade: LegalDoc = {
  slug: "iptal-ve-iade",
  eyebrow: "Sipariş Desteği",
  titleFr: "Annulation, retour et droit de rétractation",
  titleTr: "İptal ve İade Koşulları",
  titleAr: "شروط الإلغاء والإرجاع",
  introFr:
    "Demandes de modification, d'annulation et de retour relatives à vos commandes de fabrication et d'approvisionnement.",
  introTr:
    "Üretim ve tedarik siparişlerinize ilişkin değişiklik, iptal ve iade başvuruları.",
  introAr:
    "طلبات التعديل والإلغاء والإرجاع المتعلقة بطلبات التصنيع والتوريد.",

  titleEn: "Cancellation, return and right of withdrawal",
  introEn:
    "Modification, cancellation and return requests concerning your manufacturing and sourcing orders.",

  titleRu,
  titleUk,
  introRu,
  introUk,

  bodyTr: [
    { kind: "h", text: "01 — Ticari siparişler" },
    {
      kind: "p",
      text: "Ticari ve mesleki amaçlı alımlarda ürün özellikleri, miktar, fiyat, ödeme ve teslimat koşulları, tarafların kabul ettiği yazılı teklif ve sipariş belgelerinde belirlenir. Web sitesinden teklif talebi göndermek tek başına sipariş oluşturmaz.",
    },

    { kind: "h", text: "02 — Sipariş değişikliği ve iptal" },
    {
      kind: "p",
      text: "Değişiklik veya iptal talebinizi sipariş numaranızla birlikte yazılı olarak iletin. Talep; kabul edilmiş sipariş koşulları, üretim veya tedarik aşaması ve uygulanabilir mevzuat çerçevesinde değerlendirilir. Sonuç ve varsa mali etkiler yazılı olarak bildirilir.",
    },
    {
      kind: "p",
      text: "Teknik resme, numuneye veya müşteriye özel şartnameye göre yürütülen işlerde üretimin geldiği aşama ayrıca dikkate alınır. Tüm siparişler için geçerli otomatik bir iptal bedeli veya koşulsuz iade taahhüdü uygulanmaz.",
    },

    { kind: "h", text: "03 — Eksik, hasarlı veya uygunsuz ürün" },
    {
      kind: "p",
      text: "Siparişinizle uyuşmayan, eksik veya hasarlı bir ürün teslim aldıysanız bize ulaşın. Sipariş veya fatura numarası, parça numarası / NSN, miktar ve sorunu gösteren fotoğraflar incelemeyi kolaylaştırır. İnceleme sonucunda uygulanacak çözüm; sipariş koşulları ve yasal haklarınız doğrultusunda belirlenir.",
    },

    { kind: "h", text: "04 — İade gönderimi ve geri ödeme" },
    {
      kind: "p",
      text: "İade adresi ve taşıma düzenini netleştirmek için sevkiyat öncesinde bizimle iletişime geçin. Ürünü taşıma sırasında zarar görmeyecek şekilde paketleyin; varsa ilgili aksesuar ve belgeleri gönderiye ekleyin. Ticari siparişlerde iade masrafları ve geri ödeme koşulları, kabul edilmiş sipariş şartları ve uygulanabilir mevzuata göre belirlenir.",
    },

    { kind: "h", text: "05 — İade ve iptal bildirim formu" },
    {
      kind: "p",
      text: "İade, iptal veya arıza bildiriminizi sitedeki İptal ve İade Formu üzerinden iletebilirsiniz. Form; sipariş numarası, iletişim e-postası, talep türü ve varsa açıklama alanlarını içerir. Bildirim kayda alınır ve ticari ekibe iletilir; başvuruya verilen yanıt yazılı olarak iletilir.",
    },
    {
      kind: "p",
      text: "Formu kullanmak, aşağıdaki cayma hakkına ilişkin kanuni bildirim yerine geçmez; her iki yöntem de kullanılabilir. Bildirimde sipariş numarası, parça numarası / NSN, miktar ve teslim tarihinin belirtilmesi incelemeyi hızlandırır.",
    },

    { kind: "h", text: "Tüketici işlemleri için — 14 gün cayma hakkı" },
    {
      kind: "p",
      text: "Ticari veya mesleki olmayan amaçlarla yapılan ve tüketici mevzuatı kapsamına giren mesafeli alımlarda, kanuni istisnalar dışında, teslimden itibaren 14 gün içinde gerekçesiz cayma hakkı vardır. Bildirim teslimden önce de yapılabilir. Ürün, cayma bildiriminden itibaren 14 gün içinde geri gönderilir.",
    },
    {
      kind: "p",
      text: "Geri ödeme, bildirilen taşıyıcıya teslimden; başka taşıyıcı kullanılırsa ürünün bize ulaşmasından itibaren 14 gün içinde yapılır. Teslim öncesi caymada süre bildirimle başlar. Bildirilen taşıyıcıyla yapılan iadede veya taşıyıcı bildirilmemişse iade masrafı tüketiciye yüklenmez. Geri ödeme, kullanılan ödeme aracına uygun, masrafsız ve tek seferde yapılır.",
    },
    {
      kind: "p",
      text: "Müşterinin özel isteği veya kişisel ihtiyacı doğrultusunda hazırlanan ürünler kanuni cayma istisnasına girebilir. Standart bir ürünün sipariş üzerine tedarik edilmesi tek başına bu istisnayı doğurmaz. Ayıplı mala ilişkin haklar saklıdır. İade koordinasyonu, cayma bildirimi için ön onay şartı değildir.",
    },
  ],

  bodyFr: [
    { kind: "h", text: "01 — Commandes commerciales" },
    {
      kind: "p",
      text: "Pour les achats à but commercial ou professionnel, les caractéristiques du produit, la quantité, le prix ainsi que les conditions de paiement et de livraison sont fixés dans le devis écrit et les documents de commande acceptés par les deux parties. Envoyer une demande de devis depuis le site ne constitue pas en soi une commande.",
    },

    { kind: "h", text: "02 — Modification et annulation de commande" },
    {
      kind: "p",
      text: "Transmettez votre demande de modification ou d'annulation par écrit, en indiquant le numéro de commande. La demande est examinée au regard des conditions acceptées de la commande, du stade atteint par la fabrication ou l'approvisionnement et de la réglementation applicable. La réponse, et les conséquences financières qu'elle entraîne le cas échéant, sont notifiées par écrit.",
    },
    {
      kind: "p",
      text: "Pour les travaux exécutés sur plan, sur échantillon ou selon un cahier des charges propre au client, le stade atteint par la fabrication est également pris en compte. Les frais d'annulation automatiques et l'engagement de retour inconditionnel ne s'appliquent pas à toutes les commandes.",
    },

    { kind: "h", text: "03 — Produit manquant, endommagé ou non conforme" },
    {
      kind: "p",
      text: "Si le produit reçu n'est pas conforme, qu'il manque ou qu'il est endommagé, contactez-nous. Indiquer le numéro de commande ou de facture, le numéro de pièce / NSN et la quantité, et joindre des photos du problème, accélère l'examen. La solution retenue à l'issue de l'examen est arrêtée selon les conditions de commande et vos droits légaux.",
    },

    { kind: "h", text: "04 — Renvoi et remboursement" },
    {
      kind: "p",
      text: "Contactez-nous avant l'expédition afin de convenir de l'adresse de retour et des modalités de transport. Emballez le produit de manière à éviter tout dommage en transit et joignez les accessoires et documents concernés, s'il y en a. Pour les commandes commerciales, les frais de retour et les conditions de remboursement sont régis par les conditions acceptées de la commande et la réglementation applicable.",
    },

    { kind: "h", text: "05 — Formulaire de retour et d'annulation" },
    {
      kind: "p",
      text: "Les demandes de retour, d'annulation ou de signalement de panne peuvent être transmises via le formulaire d'annulation et de retour du site. Le formulaire demande le numéro de commande, un e-mail de contact, le type de demande et, si besoin, une description. La demande est enregistrée et transmise au service commercial ; la réponse est communiquée par écrit.",
    },
    {
      kind: "p",
      text: "L'usage du formulaire ne remplace pas la notification légale de rétractation décrite ci-dessous ; l'un ou l'autre de ces moyens peut être utilisé. Indiquer le numéro de commande, le numéro de pièce / NSN, la quantité et la date de livraison accélère l'examen.",
    },

    { kind: "h", text: "Opérations de consommation — droit de rétractation de 14 jours" },
    {
      kind: "p",
      text: "Pour les achats à distance conclus hors activité commerciale ou professionnelle et relevant du droit de la consommation, et sous réserve des exceptions légales, vous disposez d'un droit de rétractation sans motif dans les 14 jours suivant la livraison. La notification peut aussi être envoyée avant la livraison. Le produit doit être renvoyé dans les 14 jours suivant la notification de rétractation.",
    },
    {
      kind: "p",
      text: "Le remboursement intervient dans les 14 jours suivant la remise du produit au transporteur désigné ou, si un autre transporteur est utilisé, suivant la réception du produit par nos soins. En cas de rétractation avant livraison, le délai court à compter de la notification. Si le retour est effectué avec le transporteur désigné, ou si aucun transporteur n'a été indiqué, les frais de retour ne sont pas à la charge du consommateur. Le remboursement est effectué en une seule fois, sans frais supplémentaires, par le même moyen de paiement que celui utilisé.",
    },
    {
      kind: "p",
      text: "Les produits fabriqués selon la demande spécifique du client ou pour répondre à ses besoins personnels peuvent relever de l'exception légale au droit de rétractation. Fournir un produit standard sur commande ne crée pas à soi seul cette exception. Vos droits relatifs aux produits défectueux restent intacts. L'organisation du retour n'est pas une condition préalable à l'envoi de la notification de rétractation.",
    },
  ],

  bodyAr: [
    { kind: "h", text: "٠١ — الطلبات التجارية" },
    {
      kind: "p",
      text: "في المشتريات ذات الغرض التجاري أو المهني تُحدَّد خصائص المنتج والكمية والسعر وشروط الدفع والتسليم في عرض السعر ومستندات الطلب المكتوبة التي يقبلها الطرفان. ولا يُعدّ إرسال طلب عرض سعر عبر الموقع بحد ذاته إنشاءً لطلب.",
    },

    { kind: "h", text: "٠٢ — تعديل الطلب وإلغاؤه" },
    {
      kind: "p",
      text: "أرسلوا طلب التعديل أو الإلغاء كتابيًا مع ذكر رقم الطلب. ويُدرَس الطلب في ضوء الشروط المقبولة للطلب ومرحلة التصنيع أو التوريد والتشريع المعمول به. ويُبلَّغ القرار، والآثار المالية إن ترتبت عليه، كتابيًا.",
    },
    {
      kind: "p",
      text: "في الأعمال المنفّذة وفق رسم أو عيّنة أو مواصفات خاصة بالعميل، تُراعى كذلك المرحلة التي بلغها التصنيع. ولا تسري رسوم الإلغاء التلقائية ولا الالتزام بالإرجاع غير المشروط على جميع الطلبات.",
    },

    { kind: "h", text: "٠٣ — منتج ناقص أو تالف أو غير مطابق" },
    {
      kind: "p",
      text: "إذا استلمتم منتجًا غير مطابق أو ناقصًا أو تالفًا، فتواصلوا معنا. وذكر رقم الطلب أو الفاتورة ورقم القطعة / NSN والكمية وإرفاق صور تُظهر المشكلة يُسهّل الفحص. ويُتَّخذ القرار بعد الفحص وفق شروط الطلب وحقوقكم القانونية.",
    },

    { kind: "h", text: "٠٤ — إعادة الإرسال واسترداد الثمن" },
    {
      kind: "p",
      text: "تواصلوا معنا قبل الشحن لتحديد عنوان الإرجاع وترتيبات النقل. وغلّفوا المنتج بما يمنع تلفه أثناء النقل، وأرفقوا الملحقات والمستندات ذات الصلة إن وُجدت. وفي الطلبات التجارية تُحدَّد تكاليف الإرجاع وشروط الاسترداد وفق الشروط المقبولة للطلب والتشريع المعمول به.",
    },

    { kind: "h", text: "٠٥ — نموذج الإبلاغ عن الإرجاع والإلغاء" },
    {
      kind: "p",
      text: "يمكن إرسال طلبات الإرجاع أو الإلغاء أو الإبلاغ عن عطل عبر نموذج الإلغاء والإرجاع في الموقع. ويتضمن النموذج رقم الطلب وبريد الاتصال ونوع الطلب ووصفًا اختياريًا. ويُسجَّل الإشعار ويُحال إلى القسم التجاري، ويُبلَّغ الرد كتابيًا.",
    },
    {
      kind: "p",
      text: "لا يحلّ استخدام النموذج محل الإشعار القانوني بحق العدول الموصوف أدناه، ويمكن استخدام الطريقتين. ويُسرّع ذكر رقم الطلب ورقم القطعة / NSN والكمية وتاريخ التسليم عملية الفحص.",
    },

    { kind: "h", text: "معاملات المستهلك — حق العدول خلال ١٤ يومًا" },
    {
      kind: "p",
      text: "في المشتريات عن بُعد التي لا تُجرى لأغراض تجارية أو مهنية وتخضع لتشريع حماية المستهلك، ومع مراعاة الاستثناءات القانونية، للمستهلك حق العدول دون إبداء سبب خلال ١٤ يومًا من التسليم. ويمكن توجيه الإشعار قبل التسليم أيضًا. ويُعاد المنتج خلال ١٤ يومًا من الإشعار بالعدول.",
    },
    {
      kind: "p",
      text: "تُردّ المبالغ خلال ١٤ يومًا من تسليم المنتج إلى الناقل المعلن، أو من وصول المنتج إلينا إذا استُخدم ناقل آخر. وفي العدول قبل التسليم تبدأ المدة من تاريخ الإشعار. وإذا تم الإرجاع عبر الناقل المعلن، أو لم يُعلن ناقل، فلا تُحمَّل تكاليف الإرجاع على المستهلك. ويُجرى الاسترداد دفعة واحدة، دون رسوم إضافية، وبالوسيلة نفسها التي تم بها الدفع.",
    },
    {
      kind: "p",
      text: "قد تخضع المنتجات المُعدّة وفق طلب خاص أو لتلبية حاجة شخصية للعميل للاستثناء القانوني من حق العدول. ولا يُنشئ توريد منتج قياسي بناءً على طلب هذا الاستثناء بحد ذاته. وتظل الحقوق المتعلقة بالمنتج المعيب قائمة. ولا يُعدّ تنسيق الإرجاع شرطًا مسبقًا لتوجيه الإشعار بالعدول.",
    },
  ],

  bodyEn,  bodyRu,
  bodyUk,
};

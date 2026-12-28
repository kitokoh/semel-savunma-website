import type { LegalDoc } from "./legal";
import { bodyEn } from "./legal-gizlilik.en";
import { titleRu, introRu, bodyRu } from "./legal-gizlilik.ru";
import { titleUk, introUk, bodyUk } from "./legal-gizlilik.uk";

/**
 * Gizlilik ve Güvenlik — confidentialité et sécurité.
 * Texte intégral repris du site d'origine.
 */
export const gizlilik: LegalDoc = {
  slug: "gizlilik-ve-guvenlik",
  eyebrow: "Müşteri Bilgilendirme",
  titleFr: "Confidentialité et sécurité",
  titleTr: "Gizlilik ve Güvenlik",
  titleAr: "الخصوصية والأمان",
  introFr:
    "Règles de partage d'informations, de sécurité des comptes et de mesure d'audience appliquées sur ce site.",
  introTr:
    "Bu sitede uygulanan bilgi paylaşımı, hesap güvenliği ve ziyaret ölçümü kuralları.",
  introAr:
    "قواعد مشاركة المعلومات وأمان الحساب وقياس الزيارات المطبقة على هذا الموقع.",

  titleEn: "Privacy and security",
  introEn:
    "Information-sharing, account-security and audience-measurement rules applied on this site.",

  titleRu,
  titleUk,
  introRu,
  introUk,

  bodyTr: [
    { kind: "h", text: "İletişim ve teklif talepleri" },
    {
      kind: "p",
      text: "Teklif, ürün, sipariş veya destek talebi iletirken işlem için gerekli iletişim ve ürün bilgilerini paylaşın. Kimlik belgesi kopyası, banka şifresi, kart güvenlik kodu veya taleple ilgisi bulunmayan kişisel bilgileri iletişim formuna eklemeyin.",
    },

    { kind: "h", text: "Teknik dosya paylaşımı" },
    {
      kind: "p",
      text: "Üretim değerlendirmesi için paylaştığınız dosyalarda ürün, parça numarası ve revizyon bilgilerini belirtin. Paylaşma yetkiniz bulunmayan veya özel erişim koşulları taşıyan belgeleri göndermeden önce bizimle iletişime geçin. Projeye özel gizlilik koşulları gerektiğinde ayrıca yazılı olarak belirlenebilir.",
    },

    { kind: "h", text: "Hesap ve ödeme güvenliği" },
    {
      kind: "p",
      text: "Hesap şifrenizi üçüncü kişilerle paylaşmayın. Ödeme bilgilerini siparişe ait teklif veya proforma faturadan kontrol edin. Banka hesabı değişikliği ya da şüpheli ödeme talebi aldığınızda sitede yayımlanan telefon üzerinden doğrulama yapın. Kart numarası, CVV, internet bankacılığı şifresi veya tek kullanımlık doğrulama kodlarını e-posta ve WhatsApp üzerinden göndermeyin.",
    },
    {
      kind: "p",
      text: "Hiçbir internet hizmeti için mutlak güvenlik garantisi verilemez. Güvenlik şüphesi veya hesabınızla ilgili olağan dışı bir işlem gördüğünüzde bizimle iletişime geçin.",
    },

    { kind: "h", text: "Kişisel veriler" },
    {
      kind: "p",
      text: "Kişisel verilerle ilgili açıklamalar ve başvuru bilgileri Kişisel Veriler Politikası sayfasında yer alır. İletişim kurmanız, kişisel verilerinizin her amaçla kullanılmasına veya sınırsız biçimde paylaşılmasına izin verdiğiniz anlamına gelmez. Pazarlama bildirimleri ile teklif ve sipariş iletişimi ayrı amaçlardır.",
    },

    { kind: "h", text: "Dış hizmetlere bağlantılar" },
    {
      kind: "p",
      text: "Dil bağlantıları sitenin ilgili dil sürümünü açar. WhatsApp, harita ve sosyal ağ bağlantıları ilgili hizmetleri açar. Bu sitelerde işlem yaptığınızda ilgili hizmetin veri işleme koşulları geçerli olabilir; bilgi paylaşmadan önce açıklamalarını inceleyin.",
    },

    { kind: "h", text: "Çerezler ve ölçüm" },
    {
      kind: "p",
      text: "Oturum, güvenlik ve temel site işlevleri için gerekli çerezler her zaman etkindir. İsteğe bağlı analitik çerezler (herkese açık sayfalar için Google Analytics) yalnızca açık onayınızdan sonra başlar; pazarlama izleyicisi şu anda etkin değildir. Seçiminizi istediğiniz zaman çerez tercihleri bağlantısından değiştirebilir veya geri çekebilirsiniz.",
    },
  ],

  bodyFr: [
    { kind: "h", text: "Demandes de contact et de devis" },
    {
      kind: "p",
      text: "Lorsque vous demandez un devis ou envoyez des informations sur un produit, une commande ou une demande d'assistance, indiquez les coordonnées et les informations produit nécessaires à cette opération. N'ajoutez pas au formulaire de contact de copie de pièce d'identité, de mot de passe bancaire, de code de sécurité de carte ni de données personnelles sans rapport avec votre demande.",
    },

    { kind: "h", text: "Partage de fichiers techniques" },
    {
      kind: "p",
      text: "Dans les fichiers que vous nous transmettez pour évaluer la faisabilité d'une fabrication, indiquez le produit, le numéro de pièce et la révision. Si vous n'êtes pas autorisé à partager un document, ou s'il est soumis à des conditions d'accès particulières, contactez-nous avant de l'envoyer. Le cas échéant, des conditions de confidentialité propres au projet sont fixées séparément par écrit.",
    },

    { kind: "h", text: "Sécurité du compte et des paiements" },
    {
      kind: "p",
      text: "Ne communiquez pas le mot de passe de votre compte à des tiers. Vérifiez les informations de paiement sur le devis ou la facture proforma de la commande. Si le compte bancaire change ou si une demande de paiement paraît suspecte, vérifiez par téléphone au numéro publié sur le site. N'envoyez jamais de numéro de carte, de CVV, de mot de passe de banque en ligne ni de code de validation à usage unique par e-mail ou WhatsApp.",
    },
    {
      kind: "p",
      text: "Aucun service en ligne ne peut garantir une sécurité absolue. En cas de doute ou d'opération inhabituelle sur votre compte, contactez-nous.",
    },

    { kind: "h", text: "Données personnelles" },
    {
      kind: "p",
      text: "Les explications relatives aux données personnelles et les modalités de demande figurent sur la page « Politique de données personnelles ». Nous contacter ne nous autorise pas à utiliser vos données à toutes fins ni à les partager sans limite. Les communications marketing et les échanges de devis et de commande poursuivent des finalités distinctes.",
    },

    { kind: "h", text: "Liens vers des services externes" },
    {
      kind: "p",
      text: "Les liens de langue ouvrent ce site dans la langue correspondante. Les liens WhatsApp, cartes et réseaux sociaux ouvrent des services externes. Lorsque vous utilisez ces sites, leurs propres conditions de traitement des données peuvent s'appliquer : consultez leurs explications avant de partager la moindre information.",
    },

    { kind: "h", text: "Cookies et mesure d'audience" },
    {
      kind: "p",
      text: "Les cookies nécessaires à la session, à la sécurité et aux fonctions essentielles sont toujours actifs. La mesure d’audience facultative (Google Analytics, pages publiques uniquement) ne démarre qu’après votre accord explicite ; aucun outil marketing n’est actif actuellement. Vous pouvez modifier ou retirer votre choix à tout moment avec le lien « Préférences cookies ».",
    },
  ],

  bodyAr: [
    { kind: "h", text: "طلبات الاتصال وعروض الأسعار" },
    {
      kind: "p",
      text: "عند إرسال طلب عرض سعر أو بيانات منتج أو طلب شراء أو طلب دعم، اذكروا بيانات الاتصال ومعلومات المنتج اللازمة لهذه العملية. ولا تُرفقوا بنموذج الاتصال صورة من بطاقة الهوية أو كلمة مرور مصرفية أو رمز أمان البطاقة أو أي بيانات شخصية لا علاقة لها بالطلب.",
    },

    { kind: "h", text: "مشاركة الملفات الفنية" },
    {
      kind: "p",
      text: "في الملفات التي تشاركونها لتقييم إمكانية التصنيع، حددوا المنتج ورقم القطعة والمراجعة. وإذا لم تكن لديكم صلاحية مشاركة مستندات ما، أو كانت تخضع لشروط وصول خاصة، فتواصلوا معنا قبل إرسالها. وعند الحاجة تُحدَّد شروط سرية خاصة بالمشروع كتابيًا بشكل منفصل.",
    },

    { kind: "h", text: "أمان الحساب والدفع" },
    {
      kind: "p",
      text: "لا تشاركوا كلمة مرور حسابكم مع أي طرف ثالث. وطابِقوا بيانات الدفع مع عرض السعر أو الفاتورة الأولية الخاصة بالطلب. وإذا تغيّر الحساب البنكي أو بدا طلب الدفع مريبًا، فتحققوا عبر الهاتف المنشور على الموقع. ولا ترسلوا أبدًا رقم البطاقة أو رمز CVV أو كلمة مرور الخدمات المصرفية أو رموز التحقق لمرة واحدة عبر البريد الإلكتروني أو واتساب.",
    },
    {
      kind: "p",
      text: "لا يمكن لأي خدمة إنترنت أن تضمن أمانًا مطلقًا. وإذا ساورتكم شكوك أو لاحظتم عملية غير معتادة في حسابكم، فتواصلوا معنا.",
    },

    { kind: "h", text: "البيانات الشخصية" },
    {
      kind: "p",
      text: "التوضيحات الخاصة بالبيانات الشخصية وإجراءات تقديم الطلبات موجودة في صفحة «سياسة البيانات الشخصية». ولا يعني التواصل معنا الإذن باستخدام بياناتكم لأي غرض أو مشاركتها دون قيود. والرسائل التسويقية ومراسلات عروض الأسعار والطلبات غرضان مختلفان.",
    },

    { kind: "h", text: "روابط الخدمات الخارجية" },
    {
      kind: "p",
      text: "روابط اللغات تفتح نسخة الموقع باللغة المقابلة. وروابط واتساب والخرائط وشبكات التواصل الاجتماعي تفتح خدمات خارجية. وعند استخدام تلك المواقع قد تسري شروط معالجة البيانات الخاصة بها؛ فاطّلعوا على توضيحاتها قبل مشاركة أي معلومات.",
    },

    { kind: "h", text: "ملفات تعريف الارتباط والقياس" },
    {
      kind: "p",
      text: "ملفات تعريف الارتباط الضرورية للجلسة والأمان والوظائف الأساسية فعّالة دائمًا. أما قياس الجمهور الاختياري (Google Analytics للصفحات العامة فقط) فلا يبدأ إلا بعد موافقتكم الصريحة، ولا توجد حاليًا أي أداة تسويق مفعّلة. يمكنكم تعديل اختياركم أو سحبه في أي وقت عبر رابط تفضيلات ملفات تعريف الارتباط.",
    },
  ],

  bodyEn,  bodyRu,
  bodyUk,
};

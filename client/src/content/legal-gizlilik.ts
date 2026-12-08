import type { LegalDoc } from "./legal";
import { bodyEn } from "./legal-gizlilik.en";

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
      text: "English bağlantısı İngilizce MES Defense sitesine yönlendirir. WhatsApp, harita ve sosyal ağ bağlantıları ilgili hizmetleri açar. Bu sitelerde işlem yaptığınızda ilgili hizmetin veri işleme koşulları geçerli olabilir; bilgi paylaşmadan önce açıklamalarını inceleyin.",
    },

    { kind: "h", text: "Çerezler ve ölçüm" },
    {
      kind: "p",
      text: "Sitede oturum ve işlevsellik için kullanılan teknolojilerin yanı sıra ziyaret ölçümü sağlayan Google Analytics kodu bulunmaktadır. Çerezleri tarayıcı ayarlarınızdan yönetebilirsiniz; bazı çerezlerin engellenmesi site işlevlerini etkileyebilir. Tarayıcı tercihi, mevzuatın gerektirdiği ayrı bilgilendirme ve izin mekanizmalarının yerine geçmez.",
    },
  ],

  bodyFr: [
    { kind: "h", text: "Demandes de contact et de devis" },
    {
      kind: "p",
      text: "Lorsque vous envoyez une demande de devis, de produit, de commande ou d'assistance, communiquez les informations de contact et de produit nécessaires à l'opération. N'ajoutez pas au formulaire de contact de copie de pièce d'identité, de mot de passe bancaire, de code de sécurité de carte ou de données personnelles sans rapport avec la demande.",
    },

    { kind: "h", text: "Partage de fichiers techniques" },
    {
      kind: "p",
      text: "Dans les fichiers partagés pour l'évaluation d'une fabrication, indiquez le produit, le numéro de pièce et les informations de révision. Contactez-nous avant d'envoyer des documents que vous n'êtes pas autorisé à partager ou soumis à des conditions d'accès particulières. Des conditions de confidentialité propres au projet peuvent être fixées séparément par écrit.",
    },

    { kind: "h", text: "Sécurité du compte et des paiements" },
    {
      kind: "p",
      text: "Ne partagez pas votre mot de passe avec des tiers. Vérifiez les informations de paiement sur le devis ou la facture proforma de la commande. En cas de changement de compte bancaire ou de demande de paiement suspecte, vérifiez par téléphone au numéro publié sur le site. N'envoyez jamais de numéro de carte, de CVV, de mot de passe bancaire en ligne ou de code de validation à usage unique par e-mail ou WhatsApp.",
    },
    {
      kind: "p",
      text: "Aucun service internet ne peut garantir une sécurité absolue. En cas de doute ou d'opération inhabituelle sur votre compte, contactez-nous.",
    },

    { kind: "h", text: "Données personnelles" },
    {
      kind: "p",
      text: "Les explications et modalités de demande relatives aux données personnelles figurent sur la page Politique de données personnelles. Nous contacter ne vaut pas autorisation d'utiliser vos données à toutes fins ni de les partager sans limite. Les communications marketing et les échanges de devis et de commande poursuivent des finalités distinctes.",
    },

    { kind: "h", text: "Liens vers des services externes" },
    {
      kind: "p",
      text: "Le lien « English » renvoie au site anglais MES Defense. Les liens WhatsApp, cartes et réseaux sociaux ouvrent les services correspondants. Lorsque vous y effectuez des opérations, les conditions de traitement des données de ces services peuvent s'appliquer ; consultez leurs explications avant de partager des informations.",
    },

    { kind: "h", text: "Cookies et mesure d'audience" },
    {
      kind: "p",
      text: "Outre les technologies utilisées pour la session et la fonctionnalité du site, un code Google Analytics assure la mesure des visites. Vous pouvez gérer les cookies depuis les réglages de votre navigateur ; le blocage de certains cookies peut affecter le fonctionnement du site. La préférence du navigateur ne remplace pas les mécanismes d'information et de consentement distincts exigés par la réglementation.",
    },
  ],

  bodyAr: [
    { kind: "h", text: "طلبات الاتصال وعروض الأسعار" },
    {
      kind: "p",
      text: "عند إرسال طلب عرض سعر أو منتج أو طلب شراء أو دعم، شاركوا معلومات الاتصال والمنتج اللازمة للعملية. لا تُضيفوا إلى نموذج الاتصال نسخة من بطاقة الهوية أو كلمة مرور مصرفية أو رمز أمان البطاقة أو بيانات شخصية لا علاقة لها بالطلب.",
    },

    { kind: "h", text: "مشاركة الملفات الفنية" },
    {
      kind: "p",
      text: "في الملفات التي تشاركونها لتقييم التصنيع، حددوا المنتج ورقم القطعة ومعلومات المراجعة. تواصلوا معنا قبل إرسال مستندات لا تملكون صلاحية مشاركتها أو تخضع لشروط وصول خاصة. ويمكن تحديد شروط سرية خاصة بالمشروع كتابيًا بشكل منفصل عند الحاجة.",
    },

    { kind: "h", text: "أمان الحساب والدفع" },
    {
      kind: "p",
      text: "لا تشاركوا كلمة مرور حسابكم مع أطراف ثالثة. تحققوا من معلومات الدفع من خلال عرض السعر أو الفاتورة الأولية الخاصة بالطلب. وعند تلقّي تغيير في الحساب البنكي أو طلب دفع مشبوه، تحققوا عبر الهاتف المنشور على الموقع. لا ترسلوا رقم البطاقة أو CVV أو كلمة مرور الخدمات المصرفية أو رموز التحقق لمرة واحدة عبر البريد الإلكتروني أو واتساب.",
    },
    {
      kind: "p",
      text: "لا يمكن ضمان أمان مطلق لأي خدمة إنترنت. وعند الشك في الأمان أو ملاحظة عملية غير معتادة على حسابكم، تواصلوا معنا.",
    },

    { kind: "h", text: "البيانات الشخصية" },
    {
      kind: "p",
      text: "التوضيحات ومعلومات تقديم الطلبات المتعلقة بالبيانات الشخصية موجودة في صفحة سياسة البيانات الشخصية. ولا يعني التواصل معنا الإذن باستخدام بياناتكم لأي غرض أو مشاركتها دون حدود. والرسائل التسويقية ومراسلات عروض الأسعار والطلبات غرضان مختلفان.",
    },

    { kind: "h", text: "روابط الخدمات الخارجية" },
    {
      kind: "p",
      text: "رابط English يحوّلكم إلى موقع MES Defense بالإنكليزية. وروابط واتساب والخرائط وشبكات التواصل تفتح الخدمات المعنية. وعند إجراء عمليات على تلك المواقع قد تسري شروط معالجة البيانات الخاصة بتلك الخدمات؛ راجعوا توضيحاتها قبل مشاركة المعلومات.",
    },

    { kind: "h", text: "ملفات تعريف الارتباط والقياس" },
    {
      kind: "p",
      text: "إلى جانب التقنيات المستخدمة للجلسة ووظائف الموقع، يوجد رمز Google Analytics لقياس الزيارات. يمكنكم إدارة ملفات تعريف الارتباط من إعدادات المتصفح؛ وقد يؤثر حجب بعضها على وظائف الموقع. ولا يُغني تفضيل المتصفح عن آليات الإشعار والموافقة المنفصلة التي يفرضها التشريع.",
    },
  ],

  bodyEn,
};

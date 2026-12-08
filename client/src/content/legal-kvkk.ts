import type { LegalDoc } from "./legal";
import { bodyEn } from "./legal-kvkk.en";

/**
 * Kişisel Veriler Politikası — politique de protection des données (KVKK, loi 6698).
 * Texte intégral repris du site d'origine.
 */
export const kisiselVeriler: LegalDoc = {
  slug: "kisisel-veriler-politikasi",
  eyebrow: "Müşteri Bilgilendirme",
  titleFr: "Politique de données personnelles (KVKK)",
  titleTr: "Kişisel Veriler Politikası",
  titleAr: "سياسة البيانات الشخصية (KVKK)",
  introFr:
    "Information du responsable du traitement au titre de la loi turque n° 6698 sur la protection des données personnelles (KVKK).",
  introTr:
    "6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında veri sorumlusu sıfatıyla bilgilendirme.",
  introAr:
    "إشعار بصفة المسؤول عن معالجة البيانات وفقًا للقانون التركي رقم 6698 لحماية البيانات الشخصية.",

  titleEn: "Personal data policy (KVKK)",
  introEn:
    "Information from the data controller under Turkish Law No. 6698 on the Protection of Personal Data (KVKK).",

  bodyTr: [
    { kind: "h", text: "Kişisel Veriler Kanunu hakkında genel bilgilendirme" },
    {
      kind: "p",
      text: "6698 Sayılı Kişisel Verilerin Korunması Kanunu (bundan sonra KVKK olarak anılacaktır) 24 Mart 2016 tarihinde kabul edilmiş, 7 Nisan 2016 tarihli 29677 sayılı Resmi Gazete'de yayınlanmıştır. KVKK'nın bir kısmı yayın tarihinde, bir kısmı ise 7 Ekim 2016'da yürürlüğe girmiştir.",
    },

    { kind: "h", text: "Veri sorumlusu sıfatıyla bilgilendirme" },
    {
      kind: "p",
      text: "6698 sayılı KVKK uyarınca ve Veri Sorumlusu sıfatıyla, kişisel verileriniz bu sayfada açıklandığı çerçevede; kaydedilecek, saklanacak, güncellenecek, mevzuatın izin verdiği durumlarda 3. kişilere açıklanabilecek / devredilebilecek, sınıflandırılabilecek ve KVKK'da sayılan şekillerde işlenebilecektir.",
    },

    { kind: "h", text: "Kişisel verilerinizin ne şekilde işlenebileceği" },
    {
      kind: "p",
      text: "6698 sayılı KVKK uyarınca, Firmamız ile paylaştığınız kişisel verileriniz, tamamen veya kısmen, otomatik olarak, veyahut herhangi bir veri kayıt sisteminin parçası olmak kaydıyla otomatik olmayan yollarla elde edilerek, kaydedilerek, depolanarak, değiştirilerek, yeniden düzenlenerek, kısacası veriler üzerinde gerçekleştirilen her türlü işleme konu olarak tarafımızdan işlenebilecektir. KVKK kapsamında veriler üzerinde gerçekleştirilen her türlü işlem \"kişisel verilerin işlenmesi\" olarak kabul edilmektedir.",
    },

    { kind: "h", text: "Kişisel verilerinizin işlenme amaçları ve hukuki sebepleri" },
    { kind: "p", text: "Paylaştığınız kişisel veriler," },
    {
      kind: "list",
      items: [
        "Müşterilerimize verdiğimiz hizmetlerin gereklerini, sözleşmenin ve teknolojinin gereklerine uygun şekilde yapabilmek, sunulan ürün ve hizmetlerimizi geliştirebilmek için;",
        "6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ile bu düzenlemelere dayanak yapılarak hazırlanan 26.08.2015 tarihli 29457 sayılı RG'de yayınlanan Elektronik Ticarette Hizmet Sağlayıcı ve Aracı Hizmet Sağlayıcılar Hakkında Yönetmelik, 27.11.2014 tarihli ve 29188 sayılı RG'de yayınlanan Mesafeli Sözleşmeler Yönetmeliği ve diğer ilgili mevzuat kapsamında işlem sahibinin bilgilerini tespit için kimlik, adres ve diğer gerekli bilgileri kaydetmek için;",
        "Bankacılık ve Elektronik Ödeme alanında zorunlu olan ödeme sistemleri, elektronik sözleşme veya kağıt ortamında işleme dayanak olacak tüm kayıt ve belgeleri düzenlemek; mevzuat gereği ve diğer otoritelerce öngörülen bilgi saklama, raporlama, bilgilendirme yükümlülüklerine uymak için;",
        "Kamu güvenliğine ilişkin hususlarda ve hukuki uyuşmazlıklarda, talep halinde ve mevzuat gereği savcılıklara, mahkemelere ve ilgili kamu görevlilerine bilgi verebilmek için;",
      ],
    },
    {
      kind: "p",
      text: "6698 sayılı KVKK ve ilgili ikincil düzenlemelere uygun olarak işlenecektir. Kişisel verilerinizin aktarılabileceği üçüncü kişi veya kuruluşlar hakkında bilgilendirme: Yukarıda belirtilen amaçlarla, Firmamız ile paylaştığınız kişisel verilerinizin aktarılabileceği kişi / kuruluşlar; başta Firmamızın e-ticaret altyapısını sağlayan IdeaSoft Yazılım San. ve Tic. A.Ş. olmak üzere, tedarikçiler, kargo şirketleri gibi sunulan hizmetler ile ilgili kişi ve kuruluşlar, faaliyetlerimizi yürütmek üzere ve/veya Veri İşleyen sıfatı ile hizmet alınan, iş birliği yaptığımız program ortağı kuruluşlar, yurtiçi / yurtdışı kuruluşlar ve diğer 3. kişilerdir.",
    },

    { kind: "h", text: "Kişisel verilerinizin toplanma şekli" },
    { kind: "p", text: "Kişisel verileriniz," },
    {
      kind: "list",
      items: [
        "Firmamız internet sitesi ve mobil uygulamalarındaki formlar aracılığıyla ad, soyad, TC kimlik numarası, adres, telefon, iş veya özel e-posta adresi gibi bilgiler ile; kullanıcı adı ve şifresi kullanılarak giriş yapılan sayfalardaki tercihleri, gerçekleştirilen işlemlerin IP kayıtları, tarayıcı tarafından toplanan çerez verileri ile gezinme süre ve detaylarını içeren veriler, konum verileri şeklinde;",
        "Satış ve pazarlama departmanı çalışanlarımız, şubelerimiz, tedarikçilerimiz, diğer satış kanalları, kağıt üzerindeki formlar, kartvizitler, dijital pazarlama ve çağrı merkezi gibi kanallarımız aracılığıyla sözlü, yazılı veya elektronik ortamdan;",
        "Firmamız ile ticari ilişki kurmak, iş başvurusu yapmak, teklif vermek gibi amaçlarla, kartvizit, özgeçmiş (cv), teklif vermek ve sair yollarla kişisel verilerini paylaşan kişilerden alınan, fiziki veya sanal bir ortamda, yüz yüze ya da mesafeli, sözlü veya yazılı ya da elektronik ortamdan;",
        "Ayrıca farklı kanallardan dolaylı yoldan elde edilen, web sitesi, blog, yarışma, anket, oyun, kampanya ve benzeri amaçlı kullanılan (mikro) web sitelerinden ve sosyal medyadan elde edilen veriler, e-bülten okuma veya tıklama hareketleri, kamuya açık veri tabanlarının sunduğu veriler, sosyal medya platformlarından paylaşıma açık profil ve verilerden; işlenebilmekte ve toplanabilmektedir.",
      ],
    },

    { kind: "h", text: "KVKK yürürlüğe girmeden önce elde edilen kişisel verileriniz" },
    {
      kind: "p",
      text: "KVKK'nın yürürlük tarihi olan 7 Nisan 2016 tarihinden önce, üyelik, elektronik ileti izni, ürün / hizmet satın alma ve diğer şekillerde hukuka uygun olarak elde edilmiş olan kişisel verileriniz de bu belgede düzenlenen şart ve koşullara uygun olarak işlenmekte ve muhafaza edilmektedir.",
    },

    { kind: "h", text: "Kişisel verilerin yurt dışına aktarılması" },
    {
      kind: "p",
      text: "Yurt dışına kişisel veri aktarımı, 6698 sayılı Kanunun yürürlükteki 9. maddesinde öngörülen şartlara tabidir. Bu sayfa sınırsız aktarım izni veya açık rıza yerine geçmez. Aktarım yapılması halinde ilgili işleme ilişkin hukuki dayanak ve aktarım mekanizması ayrıca değerlendirilir.",
    },

    { kind: "h", text: "Kişisel verilerin saklanması ve korunması" },
    {
      kind: "p",
      text: "Kişisel verileriniz, Firmamız nezdinde yer alan veri tabanında ve sistemlerde KVKK'nın 12. maddesi gereğince gizli olarak saklanacak; yasal zorunluluklar ve bu belgede belirtilen düzenlemeler haricinde hiçbir şekilde üçüncü kişilerle paylaşılmayacaktır. Firmamız, kişisel verilerinizin barındığı sistemleri ve veri tabanlarını, KVKK'nın 12. maddesi gereği kişisel verilerin hukuka aykırı olarak işlenmesini önlemekle, yetkisiz kişilerin erişimlerini engellemekle, erişim yönetimi gibi yazılımsal tedbirleri ve fiziksel güvenlik önlemleri almakla mükelleftir. Kişisel verilerin yasal olmayan yollarla başkaları tarafından elde edilmesinin öğrenilmesi halinde durum derhal, yasal düzenlemeye uygun ve yazılı olarak Kişisel Verileri Koruma Kurulu'na bildirilecektir.",
    },

    { kind: "h", text: "Kişisel verilerin güncel ve doğru tutulması" },
    {
      kind: "p",
      text: "KVKK'nın 4. maddesi uyarınca Firmamızın kişisel verilerinizi doğru ve güncel olarak tutma yükümlülüğü bulunmaktadır. Bu kapsamda Firmamızın yürürlükteki mevzuattan doğan yükümlülüklerini yerine getirebilmesi için Müşterilerimizin doğru ve güncel verilerini paylaşması veya web sitesi / mobil uygulama üzerinden güncellemesi gerekmektedir.",
    },

    { kind: "h", text: "6698 sayılı KVKK uyarınca kişisel veri sahibinin hakları" },
    {
      kind: "p",
      text: "6698 sayılı KVKK 11. maddesi 07 Ekim 2016 tarihinde yürürlüğe girmiş olup ilgili madde gereğince, Kişisel Veri Sahibi'nin bu tarihten sonraki hakları aşağıdaki gibidir. Kişisel Veri Sahibi, Firmamıza (veri sorumlusu) başvurarak kendisiyle ilgili;",
    },
    {
      kind: "list",
      items: [
        "Kişisel veri işlenip işlenmediğini öğrenme,",
        "Kişisel verileri işlenmişse buna ilişkin bilgi talep etme,",
        "Kişisel verilerin işlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını öğrenme,",
        "Yurt içinde veya yurt dışında kişisel verilerin aktarıldığı üçüncü kişileri bilme,",
        "Kişisel verilerin eksik veya yanlış işlenmiş olması hâlinde bunların düzeltilmesini isteme,",
        "KVKK'nın 7. maddesinde öngörülen şartlar çerçevesinde kişisel verilerin silinmesini veya yok edilmesini isteme,",
        "Kişisel verilerin düzeltilmesi, silinmesi, yok edilmesi halinde bu işlemlerin, kişisel verilerin aktarıldığı üçüncü kişilere de bildirilmesini isteme,",
        "İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle kişinin kendisi aleyhine bir sonucun ortaya çıkmasına itiraz etme,",
        "Kişisel verilerin kanuna aykırı olarak işlenmesi sebebiyle zarara uğraması hâlinde zararın giderilmesini talep etme,",
      ],
    },
    { kind: "p", text: "haklarına sahiptir." },

    { kind: "h", text: "Veri sorumlusu ve başvuru" },
    {
      kind: "p",
      text: "Veri sorumlusu MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ'dir. MERSİS No: 0619118706600001; ticaret sicil numarası: 64584.",
    },
    {
      kind: "p",
      text: "Başvurularınızı Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye adresine yazılı olarak veya Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ'deki diğer yöntemlerle iletebilirsiniz. Sistemimizde kayıtlı e-posta adresiniz üzerinden info@semelsavunma.com adresine başvurabilirsiniz. Talebin ilgili kişiye ait olduğunun doğrulanması için gerekli bilgiler istenebilir.",
    },
    {
      kind: "p",
      text: "Başvurular, niteliğine göre en kısa sürede ve en geç otuz gün içinde sonuçlandırılır. Telefon: +90 532 345 18 74. E-posta: info@semelsavunma.com.",
    },
  ],

  bodyFr: [
    { kind: "h", text: "Information générale sur la loi sur les données personnelles" },
    {
      kind: "p",
      text: "La loi n° 6698 sur la protection des données personnelles (ci-après « KVKK ») a été adoptée le 24 mars 2016 et publiée au Journal officiel n° 29677 du 7 avril 2016. Une partie de la KVKK est entrée en vigueur à la date de publication, l'autre le 7 octobre 2016.",
    },

    { kind: "h", text: "Information en qualité de responsable du traitement" },
    {
      kind: "p",
      text: "Conformément à la KVKK n° 6698 et en qualité de responsable du traitement, vos données personnelles seront, dans le cadre décrit sur cette page, enregistrées, conservées, mises à jour, communiquées ou transférées à des tiers lorsque la réglementation l'autorise, classées et traitées selon les modalités prévues par la KVKK.",
    },

    { kind: "h", text: "Modalités de traitement de vos données personnelles" },
    {
      kind: "p",
      text: "Conformément à la KVKK n° 6698, les données personnelles que vous partagez avec notre société peuvent être traitées, en tout ou partie, de manière automatique ou non automatique dès lors qu'elles font partie d'un système d'enregistrement de données : collectées, enregistrées, stockées, modifiées, réorganisées — en bref, faire l'objet de toute opération réalisée sur les données. Toute opération effectuée sur les données au sens de la KVKK est considérée comme un « traitement de données personnelles ».",
    },

    { kind: "h", text: "Finalités et bases légales du traitement" },
    { kind: "p", text: "Les données personnelles que vous partagez sont traitées :" },
    {
      kind: "list",
      items: [
        "pour exécuter les prestations dues à nos clients conformément au contrat et à l'état de la technique, et pour améliorer nos produits et services ;",
        "pour enregistrer l'identité, l'adresse et les autres informations nécessaires à l'identification du titulaire de l'opération, dans le cadre de la loi n° 6563 sur le commerce électronique, de la loi n° 6502 sur la protection du consommateur, du règlement sur les prestataires de services et intermédiaires du commerce électronique publié au JO n° 29457 du 26.08.2015, du règlement sur les contrats à distance publié au JO n° 29188 du 27.11.2014 et des autres textes applicables ;",
        "pour établir tous les registres et documents servant de support aux systèmes de paiement obligatoires, aux contrats électroniques ou aux opérations papier dans le domaine bancaire et du paiement électronique, et pour respecter les obligations de conservation, de reporting et d'information prévues par la réglementation et les autres autorités ;",
        "pour pouvoir informer les parquets, les tribunaux et les agents publics compétents, sur demande et conformément à la réglementation, en matière de sécurité publique et de litiges juridiques.",
      ],
    },
    {
      kind: "p",
      text: "Le traitement respecte la KVKK n° 6698 et ses textes d'application. Information sur les tiers destinataires : dans les finalités ci-dessus, les données personnelles partagées avec notre société peuvent être transmises notamment à IdeaSoft Yazılım San. ve Tic. A.Ş., qui fournit notre infrastructure de commerce électronique, aux fournisseurs, aux transporteurs et aux personnes et organismes liés aux services rendus, aux organisations partenaires avec lesquelles nous travaillons en qualité de sous-traitant, aux organismes nationaux et étrangers et à d'autres tiers.",
    },

    { kind: "h", text: "Modalités de collecte de vos données personnelles" },
    { kind: "p", text: "Vos données personnelles sont collectées :" },
    {
      kind: "list",
      items: [
        "par les formulaires de notre site internet et de nos applications mobiles, sous forme de nom, prénom, numéro d'identité, adresse, téléphone, adresse e-mail professionnelle ou personnelle ; ainsi que des préférences sur les pages auxquelles on accède par identifiant et mot de passe, les journaux IP des opérations effectuées, les données de cookies collectées par le navigateur avec les durées et détails de navigation, et les données de localisation ;",
        "par nos canaux oraux, écrits ou électroniques : collaborateurs des ventes et du marketing, agences, fournisseurs, autres canaux de vente, formulaires papier, cartes de visite, marketing digital et centre d'appels ;",
        "auprès des personnes qui partagent leurs données dans le but d'établir une relation commerciale avec notre société, de postuler ou de soumettre une offre, par carte de visite, curriculum vitae (CV), offre et autres moyens, dans un environnement physique ou virtuel, en face à face ou à distance, oralement, par écrit ou par voie électronique ;",
        "ainsi que les données obtenues indirectement par différents canaux : sites (micro)sites utilisés à des fins de site web, blog, concours, enquête, jeu, campagne et similaires, réseaux sociaux, actions de lecture ou de clic de newsletters, données issues de bases publiques, profils et données publics des plateformes sociales.",
      ],
    },

    { kind: "h", text: "Données personnelles obtenues avant l'entrée en vigueur de la KVKK" },
    {
      kind: "p",
      text: "Les données personnelles obtenues licitement avant le 7 avril 2016, date d'entrée en vigueur de la KVKK, par le biais d'une adhésion, d'un consentement aux communications électroniques, d'un achat de produit ou service ou de toute autre manière, sont également traitées et conservées conformément aux conditions du présent document.",
    },

    { kind: "h", text: "Transfert de données personnelles à l'étranger" },
    {
      kind: "p",
      text: "Le transfert de données personnelles à l'étranger est soumis aux conditions de l'article 9 en vigueur de la loi n° 6698. Cette page ne vaut ni autorisation de transfert illimité ni consentement explicite. En cas de transfert, la base légale et le mécanisme de transfert propres à l'opération sont évalués séparément.",
    },

    { kind: "h", text: "Conservation et protection des données personnelles" },
    {
      kind: "p",
      text: "Vos données personnelles sont conservées de manière confidentielle dans la base de données et les systèmes de notre société, conformément à l'article 12 de la KVKK, et ne sont en aucun cas partagées avec des tiers, hors obligations légales et dispositions du présent document. Notre société est tenue, au titre de l'article 12 de la KVKK, de prévenir tout traitement illicite des données, d'empêcher l'accès de personnes non autorisées et de prendre des mesures logicielles telles que la gestion des accès ainsi que des mesures de sécurité physique. En cas de connaissance d'une obtention illicite de données par des tiers, la situation est immédiatement notifiée par écrit au Conseil de protection des données personnelles, conformément à la réglementation.",
    },

    { kind: "h", text: "Exactitude et mise à jour des données" },
    {
      kind: "p",
      text: "Conformément à l'article 4 de la KVKK, notre société est tenue de conserver vos données personnelles de manière exacte et à jour. À cette fin, nos clients doivent communiquer des données exactes et à jour ou les mettre à jour via le site internet ou l'application mobile, afin que notre société puisse remplir ses obligations légales.",
    },

    { kind: "h", text: "Droits du titulaire des données au titre de la KVKK n° 6698" },
    {
      kind: "p",
      text: "L'article 11 de la KVKK n° 6698 est entré en vigueur le 7 octobre 2016. En vertu de cet article, le titulaire des données dispose, depuis cette date, des droits suivants. En s'adressant à notre société (responsable du traitement), il peut :",
    },
    {
      kind: "list",
      items: [
        "apprendre si ses données personnelles sont traitées ;",
        "demander des informations à ce sujet si elles ont été traitées ;",
        "apprendre la finalité du traitement et vérifier si elles sont utilisées conformément à cette finalité ;",
        "connaître les tiers auxquels des données ont été transférées, en Turquie ou à l'étranger ;",
        "demander la rectification de données incomplètes ou inexactes ;",
        "demander l'effacement ou la destruction de ses données dans les conditions de l'article 7 de la KVKK ;",
        "demander que ces opérations de rectification, d'effacement ou de destruction soient notifiées aux tiers destinataires ;",
        "s'opposer à l'apparition d'un résultat à son encontre résultant d'une analyse exclusive par des systèmes automatiques ;",
        "demander réparation du préjudice subi en cas de traitement illicite de ses données.",
      ],
    },

    { kind: "h", text: "Responsable du traitement et demandes" },
    {
      kind: "p",
      text: "Le responsable du traitement est MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ. MERSIS n° 0619118706600001 ; numéro de registre du commerce : 64584.",
    },
    {
      kind: "p",
      text: "Vous pouvez adresser vos demandes par écrit à l'adresse Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye, ou par les autres méthodes prévues par la Communication sur les procédures et principes de demande au responsable du traitement. Vous pouvez également écrire à info@semelsavunma.com depuis l'adresse e-mail enregistrée dans notre système. Les informations nécessaires à la vérification que la demande émane bien de la personne concernée peuvent être demandées.",
    },
    {
      kind: "p",
      text: "Les demandes sont traitées dans les meilleurs délais selon leur nature et au plus tard dans les trente jours. Téléphone : +90 532 345 18 74. E-mail : info@semelsavunma.com.",
    },
  ],

  bodyAr: [
    { kind: "h", text: "معلومات عامة عن قانون البيانات الشخصية" },
    {
      kind: "p",
      text: "أُقرّ القانون رقم 6698 لحماية البيانات الشخصية (ويُشار إليه فيما يلي بـ KVKK) في 24 آذار/مارس 2016، ونُشر في الجريدة الرسمية رقم 29677 بتاريخ 7 نيسان/أبريل 2016. ودخل جزء منه حيّز النفاذ بتاريخ النشر، والجزء الآخر في 7 تشرين الأول/أكتوبر 2016.",
    },

    { kind: "h", text: "الإشعار بصفة المسؤول عن معالجة البيانات" },
    {
      kind: "p",
      text: "وفقًا للقانون رقم 6698 وبصفة المسؤول عن معالجة البيانات، ستُسجَّل بياناتكم الشخصية وتُحفظ وتُحدَّث، ويُفصح عنها أو تُنقل إلى أطراف ثالثة عندما يسمح التشريع، وتُصنَّف وتُعالَج وفق الأشكال المنصوص عليها في القانون، وذلك في الإطار الموضح في هذه الصفحة.",
    },

    { kind: "h", text: "كيفية معالجة بياناتكم الشخصية" },
    {
      kind: "p",
      text: "وفقًا للقانون رقم 6698، يجوز لشركتنا معالجة بياناتكم الشخصية التي تشاركونها، كليًا أو جزئيًا، بوسائل آلية أو غير آلية بشرط أن تكون جزءًا من نظام تسجيل بيانات: جمعها وتسجيلها وتخزينها وتعديلها وإعادة تنظيمها، أي إخضاعها لأي عملية تُجرى على البيانات. وتُعدّ كل عملية تُجرى على البيانات في نطاق القانون \"معالجة للبيانات الشخصية\".",
    },

    { kind: "h", text: "أغراض المعالجة وأسسها القانونية" },
    { kind: "p", text: "تُعالَج البيانات الشخصية التي تشاركونها من أجل:" },
    {
      kind: "list",
      items: [
        "أداء الخدمات المقدمة لعملائنا وفقًا لمقتضيات العقد والتقنية، وتطوير منتجاتنا وخدماتنا؛",
        "تسجيل الهوية والعنوان وغيرها من المعلومات اللازمة لتحديد هوية صاحب العملية، في نطاق القانون رقم 6563 بشأن تنظيم التجارة الإلكترونية، والقانون رقم 6502 بشأن حماية المستهلك، ولائحة مقدمي خدمات التجارة الإلكترونية والوسطاء المنشورة في الجريدة الرسمية رقم 29457 بتاريخ 26.08.2015، ولائحة العقود عن بُعد المنشورة في الجريدة الرسمية رقم 29188 بتاريخ 27.11.2014، والتشريعات الأخرى ذات الصلة؛",
        "إعداد جميع السجلات والمستندات التي تستند إليها أنظمة الدفع الإلزامية والعقود الإلكترونية أو العمليات الورقية في مجال الأعمال المصرفية والدفع الإلكتروني، والامتثال لالتزامات حفظ المعلومات وإعداد التقارير والإشعار التي تفرضها التشريعات والجهات الأخرى؛",
        "إمكانية إبلاغ النيابات والمحاكم والموظفين العموميين المختصين، عند الطلب ووفقًا للتشريع، في المسائل المتعلقة بالأمن العام والمنازعات القانونية.",
      ],
    },
    {
      kind: "p",
      text: "تتم المعالجة وفقًا للقانون رقم 6698 ولوائحه التطبيقية. الإفصاح عن الأطراف الثالثة التي قد تُنقل إليها البيانات: في الأغراض المذكورة أعلاه، قد تُنقل بياناتكم الشخصية إلى IdeaSoft Yazılım San. ve Tic. A.Ş. التي توفر البنية التحتية للتجارة الإلكترونية لشركتنا، وإلى الموردين وشركات الشحن والأشخاص والجهات المرتبطة بالخدمات المقدمة، والجهات الشريكة التي نتعامل معها بصفتها معالجًا للبيانات، والجهات المحلية والأجنبية وغيرها من الأطراف الثالثة.",
    },

    { kind: "h", text: "طريقة جمع بياناتكم الشخصية" },
    { kind: "p", text: "تُجمع بياناتكم الشخصية:" },
    {
      kind: "list",
      items: [
        "عبر نماذج موقعنا وتطبيقاتنا للهاتف المحمول، بمعلومات مثل الاسم واللقب ورقم الهوية الوطنية والعنوان والهاتف والبريد الإلكتروني المهني أو الشخصي؛ وعبر تفضيلات الصفحات التي يُدخل إليها باسم المستخدم وكلمة المرور، وسجلات IP للعمليات المنفذة، وبيانات ملفات تعريف الارتباط التي يجمعها المتصفح مع مدة التصفح وتفاصيله، وبيانات الموقع الجغرافي؛",
        "عبر قنواتنا الشفهية أو المكتوبة أو الإلكترونية: موظفو المبيعات والتسويق، وفروعنا، وموردونا، وقنوات البيع الأخرى، والنماذج الورقية، وبطاقات العمل، والتسويق الرقمي ومركز الاتصال؛",
        "من الأشخاص الذين يشاركون بياناتهم بهدف إقامة علاقة تجارية مع شركتنا أو التقدم لوظيفة أو تقديم عرض، عبر بطاقة عمل أو سيرة ذاتية أو عرض أو غير ذلك، في بيئة مادية أو افتراضية، وجهًا لوجه أو عن بُعد، شفهيًا أو كتابيًا أو إلكترونيًا؛",
        "وكذلك البيانات التي تُحصل عليها بشكل غير مباشر من قنوات مختلفة: المواقع (المصغرة) المستخدمة لأغراض الموقع أو المدونة أو المسابقات أو الاستبيانات أو الألعاب أو الحملات وما شابه، ووسائل التواصل الاجتماعي، وأنشطة قراءة أو نقر الرسائل الإخبارية، وبيانات قواعد البيانات العامة، والملفات والبيانات العامة على منصات التواصل.",
      ],
    },

    { kind: "h", text: "البيانات الشخصية المحصلة قبل نفاذ القانون" },
    {
      kind: "p",
      text: "تُعالَج البيانات الشخصية التي حُصل عليها بشكل مشروع قبل 7 نيسان/أبريل 2016، تاريخ نفاذ القانون، من خلال العضوية أو الإذن بالمراسلات الإلكترونية أو شراء منتج أو خدمة أو غير ذلك، وتُحفظ وفقًا للشروط والأحكام المنظمة في هذا المستند.",
    },

    { kind: "h", text: "نقل البيانات الشخصية إلى الخارج" },
    {
      kind: "p",
      text: "يخضع نقل البيانات الشخصية إلى الخارج للشروط المنصوص عليها في المادة 9 النافذة من القانون رقم 6698. ولا تُعد هذه الصفحة إذنًا غير محدود بالنقل أو موافقة صريحة. وفي حال النقل يُقيَّم الأساس القانوني وآلية النقل الخاصة بالعملية بشكل منفصل.",
    },

    { kind: "h", text: "حفظ البيانات الشخصية وحمايتها" },
    {
      kind: "p",
      text: "تُحفظ بياناتكم الشخصية بسرية في قاعدة البيانات والأنظمة لدى شركتنا وفقًا للمادة 12 من القانون، ولا تُشارك مع أطراف ثالثة بأي شكل خارج الالتزامات القانونية والأحكام الواردة في هذا المستند. وتلتزم شركتنا، وفقًا للمادة 12، بمنع المعالجة غير المشروعة للبيانات، ومنع وصول الأشخاص غير المصرح لهم، واتخاذ تدابير برمجية مثل إدارة الوصول وتدابير الأمن المادي. وفي حال العلم بحصول الغير على البيانات بطرق غير مشروعة، تُبلَّغ الحالة فورًا وبشكل مكتوب إلى مجلس حماية البيانات الشخصية وفقًا للتشريع.",
    },

    { kind: "h", text: "دقة البيانات وتحديثها" },
    {
      kind: "p",
      text: "وفقًا للمادة 4 من القانون، تلتزم شركتنا بالحفاظ على بياناتكم الشخصية دقيقة ومحدَّثة. ولهذا الغرض يجب على عملائنا مشاركة بيانات دقيقة ومحدَّثة أو تحديثها عبر الموقع أو التطبيق، حتى تتمكن شركتنا من الوفاء بالتزاماتها القانونية.",
    },

    { kind: "h", text: "حقوق صاحب البيانات وفقًا للقانون رقم 6698" },
    {
      kind: "p",
      text: "دخلت المادة 11 من القانون رقم 6698 حيّز النفاذ في 7 تشرين الأول/أكتوبر 2016. وبموجبها يتمتع صاحب البيانات بالحقوق التالية. وبالتقدم إلى شركتنا (المسؤول عن المعالجة) يمكنه:",
    },
    {
      kind: "list",
      items: [
        "معرفة ما إذا كانت بياناته الشخصية تُعالَج؛",
        "طلب معلومات بشأنها إن كانت قد عولجت؛",
        "معرفة غرض المعالجة وما إذا كانت تُستخدم وفقًا لهذا الغرض؛",
        "معرفة الأطراف الثالثة التي نُقلت إليها البيانات داخل البلاد أو خارجها؛",
        "طلب تصحيح البيانات غير المكتملة أو غير الدقيقة؛",
        "طلب حذف أو إتلاف بياناته في نطاق شروط المادة 7 من القانون؛",
        "طلب إبلاغ الأطراف الثالثة التي نُقلت إليها البيانات بعمليات التصحيح أو الحذف أو الإتلاف؛",
        "الاعتراض على ظهور نتيجة ضده بسبب تحليل يُجرى حصريًا بأنظمة آلية؛",
        "طلب تعويض الضرر في حال حدوثه بسبب معالجة غير قانونية للبيانات.",
      ],
    },

    { kind: "h", text: "المسؤول عن المعالجة وتقديم الطلبات" },
    {
      kind: "p",
      text: "المسؤول عن معالجة البيانات هو MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ. رقم MERSIS: 0619118706600001؛ رقم السجل التجاري: 64584.",
    },
    {
      kind: "p",
      text: "يمكنكم إرسال طلباتكم كتابيًا إلى العنوان Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye، أو بالطرق الأخرى المنصوص عليها في الإشعار الخاص بإجراءات ومبادئ تقديم الطلب إلى المسؤول عن المعالجة. ويمكنكم أيضًا المراسلة على info@semelsavunma.com من البريد الإلكتروني المسجل في نظامنا. وقد تُطلب المعلومات اللازمة للتحقق من أن الطلب يخص الشخص المعني.",
    },
    {
      kind: "p",
      text: "تُنجَز الطلبات في أقرب وقت بحسب طبيعتها وفي مدة أقصاها ثلاثون يومًا. الهاتف: +90 532 345 18 74. البريد الإلكتروني: info@semelsavunma.com.",
    },
  ],

  bodyEn,
};

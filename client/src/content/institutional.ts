import type { InstPage } from "@/pages/Institutional";
import { CERTIFICATES, REFERENCES } from "./legacy-media";
import { INSTITUTIONAL_EN } from "./institutional.en";
import { INSTITUTIONAL_RU } from "./institutional.ru";
import { INSTITUTIONAL_UK } from "./institutional.uk";

/**
 * Contenu des pages institutionnelles, repris du site d'origine
 * (relevé le 2026-12-05). Une entrée par langue : TR, FR et AR sont le texte
 * d'origine, EN la traduction anglaise (issue #12, `institutional.en.ts`), RU
 * la traduction russe (`institutional.ru.ts`) et UK la traduction ukrainienne
 * (`institutional.uk.ts`).
 */
export const INSTITUTIONAL: Record<"tr" | "fr" | "ar" | "en" | "ru" | "uk", InstPage[]> = {
  tr: [
    {
      slug: "arge",
      crumb: "Ar-Ge",
      title: "İhtiyaçtan çözüme. Yerli mühendislikle.",
      sub: "Tedariki güç ürünlerin yerli imkânlarla geliştirilmesi ve yeniden üretimi için Konya'da Ar-Ge çalışmaları yürütüyoruz.",
      sections: [
        {
          eyebrow: "01 / Ar-Ge odağımız",
          title: "Mevcut ihtiyaçlara, uygulanabilir çözümler.",
          body: "Semel Savunma, savunma sanayisinde temini güçleşen ürünleri teknik gereklilikleriyle birlikte ele alır. Ar-Ge yaklaşımımız; ihtiyacın anlaşılması, üretilebilirliğin değerlendirilmesi ve proje kapsamına uygun geliştirme çalışmalarına dayanır.",
          items: [
            {
              title: "Yerlileştirme",
              text: "Yurt dışı temininde güçlük yaşanan parça ve bileşenlerin yerli üretim imkânlarının değerlendirilmesi.",
            },
            {
              title: "Geliştirme",
              text: "Elektromekanik ve elektro-optik ürün gruplarında, tanımlanan proje ihtiyaçlarına yönelik geliştirme çalışmaları.",
            },
            {
              title: "Yeniden üretim",
              text: "Teknik doküman ve numune incelemesiyle, üretimi sonlandırılmış veya bulunabilirliği sınırlı parçaların değerlendirilmesi.",
            },
          ],
        },
        {
          eyebrow: "02 / Proje yaklaşımımız",
          title: "Her projenin başlangıcı, net bir ihtiyaç tanımıdır.",
          body: "Teknik kapsam, geliştirme adımları ve doğrulama beklentileri proje özelinde belirlenir. Üretim kabiliyetlerimiz, geliştirme çalışmalarının uygulanabilir bir sonuca dönüşmesini destekler.",
          items: [
            {
              title: "İhtiyaç ve teknik kapsam",
              text: "Kullanım yeri, mevcut dokümanlar ve beklenen ürün özelliklerinin değerlendirilmesi.",
            },
            {
              title: "Üretilebilirlik ve geliştirme",
              text: "Malzeme, imalat ve montaj gerekliliklerinin proje kapsamında ele alınması.",
            },
            {
              title: "Doğrulama ve üretime hazırlık",
              text: "Muayene, test ve kabul gerekliliklerinin müşteri beklentileriyle birlikte planlanması.",
            },
          ],
        },
      ],
      cta: {
        title: "Geliştirme ihtiyacınızı paylaşın.",
        body: "Temini güç bir parça veya yerlileştirme projesi için mevcut bilgilerinizi ekibimize iletin.",
      },
    },
    {
      slug: "uretim",
      crumb: "Üretim",
      title: "Sahadaki süreklilik, üretimdeki hassasiyetle başlar.",
      sub: "Askerî araçların bakım ve sürdürülebilirliği için mekanik, hidrolik ve elektromekanik parça üretimi. Konya'dan yurt içi ve yurt dışı projelere üretim desteği.",
      sections: [
        {
          eyebrow: "01 / Üretim alanlarımız",
          title: "Parçadan alt montaja, tamamlayıcı kabiliyetler.",
          body: "Semel Savunma, farklı araç gruplarının parça ihtiyaçlarını üretim ve tedarik kabiliyetleriyle bir arada ele alır. Her talep; uygulama, teknik doküman, miktar ve kalite gereklilikleri doğrultusunda değerlendirilir.",
          items: [
            {
              title: "Hassas Talaşlı İmalat",
              text: "Teknik resim ve parça gereklilikleri doğrultusunda mekanik bileşenlerin işlenmesi. Miller · Burçlar · Gövdeler · Bağlantı parçaları",
            },
            {
              title: "Aktarma ve Süspansiyon",
              text: "Askerî araçların yürüyen aksam, güç aktarımı ve şasi gruplarına yönelik parça üretimi. Aktarma organları · Süspansiyon · Şasi",
            },
            {
              title: "Hidrolik Bileşenler",
              text: "Araç hidrolik sistemlerinde kullanılan mekanik parçalar ve alt montajlar. Valf gövdeleri · Bağlantılar · Alt montajlar",
            },
            {
              title: "Kablo ve Elektromekanik",
              text: "Araç uygulamalarına yönelik kablo demetleri ve elektromekanik montaj çalışmaları. Kablo demetleri · Bağlantı grupları · Montaj",
            },
            {
              title: "Sac Metal ve Yapısal Parçalar",
              text: "Araç ve ekipman ihtiyaçlarına yönelik sac metal bileşenler ve mekanik yapılar. Muhafazalar · Braketler · Destek parçaları",
            },
            {
              title: "Yeniden Üretim ve Geliştirme",
              text: "Tedariki güçleşen parçalar için mevcut doküman ve numune üzerinden üretilebilirlik değerlendirmesi. Numune inceleme · Teknik değerlendirme · Yeniden üretim",
            },
          ],
        },
        {
          eyebrow: "02 / Kalite yaklaşımımız",
          title: "Tanımlı gereklilikler. Kontrollü üretim.",
          body: "Parçanın uygunluğu; teknik gereklilikler, kontrol kriterleri ve teslimat dokümantasyonuyla birlikte ele alınır. Projeye özel belge ve muayene talepleri teklif aşamasında netleştirilir.",
          items: [
            {
              title: "Teknik doküman değerlendirmesi",
              text: "Parça tanımı, revizyon ve uygulama gerekliliklerinin incelenmesi.",
            },
            {
              title: "Muayene ve kontrol kapsamı",
              text: "Ölçüm, test ve kabul kriterlerinin ürün gerekliliklerine göre belirlenmesi.",
            },
            {
              title: "Teslimat dokümantasyonu",
              text: "Uygunluk ve sevkiyat belgelerinin sipariş kapsamına göre planlanması.",
            },
          ],
        },
        {
          eyebrow: "03 / Araç platformları",
          title: "Farklı platformlar. Ortak üretim disiplini.",
          body: "Paletli ve tekerlekli askerî araçların yedek parça ihtiyaçlarına yönelik destek. Üretim ve tedarik kapsamı, talep edilen parça ve teknik gereklilikler doğrultusunda belirlenir.",
          chips: [
            "M113 / M577 / M901",
            "M48 / M60",
            "M88",
            "M109 / M110",
            "M1117",
            "HMMWV",
            "M1 Abrams",
            "Bradley",
            "Leopard 1",
            "M Serisi Kamyonlar",
          ],
        },
      ],
      cta: {
        title: "Bir sonraki projenizi birlikte değerlendirelim.",
        body: "NSN / P/N, miktar ve mevcut teknik dokümanlarınızı iletin. Ekibimiz üretim kapsamını ve teklif gerekliliklerini değerlendirsin.",
      },
    },
    {
      slug: "tedarik",
      crumb: "Tedarik",
      title: "Doğru parçaya ulaşmak, doğru tanımlamayla başlar.",
      sub: "Askerî araç yedek parçaları ve elektronik komponentlerde, tek kalem taleplerden çok kalemli parça listelerine uzanan tedarik desteği.",
      sections: [
        {
          eyebrow: "01 / Tedarik kapsamımız",
          title: "Yedek parçadan elektronik komponente.",
          body: "Semel Savunma, savunma ve güvenlik alanındaki malzeme ihtiyaçlarını Konya merkezli faaliyetleriyle karşılar. Parça tanımı, üretici bilgisi, miktar ve belge talepleri üzerinden uygun tedarik seçeneklerini değerlendirir.",
          items: [
            {
              title: "Araç parçaları",
              text: "Askerî araçların bakım ve yenileme ihtiyaçlarına yönelik mekanik parçalar, hidrolik bileşenler ve alt montajlar.",
            },
            {
              title: "Elektronik",
              text: "Güç yarı iletkenleri, entegre devreler, mikroişlemciler, pasif komponentler ve radyo frekans bileşenleri.",
            },
            {
              title: "Elektromekanik",
              text: "Konnektörler, kablolar, elektromekanik komponentler, bataryalar, güç kaynakları, adaptörler ve ekranlar.",
            },
          ],
        },
        {
          eyebrow: "02 / Temini güç ürünler",
          title: "Üretimi sonlandırılmış parçalara yönelik destek.",
          body: "Obsolete ürünler ve bulunabilirliği sınırlı yedek parçalar için tedarik araştırması yürütürüz. Alternatif ürün seçenekleri, teknik uygunluk değerlendirmesi ve müşteri onayıyla ele alınır.",
          items: [
            {
              title: "Parça kimliğinin doğrulanması",
              text: "NSN, P/N, üretici ve varsa revizyon bilgileriyle talebin netleştirilmesi.",
            },
            {
              title: "Tedarik seçeneklerinin incelenmesi",
              text: "Ürün durumu, miktar, teslim süresi ve belge imkânlarının değerlendirilmesi.",
            },
            {
              title: "Teklif kapsamının belirlenmesi",
              text: "Ürün ve teslimat koşullarının teklif üzerinde açıkça tanımlanması.",
            },
          ],
        },
      ],
      cta: {
        title: "Parça listenizi bize iletin.",
        body: "NSN / P/N, adet ve gerekli belgeleri belirtin. Çok kalemli taleplerinizi Excel veya PDF olarak e-posta ile paylaşabilirsiniz.",
      },
    },
    {
      slug: "sertifikalar",
      crumb: "Sertifikalar",
      title: "Sertifikalarımız ve ISO Belgelerimiz",
      sub: "Semel Savunma olarak savunma sanayinde yürüttüğümüz üretim, tedarik ve AR-GE faaliyetlerini uluslararası kalite standartlarına uygun şekilde gerçekleştiriyoruz. Sahip olduğumuz belgeler, süreçlerimizin bağımsız denetim kuruluşları tarafından belgelendirildiğini gösterir.",
      sections: [
        {
          eyebrow: "Kalite & Yeterlilik",
          title: "11 belge, bağımsız denetim kuruluşlarınca onaylı.",
          items: [
            { title: "ISO 9001:2015", text: "Kalite Yönetim Sistemi" },
            { title: "ISO 14001:2015", text: "Çevre Yönetim Sistemi" },
            { title: "ISO 45001:2018", text: "İş Sağlığı ve Güvenliği" },
            { title: "AS/EN 9120", text: "Havacılık, uzay ve savunma dağıtımcıları için kalite sistemi" },
            { title: "ISO 22301:2019", text: "İş sürekliliği yönetim sistemi" },
            { title: "IATF 16949:2016", text: "Otomotiv sektörü kalite yönetim sistemi" },
            { title: "TS 10075", text: "Yeterlilik belgesi" },
            { title: "AS9100D", text: "Havacılık, uzay ve savunma kalite yönetim sistemi" },
            { title: "ISO 10002:2018", text: "Müşteri memnuniyeti ve şikâyet yönetimi" },
            { title: "ISO 3100:2018", text: "Risk yönetimi" },
            { title: "NCAGE TN127", text: "NATO ticari ve devlet kuruluş kodu · NSPA eProcurement kaydı" },
          ],
        },
      ],
      gallery: CERTIFICATES,
      galleryTitle: "Belge görüntüleri",
      galleryNote:
        "Site üzerinde yayımlanan 10 belge görüntüsü. Her belge BELCERT Uluslararası Belgelendirme Şirketi tarafından düzenlenmiştir; belge numaraları görsel altında yer alır. Belgeler, düzenlendikleri tarihte geçerli olan unvanı taşır. Büyütmek için belgeye dokunun.",
      cta: {
        title: "Belgelerimiz hakkında bilgi almak ister misiniz?",
        body: "Tedarik, üretim ve AR-GE süreçlerimize ilişkin belge ve yeterliliklerimizle ilgili detaylı bilgi için ekibimizle iletişime geçebilirsiniz.",
      },
    },
    {
      slug: "referanslar",
      crumb: "Referanslar",
      title: "Referanslarımız",
      sub: "Kamu kuruluşları ve özel sektör için yürüttüğümüz üretim, tedarik ve Ar-Ge projeleri.",
      sections: [
        {
          eyebrow: "Faaliyet alanlarımız",
          title: "2014'ten bu yana savunma sanayisine üretim, tedarik ve Ar-Ge desteği.",
          body: "Semel Savunma, kamu kuruluşları ve özel sektör için askerî araç yedek parçaları, mekanik ve elektromekanik bileşenler ile elektronik komponentler alanında faaliyet gösterir. Yerli üretim yaklaşımımızı yurt içi ve yurt dışı tedarik imkânlarıyla bir araya getiririz.",
          items: [
            { title: "Üretim", text: "Askerî araçların bakım ve yenileme projeleri için mekanik, hidrolik ve elektromekanik parça üretimi." },
            { title: "Tedarik", text: "Yedek parçalardan elektronik komponentlere uzanan ürün gruplarında parça ve proje bazlı tedarik desteği." },
            { title: "Ar-Ge", text: "Tedarikinde güçlük yaşanan ürünlerin yerli imkânlarla geliştirilmesine ve yeniden üretimine yönelik çalışmalar." },
          ],
        },
      ],
      gallery: REFERENCES,
      galleryTitle: "Referans logoları",
      galleryNote:
        "Site üzerinde yayımlanan kurum ve kuruluş logoları. Kurum adları logo üzerinde yer aldığı şekliyle bırakılmıştır; bunlar müşteri veya tedarikçi listesi değildir.",
      cta: {
        title: "İhtiyaçlarınızı birlikte değerlendirelim.",
        body: "Üretim, yedek parça tedariki ve iş birliği talepleriniz için ekibimizle iletişime geçin.",
      },
    },
  ],

  fr: [
    {
      slug: "arge",
      crumb: "R&D",
      title: "Du besoin à la solution. Par l'ingénierie locale.",
      sub: "Nous menons des travaux de R&D à Konya pour développer et reproduire localement des produits difficiles à approvisionner.",
      sections: [
        {
          eyebrow: "01 / Notre axe de R&D",
          title: "Des solutions applicables aux besoins existants.",
          body: "Semel Savunma aborde les produits devenus difficiles à approvisionner dans l'industrie de défense avec leurs exigences techniques. Notre approche de R&D repose sur la compréhension du besoin, l'évaluation de la fabricabilité et des travaux de développement adaptés au périmètre du projet.",
          items: [
            {
              title: "Localisation",
              text: "Évaluation des capacités de production locales pour les pièces et composants difficiles à obtenir à l'étranger.",
            },
            {
              title: "Développement",
              text: "Travaux de développement sur les groupes de produits électromécaniques et électro-optiques, selon les besoins définis du projet.",
            },
            {
              title: "Reproduction",
              text: "Évaluation des pièces dont la production est arrêtée ou la disponibilité limitée, par l'examen des documents techniques et des échantillons.",
            },
          ],
        },
        {
          eyebrow: "02 / Notre approche projet",
          title: "Chaque projet commence par une définition nette du besoin.",
          body: "Le périmètre technique, les étapes de développement et les attentes de validation sont définis au cas par cas. Nos capacités de production permettent de transformer les travaux de développement en résultat applicable.",
          items: [
            {
              title: "Besoin et périmètre technique",
              text: "Évaluation du lieu d'utilisation, des documents existants et des caractéristiques attendues du produit.",
            },
            {
              title: "Fabricabilité et développement",
              text: "Prise en compte des exigences de matériau, de fabrication et de montage dans le périmètre du projet.",
            },
            {
              title: "Validation et préparation à la production",
              text: "Planification des exigences d'inspection, d'essai et de réception avec les attentes du client.",
            },
          ],
        },
      ],
      cta: {
        title: "Partagez votre besoin de développement.",
        body: "Transmettez à notre équipe les informations dont vous disposez pour une pièce difficile à approvisionner ou un projet de localisation.",
      },
    },
    {
      slug: "uretim",
      crumb: "Production",
      title: "La continuité sur le terrain commence par la précision en production.",
      sub: "Fabrication de pièces mécaniques, hydrauliques et électromécaniques pour la maintenance et la durabilité des véhicules militaires. Depuis Konya, pour des projets nationaux et internationaux.",
      sections: [
        {
          eyebrow: "01 / Nos domaines de production",
          title: "De la pièce au sous-ensemble, des capacités complémentaires.",
          body: "Semel Savunma traite les besoins en pièces des différents groupes de véhicules en combinant capacités de production et d'approvisionnement. Chaque demande est évaluée selon l'application, le document technique, la quantité et les exigences de qualité.",
          items: [
            {
              title: "Usinage de précision",
              text: "Usinage de composants mécaniques selon les plans et exigences de pièce. Arbres · Douilles · Corps · Pièces de liaison",
            },
            {
              title: "Transmission et suspension",
              text: "Fabrication de pièces pour les organes de roulement, la transmission de puissance et les groupes châssis des véhicules militaires. Organes de transmission · Suspension · Châssis",
            },
            {
              title: "Composants hydrauliques",
              text: "Pièces mécaniques et sous-ensembles utilisés dans les systèmes hydrauliques des véhicules. Corps de vannes · Raccords · Sous-ensembles",
            },
            {
              title: "Câblage et électromécanique",
              text: "Faisceaux de câbles et travaux de montage électromécanique pour applications véhicules. Faisceaux · Groupes de connexion · Montage",
            },
            {
              title: "Tôlerie et pièces structurelles",
              text: "Composants de tôlerie et structures mécaniques pour les besoins des véhicules et équipements. Boîtiers · Supports · Pièces d'appui",
            },
            {
              title: "Reproduction et développement",
              text: "Évaluation de la fabricabilité des pièces difficiles à approvisionner à partir des documents et échantillons existants. Examen d'échantillon · Évaluation technique · Reproduction",
            },
          ],
        },
        {
          eyebrow: "02 / Notre approche qualité",
          title: "Exigences définies. Production maîtrisée.",
          body: "La conformité de la pièce est traitée avec les exigences techniques, les critères de contrôle et la documentation de livraison. Les demandes de documents et d'inspection propres au projet sont précisées au stade de l'offre.",
          items: [
            {
              title: "Évaluation du document technique",
              text: "Examen de la définition de pièce, de la révision et des exigences d'application.",
            },
            {
              title: "Périmètre d'inspection et de contrôle",
              text: "Détermination des critères de mesure, d'essai et de réception selon les exigences du produit.",
            },
            {
              title: "Documentation de livraison",
              text: "Planification des documents de conformité et d'expédition selon le périmètre de la commande.",
            },
          ],
        },
        {
          eyebrow: "03 / Plateformes de véhicules",
          title: "Des plateformes différentes. Une même discipline de production.",
          body: "Support aux besoins en pièces de rechange des véhicules militaires chenillés et à roues. Le périmètre de production et d'approvisionnement est défini selon la pièce demandée et les exigences techniques.",
          chips: [
            "M113 / M577 / M901",
            "M48 / M60",
            "M88",
            "M109 / M110",
            "M1117",
            "HMMWV",
            "M1 Abrams",
            "Bradley",
            "Leopard 1",
            "Camions série M",
          ],
        },
      ],
      cta: {
        title: "Évaluons ensemble votre prochain projet.",
        body: "Transmettez le NSN / P/N, la quantité et vos documents techniques. Notre équipe évaluera le périmètre de production et les exigences de l'offre.",
      },
    },
    {
      slug: "tedarik",
      crumb: "Approvisionnement",
      title: "Atteindre la bonne pièce commence par la bonne définition.",
      sub: "Support d'approvisionnement en pièces de rechange de véhicules militaires et composants électroniques, de la demande d'une ligne aux listes multi-références.",
      sections: [
        {
          eyebrow: "01 / Notre périmètre d'approvisionnement",
          title: "De la pièce de rechange au composant électronique.",
          body: "Semel Savunma couvre les besoins en matériel du secteur de la défense et de la sécurité depuis Konya. Nous évaluons les options d'approvisionnement adaptées à partir de la définition de pièce, de l'information fabricant, de la quantité et des demandes de documents.",
          items: [
            {
              title: "Pièces de véhicules",
              text: "Pièces mécaniques, composants hydrauliques et sous-ensembles pour les besoins de maintenance et de rénovation des véhicules militaires.",
            },
            {
              title: "Électronique",
              text: "Semi-conducteurs de puissance, circuits intégrés, microprocesseurs, composants passifs et composants radiofréquence.",
            },
            {
              title: "Électromécanique",
              text: "Connecteurs, câbles, composants électromécaniques, batteries, alimentations, adaptateurs et écrans.",
            },
          ],
        },
        {
          eyebrow: "02 / Produits difficiles à approvisionner",
          title: "Support pour les pièces dont la production est arrêtée.",
          body: "Nous menons des recherches d'approvisionnement pour les produits obsolètes et les pièces de rechange à disponibilité limitée. Les alternatives sont traitées avec une évaluation de conformité technique et l'accord du client.",
          items: [
            {
              title: "Vérification de l'identité de la pièce",
              text: "Clarification de la demande par le NSN, le P/N, le fabricant et, le cas échéant, la révision.",
            },
            {
              title: "Examen des options d'approvisionnement",
              text: "Évaluation de l'état du produit, de la quantité, du délai de livraison et des possibilités de documents.",
            },
            {
              title: "Définition du périmètre de l'offre",
              text: "Définition explicite des conditions de produit et de livraison dans l'offre.",
            },
          ],
        },
      ],
      cta: {
        title: "Transmettez-nous votre liste de pièces.",
        body: "Indiquez le NSN / P/N, la quantité et les documents nécessaires. Vous pouvez partager vos demandes multi-références par e-mail au format Excel ou PDF.",
      },
    },
    {
      slug: "sertifikalar",
      crumb: "Certifications",
      title: "Nos certificats et normes ISO",
      sub: "Semel Savunma conduit ses activités de production, d'approvisionnement et de R&D dans l'industrie de défense conformément aux normes internationales de qualité. Nos certificats attestent que nos processus sont certifiés par des organismes d'audit indépendants.",
      sections: [
        {
          eyebrow: "Qualité & compétence",
          title: "11 certificats, approuvés par des organismes d'audit indépendants.",
          items: [
            { title: "ISO 9001:2015", text: "Système de management de la qualité" },
            { title: "ISO 14001:2015", text: "Système de management environnemental" },
            { title: "ISO 45001:2018", text: "Santé et sécurité au travail" },
            { title: "AS/EN 9120", text: "Système qualité pour distributeurs aéronautique, spatial et défense" },
            { title: "ISO 22301:2019", text: "Système de management de la continuité d'activité" },
            { title: "IATF 16949:2016", text: "Système de management de la qualité automobile" },
            { title: "TS 10075", text: "Certificat de compétence" },
            { title: "AS9100D", text: "Système de management de la qualité aéronautique, spatial et défense" },
            { title: "ISO 10002:2018", text: "Satisfaction client et traitement des réclamations" },
            { title: "ISO 3100:2018", text: "Management du risque" },
            { title: "NCAGE TN127", text: "Code d'établissement commercial et gouvernemental OTAN · inscription NSPA eProcurement" },
          ],
        },
      ],
      gallery: CERTIFICATES,
      galleryTitle: "Documents publiés",
      galleryNote:
        "Les 10 certificats publiés sur le site. Chacun est délivré par BELCERT Uluslararası Belgelendirme Şirketi ; le numéro figure sous l'image. Les documents portent la dénomination en vigueur à leur date de délivrance. Touchez un document pour l'agrandir.",
      cta: {
        title: "Souhaitez-vous des informations sur nos certificats ?",
        body: "Contactez notre équipe pour tout détail sur nos documents et compétences relatifs aux processus d'approvisionnement, de production et de R&D.",
      },
    },
    {
      slug: "referanslar",
      crumb: "Références",
      title: "Nos références",
      sub: "Projets de production, d'approvisionnement et de R&D menés pour des organismes publics et le secteur privé.",
      sections: [
        {
          eyebrow: "Nos domaines d'activité",
          title: "Depuis 2014, un support de production, d'approvisionnement et de R&D à l'industrie de défense.",
          body: "Semel Savunma intervient pour les organismes publics et le secteur privé dans les pièces de rechange de véhicules militaires, les composants mécaniques et électromécaniques et les composants électroniques. Nous combinons notre approche de production locale avec des capacités d'approvisionnement nationales et internationales.",
          items: [
            { title: "Production", text: "Fabrication de pièces mécaniques, hydrauliques et électromécaniques pour les projets de maintenance et de rénovation des véhicules militaires." },
            { title: "Approvisionnement", text: "Support d'approvisionnement par pièce et par projet sur des gammes allant des pièces de rechange aux composants électroniques." },
            { title: "R&D", text: "Travaux de développement et de reproduction locale de produits difficiles à approvisionner." },
          ],
        },
      ],
      gallery: REFERENCES,
      galleryTitle: "Logos de références",
      galleryNote:
        "Les logos d'organismes publiés sur le site. Les noms sont laissés tels qu'ils figurent sur le logo ; il ne s'agit pas d'une liste de clients ou de fournisseurs.",
      cta: {
        title: "Évaluons ensemble vos besoins.",
        body: "Contactez notre équipe pour vos demandes de production, d'approvisionnement de pièces de rechange et de coopération.",
      },
    },
  ],

  ar: [
    {
      slug: "arge",
      crumb: "البحث والتطوير",
      title: "من الحاجة إلى الحل. بهندسة محلية.",
      sub: "نجري أعمال البحث والتطوير في قونية لتطوير وإعادة إنتاج المنتجات الصعبة التوريد بالوسائل المحلية.",
      sections: [
        {
          eyebrow: "٠١ / محور البحث والتطوير",
          title: "حلول قابلة للتطبيق للحاجات القائمة.",
          body: "تتعامل Semel Savunma مع المنتجات التي يصعب توريدها في صناعة الدفاع مع متطلباتها الفنية. ويقوم نهجنا في البحث والتطوير على فهم الحاجة وتقييم قابلية التصنيع وأعمال التطوير الملائمة لنطاق المشروع.",
          items: [
            { title: "التوطين", text: "تقييم إمكانات الإنتاج المحلية للقطع والمكونات التي يصعب توفيرها من الخارج." },
            { title: "التطوير", text: "أعمال تطوير في مجموعات المنتجات الكهروميكانيكية والكهروبصرية وفق احتياجات المشروع المحددة." },
            { title: "إعادة الإنتاج", text: "تقييم القطع المتوقف إنتاجها أو المحدودة التوفر من خلال فحص الوثائق الفنية والعيّنات." },
          ],
        },
        {
          eyebrow: "٠٢ / نهجنا في المشاريع",
          title: "كل مشروع يبدأ بتعريف واضح للحاجة.",
          body: "يُحدَّد النطاق الفني وخطوات التطوير وتوقعات التحقق لكل مشروع على حدة. وتدعم قدراتنا الإنتاجية تحويل أعمال التطوير إلى نتيجة قابلة للتطبيق.",
          items: [
            { title: "الحاجة والنطاق الفني", text: "تقييم مكان الاستخدام والوثائق المتاحة وخصائص المنتج المتوقعة." },
            { title: "قابلية التصنيع والتطوير", text: "معالجة متطلبات المواد والتصنيع والتجميع في نطاق المشروع." },
            { title: "التحقق والتهيئة للإنتاج", text: "تخطيط متطلبات الفحص والاختبار والقبول مع توقعات العميل." },
          ],
        },
      ],
      cta: {
        title: "شاركوا حاجتكم التطويرية.",
        body: "أرسلوا إلى فريقنا المعلومات المتاحة لديكم بشأن قطعة صعبة التوريد أو مشروع توطين.",
      },
    },
    {
      slug: "uretim",
      crumb: "الإنتاج",
      title: "استمرارية الميدان تبدأ بدقة الإنتاج.",
      sub: "تصنيع قطع ميكانيكية وهيدروليكية وكهروميكانيكية لصيانة المركبات العسكرية واستدامتها. من قونية إلى مشاريع محلية ودولية.",
      sections: [
        {
          eyebrow: "٠١ / مجالات إنتاجنا",
          title: "من القطعة إلى المجموعة الفرعية، قدرات متكاملة.",
          body: "تتعامل Semel Savunma مع احتياجات القطع لمجموعات المركبات المختلفة بالجمع بين قدرات الإنتاج والتوريد. ويُقيَّم كل طلب وفق التطبيق والوثيقة الفنية والكمية ومتطلبات الجودة.",
          items: [
            { title: "التشغيل الدقيق", text: "تشغيل المكونات الميكانيكية وفق الرسوم ومتطلبات القطع. أعمدة · جلب · أجسام · قطع ربط" },
            { title: "النقل والتعليق", text: "تصنيع قطع لمجموعات الحركة ونقل القدرة والهيكل في المركبات العسكرية. أعضاء النقل · التعليق · الهيكل" },
            { title: "المكونات الهيدروليكية", text: "قطع ميكانيكية ومجموعات فرعية تُستخدم في الأنظمة الهيدروليكية للمركبات. أجسام الصمامات · الوصلات · المجموعات الفرعية" },
            { title: "الكابلات والكهروميكانيك", text: "ضفائر الكابلات وأعمال التجميع الكهروميكانيكي لتطبيقات المركبات. ضفائر · مجموعات توصيل · تجميع" },
            { title: "الصفائح المعدنية والقطع الهيكلية", text: "مكونات صفائح معدنية وهياكل ميكانيكية لاحتياجات المركبات والمعدات. حاويات · حوامل · قطع دعم" },
            { title: "إعادة الإنتاج والتطوير", text: "تقييم قابلية تصنيع القطع الصعبة التوريد من الوثائق والعيّنات المتاحة. فحص العيّنة · تقييم فني · إعادة إنتاج" },
          ],
        },
        {
          eyebrow: "٠٢ / نهجنا في الجودة",
          title: "متطلبات محددة. إنتاج مُراقَب.",
          body: "تُعالَج مطابقة القطعة مع المتطلبات الفنية ومعايير الفحص ووثائق التسليم. وتُوضَّح طلبات الوثائق والفحص الخاصة بالمشروع في مرحلة العرض.",
          items: [
            { title: "تقييم الوثيقة الفنية", text: "فحص تعريف القطعة والمراجعة ومتطلبات التطبيق." },
            { title: "نطاق الفحص والمراقبة", text: "تحديد معايير القياس والاختبار والقبول وفق متطلبات المنتج." },
            { title: "وثائق التسليم", text: "تخطيط وثائق المطابقة والشحن وفق نطاق الطلب." },
          ],
        },
        {
          eyebrow: "٠٣ / منصات المركبات",
          title: "منصات مختلفة. انضباط إنتاج واحد.",
          body: "دعم لاحتياجات قطع الغيار للمركبات العسكرية المجنزرة وذات العجلات. ويُحدَّد نطاق الإنتاج والتوريد وفق القطعة المطلوبة والمتطلبات الفنية.",
          chips: ["M113 / M577 / M901", "M48 / M60", "M88", "M109 / M110", "M1117", "HMMWV", "M1 Abrams", "Bradley", "Leopard 1", "شاحنات سلسلة M"],
        },
      ],
      cta: {
        title: "لنقيّم مشروعكم القادم معًا.",
        body: "أرسلوا NSN / P/N والكمية ووثائقكم الفنية المتاحة. وسيقيّم فريقنا نطاق الإنتاج ومتطلبات العرض.",
      },
    },
    {
      slug: "tedarik",
      crumb: "التوريد",
      title: "الوصول إلى القطعة الصحيحة يبدأ بالتعريف الصحيح.",
      sub: "دعم توريد قطع غيار المركبات العسكرية والمكونات الإلكترونية، من طلب بند واحد إلى قوائم متعددة البنود.",
      sections: [
        {
          eyebrow: "٠١ / نطاق التوريد",
          title: "من قطعة الغيار إلى المكوّن الإلكتروني.",
          body: "تلبّي Semel Savunma احتياجات المواد في مجالي الدفاع والأمن من خلال أنشطتها في قونية. وتقيّم خيارات التوريد المناسبة بناءً على تعريف القطعة ومعلومات المصنّع والكمية وطلبات الوثائق.",
          items: [
            { title: "قطع المركبات", text: "قطع ميكانيكية ومكونات هيدروليكية ومجموعات فرعية لاحتياجات صيانة وتجديد المركبات العسكرية." },
            { title: "الإلكترونيات", text: "أشباه موصلات القدرة والدوائر المتكاملة والمعالجات الدقيقة والمكونات السلبية ومكونات الترددات الراديوية." },
            { title: "الكهروميكانيك", text: "موصلات وكابلات ومكونات كهروميكانيكية وبطاريات ومصادر قدرة ومحوّلات وشاشات." },
          ],
        },
        {
          eyebrow: "٠٢ / منتجات صعبة التوريد",
          title: "دعم للقطع المتوقف إنتاجها.",
          body: "نجري أبحاث توريد للمنتجات المتقادمة وقطع الغيار المحدودة التوفر. وتُعالَج البدائل بتقييم المطابقة الفنية وموافقة العميل.",
          items: [
            { title: "التحقق من هوية القطعة", text: "توضيح الطلب عبر NSN وP/N والمصنّع والمراجعة إن وجدت." },
            { title: "فحص خيارات التوريد", text: "تقييم حالة المنتج والكمية ومدة التسليم وإمكانات الوثائق." },
            { title: "تحديد نطاق العرض", text: "تعريف شروط المنتج والتسليم بوضوح في العرض." },
          ],
        },
      ],
      cta: {
        title: "أرسلوا إلينا قائمة القطع.",
        body: "حددوا NSN / P/N والعدد والوثائق المطلوبة. ويمكنكم مشاركة الطلبات متعددة البنود عبر البريد الإلكتروني بصيغة Excel أو PDF.",
      },
    },
    {
      slug: "sertifikalar",
      crumb: "الشهادات",
      title: "شهاداتنا ومعايير ISO",
      sub: "تنفّذ Semel Savunma أنشطة الإنتاج والتوريد والبحث والتطوير في صناعة الدفاع وفق المعايير الدولية للجودة. وتُظهر شهاداتنا أن عملياتنا معتمدة من جهات تدقيق مستقلة.",
      sections: [
        {
          eyebrow: "الجودة والكفاءة",
          title: "١١ شهادة معتمدة من جهات تدقيق مستقلة.",
          items: [
            { title: "ISO 9001:2015", text: "نظام إدارة الجودة" },
            { title: "ISO 14001:2015", text: "نظام الإدارة البيئية" },
            { title: "ISO 45001:2018", text: "الصحة والسلامة المهنية" },
            { title: "AS/EN 9120", text: "نظام جودة لموزعي الطيران والفضاء والدفاع" },
            { title: "ISO 22301:2019", text: "نظام إدارة استمرارية الأعمال" },
            { title: "IATF 16949:2016", text: "نظام إدارة جودة قطاع السيارات" },
            { title: "TS 10075", text: "شهادة كفاءة" },
            { title: "AS9100D", text: "نظام إدارة جودة الطيران والفضاء والدفاع" },
            { title: "ISO 10002:2018", text: "رضا العملاء وإدارة الشكاوى" },
            { title: "ISO 3100:2018", text: "إدارة المخاطر" },
            { title: "NCAGE TN127", text: "رمز المنشأة التجارية والحكومية للناتو · تسجيل NSPA eProcurement" },
          ],
        },
      ],
      gallery: CERTIFICATES,
      galleryTitle: "صور الشهادات",
      galleryNote:
        "الشهادات العشر المنشورة على الموقع، وكلها صادرة عن BELCERT Uluslararası Belgelendirme Şirketi، ويظهر رقم الشهادة أسفل الصورة. تحمل الوثائق التسمية المعتمدة في تاريخ إصدارها. المسوا الوثيقة لتكبيرها.",
      cta: {
        title: "هل ترغبون في معلومات عن شهاداتنا؟",
        body: "تواصلوا مع فريقنا للحصول على تفاصيل حول وثائقنا وكفاءاتنا المتعلقة بعمليات التوريد والإنتاج والبحث والتطوير.",
      },
    },
    {
      slug: "referanslar",
      crumb: "المراجع",
      title: "مراجعنا",
      sub: "مشاريع الإنتاج والتوريد والبحث والتطوير التي نفذناها للمؤسسات العامة والقطاع الخاص.",
      sections: [
        {
          eyebrow: "مجالات نشاطنا",
          title: "منذ 2014، دعم الإنتاج والتوريد والبحث والتطوير لصناعة الدفاع.",
          body: "تعمل Semel Savunma للمؤسسات العامة والقطاع الخاص في قطع غيار المركبات العسكرية والمكونات الميكانيكية والكهروميكانيكية والمكونات الإلكترونية. ونجمع نهج الإنتاج المحلي مع إمكانات التوريد المحلية والدولية.",
          items: [
            { title: "الإنتاج", text: "تصنيع قطع ميكانيكية وهيدروليكية وكهروميكانيكية لمشاريع صيانة وتجديد المركبات العسكرية." },
            { title: "التوريد", text: "دعم التوريد بالقطعة وبالمشروع في مجموعات تمتد من قطع الغيار إلى المكونات الإلكترونية." },
            { title: "البحث والتطوير", text: "أعمال تطوير وإعادة إنتاج محلية للمنتجات الصعبة التوريد." },
          ],
        },
      ],
      gallery: REFERENCES,
      galleryTitle: "شعارات المراجع",
      galleryNote:
        "شعارات الجهات المنشورة على الموقع، مع الإبقاء على الأسماء كما تظهر على الشعار؛ وهي ليست قائمة عملاء أو موردين.",
      cta: {
        title: "لنقيّم احتياجاتكم معًا.",
        body: "تواصلوا مع فريقنا لطلبات الإنتاج وتوريد قطع الغيار والتعاون.",
      },
    },
  ],

  en: INSTITUTIONAL_EN,
  ru: INSTITUTIONAL_RU,
  uk: INSTITUTIONAL_UK,
};

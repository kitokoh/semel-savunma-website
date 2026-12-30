// Lot BH · Notifications internes Contact · #193
//
// Recette isolée de `sendQuoteNotification` : le transport et les réglages sont
// des doubles de test, aucune boîte réelle, aucun serveur SMTP, aucun accès SQL.
// Les adresses utilisent le domaine réservé `.test` (RFC 2606) et les valeurs
// de réglage sont fictives.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readStoredSettings: vi.fn(),
  localReady: vi.fn(),
  submitLocal: vi.fn(),
}));

// Aucun réglage réel n'est lu : `readStoredSettings` ne touche jamais la base.
vi.mock("../cms", () => ({ readStoredSettings: mocks.readStoredSettings }));
// Transport simulé : `submitLocal` n'écrit nulle part, `localReady` est piloté.
vi.mock("./vds-mail", () => ({
  automatic: "no-reply@semelsavunma.com.tr",
  commercial: "contact@semelsavunma.com.tr",
  localReady: mocks.localReady,
  submitLocal: mocks.submitLocal,
}));

import {
  notifySignup,
  sendTestEmail,
  sendNewOrderNotification,
  sendQuoteNotification,
  sendReturnNotification,
  type QuoteEmailData,
} from "./email";

/** Réglages fictifs : boîte interne du bureau, canaux activés. */
const OFFICE = "contact@semelsavunma.com.tr";
const SETTINGS = { "email.recipient": OFFICE, "email.notify.quotes": "true" };

/**
 * Balises que `sendQuoteNotification` écrit lui-même dans son gabarit. Tout
 * autre nom de balise trouvé dans le corps vient donc d'une donnée du
 * formulaire : c'est une injection.
 */
const ALLOWED_TAGS = new Set([
  "div", "p", "h1", "table", "tr", "td", "span", "strong", "a", "br", "b", "tbody", "thead", "th",
]);

/** Demande de devis fictive, complète, telle que le formulaire l'envoie. */
function quote(overrides: Partial<QuoteEmailData> = {}): QuoteEmailData {
  return {
    fullName: "Claire Fictive",
    company: "Société Fictive SARL",
    email: "demandeur@example.test",
    phone: "+33 1 23 45 67 89",
    country: "France",
    productCode: "PIECE-FICTIVE-01",
    quantity: "4",
    message: "Bonjour,\nMerci de nous chiffrer quatre pièces fictives.",
    locale: "fr",
    reference: "DEV-2026-AAAAAA",
    ...overrides,
  };
}

/** Dernier message remis au transport simulé. */
function sentMessage() {
  expect(mocks.submitLocal).toHaveBeenCalledOnce();
  return mocks.submitLocal.mock.calls[0][0] as {
    to: string[];
    subject: string;
    html: string;
    replyTo?: string;
    enabled?: boolean;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.localReady.mockReturnValue(true);
  mocks.submitLocal.mockResolvedValue("message-id-fictif-1");
  mocks.readStoredSettings.mockResolvedValue(SETTINGS);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("six langues de la notification interne (#193)", () => {
  const cases: Array<[string, string, string, string, "ltr" | "rtl"]> = [
    ["fr", "Semel Savunma — nouvelle demande de devis", "Référence demandée", "Répondez directement", "ltr"],
    ["en", "Semel Savunma — new quote request", "Requested part number", "Reply to this e-mail", "ltr"],
    ["tr", "Semel Savunma — yeni teklif talebi", "İstenen parça numarası", "Talepte bulunan kişiye", "ltr"],
    ["ar", "Semel Savunma — طلب عرض سعر جديد", "رقم القطعة المطلوب", "يمكنك الرد مباشرة", "rtl"],
    ["ru", "Semel Savunma — новый запрос коммерческого предложения", "Запрошенный номер детали", "Ответьте на это письмо", "ltr"],
    ["uk", "Semel Savunma — новий запит комерційної пропозиції", "Запитуваний номер деталі", "Дайте відповідь на цей лист", "ltr"],
  ];

  it.each(cases)(
    "écrit la notification en %s, dans la bonne direction, sans jamais recopier une autre langue",
    async (locale, title, productLabel, replyHint, dir) => {
      const outcome = await sendQuoteNotification(quote({ locale }));

      expect(outcome).toEqual({ sent: true, id: "message-id-fictif-1" });
      const message = sentMessage();
      expect(message.to).toEqual([OFFICE]);
      expect(message.replyTo).toBe("demandeur@example.test");
      expect(message.enabled).toBe(true);

      // Le titre et les libellés de la langue demandée sont présents.
      expect(message.html).toContain(title);
      expect(message.html).toContain(productLabel);
      expect(message.html).toContain(replyHint);
      expect(message.html).toContain(`dir="${dir}"`);

      // Aucun libellé d'une autre langue ne vient s'y glisser.
      for (const [otherLocale, otherTitle, otherProduct] of cases) {
        if (otherLocale === locale) continue;
        expect(message.html, `${locale} contient le titre ${otherLocale}`).not.toContain(otherTitle);
        expect(message.html, `${locale} contient le libellé ${otherLocale}`).not.toContain(otherProduct);
      }

      // L'objet reste stable et reconnaissable par le bureau.
      expect(message.subject).toContain("PIECE-FICTIVE-01");
      expect(message.subject).toContain("Claire Fictive");
      expect(message.subject).toContain("Société Fictive SARL");
    },
  );

  it("retombe sur le français pour une langue inconnue ou absente", async () => {
    for (const locale of ["de", "", "  ", "FR-fr"]) {
      vi.clearAllMocks();
      mocks.localReady.mockReturnValue(true);
      mocks.submitLocal.mockResolvedValue("message-id-fictif-2");
      mocks.readStoredSettings.mockResolvedValue(SETTINGS);

      const outcome = await sendQuoteNotification(quote({ locale }));

      expect(outcome.sent).toBe(true);
      const message = sentMessage();
      expect(message.html).toContain("Semel Savunma — nouvelle demande de devis");
      expect(message.html).toContain("Référence demandée");
      expect(message.html).toContain('dir="ltr"');
    }
  });
});

describe("HTML dangereux dans les champs du formulaire (#193)", () => {
  const payloads = [
    '<script>alert("xss")</script>',
    '<img src=x onerror="alert(1)">',
    "<svg onload=alert(1)>",
    '<a href="javascript:alert(1)">clic</a>',
    '<iframe src="https://exemple.test"></iframe>',
    '<b onmouseover="alert(1)">gras</b>',
    "<style>body{display:none}</style>",
  ];

  it.each(payloads)("échappe %s dans le nom, la société et le message", async (payload) => {
    const outcome = await sendQuoteNotification(
      quote({ fullName: `Nom ${payload}`, company: `Société ${payload}`, message: `Message ${payload}` }),
    );

    expect(outcome.sent).toBe(true);
    const { html } = sentMessage();
    // Aucune balise dangereuse n'atteint le corps du message : le « < » de la
    // charge est devenu « &lt; », donc la balise n'existe plus pour le client.
    // Le seul balisage accepté est celui que le service écrit lui-même.
    const markup = [...html.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b/g)].map((m) => m[1].toLowerCase());
    expect(markup.length).toBeGreaterThan(0);
    for (const tag of markup) expect(ALLOWED_TAGS.has(tag), `balise inattendue: ${tag}`).toBe(true);
    // La charge reste visible comme texte, échappée : le chevron ouvrant de la
    // charge devient « &lt; » et aucun « < » brut ne la précède.
    expect(html).toContain("&lt;");
    expect(html).not.toMatch(/<\s*(script|img|svg|iframe|style|a|b)[\s>]/i);
  });

  it("n'ouvre aucune balise active même dans un champ isolé", async () => {
    const outcome = await sendQuoteNotification(
      quote({ fullName: '"><img src=x onerror=alert(1)>', message: "<script>document.cookie</script>" }),
    );

    expect(outcome.sent).toBe(true);
    const { html } = sentMessage();
    expect(html).not.toMatch(/<img\b/i);
    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toContain('onerror=alert(1)">');
    expect(html).toContain("&quot;&gt;&lt;img src=x onerror=alert(1)&gt;");
  });

  it("conserve les accents et le texte utile du demandeur après échappement", async () => {
    const outcome = await sendQuoteNotification(
      quote({
        fullName: "Élodie N'Diaye",
        company: "Atelier « L'Écureuil » & Fils",
        message: "Merci d'envoyer le devis à l'adresse indiquée.",
      }),
    );

    expect(outcome.sent).toBe(true);
    const { html } = sentMessage();
    expect(html).toContain("Élodie N&#39;Diaye");
    expect(html).toContain("Atelier « L&#39;Écureuil » &amp; Fils");
    expect(html).toContain("Merci d&#39;envoyer le devis à l&#39;adresse indiquée.");
  });
});

describe("pièce jointe refusée (#193)", () => {
  // `QuoteEmailData` ne porte aucune pièce jointe : le formulaire Contact n'en
  // accepte pas, et la notification interne ne doit jamais en transmettre.
  it("n'ajoute ni PDF, ni XLSX, ni pièce jointe au message remis", async () => {
    const outcome = await sendQuoteNotification(
      quote({ message: "Message avec pièce jointe /tmp/facture.pdf ?" }),
    );

    expect(outcome.sent).toBe(true);
    const message = sentMessage();
    expect(message).not.toHaveProperty("pdf");
    expect(message).not.toHaveProperty("xlsx");
    expect(message).not.toHaveProperty("pdfFilename");
    expect(Object.keys(message).sort()).toEqual(["enabled", "html", "replyTo", "subject", "to"]);
  });

  it("transmet une charge utile sans balise de pièce jointe dans le corps", async () => {
    const outcome = await sendQuoteNotification(
      quote({ message: 'Voir <a href="file:///tmp/facture.pdf">facture.pdf</a>' }),
    );

    expect(outcome.sent).toBe(true);
    const { html } = sentMessage();
    expect(html).not.toContain("<a href");
    expect(html).toContain("&lt;a href=&quot;file:///tmp/facture.pdf&quot;&gt;");
  });
});

describe("désactivation du canal (#193)", () => {
  it("ne remet rien quand le canal des demandes de devis est désactivé", async () => {
    mocks.readStoredSettings.mockResolvedValue({
      "email.recipient": OFFICE,
      "email.notify.quotes": "false",
    });

    const outcome = await sendQuoteNotification(quote());

    expect(outcome).toEqual({
      sent: false,
      reason: "disabled",
      detail: "Cette notification est désactivée dans les réglages e-mail.",
    });
    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });

  it("ne se rabat pas sur un autre canal ni sur un autre destinataire quand la notification est coupée", async () => {
    mocks.readStoredSettings.mockResolvedValue({
      "email.recipient": OFFICE,
      "email.notify.quotes": "false",
      "email.notify.returns": "true",
      "email.notify.newOrders": "true",
    });

    await expect(sendQuoteNotification(quote())).resolves.toMatchObject({
      sent: false,
      reason: "disabled",
    });
    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });

  it("reste en défaut actif quand le réglage du canal est absent", async () => {
    mocks.readStoredSettings.mockResolvedValue({ "email.recipient": OFFICE });

    const outcome = await sendQuoteNotification(quote());

    expect(outcome.sent).toBe(true);
    expect(sentMessage().enabled).toBe(true);
  });
});

describe("destinataire invalide (#193)", () => {
  /**
   * Un réglage `email.recipient` hors des deux boîtes internes validées est
   * écarté par `officeRecipient`, qui renvoie alors une chaîne vide. Corrigé
   * (BH-1) : `sendQuoteNotification` refuse ce destinataire vide avant le
   * transport, qui n'est donc jamais appelé avec une enveloppe sans adresse.
   */
  const rejected = ["attacker@example.test", "pas-une-adresse", "contact@", "@semelsavunma.com.tr"];

  it.each(rejected)("écarte la boîte « %s » avant le transport", async (office) => {
    mocks.readStoredSettings.mockResolvedValue({ "email.recipient": office });

    const outcome = await sendQuoteNotification(quote());

    expect(outcome).toEqual({
      sent: false,
      reason: "not_configured",
      detail: "Aucune boîte interne validée pour la notification.",
    });
    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });

  it.each(["", "   "])(
    "retombe sur la boîte interne par défaut quand le réglage est « %s »",
    async (office) => {
      mocks.readStoredSettings.mockResolvedValue({ "email.recipient": office });

      const outcome = await sendQuoteNotification(quote());

      expect(outcome.sent).toBe(true);
      expect(sentMessage().to).toEqual(["info@semelsavunma.com.tr"]);
    },
  );

  it("n'atteint jamais une boîte externe quand le transport valide l'adresse", async () => {
    // Le transport simulé imite ici `prepareMail` : une liste de destinataires
    // vide est refusée. Le correctif doit rendre ce rejet impossible.
    mocks.submitLocal.mockImplementation(async (message: { to: string[] }) => {
      const [address] = message.to;
      if (!address) throw new Error("Destinataire manquant");
      return "message-id-fictif-5";
    });
    mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "attacker@example.test" });

    const outcome = await sendQuoteNotification(quote());

    expect(outcome).toEqual({
      sent: false,
      reason: "not_configured",
      detail: "Aucune boîte interne validée pour la notification.",
    });
    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });

  it("remplace l'ancienne boîte d'information par la boîte interne validée", async () => {
    mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "info@semelsavunma.com" });

    const outcome = await sendQuoteNotification(quote());

    expect(outcome.sent).toBe(true);
    expect(sentMessage().to).toEqual(["info@semelsavunma.com.tr"]);
  });

  it("accepte les deux seules boîtes internes validées", async () => {
    for (const office of ["contact@semelsavunma.com.tr", "info@semelsavunma.com.tr"]) {
      vi.clearAllMocks();
      mocks.localReady.mockReturnValue(true);
      mocks.submitLocal.mockResolvedValue("message-id-fictif-3");
      mocks.readStoredSettings.mockResolvedValue({ "email.recipient": office });

      await expect(sendQuoteNotification(quote())).resolves.toMatchObject({ sent: true });
      expect(sentMessage().to).toEqual([office]);
    }
  });

  it("n'utilise pas l'adresse du demandeur comme destinataire du bureau", async () => {
    mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "attacker@example.test" });

    const outcome = await sendQuoteNotification(quote({ email: "demandeur@example.test" }));

    // Aucun envoi : l'adresse du demandeur n'est jamais promue destinataire.
    expect(outcome.sent).toBe(false);
    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });

  it("garde l'adresse du demandeur en Reply-To seulement, jamais en destinataire", async () => {
    const outcome = await sendQuoteNotification(quote({ email: "demandeur@example.test" }));

    expect(outcome.sent).toBe(true);
    const message = sentMessage();
    expect(message.to).toEqual([OFFICE]);
    expect(message.replyTo).toBe("demandeur@example.test");
  });
});

describe("erreur du transport simulé (#193)", () => {
  it("remonte provider_error quand la remise au VDS échoue", async () => {
    mocks.submitLocal.mockRejectedValue(new Error("SMTP 451 — relais local saturé"));

    const outcome = await sendQuoteNotification(quote());

    expect(outcome).toEqual({
      sent: false,
      reason: "provider_error",
      detail: "Remise au VDS non confirmée. Vérifier la file avant de réessayer.",
    });
    expect(mocks.submitLocal).toHaveBeenCalledOnce();
  });

  it("ne relance pas l'envoi après un échec du transport", async () => {
    mocks.submitLocal.mockRejectedValue(new Error("délai dépassé"));

    await expect(sendQuoteNotification(quote())).resolves.toMatchObject({ sent: false });
    expect(mocks.submitLocal).toHaveBeenCalledOnce();
  });

  it("signale not_configured quand le transport est déclaré inactif", async () => {
    mocks.localReady.mockReturnValue(false);

    const outcome = await sendQuoteNotification(quote());

    expect(outcome).toEqual({
      sent: false,
      reason: "not_configured",
      detail: "Messagerie VDS inactive.",
    });
    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });

  it("n'émet aucun avertissement console quand la remise réussit", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(sendQuoteNotification(quote())).resolves.toMatchObject({ sent: true });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("même garde pour les autres notifications internes (BH-1)", () => {
  const order = {
    reference: "CMD-FICTIVE-1",
    customerName: "Claire Fictive",
    customerEmail: "client@example.test",
    locale: "fr",
  };
  const ret = {
    email: "client@example.test",
    orderReference: "CMD-FICTIVE-1",
    kind: "return",
    locale: "fr",
    reference: "RET-2026-AAAAAA",
  };

  it.each(["attacker@example.test", "pas-une-adresse", "contact@", "@semelsavunma.com.tr"])(
    "la nouvelle commande refuse la boîte « %s » avant le transport",
    async (office) => {
      mocks.readStoredSettings.mockResolvedValue({ "email.recipient": office });

      const outcome = await sendNewOrderNotification(order);

      expect(outcome).toEqual({
        sent: false,
        reason: "not_configured",
        detail: "Aucune boîte interne validée pour la notification.",
      });
      expect(mocks.submitLocal).not.toHaveBeenCalled();
    },
  );

  it.each(["attacker@example.test", "pas-une-adresse", "contact@", "@semelsavunma.com.tr"])(
    "le retour / annulation refuse la boîte « %s » avant le transport",
    async (office) => {
      mocks.readStoredSettings.mockResolvedValue({ "email.recipient": office });

      const outcome = await sendReturnNotification(ret);

      expect(outcome).toEqual({
        sent: false,
        reason: "not_configured",
        detail: "Aucune boîte interne validée pour la notification.",
      });
      expect(mocks.submitLocal).not.toHaveBeenCalled();
    },
  );

  it("n'envoie plus rien, même quand le canal est actif et le transport prêt", async () => {
    mocks.readStoredSettings.mockResolvedValue({
      "email.recipient": "attacker@example.test",
      "email.notify.newOrders": "true",
      "email.notify.returns": "true",
    });

    await expect(sendNewOrderNotification(order)).resolves.toMatchObject({ sent: false });
    await expect(sendReturnNotification(ret)).resolves.toMatchObject({ sent: false });
    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });

  it("garde le destinataire validé pour la nouvelle commande et le retour", async () => {
    await expect(sendNewOrderNotification(order)).resolves.toMatchObject({ sent: true });
    expect(sentMessage().to).toEqual([OFFICE]);
    expect(sentMessage().replyTo).toBe("client@example.test");

    vi.clearAllMocks();
    mocks.localReady.mockReturnValue(true);
    mocks.submitLocal.mockResolvedValue("message-id-fictif-6");
    mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "info@semelsavunma.com.tr" });

    await expect(sendReturnNotification(ret)).resolves.toMatchObject({ sent: true });
    expect(sentMessage().to).toEqual(["info@semelsavunma.com.tr"]);
  });

  it("n'atteint jamais la boîte du client comme destinataire du bureau", async () => {
    mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "attacker@example.test" });

    await sendNewOrderNotification(order);
    await sendReturnNotification(ret);

    expect(mocks.submitLocal).not.toHaveBeenCalled();
  });
});

it("bloque aussi le diagnostic et les inscriptions si la boîte de destination est refusée", async () => {
  mocks.readStoredSettings.mockResolvedValue({ "email.recipient": "invalid@example.test" });
  await expect(sendTestEmail()).resolves.toMatchObject({sent:false, reason:"not_configured"});
  await notifySignup();
  expect(mocks.submitLocal).not.toHaveBeenCalled();
});

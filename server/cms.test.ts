import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { makeCaller } from "./_core/test-caller";

// Le routeur CMS ne dépend que de ./cms (couche données) : on la mocke pour
// tester le contrat exposé — validation des entrées, garde admin, forme des
// réponses — sans base de données.
vi.mock("./_core/auth", () => {
  class AuthError extends Error {}
  return {
    authProvider: () => ({ login: vi.fn(), logout: vi.fn(), getSession: vi.fn() }),
    registerLocalUser: vi.fn(),
    AuthError,
    EmailTakenError: class EmailTakenError extends AuthError {},
  };
});

// `./cms` importe le driver réel (`./_core/db`), qui ouvre un pool de
// connexions dès le chargement. Sans ce mock, ce pool entre en concurrence avec
// ceux des tests d'infrastructure exécutés en parallèle et les fait échouer.
vi.mock("./_core/db", () => ({
  db: {},
  atomic: vi.fn(),
  closeDb: vi.fn(),
}));

vi.mock("./services/email", () => ({
  emailConfigured: () => false,
  quoteRecipient: () => "info@semelsavunma.com",
  sendQuoteNotification: vi.fn(),
  sendOrderStatusEmail: vi.fn(),
}));

vi.mock("./db", () => ({
  ORDER_STATUSES: ["new", "confirmed", "in_production", "shipped", "delivered", "cancelled"],
  createQuote: vi.fn(),
  markQuoteEmail: vi.fn(),
  recentQuoteCount: vi.fn(async () => 0),
  listQuotes: vi.fn(async () => []),
  quoteStats: vi.fn(async () => ({ new: 0, read: 0, quoted: 0, closed: 0 })),
  listOrdersByUser: vi.fn(async () => []),
  listAllOrders: vi.fn(async () => []),
  getOrderById: vi.fn(async () => null),
  createOrder: vi.fn(),
  updateOrderStatus: vi.fn(),
  orderStats: vi.fn(async () => ({})),
  listProducts: vi.fn(async () => []),
  listAllProducts: vi.fn(async () => []),
  getProductByCode: vi.fn(async () => null),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
  productCategories: vi.fn(async () => []),
}));

// `vi.mock` est hissé au-dessus des imports : les mocks doivent donc être créés
// dans `vi.hoisted` pour exister au moment où la fabrique s'exécute.
const mocks = vi.hoisted(() => ({
  saveContentBatch: vi.fn(async () => ({ saved: 1, changed: 1 })),
  listAllContent: vi.fn(async () => [
    { key: "hero.title1", locale: "fr", value: "Pièces critiques.", kind: "text" },
  ]),
  listPublishedPages: vi.fn(async () => [
    {
      slug: "home",
      path: "/",
      inNav: true,
      sortOrder: 0,
      titleFr: "Accueil",
      titleEn: "Home",
      titleAr: "الرئيسية",
      titleTr: "Ana Sayfa",
      titleRu: "Главная",
      titleUk: "Головна",
      seoTitleFr: null,
      seoTitleEn: null,
      seoTitleAr: null,
      seoTitleTr: null,
      seoTitleRu: null,
      seoTitleUk: null,
      seoDescFr: null,
      seoDescEn: null,
      seoDescAr: null,
      seoDescTr: null,
      seoDescRu: null,
      seoDescUk: null,
    },
  ]),
  listSettings: vi.fn(async () => [
    { key: "contact.email", value: "info@semelsavunma.com", label: "E-mail", group: "contact", kind: "email" },
  ]),
  saveSettings: vi.fn(async () => ({ saved: 1, changed: 1 })),
  listMedia: vi.fn(async () => []),
  createPage: vi.fn(async () => ({ id: "p1", slug: "news" })),
  deletePage: vi.fn(async () => true),
  cmsStats: vi.fn(async () => ({ content: 1, pages: 1, media: 0, settings: 1, revisions: 0 })),
}));

const { saveContentBatch, createPage, deletePage, saveSettings } = mocks;

vi.mock("./cms", async () => {
  const actual = await vi.importActual<typeof import("./cms")>("./cms");
  return { ...actual, ...mocks };
});

const ADMIN = { id: "11111111-1111-4111-8111-111111111111", email: "admin@semelsavunma.com", name: "Admin", locale: "fr", role: "admin" as const };
const USER = { id: "22222222-2222-4222-8222-222222222222", email: "client@example.com", name: "Client", locale: "fr", role: "user" as const };

describe("cms router — lecture publique", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exposes content without authentication", async () => {
    const caller = makeCaller();
    const rows = await caller.cms.publicContent();
    expect(rows).toEqual([{ key: "hero.title1", locale: "fr", value: "Pièces critiques.", kind: "text" }]);
  });

  it("returns pages with the six site locales and their SEO fields", async () => {
    const caller = makeCaller();
    const [page] = await caller.cms.publicPages();
    expect(Object.keys(page.titles)).toEqual(["tr", "fr", "en", "ar", "ru", "uk"]);
    expect(page.titles.tr).toBe("Ana Sayfa");
    expect(Object.keys(page.seo)).toEqual(["tr", "fr", "en", "ar", "ru", "uk"]);
  });

  it("returns settings as a flat key/value map", async () => {
    const caller = makeCaller();
    expect(await caller.cms.publicSettings()).toEqual({ "contact.email": "info@semelsavunma.com.tr" });
  });

  it("preserves a custom inbox and never publishes mail transport settings", async () => {
    const row = { key: "contact.email", value: "team@example.org", label: "E-mail", group: "contact", kind: "email" };
    mocks.listSettings.mockResolvedValueOnce([row, { ...row, key: "smtp.user", group: "email" }]);
    expect(await makeCaller().cms.publicSettings()).toEqual({ "contact.email": row.value });
  });

  it("exposes only public setting groups, hiding SEO, commercial and mail settings", async () => {
    const base = { value: "x", label: "X", kind: "text" };
    mocks.listSettings.mockResolvedValueOnce([
      { ...base, key: "company.name", value: "Semel Savunma", group: "company" },
      { ...base, key: "reviews.googleUrl", value: "https://example.org/review", group: "reviews" },
      { ...base, key: "seo.googleVerification", value: "secret-token", group: "seo" },
      { ...base, key: "commercial.offerValidityDays", value: "30", group: "commercial" },
      { ...base, key: "email.recipient", value: "private@example.org", group: "email" },
    ]);
    expect(await makeCaller().cms.publicSettings()).toEqual({
      "company.name": "Semel Savunma",
      "reviews.googleUrl": "https://example.org/review",
    });
  });

  it("hides the Stock iOS link from visitors and other roles, and shows it to the admin", async () => {
    const base = { value: "x", label: "X", kind: "url", group: "company" };
    const iosRows = () => [
      { ...base, key: "mobile.appStoreUrl", value: "https://apps.apple.com/app/semel-client/id6500000000" },
      { ...base, key: "mobile.stockAppStoreUrl", value: "https://testflight.apple.com/join/AbCdEf123456" },
    ];
    // Visiteur puis client : le lien Stock n'est jamais servi à ces rôles.
    for (const user of [null, USER]) {
      mocks.listSettings.mockResolvedValueOnce(iosRows());
      expect(await makeCaller(user ? { user } : {}).cms.publicSettings()).toEqual({
        "mobile.appStoreUrl": "https://apps.apple.com/app/semel-client/id6500000000",
      });
    }
    // L'administration, elle, voit les deux liens pour pouvoir les éditer.
    mocks.listSettings.mockResolvedValueOnce(iosRows());
    expect(await makeCaller({ user: ADMIN }).cms.publicSettings()).toEqual({
      "mobile.appStoreUrl": "https://apps.apple.com/app/semel-client/id6500000000",
      "mobile.stockAppStoreUrl": "https://testflight.apple.com/join/AbCdEf123456",
    });
  });
});

describe("cms router — écriture réservée à l'admin", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects an anonymous write", async () => {
    const caller = makeCaller();
    await expect(
      caller.cms.saveContent({ items: [{ key: "hero.title1", locale: "fr", value: "x" }] }),
    ).rejects.toBeInstanceOf(TRPCError);
    expect(saveContentBatch).not.toHaveBeenCalled();
  });

  it("rejects a signed-in non-admin", async () => {
    const caller = makeCaller({ user: USER });
    await expect(
      caller.cms.saveContent({ items: [{ key: "hero.title1", locale: "fr", value: "x" }] }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(saveContentBatch).not.toHaveBeenCalled();
  });

  it("saves as admin and attributes the revision to the caller", async () => {
    const caller = makeCaller({ user: ADMIN });
    const res = await caller.cms.saveContent({
      items: [{ key: "hero.title1", locale: "fr", value: "Nouveau titre", pageSlug: "home", section: "hero" }],
    });
    expect(res).toEqual({ saved: 1, changed: 1 });
    expect(saveContentBatch).toHaveBeenCalledWith(
      [expect.objectContaining({ key: "hero.title1", locale: "fr", value: "Nouveau titre" })],
      { id: ADMIN.id, email: ADMIN.email },
    );
  });

  it("accepts every one of the three site locales", async () => {
    const caller = makeCaller({ user: ADMIN });
    for (const locale of ["tr", "fr", "ar"] as const) {
      await caller.cms.saveContent({ items: [{ key: "hero.title1", locale, value: "v" }] });
    }
    expect(saveContentBatch).toHaveBeenCalledTimes(3);
  });

  it("rejects an unknown locale", async () => {
    const caller = makeCaller({ user: ADMIN });
    await expect(
      // @ts-expect-error — on teste justement une valeur hors du type
      caller.cms.saveContent({ items: [{ key: "hero.title1", locale: "de", value: "v" }] }),
    ).rejects.toBeInstanceOf(TRPCError);
  });

  it("rejects an empty batch", async () => {
    const caller = makeCaller({ user: ADMIN });
    await expect(caller.cms.saveContent({ items: [] })).rejects.toBeInstanceOf(TRPCError);
  });

  it("validates the page slug format", async () => {
    const caller = makeCaller({ user: ADMIN });
    await expect(
      caller.cms.createPage({ slug: "Not A Slug", path: "/x", titleFr: "X" }),
    ).rejects.toBeInstanceOf(TRPCError);
    expect(createPage).not.toHaveBeenCalled();
  });

  it("validates that a page path starts with a slash", async () => {
    const caller = makeCaller({ user: ADMIN });
    await expect(
      caller.cms.createPage({ slug: "news", path: "news", titleFr: "X" }),
    ).rejects.toBeInstanceOf(TRPCError);
  });

  it("refuses to delete a system page", async () => {
    deletePage.mockRejectedValueOnce(new Error("Une page système ne peut pas être supprimée."));
    const caller = makeCaller({ user: ADMIN });
    await expect(
      caller.cms.deletePage({ id: "33333333-3333-4333-8333-333333333333" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("exposes dashboard counters to the admin only", async () => {
    const anon = makeCaller();
    await expect(anon.cms.stats()).rejects.toBeInstanceOf(TRPCError);
    const admin = makeCaller({ user: ADMIN });
    expect(await admin.cms.stats()).toMatchObject({ content: 1, pages: 1 });
  });

  it("saves chosen Play Store / App Store links for the client portal and rejects unsafe URLs", async () => {
    const caller = makeCaller({ user: ADMIN });
    await caller.cms.savePublicSearchSettings({ items: [
      { key: "mobile.playStoreUrl", value: "https://play.google.com/store/apps/details?id=com.semelsavunma.client", label: null, group: "company", kind: "url" },
      { key: "mobile.appStoreUrl", value: "", label: null, group: "company", kind: "url" },
    ] });
    expect(saveSettings).toHaveBeenCalledWith([
      expect.objectContaining({ key: "mobile.playStoreUrl", value: "https://play.google.com/store/apps/details?id=com.semelsavunma.client" }),
      expect.objectContaining({ key: "mobile.appStoreUrl", value: "" }),
    ], { id: ADMIN.id, email: ADMIN.email });

    await expect(caller.cms.savePublicSearchSettings({ items: [
      { key: "mobile.appStoreUrl", value: "https://evil.example/app", label: null, group: "company", kind: "url" },
    ] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("compares a partial update to the other stored iOS application across localized store links", async () => {
    const caller = makeCaller({ user: ADMIN });
    mocks.listSettings.mockResolvedValueOnce([{
      key:"mobile.appStoreUrl", value:"https://apps.apple.com/app/client/id6500000000", label:"iOS", kind:"url", group:"company",
    }]);
    await expect(caller.cms.savePublicSearchSettings({items:[{
      key:"mobile.stockAppStoreUrl", value:"https://apps.apple.com/tr/app/stok/id6500000000/",
    }]})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(saveSettings).not.toHaveBeenCalled();
  });

  it("accepts one distinct iOS link per application and refuses to share or spoof one", async () => {
    const caller = makeCaller({ user: ADMIN });
    const client = "https://apps.apple.com/app/semel-client/id6500000000";
    const stock = "https://testflight.apple.com/join/AbCdEf123456";
    await caller.cms.savePublicSearchSettings({ items: [
      { key: "mobile.appStoreUrl", value: client, label: null, group: "company", kind: "url" },
      { key: "mobile.stockAppStoreUrl", value: stock, label: null, group: "company", kind: "url" },
    ] });
    expect(saveSettings).toHaveBeenLastCalledWith([
      expect.objectContaining({ key: "mobile.appStoreUrl", value: client }),
      expect.objectContaining({ key: "mobile.stockAppStoreUrl", value: stock }),
    ], { id: ADMIN.id, email: ADMIN.email });

    // Un seul lien iOS pour deux applications : refusé, l'admin doit les distinguer.
    await expect(caller.cms.savePublicSearchSettings({ items: [
      { key: "mobile.appStoreUrl", value: client, label: null, group: "company", kind: "url" },
      { key: "mobile.stockAppStoreUrl", value: client, label: null, group: "company", kind: "url" },
    ] })).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // Une destination non officielle ou qui n'identifie pas une application est refusée.
    for (const bad of [
      "https://evil.example/app",
      "http://apps.apple.com/app/id6500000000",
      "https://testflight.apple.com/join/",
      "https://apps.apple.com/search",
    ]) {
      await expect(caller.cms.savePublicSearchSettings({ items: [
        { key: "mobile.stockAppStoreUrl", value: bad, label: null, group: "company", kind: "url" },
      ] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }

    // Vider les deux liens reste permis : c'est le repli explicite de l'écran.
    await caller.cms.savePublicSearchSettings({ items: [
      { key: "mobile.appStoreUrl", value: "", label: null, group: "company", kind: "url" },
      { key: "mobile.stockAppStoreUrl", value: "", label: null, group: "company", kind: "url" },
    ] });
    expect(saveSettings).toHaveBeenLastCalledWith([
      expect.objectContaining({ key: "mobile.appStoreUrl", value: "" }),
      expect.objectContaining({ key: "mobile.stockAppStoreUrl", value: "" }),
    ], { id: ADMIN.id, email: ADMIN.email });
  });
});

describe("vehicle showcase", () => {
  const config = { mode: "both" as const, featured: "leo" as const, enabled: ["m60" as const] };
  it("exposes just validated fields and restores the classic hero for broken data", async () => {
    const row = { key: "showcase.vehicles", group: "showcase", value: JSON.stringify(config), label: "View", kind: "text" };
    for (const value of [row.value, "bad json", '{"mode":"interactive"}', JSON.stringify({...config, private:42})]) {
      mocks.listSettings.mockResolvedValueOnce([{...row,value},{...row,key:"private"}]);
      expect(await makeCaller().cms.publicSettings()).toEqual({
        [row.key]: value === row.value ? value : JSON.stringify({mode:"classic",featured:"m60",enabled:[]}),
      });
    }
  });
  it("reserves audited changes to the super admin and refuses invalid models and raw edits", async () => {
    const caller = makeCaller({user:ADMIN});
    try {
      vi.stubEnv("SUPER_ADMIN_ID","another");
      await expect(caller.cms.saveVehicleDisplay(config)).rejects.toMatchObject({code:"FORBIDDEN"});
      await expect(makeCaller().cms.saveVehicleDisplay(config)).rejects.toMatchObject({code:"UNAUTHORIZED"});
      vi.stubEnv("SUPER_ADMIN_ID",ADMIN.id);
      await expect(caller.cms.saveVehicleDisplay({...config,enabled:["leo","leo"]})).rejects.toMatchObject({code:"BAD_REQUEST"});
      await expect(caller.cms.saveVehicleDisplay({...config,featured:"unsafe" as never})).rejects.toMatchObject({code:"BAD_REQUEST"});
      await expect(caller.cms.saveSettings({items:[{key:"showcase.vehicles",value:"{}"}]})).rejects.toMatchObject({code:"BAD_REQUEST"});
      await expect(caller.cms.saveVehicleDisplay({...config,renderer:"foreign" as never})).rejects.toMatchObject({code:"BAD_REQUEST"});
      await caller.cms.saveVehicleDisplay({...config,renderer:"studio"});
      await caller.cms.saveVehicleDisplay({ ...config, mode: "stacked" });
      expect(saveSettings).toHaveBeenCalledWith([expect.objectContaining({
        key: "showcase.vehicles", value: JSON.stringify({ ...config, mode: "stacked" }),
      })], expect.objectContaining({ id: ADMIN.id }));
      await caller.cms.saveVehicleDisplay(config);
      expect(saveSettings).toHaveBeenCalledWith([{key:"showcase.vehicles",value:JSON.stringify(config),group:"showcase",kind:"text"}],
        {id:ADMIN.id,email:ADMIN.email});
    } finally { vi.unstubAllEnvs(); }
  });

  // ── Lot DN · Hero : choix par emplacement ────────────────────────────────
  it("exposes les choix par emplacement avec la présentation publique", async () => {
    const slots = {
      production: { showcase: true },
      tiles: { m113: { showcase: true }, m60: { media: { kind: "image", url: "/images/exemple.jpg" } } },
    };
    const row = { key: "showcase.vehicles", group: "showcase", value: JSON.stringify(config), label: "View", kind: "text" };
    const slotsRow = { ...row, key: "showcase.hero.slots", value: JSON.stringify(slots) };
    mocks.listSettings.mockResolvedValueOnce([row, slotsRow, { ...row, key: "private" }]);
    expect(await makeCaller().cms.publicSettings()).toEqual({
      [row.key]: JSON.stringify(config),
      "showcase.hero.slots": JSON.stringify(slots),
    });
    // Une valeur de médias abîmée retombe sur « aucun choix » sans casser la page.
    mocks.listSettings.mockResolvedValueOnce([row, { ...slotsRow, value: "bad json" }]);
    expect(await makeCaller().cms.publicSettings()).toEqual({
      [row.key]: JSON.stringify(config),
      "showcase.hero.slots": "{}",
    });
  });

  it("enregistre les choix par emplacement sous leur propre clé, et seulement s'ils sont envoyés", async () => {
    const caller = makeCaller({ user: ADMIN });
    try {
      vi.stubEnv("SUPER_ADMIN_ID", ADMIN.id);
      const slots = { production: { showcase: true }, tiles: { m88: { showcase: true } } };
      await caller.cms.saveVehicleDisplay({ ...config, slots });
      expect(saveSettings).toHaveBeenLastCalledWith([
        { key: "showcase.vehicles", value: JSON.stringify(config), group: "showcase", kind: "text" },
        { key: "showcase.hero.slots", value: JSON.stringify(slots), group: "showcase", kind: "text" },
      ], { id: ADMIN.id, email: ADMIN.email });
      // Sans `slots`, la présentation seule est écrite : aucune ligne ajoutée.
      await caller.cms.saveVehicleDisplay(config);
      expect(saveSettings).toHaveBeenLastCalledWith([
        { key: "showcase.vehicles", value: JSON.stringify(config), group: "showcase", kind: "text" },
      ], { id: ADMIN.id, email: ADMIN.email });
    } finally { vi.unstubAllEnvs(); }
  });

  it("refuse une adresse de média exécutable et une clé d'emplacement inconnue", async () => {
    const caller = makeCaller({ user: ADMIN });
    try {
      vi.stubEnv("SUPER_ADMIN_ID", ADMIN.id);
      await expect(caller.cms.saveVehicleDisplay({
        ...config,
        slots: { tiles: { m113: { media: { kind: "image", url: "javascript:alert(1)" } } } },
      })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(caller.cms.saveVehicleDisplay({
        ...config,
        slots: { tiles: { inconnu: { showcase: true } } } as never,
      })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      // Et la clé des emplacements n'est pas modifiable par le réglage brut.
      await expect(caller.cms.saveSettings({ items: [{ key: "showcase.hero.slots", value: "{}" }] }))
        .rejects.toMatchObject({ code: "BAD_REQUEST" });
    } finally { vi.unstubAllEnvs(); }
  });

  it("réserve les choix par emplacement au super administrateur", async () => {
    const slots = { tiles: { m113: { showcase: true } } };
    try {
      vi.stubEnv("SUPER_ADMIN_ID", "another");
      await expect(makeCaller({ user: ADMIN }).cms.saveVehicleDisplay({ ...config, slots }))
        .rejects.toMatchObject({ code: "FORBIDDEN" });
      vi.stubEnv("SUPER_ADMIN_ID", ADMIN.id);
      await expect(makeCaller({ user: USER }).cms.saveVehicleDisplay({ ...config, slots }))
        .rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(makeCaller().cms.saveVehicleDisplay({ ...config, slots }))
        .rejects.toMatchObject({ code: "UNAUTHORIZED" });
    } finally { vi.unstubAllEnvs(); }
  });
});

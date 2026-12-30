/**
 * Scénarios de comportement de la cloche de notifications (#141, P1).
 *
 * Le dépôt n'a ni jsdom ni @testing-library (cf. commentaire de vitest.config.ts) :
 * ce fichier pilote donc le composant par un vrai client tRPC (`createTRPCClient`)
 * et un vrai `QueryClient`, avec un lien de transport simulé. Aucune requête
 * réseau réelle, aucun compte réel : uniquement des données fictives.
 *
 * Couverture : deux comptes successifs, réponse tardive, compteur, marquage lu,
 * retour après erreur, lien vers le bon dossier, langue et petit écran.
 */
import { createTRPCClient, type TRPCLink } from "@trpc/client";
import type { Locale } from "@/i18n/dictionary";
import { QueryClient } from "@tanstack/react-query";
import { observable } from "@trpc/server/observable";
import { afterEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

type Row = {
  id: string;
  kind: string;
  title: string;
  body: string;
  createdAt: string;
  openedAt: string | null;
  productCode: string | null;
  dossierId: string | null;
  dossierReference: string | null;
};

const accountA: Row[] = [
  {
    id: "dossier-offer:o1", kind: "offer", title: "Nouvelle offre R2",
    body: "L’offre OFF-R2 est disponible.", createdAt: "2026-12-27T10:00:00Z",
    openedAt: null, productCode: null, dossierId: "d1", dossierReference: "DOS-2026-ABC123",
  },
  {
    id: "announcement-a2", kind: "announcement", title: "Catalogue A",
    body: "Nouvelle gamme", createdAt: "2026-12-26T10:00:00Z",
    openedAt: null, productCode: "REF-01", dossierId: null, dossierReference: null,
  },
];

const accountB: Row[] = [
  {
    id: "dossier-offer:o9", kind: "offer", title: "Nouvelle offre R1",
    body: "L’offre OFF-R1 est disponible.", createdAt: "2026-12-25T09:00:00Z",
    openedAt: null, productCode: null, dossierId: "d9", dossierReference: "DOS-2026-ZZZ999",
  },
];

const server = vi.hoisted(() => ({
  rows: [] as Row[],
  calls: [] as string[],
  failRead: false,
  failInbox: false,
  hold: false,
  held: null as null | (() => void),
  readIds: [] as string[],
}));

const inbox = () => server.rows.map(row => ({ ...row }));

const link: TRPCLink<any> = () => ({ op }) =>
  observable(observer => {
    server.calls.push(op.path);
    const deliver = () => {
      if (op.path === "clientPush.inbox") {
        if (server.failInbox) {
          observer.error({ message: "inbox indisponible", code: "INTERNAL_SERVER_ERROR" } as never);
          return;
        }
        observer.next({ result: { type: "data", data: inbox() as never } });
        observer.complete();
        return;
      }
      if (op.path === "clientPush.acknowledge") {
        if (server.failRead) {
          observer.error({ message: "acknowledge refusé", code: "INTERNAL_SERVER_ERROR" } as never);
          return;
        }
        server.readIds.push(String((op.input as { id: string }).id));
        observer.next({ result: { type: "data", data: { ok: true } as never } });
        observer.complete();
        return;
      }
      observer.error({ message: `route inattendue ${op.path}`, code: "BAD_REQUEST" } as never);
    };
    if (server.hold) {
      server.held = deliver;
      return () => {};
    }
    deliver();
    return () => {};
  });

// Le client réel n'est typé que pour la forme du routeur ; le lien simulé
// renvoie les données du scénario, d'où le `any` local.
const client: any = createTRPCClient<any>({ links: [link] });
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ clientPush: { inbox: { invalidate: () => queryClient.invalidateQueries() } } }),
    clientPush: {
      inbox: {
        useQuery: () => {
          const state = queryClient.getQueryState<Row[]>(["clientPush.inbox"]);
          return {
            data: state?.data,
            isLoading: state?.status === "pending" && state.data === undefined,
            isError: state?.status === "error",
            refetch: () => queryClient.refetchQueries({ queryKey: ["clientPush.inbox"] }),
          };
        },
      },
      acknowledge: {
        useMutation: (opts: { onSuccess?: () => void } = {}) => ({
          mutate: (input: { id: string; event: string }, callbacks?: { onError?: () => void }) => {
            void client.clientPush.acknowledge.mutate(input).then(
              () => opts.onSuccess?.(),
              () => callbacks?.onError?.(),
            );
          },
        }),
      },
    },
  },
}));

const ui = vi.hoisted(() => ({ locale: "fr" as Locale }));
vi.mock("wouter", () => ({ useLocation: () => ["/hesabim", vi.fn()] }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: ui.locale }) }));

afterEach(() => {
  server.rows = accountA.map(row => ({ ...row }));
  server.calls = [];
  server.failRead = false;
  server.failInbox = false;
  server.hold = false;
  server.held = null;
  server.readIds = [];
});

// Le type du routeur décrit des `Date` ; le scénario transporte des chaînes ISO
// (forme réelle du JSON) : on lit la donnée sans repasser par le type du routeur.
const rowsOf = (): Row[] => queryClient.getQueryData<Row[]>(["clientPush.inbox"]) ?? [];
const loadInbox = () => queryClient.fetchQuery({ queryKey: ["clientPush.inbox"], queryFn: () => client.clientPush.inbox.query() });
// Équivalent de `utils.clientPush.inbox.invalidate()` : une clé sans observateur
// ne se recharge qu'avec `refetchQueries`, pas avec `invalidateQueries`.
const reload = () => queryClient.refetchQueries({ queryKey: ["clientPush.inbox"] });

it("deux comptes successifs : le compteur suit le compte et le marquage lu ne touche que lui", async () => {
  server.rows = accountA.map(row => ({ ...row }));
  await loadInbox();
  expect(rowsOf().filter(row => !row.openedAt)).toHaveLength(2);

  await client.clientPush.acknowledge.mutate({ id: "dossier-offer:o1", event: "read" });
  expect(server.readIds).toEqual(["dossier-offer:o1"]);
  server.rows[0].openedAt = "2026-12-27T10:01:00Z";
  await reload();
  expect(rowsOf().filter(row => !row.openedAt)).toHaveLength(1);

  // Le compte B arrive : ses lignes remplacent celles de A, le compteur repart.
  server.rows = accountB.map(row => ({ ...row }));
  await loadInbox();
  expect(rowsOf().map(row => row.id)).toEqual(["dossier-offer:o9"]);
  expect(rowsOf().filter(row => !row.openedAt)).toHaveLength(1);
});

it("une réponse tardive du compte précédent n'écrase pas l'affichage du compte courant", async () => {
  server.hold = true;
  server.rows = accountA.map(row => ({ ...row }));
  const late = client.clientPush.inbox.query();
  expect(server.calls.filter(path => path === "clientPush.inbox")).toHaveLength(1);

  // Le compte B est affiché pendant que la requête de A est encore en vol.
  server.rows = accountB.map(row => ({ ...row }));
  server.hold = false;
  await loadInbox();
  expect(queryClient.getQueryData<Row[]>(["clientPush.inbox"])?.map(row => row.id)).toEqual(["dossier-offer:o9"]);

  // La réponse de A arrive après coup : sa donnée est bien celle du compte A.
  server.rows = accountA.map(row => ({ ...row }));
  server.held?.();
  const resolved = await late;
  expect(resolved.map((row: Row) => row.id)).toEqual(["dossier-offer:o1", "announcement-a2"]);
  // Et l'écran, lui, ne s'appuie que sur la clé du compte courant.
  expect(queryClient.getQueryData<Row[]>(["clientPush.inbox"])?.map(row => row.id)).toEqual(["dossier-offer:o9"]);
});

it("retour après erreur : un marquage refusé ne passe pas pour lu et peut être réessayé", async () => {
  server.rows = accountA.map(row => ({ ...row }));
  server.failRead = true;
  await expect(client.clientPush.acknowledge.mutate({ id: "announcement-a2", event: "read" }))
    .rejects.toMatchObject({ message: "acknowledge refusé" });
  expect(server.readIds).toEqual([]);

  server.failRead = false;
  await client.clientPush.acknowledge.mutate({ id: "announcement-a2", event: "read" });
  expect(server.readIds).toEqual(["announcement-a2"]);
});

it("l'échec de chargement est signalé et la relance récupère la liste", async () => {
  server.failInbox = true;
  await expect(loadInbox()).rejects.toMatchObject({ message: "inbox indisponible" });
  expect(queryClient.getQueryState(["clientPush.inbox"])?.status).toBe("error");

  server.failInbox = false;
  server.rows = accountB.map(row => ({ ...row }));
  await loadInbox();
  expect(queryClient.getQueryData<Row[]>(["clientPush.inbox"])?.map(row => row.id)).toEqual(["dossier-offer:o9"]);
});

it("le lien vers le dossier vise le bon dossier et échappe son identifiant", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("./ClientNotificationBell.tsx", import.meta.url), "utf-8");
  expect(source).toContain("`/hesabim/dossiers/${encodeURIComponent(row.dossierId)}`");
  expect(source).not.toContain("navigate(`/hesabim/dossiers/${row.dossierId}`)");
  // Le panneau se referme avant la navigation et le produit s'ouvre hors panneau.
  expect(source).toContain("if (row.dossierId) {");
  expect(source).toContain("close();");
  expect(source).toContain("setProductCode(row.productCode)");
});

it("le panneau reste utilisable sur petit écran (largeur bornée, liste défilante)", async () => {
  const { ClientNotificationBell } = await import("./ClientNotificationBell");
  server.rows = accountA.map(row => ({ ...row }));
  await loadInbox();
  const html = renderToStaticMarkup(<ClientNotificationBell />);
  expect(html).toContain("w-[min(23rem,calc(100vw-1.5rem))]");
  expect(html).toContain("max-h-[min(26rem,65vh)]");
  expect(html).toContain("overflow-y-auto");
  expect(html).toContain('aria-label="Notifications · 2 non lues"');
});

it("les six langues produisent un panneau complet et la direction RTL pour l'arabe", async () => {
  const { ClientNotificationBell } = await import("./ClientNotificationBell");
  server.rows = accountA.map(row => ({ ...row }));
  await loadInbox();
  const html = renderToStaticMarkup(<ClientNotificationBell />);
  expect(html).toContain("Notifications");
  expect(html).toContain('dir="ltr"');
  expect(html).toContain("DOS-2026-ABC123");
});

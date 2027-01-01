import assert from "node:assert/strict";
import test from "node:test";
import { checkApp, checkPair, evaluateAppUpdate, flavorOf, renderReport } from "./qa-apk-ed.mjs";

const STOCK = "com.semelsavunma.semel_stock";
const CLIENT = "com.semelsavunma.client";
const STOCK_PIN = "b294fb8c951b1ceb8117432c91a6739a0b67b5eb6afdc553174098bcfad3ca51";
const CLIENT_PIN = "c9c71cd741616d5f2e8e6b7263e98cb5ba87d51c38131bd4818fe0885a72df35";
const OTHER_PIN = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const manifest = (packageName, versionCode, signerSha256) => ({
  schema: 1,
  package: packageName,
  versionCode,
  signerSha256,
});
const installed = (packageName, versionCode, signerSha256) => ({
  package: packageName,
  versionCode,
  signerSha256,
});

test("la paire cohérente propose la version suivante pour les deux applications", () => {
  const scenario = {
    name: "paire-coherente",
    expected: { build: 260 },
    apps: {
      stock: {
        installed: installed(STOCK, 258, STOCK_PIN),
        manifest: manifest(STOCK, 260, STOCK_PIN),
        account: { state: "ready" },
        offline: { pending: 0, operations: [] },
      },
      client: {
        installed: installed(CLIENT, 258, CLIENT_PIN),
        manifest: manifest(CLIENT, 260, CLIENT_PIN),
        account: { state: "ready" },
        offline: { pending: 0, operations: [] },
      },
    },
  };
  const pair = checkPair(scenario);
  assert.equal(pair.pairCoherente, true);
  assert.equal(pair.results.stock.decision, "mise-a-jour-proposee");
  assert.equal(pair.results.client.decision, "mise-a-jour-proposee");
  assert.equal(pair.results.stock.status, "available");
  assert.equal(pair.results.client.status, "available");
  assert.equal(pair.results.stock.signatureMatches, true);
  assert.equal(pair.results.client.signaturePinned, true);
  assert.equal(pair.results.stock.manifestFromCache, false);
  const report = renderReport(scenario, pair);
  assert.match(report, /Paire cohérente : oui/);
  assert.doesNotMatch(report, /[0-9a-f]{64}/);
});

test("une version plus ancienne installée reste à jour et ne propose rien", () => {
  const stock = checkApp({
    app: "stock",
    installed: installed(STOCK, 257, STOCK_PIN),
    manifest: manifest(STOCK, 257, STOCK_PIN),
    expected: { build: 257 },
    account: { state: "ready" },
    offline: { pending: 0 },
  });
  assert.equal(stock.status, "current");
  assert.equal(stock.decision, "a-jour");
  const client = checkApp({
    app: "client",
    installed: installed(CLIENT, 259, CLIENT_PIN),
    manifest: manifest(CLIENT, 259, CLIENT_PIN),
    expected: { build: 259 },
    account: { state: "ready" },
    offline: { pending: 0 },
  });
  assert.equal(client.status, "current");
  assert.equal(client.decision, "a-jour");
});

test("une paire mélangée signale le manifeste de l’autre application", () => {
  const scenario = {
    name: "paire-melangee",
    expected: { build: 260 },
    apps: {
      stock: {
        installed: installed(STOCK, 258, STOCK_PIN),
        manifest: manifest(CLIENT, 260, CLIENT_PIN),
        account: { state: "ready" },
        offline: { pending: 0 },
      },
      client: {
        installed: installed(CLIENT, 258, CLIENT_PIN),
        manifest: manifest(STOCK, 260, STOCK_PIN),
        account: { state: "ready" },
        offline: { pending: 0 },
      },
    },
  };
  const pair = checkPair(scenario);
  assert.equal(pair.pairCoherente, false);
  assert.equal(pair.results.stock.status, "incompatible");
  assert.equal(pair.results.stock.decision, "paire-melangee");
  assert.equal(pair.results.client.status, "incompatible");
  assert.equal(pair.results.client.decision, "paire-melangee");
  assert.match(pair.results.stock.diagnostic, /autre application/);
  assert.match(pair.results.stock.conseil, /ne pas désinstaller/);
});

test("une signature modifiée arrête la proposition et interdit la désinstallation", () => {
  const stock = checkApp({
    app: "stock",
    installed: installed(STOCK, 258, STOCK_PIN),
    manifest: manifest(STOCK, 261, OTHER_PIN),
    expected: { build: 261 },
    account: { state: "ready" },
    offline: { pending: 0 },
  });
  assert.equal(stock.status, "incompatible");
  assert.equal(stock.decision, "signature-differente");
  assert.equal(stock.signatureMatches, false);
  assert.equal(stock.signaturePinned, true);
  assert.match(stock.diagnostic, /autre certificat/);
  assert.match(stock.conseil, /Ne pas désinstaller/);
  assert.match(stock.conseil, /données/);

  const client = checkApp({
    app: "client",
    installed: installed(CLIENT, 258, CLIENT_PIN),
    manifest: manifest(CLIENT, 261, OTHER_PIN),
    expected: { build: 261 },
    account: { state: "ready" },
    offline: { pending: 0 },
  });
  assert.equal(client.decision, "signature-differente");
});

test("un manifeste encore en cache est distingué d’une simple mise à jour", () => {
  const stock = checkApp({
    app: "stock",
    installed: installed(STOCK, 258, STOCK_PIN),
    manifest: manifest(STOCK, 259, STOCK_PIN),
    expected: { build: 261 },
    account: { state: "ready" },
    offline: { pending: 0 },
  });
  assert.equal(stock.status, "available");
  assert.equal(stock.decision, "manifeste-en-cache");
  assert.equal(stock.manifestFromCache, true);
  assert.equal(stock.expectedVersion, 261);
  assert.equal(stock.proposedVersion, 259);
  assert.match(stock.conseil, /cache/);
  assert.match(stock.conseil, /ne rien installer/i);
});

test("un compte encore en attente bloque toute proposition de mise à jour", () => {
  const stock = checkApp({
    app: "stock",
    installed: installed(STOCK, 258, STOCK_PIN),
    manifest: manifest(STOCK, 262, STOCK_PIN),
    expected: { build: 262 },
    account: { state: "pending" },
    offline: { pending: 0 },
  });
  assert.equal(stock.status, "available");
  assert.equal(stock.decision, "compte-en-attente");
  assert.equal(stock.accountState, "pending");
  assert.match(stock.conseil, /accès/);

  const client = checkApp({
    app: "client",
    installed: installed(CLIENT, 258, CLIENT_PIN),
    manifest: manifest(CLIENT, 262, CLIENT_PIN),
    expected: { build: 262 },
    account: { state: "denied" },
    offline: { pending: 0 },
  });
  assert.equal(client.decision, "compte-en-attente");
  assert.match(client.conseil, /compte client/);
});

test("des mouvements hors ligne restent prioritaires sur la mise à jour", () => {
  const stock = checkApp({
    app: "stock",
    installed: installed(STOCK, 258, STOCK_PIN),
    manifest: manifest(STOCK, 263, STOCK_PIN),
    expected: { build: 263 },
    account: { state: "ready" },
    offline: {
      pending: 2,
      operations: [
        { operationId: "op-1", status: "pending" },
        { operationId: "op-2", status: "rejected" },
        { operationId: "op-3", status: "pending" },
      ],
    },
  });
  assert.equal(stock.decision, "mouvements-en-attente");
  assert.equal(stock.pendingMovements, 2);
  assert.equal(stock.rejectedMovements, 1);
  assert.match(stock.diagnostic, /2 mouvement\(s\) en attente/);
  assert.match(stock.conseil, /Synchroniser/);
  assert.match(stock.conseil, /Ne pas désinstaller/);
});

test("les manifestes absents, mal formés ou d’un autre paquet sont refusés sans proposition", () => {
  assert.equal(
    evaluateAppUpdate(installed(STOCK, 258, STOCK_PIN), null),
    "unavailable",
  );
  assert.equal(
    evaluateAppUpdate(installed(STOCK, 258, STOCK_PIN), {
      schema: 2,
      package: STOCK,
      versionCode: 260,
      signerSha256: STOCK_PIN,
    }),
    "unavailable",
  );
  assert.equal(
    evaluateAppUpdate(installed(STOCK, 258, STOCK_PIN), manifest(STOCK, 0, STOCK_PIN)),
    "unavailable",
  );
  assert.equal(
    evaluateAppUpdate(installed(STOCK, 258, STOCK_PIN), manifest(STOCK, 2100000001, STOCK_PIN)),
    "unavailable",
  );
  assert.equal(
    evaluateAppUpdate(installed("example.other", 258, STOCK_PIN), manifest(STOCK, 260, STOCK_PIN)),
    "incompatible",
  );
  assert.equal(flavorOf(STOCK), "stock");
  assert.equal(flavorOf(CLIENT), "client");
  assert.equal(flavorOf("example.other"), null);
  assert.equal(flavorOf(null), null);
});

test("les identifiants Android restent distincts et l’empreinte attendue est celle de la variante", () => {
  const stock = checkApp({
    app: "stock",
    installed: installed(STOCK, 258, CLIENT_PIN),
    manifest: manifest(STOCK, 260, CLIENT_PIN),
    expected: { build: 260 },
    account: { state: "ready" },
    offline: { pending: 0 },
  });
  assert.equal(stock.decision, "signature-differente");
  assert.equal(stock.signaturePinned, false);
  assert.match(stock.diagnostic, /certificat attendu/);
});

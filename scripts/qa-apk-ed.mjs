#!/usr/bin/env node
// ── SEMEL · ED · #74 et #78 — revue locale des deux APK Android ──────────────
//
//   node scripts/qa-apk-ed.mjs --scenario docs/fictif/ed-scenario.json
//   node scripts/qa-apk-ed.mjs --scenario <fichier> --out docs/qualite-apk-ed
//
// Le script compare, en lecture seule, ce qu'une application Android déclare
// installé (`installed`) à ce que le manifeste public propose (`manifest`),
// pour les deux variantes : Semel Stock et Semel Client. Il reprend
// exactement la règle de `mobile/lib/app_update_policy.dart` :
//
//   * paquet inconnu, empreinte de signature invalide ou version nulle
//     → `incompatible` (aucune proposition d'installation) ;
//   * manifeste absent, mal formé ou d'un autre schéma → `unavailable` ;
//   * manifeste d'un autre paquet ou d'un autre signataire → `incompatible` ;
//   * version strictement plus récente → `available`, sinon `current`.
//
// Le diagnostic produit est humain et hors ligne. Il distingue :
//
//   * `signature-differente`   : l'APK proposé n'est pas signé par le certificat
//                                de l'application déjà installée. Une mise à
//                                niveau Android est impossible sans perdre les
//                                données : ne jamais désinstaller, ne jamais
//                                effacer les données de l'application ;
//   * `manifeste-en-cache`     : le manifeste lu ne correspond pas à la paire
//                                publiée attendue (ancien fichier encore servi
//                                ou en cache). L'application ne doit rien
//                                installer tant que le manifeste n'est pas
//                                revalidé ; la vérification se refait après
//                                revalidation du cache ;
//   * `mouvements-en-attente`  : des opérations restent sur le téléphone. La
//                                synchronisation passe avant toute mise à jour ;
//   * `compte-en-attente`      : le compte n'a pas encore l'accès requis
//                                (Stock exige un accès magasin, Client un
//                                compte client). Aucune action de mise à jour
//                                tant que l'accès n'est pas ouvert.
//
// Le script n'écrit aucune clé, n'installe rien, ne signe rien, ne télécharge
// rien et ne modifie ni le workflow ni la publication. Il ne lit que des
// fichiers fictifs ou des manifestes publics (quatre champs : schema, package,
// versionCode, signerSha256). Les données produites sont anonymisées : aucun
// chemin, aucun jeton, aucune adresse de compte.

import fs from "node:fs";
import path from "node:path";

export const APPS = Object.freeze({
  stock: Object.freeze({
    key: "stock",
    label: "Semel Stock",
    package: "com.semelsavunma.semel_stock",
    pin: "b294fb8c951b1ceb8117432c91a6739a0b67b5eb6afdc553174098bcfad3ca51",
    access: "admin",
  }),
  client: Object.freeze({
    key: "client",
    label: "Semel Client",
    package: "com.semelsavunma.client",
    pin: "c9c71cd741616d5f2e8e6b7263e98cb5ba87d51c38131bd4818fe0885a72df35",
    access: "client",
  }),
});

export const MAX_VERSION = 2100000000;
const HEX64 = /^[0-9a-f]{64}$/;
const SHA40 = /^[0-9a-f]{40}$/;

export function flavorOf(packageName) {
  if (typeof packageName !== "string") return null;
  for (const app of Object.values(APPS)) {
    if (app.package === packageName) return app.key;
  }
  return null;
}

function validCert(value) {
  return typeof value === "string" && HEX64.test(value);
}

function validVersion(value) {
  return Number.isInteger(value) && value > 0 && value <= MAX_VERSION;
}

/**
 * Même décision que `evaluateAppUpdate` (Dart), appliquée à un manifeste
 * public ou à un manifeste fictif.
 */
export function evaluateAppUpdate(installed, manifest) {
  const packageName = installed?.package;
  if (
    typeof packageName !== "string" ||
    flavorOf(packageName) === null ||
    !validCert(installed?.signerSha256) ||
    !validVersion(installed?.versionCode)
  ) {
    return "incompatible";
  }
  if (
    manifest === null ||
    manifest === undefined ||
    typeof manifest !== "object" ||
    manifest.schema !== 1 ||
    typeof manifest.package !== "string" ||
    !validCert(manifest.signerSha256) ||
    !validVersion(manifest.versionCode)
  ) {
    return "unavailable";
  }
  if (
    manifest.package !== packageName ||
    manifest.signerSha256 !== installed.signerSha256
  ) {
    return "incompatible";
  }
  return manifest.versionCode > installed.versionCode ? "available" : "current";
}

function normalizeManifest(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) return null;
  return {
    schema: value.schema,
    package: value.package,
    versionCode: value.versionCode,
    signerSha256: value.signerSha256,
  };
}

function normalizeInstalled(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) return null;
  return {
    package: value.package,
    versionCode: value.versionCode,
    signerSha256: value.signerSha256,
  };
}

/** Manifeste attendu pour un app, déduit de la paire publiée vérifiée. */
function expectedManifest(app, expected) {
  if (!expected) return null;
  const build = expected.build ?? expected.versionCode;
  if (!validVersion(build)) return null;
  return {
    schema: 1,
    package: app.package,
    versionCode: build,
    signerSha256: app.pin,
  };
}

function sameManifest(a, b) {
  if (!a || !b) return false;
  return (
    a.schema === b.schema &&
    a.package === b.package &&
    a.versionCode === b.versionCode &&
    a.signerSha256 === b.signerSha256
  );
}

function pendingCount(offline) {
  if (!offline || typeof offline !== "object") return 0;
  if (Number.isInteger(offline.pending) && offline.pending >= 0) {
    return offline.pending;
  }
  if (Array.isArray(offline.operations)) {
    return offline.operations.filter((item) => item?.status !== "rejected")
      .length;
  }
  return 0;
}

function rejectedCount(offline) {
  if (!offline || typeof offline !== "object") return 0;
  if (Array.isArray(offline.operations)) {
    return offline.operations.filter((item) => item?.status === "rejected")
      .length;
  }
  return 0;
}

/**
 * Contrôle un seul app (stock ou client) sur des manifestes fictifs.
 *
 * `installed`     : paquet, versionCode et empreinte lus sur l'appareil.
 * `manifest`      : manifeste public réellement lu (peut être null).
 * `expected`      : paire publiée vérifiée (`build`, ou `versionCode`) ou null.
 * `account`       : état de compte (`state`: `ready` | `pending` | `denied`,
 *                   `access`: `admin` | `client`).
 * `offline`       : `{ pending, operations }` ou null.
 */
export function checkApp({
  app,
  installed,
  manifest,
  expected = null,
  account = null,
  offline = null,
}) {
  const appInfo = typeof app === "string" ? APPS[app] : app;
  if (!appInfo) throw new Error("Application inconnue");
  const installedValue = normalizeInstalled(installed);
  const manifestValue = normalizeManifest(manifest);
  const expectedValue = expectedManifest(appInfo, expected);
  const status = evaluateAppUpdate(installedValue, manifestValue);

  const signature =
    installedValue && validCert(installedValue.signerSha256)
      ? installedValue.signerSha256
      : null;
  const proposedSignature =
    manifestValue && validCert(manifestValue.signerSha256)
      ? manifestValue.signerSha256
      : null;

  const signatureDifferente =
    signature !== null &&
    proposedSignature !== null &&
    signature !== proposedSignature;
  const signatureInattendue =
    signature !== null && signature !== appInfo.pin;
  const manifesteEnCache =
    expectedValue !== null &&
    manifestValue !== null &&
    !sameManifest(manifestValue, expectedValue);
  const manifesteAbsent = manifestValue === null;
  const manifesteInvalide = manifestValue !== null && status === "unavailable";
  const compteEnAttente = account?.state === "pending";
  const compteRefuse = account?.state === "denied";
  const mouvements = pendingCount(offline);
  const rejetes = rejectedCount(offline);
  const mouvementsEnAttente = mouvements > 0 || rejetes > 0;

  const manifesteAutrePaquet =
    manifestValue !== null &&
    typeof manifestValue.package === "string" &&
    manifestValue.package !== appInfo.package;
  const manifesteAutreApplication =
    manifesteAutrePaquet && flavorOf(manifestValue.package) !== null;

  let decision;
  let diagnostic;
  let conseil;

  if (manifesteAutrePaquet) {
    decision = "paire-melangee";
    diagnostic = manifesteAutreApplication
      ? `Le manifeste lu pour ${appInfo.label} porte l’identifiant Android de l’autre application (${manifestValue.package}) : paire mélangée.`
      : `Le manifeste lu pour ${appInfo.label} porte un identifiant Android inconnu (${manifestValue.package}).`;
    conseil =
      "Ne rien installer et ne pas désinstaller : la paire publiée ne correspond pas à l’application installée. Transmettre le manifeste lu au responsable de livraison.";
  } else if (signatureDifferente || signatureInattendue) {
    decision = "signature-differente";
    diagnostic = signatureInattendue
      ? `L’application installée n’est pas signée par le certificat attendu de ${appInfo.label}.`
      : `Le manifeste propose un APK signé par un autre certificat que l’application installée (${appInfo.label}).`;
    conseil =
      "Ne pas désinstaller et ne pas effacer les données de l’application. Une mise à niveau Android n’est possible qu’avec le certificat d’origine : transmettre le cas au responsable de livraison.";
  } else if (compteEnAttente || compteRefuse) {
    decision = "compte-en-attente";
    diagnostic = compteRefuse
      ? `Le compte n’a pas l’accès ${appInfo.access === "admin" ? "magasin" : "client"} requis pour ${appInfo.label}.`
      : `Le compte est encore en attente d’ouverture d’accès pour ${appInfo.label}.`;
    conseil =
      "Ne rien installer : vérifier l’accès du compte (administration pour Stock, compte client pour Client), puis relancer la vérification.";
  } else if (mouvementsEnAttente) {
    decision = "mouvements-en-attente";
    diagnostic = `${mouvements} mouvement(s) en attente et ${rejetes} refusé(s) restent enregistrés sur ce téléphone.`;
    conseil =
      "Synchroniser ou traiter les mouvements avant toute mise à jour. Ne pas désinstaller l’application : les mouvements non synchronisés seraient perdus.";
  } else if (manifesteEnCache) {
    decision = "manifeste-en-cache";
    diagnostic = `Le manifeste lu pour ${appInfo.label} (version ${manifestValue.versionCode}) ne correspond pas à la paire publiée vérifiée (version ${expectedValue.versionCode}).`;
    conseil =
      "Ancien manifeste encore servi ou en cache : ne rien installer, faire revalider le cache du manifeste, puis relancer la vérification hors ligne.";
  } else if (manifesteAbsent) {
    decision = "manifeste-absent";
    diagnostic = `Aucun manifeste public lisible pour ${appInfo.label}.`;
    conseil =
      "Ne rien installer. La vérification pourra être relancée quand le manifeste public sera disponible.";
  } else if (manifesteInvalide) {
    decision = "manifeste-invalide";
    diagnostic = `Le manifeste de ${appInfo.label} est mal formé (schéma, paquet, version ou empreinte).`;
    conseil =
      "Ne rien installer : signaler le manifeste au responsable de livraison et conserver l’application installée.";
  } else if (status === "available") {
    decision = "mise-a-jour-proposee";
    diagnostic = `${appInfo.label} : version ${installedValue.versionCode} installée, version ${manifestValue.versionCode} proposée, même certificat.`;
    conseil =
      "Mise à jour compatible. Confirmer sur l’écran Android ; ne jamais désinstaller l’application existante.";
  } else {
    decision = "a-jour";
    diagnostic = `${appInfo.label} : version ${installedValue.versionCode} installée, aucune version plus récente.`;
    conseil = "Aucune action.";
  }

  return {
    app: appInfo.key,
    label: appInfo.label,
    package: appInfo.package,
    status,
    decision,
    diagnostic,
    conseil,
    installedVersion: installedValue?.versionCode ?? null,
    proposedVersion: manifestValue?.versionCode ?? null,
    expectedVersion: expectedValue?.versionCode ?? null,
    signatureMatches: signature !== null && signature === proposedSignature,
    signaturePinned: signature !== null && signature === appInfo.pin,
    manifestFromCache: manifesteEnCache,
    pendingMovements: mouvements,
    rejectedMovements: rejetes,
    accountState: account?.state ?? "unknown",
  };
}

/** Compare la paire complète (stock + client) et la paire publiée attendue. */
export function checkPair(scenario) {
  const results = {};
  for (const key of Object.keys(APPS)) {
    const entry = scenario?.apps?.[key] ?? {};
    results[key] = checkApp({
      app: key,
      installed: entry.installed ?? null,
      manifest: entry.manifest ?? null,
      expected: scenario?.expected ?? null,
      account: entry.account ?? scenario?.account ?? null,
      offline: entry.offline ?? scenario?.offline ?? null,
    });
  }
  const pairCoherente =
    results.stock.package !== results.client.package &&
    results.stock.decision !== "paire-melangee" &&
    results.stock.proposedVersion === results.client.proposedVersion &&
    results.stock.decision === results.client.decision &&
    results.stock.signatureMatches === results.client.signatureMatches &&
    results.stock.manifestFromCache === results.client.manifestFromCache;
  return { results, pairCoherente };
}

function escapeCell(value) {
  const text = value === null || value === undefined ? "—" : String(value);
  return text.includes("|") ? text.replaceAll("|", "\\|") : text;
}

/** Bilan anonymisé : aucune valeur sensible, aucune adresse de compte. */
export function renderReport(scenario, pair) {
  const rows = Object.values(pair.results)
    .map(
      (r) =>
        `| ${escapeCell(r.label)} | \`${escapeCell(r.package)}\` | ${escapeCell(r.installedVersion)} | ${escapeCell(r.proposedVersion)} | ${escapeCell(r.expectedVersion)} | ${escapeCell(r.status)} | ${escapeCell(r.decision)} |`,
    )
    .join("\n");
  const details = Object.values(pair.results)
    .map(
      (r) =>
        `### ${r.label}\n\n- Décision : \`${r.decision}\`\n- Diagnostic : ${r.diagnostic}\n- Conduite à tenir : ${r.conseil}\n- Signature identique : ${r.signatureMatches ? "oui" : "non"} · empreinte épinglée : ${r.signaturePinned ? "oui" : "non"}\n- Manifeste en cache : ${r.manifestFromCache ? "oui" : "non"}\n- Mouvements en attente : ${r.pendingMovements} · refusés : ${r.rejectedMovements}\n- État du compte : ${r.accountState}\n`,
    )
    .join("\n");
  return [
    `# Revue locale des APK — #74 et #78`,
    "",
    `Scénario : ${scenario?.name ?? "sans nom"}`,
    "",
    "Données fictives ou manifestes publics uniquement. Aucune clé, aucun téléchargement, aucune signature, aucun envoi.",
    "",
    "| Application | Identifiant Android | Installée | Proposée | Attendue | Statut | Décision |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    rows,
    "",
    `Paire cohérente : ${pair.pairCoherente ? "oui" : "non"}`,
    "",
    details,
  ].join("\n");
}

function readScenario(file) {
  const raw = fs.readFileSync(file, "utf8");
  const data = JSON.parse(raw);
  if (data === null || typeof data !== "object") {
    throw new Error("Scénario illisible");
  }
  return data;
}

export function runCli(argv = process.argv.slice(2)) {
  const args = { scenario: null, out: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--scenario") args.scenario = argv[i + 1];
    if (argv[i] === "--out") args.out = argv[i + 1];
  }
  if (!args.scenario) {
    console.error("Usage: node scripts/qa-apk-ed.mjs --scenario <fichier> [--out <dossier>]");
    return 2;
  }
  const scenario = readScenario(args.scenario);
  const pair = checkPair(scenario);
  const report = renderReport(scenario, pair);
  process.stdout.write(report + "\n");
  if (args.out) {
    fs.mkdirSync(args.out, { recursive: true });
    const name = path.join(args.out, "qa-apk-ed.md");
    fs.writeFileSync(name, report + "\n", "utf8");
    process.stdout.write(`\nRapport écrit : ${name}\n`);
  }
  return 0;
}

if (process.argv[1] && process.argv[1].endsWith("qa-apk-ed.mjs")) {
  process.exitCode = runCli();
}

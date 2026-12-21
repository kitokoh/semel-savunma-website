// Read-only comparison. Never include release text as a command or a workflow input.
import { execFileSync } from "node:child_process";
const git = (...args) => execFileSync("git", args, {encoding:"utf8", timeout:15000}).trim();
const head = git("rev-parse", "HEAD");
let from;
try {
  const response = await fetch("https://semelsavunma.com.tr/api/health", {signal:AbortSignal.timeout(8000), redirect:"error"});
  if (!response.ok) throw Error();
  const sha = (await response.json()).version?.commit;
  if (/^[a-f0-9]{40}$/.test(sha) && git("merge-base", sha, head) === sha) from = sha;
} catch { /* An unavailable website must not turn a tag into a false production baseline. */ }
console.log("## Aperçu avant décision · aucune publication\n\nCode examiné — `"+head+"`\n");
if (!from) {
  console.log("Production non vérifiée. Refaire la comparaison avant de demander une version.");
  process.exit(0);
}
console.log("Production — `"+from+"`\n");
if (from === head) {
  console.log("Le site utilise déjà ce code.");
  process.exit(0);
}
const range = from+".."+head;
const files = git("diff","--name-only",range).split("\n");
const clean = x => x.replace(/[^\p{L}\p{M}\p{N} .,:_()/'’+–-]/gu, " ").slice(0,160);
console.log("### Changements depuis la production\n");
for (const entry of git("log","--no-merges","--format=%h %s","-n","60",range).split("\n"))
  console.log("- "+clean(entry));
console.log("\n[Voir toutes les différences](https://github.com/kitokoh/semel-savunma-website/compare/"+from+"..."+head+")\n");
console.log("### Recette à prévoir\n");
for (const [pattern, action] of [
  [/product|catalog|basket|selection|kkairis|neworder/i, "Ajouter trois pièces, modifier une quantité, retirer une ligne et contrôler les images et la sélection sur téléphone."],
  [/devis|quote|neworder|routers\.ts/i, "Envoyer sans compte. Contrôler la référence et les quantités, puis les deux e-mails dans le même fil avec tarifs complets et avec un prix manquant."],
  [/mail|support|push|notification/i, "Vérifier la messagerie et la langue des brouillons, puis ouvrir une réponse support avec les profils Client et Stock."],
  [/^mobile\//, "Contrôler les deux APK, la mise à niveau, la connexion et le bon destinataire des notifications."],
  [/^drizzle\//, "Répéter les migrations sur une copie de test et vérifier les données existantes."],
  [/workflow|deploy|health|migration/i, "Vérifier les contrôles GitHub, la capacité du serveur, la sauvegarde et la version déclarée par le site."],
]) if (files.some(file=>pattern.test(file))) console.log("- [ ] "+action);
const sql = files.filter(f=>/^drizzle\/migrations\/[^/]+\.sql$/.test(f));
console.log("\nMigrations SQL modifiées ou ajoutées — "+(sql.map(clean).join(", ") || "aucune")+".");
console.log("\nAttendre la validation de ce commit avant de créer une version. Le déploiement demande un second ordre explicite.");

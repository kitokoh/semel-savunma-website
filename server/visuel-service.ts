// ── AGENT-OWNED: uniformisation des visuels produit ─────────────────────────
// Appelle le script Python `scripts/python/visuel_upload.py`, qui applique la
// charte du catalogue (carré 760 px, fond commun, filet, filigrane) et tente un
// détourage prudent. Si le détourage n'est pas propre, la photo est posée telle
// quelle sur le cadre : jamais une pièce mitée.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export type VisuelResultat = {
  dataUrl: string;
  largeur: number;
  hauteur: number;
  poids: number;
  detoure: boolean;
  message: string;
};

export class VisuelError extends Error {
  constructor(
    message: string,
    readonly code: "python_absent" | "echec" | "timeout",
  ) {
    super(message);
    this.name = "VisuelError";
  }
}

const PYTHON = process.env.PYTHON_BIN || "python";
const SCRIPT = resolve(process.cwd(), "scripts", "python", "visuel_upload.py");
const TIMEOUT_MS = 45_000;

function executer(args: string[]): Promise<string> {
  return new Promise((ok, ko) => {
    const proc = spawn(PYTHON, args, { windowsHide: true });
    let sortie = "";
    let erreur = "";
    const minuteur = setTimeout(() => {
      proc.kill();
      ko(new VisuelError("Le traitement a dépassé 45 secondes.", "timeout"));
    }, TIMEOUT_MS);

    proc.stdout.on("data", (d) => (sortie += d.toString()));
    proc.stderr.on("data", (d) => (erreur += d.toString()));
    proc.on("error", (e: NodeJS.ErrnoException) => {
      clearTimeout(minuteur);
      if (e.code === "ENOENT") {
        ko(
          new VisuelError(
            "Python (Pillow) n'est pas disponible sur ce serveur : uniformisation impossible.",
            "python_absent",
          ),
        );
        return;
      }
      ko(new VisuelError(e.message, "echec"));
    });
    proc.on("close", (code) => {
      clearTimeout(minuteur);
      if (code !== 0) {
        ko(new VisuelError(erreur.trim() || `Le script s'est arrêté (code ${code}).`, "echec"));
        return;
      }
      ok(sortie);
    });
  });
}

/**
 * Uniformise les octets d'une image et renvoie le JPEG prêt à enregistrer.
 * `entree` : le base64 nu (sans préfixe data:) et le type MIME d'origine.
 */
export async function uniformiserVisuel(
  entree: { dataBase64: string; filename: string },
): Promise<VisuelResultat> {
  const base64 = entree.dataBase64.replace(/^data:[^;]+;base64,/, "");
  if (!base64) throw new VisuelError("Fichier vide.", "echec");

  const dossier = await mkdtemp(join(tmpdir(), "semel-visuel-"));
  const suffixe = (entree.filename.match(/\.[a-z0-9]{1,5}$/i)?.[0] ?? ".jpg").toLowerCase();
  const chemin = join(dossier, `entree${suffixe}`);
  try {
    await writeFile(chemin, Buffer.from(base64, "base64"));
    const sortie = await executer(["-W", "ignore", SCRIPT, chemin]);
    let brut: unknown;
    try {
      brut = JSON.parse(sortie.trim().split("\n").pop() ?? "");
    } catch {
      throw new VisuelError("Réponse illisible du script de traitement.", "echec");
    }
    const r = brut as { ok?: boolean; message?: string } & Partial<VisuelResultat>;
    if (!r.ok || !r.dataUrl) {
      throw new VisuelError(r.message || "Le traitement a échoué.", "echec");
    }
    return {
      dataUrl: r.dataUrl,
      largeur: r.largeur ?? 760,
      hauteur: r.hauteur ?? 760,
      poids: r.poids ?? 0,
      detoure: Boolean(r.detoure),
      message: r.message ?? "",
    };
  } finally {
    await rm(dossier, { recursive: true, force: true }).catch(() => {});
  }
}

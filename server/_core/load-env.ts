// Premier import du processus : remplit process.env avant que env.ts ne lise.
//
// En développement, `.env` gagne sur une variable déjà exportée dans le shell
// (`override`) : une ancienne DATABASE_URL qui traînait faisait joindre une
// autre base, avec une erreur d'authentification sans rapport avec le projet.
// En production il n'y a pas de fichier et la plateforme injecte ses variables ;
// `override` y reste désactivé, donc rien d'externe n'est écrasé.
import dotenv from "dotenv";

dotenv.config({ override: process.env.NODE_ENV !== "production" });

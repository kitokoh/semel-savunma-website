// Premier import du processus : remplit process.env avant que env.ts ne lise
// quoi que ce soit.
//
// En développement, `.env` GAGNE sur une variable déjà présente dans
// l'environnement (`override`). Sans ça, une ancienne DATABASE_URL laissée dans
// le shell du poste masquait silencieusement celle du projet : l'API joignait
// une autre base, avec un autre utilisateur, et échouait sur une authentification
// incompréhensible alors que `docker compose ps` montrait la bonne base.
//
// En production, le fichier n'existe pas et la plateforme injecte les vraies
// variables : `override` reste désactivé, donc rien d'externe n'est écrasé.
import dotenv from "dotenv";

dotenv.config({ override: process.env.NODE_ENV !== "production" });

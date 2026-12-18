import type { NextConfig } from "next";
import path from "node:path";

/**
 * Racine du projet pour Turbopack, avec la lettre de lecteur en majuscule.
 * Sous Windows, si le serveur est lancé depuis « d:\... » (minuscule, cas des terminaux VS Code), Turbopack
 * ne retrouve plus le paquet next lors du rechargement à chaud (« Next.js package not found ») : la page
 * se recharge alors en boucle (elle tremble et clignote). Fixer la racine évite ce piège.
 */
const racine = path.resolve(process.cwd()).replace(/^[a-z]:/, (lecteur) => lecteur.toUpperCase());

// rendu dynamique classique : chaque page lit la session et la base (SQLite en local, Neon en ligne)
const nextConfig: NextConfig = {
  devIndicators: false, // pas de pastille « N » de Next en developpement
  turbopack: { root: racine },
  // le catalogue de départ est lu à l'initialisation d'une base vide : il doit accompagner les fonctions en ligne
  outputFileTracingIncludes: { "/**": ["./seed/motifs.json"] },
};

export default nextConfig;

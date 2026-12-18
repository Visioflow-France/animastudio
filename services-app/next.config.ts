import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Export statique : la page est entièrement côté client. Le build produit
     out/ ; build-services.sh le place sous /services/ du site principal
     (_next/ reste à la racine, référencé par des chemins absolus). */
  output: "export",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

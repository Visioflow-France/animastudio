#!/usr/bin/env bash
# Assemble le dossier public/ servi par Vercel.
# Tout le site est statique : accueil et portfolio à la racine, page services
# dans services/index.html (servie à l'adresse /services/). Rien à compiler.
set -euo pipefail
cd "$(dirname "$0")"

rm -rf public
mkdir -p public

# Tout le repo sauf ce qui ne doit pas être servi.
find . -maxdepth 1 -mindepth 1 ! -name '.*' \
  ! -name public ! -name services-app ! -name node_modules \
  ! -name build-services.sh ! -name README.md \
  ! -name package.json ! -name package-lock.json \
  -exec cp -r {} public/ \;

# Garde-fou : les trois pages et leur socle commun doivent être là.
for f in index.html portfolio.html services.html services/index.html \
  anima.css anima.js panneaux.css panneaux.js assets/icones.svg particle-agent.js particle-icones.js scroll-gradient-reveal.js favicon.ico; do
  [ -f "public/$f" ] || { echo "Manquant : public/$f" >&2; exit 1; }
done

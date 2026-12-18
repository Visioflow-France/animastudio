#!/usr/bin/env bash
# Assemble le dossier public/ servi par Vercel :
# - le site statique à la racine
# - la page services (export Next.js de services-app/) sous /services/
set -euo pipefail
cd "$(dirname "$0")"

# Repartir d'un dossier propre : une copie dans un _next existant le
# nicherait en _next/_next et casserait les chemins des chunks.
rm -rf public
mkdir -p public/services

# Le site statique : tout le repo sauf ce qui ne doit pas être servi.
find . -maxdepth 1 -mindepth 1 ! -name '.*' \
  ! -name public ! -name services-app ! -name node_modules \
  ! -name build-services.sh ! -name README.md \
  ! -name package.json ! -name package-lock.json \
  -exec cp -r {} public/ \;

# La page services : export statique de Next.js.
cd services-app
npm install --include=dev
npm run build
cd ..

cp -r services-app/out/_next public/_next
cp services-app/out/index.html public/services/index.html
cp services-app/out/index.txt public/services/index.txt
cp services-app/out/favicon.ico public/favicon.ico
if [ -d services-app/out/images ]; then
  cp -r services-app/out/images public/images
fi

#!/usr/bin/env bash
# Met l'app en ligne : variables de l'agenda dans Vercel, déploiement, adresse publique.
# Les clés passent de .env.local à Vercel sans s'afficher. Lancer : bash scripts/mise-en-ligne.sh
set -euo pipefail
cd "$(dirname "$0")/.."
scope=leviva-s-projects

for k in AGENDA_URL AGENDA_SECRET KICKOFF_HOST_ID; do
  v=$(grep -m1 "^$k=" .env.local | cut -d= -f2- | tr -d '\r"')
  [ -n "$v" ] || { echo "✗ $k manque dans .env.local"; exit 1; }
  printf '%s' "$v" | vercel --scope "$scope" env add "$k" production --force --yes >/dev/null 2>&1 \
    || { echo "✗ Vercel a refusé $k"; exit 1; }
  echo "✓ $k"
done

echo "Déploiement (2 à 3 min)…"
log=$(mktemp)
out=$(vercel --scope "$scope" deploy --prod --yes 2>"$log") || { tail -30 "$log"; echo "✗ déploiement échoué, l'app en ligne n'a pas bougé"; exit 1; }
# la CLI 54 écrit du JSON sur la sortie standard, les versions d'avant l'URL seule
url=$(printf '%s\n' "$out" | grep -oE 'vpf-[a-z0-9]{9}-leviva-s-projects\.vercel\.app' | head -1 || true)
[ -n "$url" ] || { printf '%s\n' "$out"; echo "✗ adresse du déploiement introuvable"; exit 1; }
vercel --scope "$scope" alias set "$url" vpf-app.vercel.app
echo "✓ En ligne : https://vpf-app.vercel.app"

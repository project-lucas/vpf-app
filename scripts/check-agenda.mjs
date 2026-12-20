// Vérifie le branchement du Google Agenda (visio de départ) sans rien écrire :
// nom de l'agenda et nombre de créneaux pris sur 7 jours.
// Usage : npm run check:agenda
const { AGENDA_URL, AGENDA_SECRET, KICKOFF_HOST_ID } = process.env;
for (const [k, v] of Object.entries({ AGENDA_URL, AGENDA_SECRET, KICKOFF_HOST_ID })) {
  if (!v) {
    console.error(`${k} manque dans .env.local`);
    process.exit(1);
  }
}

async function call(action, payload = {}) {
  const res = await fetch(AGENDA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: AGENDA_SECRET, action, ...payload }),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`réponse illisible (HTTP ${res.status}) : le déploiement est-il ouvert à « Tout le monde » ?`);
  }
  if (!json.ok) throw new Error(json.error);
  return json;
}

try {
  const { calendar } = await call("ping");
  const now = Date.now();
  const { busy } = await call("busy", { from: now, to: now + 7 * 86_400_000, key: "" });
  console.log(`✓ Agenda « ${calendar} » branché, ${busy.length} créneau(x) pris sur 7 jours.`);
} catch (err) {
  console.error(`✗ ${err.message}`);
  process.exit(1);
}

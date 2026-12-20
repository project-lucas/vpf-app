// npm run demo : l'application entière sur des données inventées, en mémoire.
// Aucun lien avec la production (ni base, ni notifications, ni Claude, ni
// agenda) ; tout repart de zéro au prochain lancement.
import { spawn } from "node:child_process";
import { COMPTES, MOT_DE_PASSE } from "./donnees.mjs";
import { demarrer, jeton, PORT } from "./serveur.mjs";

const PORT_APP = process.env.PORT ?? "3100";
await demarrer();

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PORT}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: jeton({ role: "anon" }),
  SUPABASE_SERVICE_ROLE_KEY: jeton({ role: "service_role" }),
  NEXT_PUBLIC_APP_URL: `http://localhost:${PORT_APP}`,
  NEXT_DIST_DIR: ".next-demo",
  // coupés : définis mais vides, ils masquent ceux de .env.local
  DATABASE_URL: "", ANTHROPIC_API_KEY: "", VAPID_PRIVATE_KEY: "", NEXT_PUBLIC_VAPID_PUBLIC_KEY: "",
  CRON_SECRET: "", AGENDA_URL: "", AGENDA_SECRET: "", KICKOFF_HOST_ID: "",
};
console.log(`démo : http://localhost:${PORT_APP} — mot de passe « ${MOT_DE_PASSE} »`);
for (const c of COMPTES.filter((c) => !/^j\d/.test(c.email))) console.log(`  ${c.role.padEnd(7)} ${c.email}`);
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "localhost", "-p", PORT_APP], { env, stdio: "inherit" });
next.on("exit", (code) => process.exit(code ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => next.kill());

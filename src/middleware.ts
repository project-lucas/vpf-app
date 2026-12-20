import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

const PLAYER_HOME = "/planning";
const COACH_HOME = "/coach";
const PARENT_HOME = "/parent";

const PLAYER_PREFIXES = [
  "/planning",
  "/dashboard",
  "/seances",
  "/carte",
  "/messages",
  "/challenges",
  "/annonces",
  "/hygiene",
  "/basket",
  "/physique",
  "/habitudes",
  "/parametres",
];

// Cache court du rôle dans un cookie httpOnly : évite la requête `profiles`
// à CHAQUE navigation (le middleware est sur le chemin critique de toutes les
// pages). Lié à l'id utilisateur ; seuls les états stables sont mis en cache
// (coach/admin, joueur actif et onboardé) — les états transitoires
// (onboarding, archivage) re-vérifient la base à chaque requête.
const NAV_COOKIE = "vpf-nav";
const NAV_TTL_SECONDS = 15 * 60;

type NavRole = "admin" | "coach" | "player" | "parent";
type NavState = { role: NavRole };

function parseNavCookie(value: string | undefined, userId: string): NavState | null {
  if (!value) return null;
  const [uid, role] = value.split("|");
  if (uid !== userId) return null;
  if (role !== "admin" && role !== "coach" && role !== "player" && role !== "parent") return null;
  return { role };
}

// Cookie de session du projet Supabase COURANT : `sb-<ref>-auth-token`,
// éventuellement découpé en `.0`, `.1`… Seul celui-là compte.
// Depuis la bascule vers le nouveau projet (12/11/2026), des téléphones
// gardent le cookie de l'ANCIEN projet : supabase-js ne le connaît pas, ne le
// purge donc jamais, et le compter comme « session encore là » laissait ces
// comptes sur des pages vides, sans jamais les renvoyer à la connexion.
const SUPABASE_REF = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split(".")[0];
const CURRENT_SESSION_COOKIE = new RegExp(
  `^sb-${SUPABASE_REF.replace(/[^a-z0-9]/gi, "")}-auth-token(\\.\\d+)?$`
);
const ANY_SESSION_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;

/**
 * Vrai si la requête porte encore le cookie de session du projet courant.
 *
 * Sert à distinguer « cet appareil n'est pas connecté » de « la session est
 * là mais on n'a pas réussi à la vérifier à l'instant ». supabase-js purge
 * lui-même ce cookie quand le jeton de rafraîchissement est réellement
 * invalide : sa présence signifie que la session est encore bonne.
 */
function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => CURRENT_SESSION_COOKIE.test(c.name));
}

/** Efface les cookies de session d'un ANCIEN projet Supabase (morts pour de bon). */
function clearStaleSessionCookies(request: NextRequest, res: NextResponse): NextResponse {
  request.cookies.getAll().forEach((c) => {
    if (ANY_SESSION_COOKIE.test(c.name) && !CURRENT_SESSION_COOKIE.test(c.name)) {
      res.cookies.delete(c.name);
    }
  });
  return res;
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  // page de repli hors-ligne : accessible sans session (servie par le SW)
  if (request.nextUrl.pathname === "/offline") return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Vérification LOCALE du jeton (clés de signature asymétriques Supabase) :
  // le middleware est sur le chemin critique de CHAQUE navigation, un appel
  // réseau à l'API auth y coûtait un aller-retour complet à chaque page.
  // getClaims() rafraîchit toujours un jeton expiré et repose la session en
  // cookie via setAll ci-dessus.
  const { data: auth } = await supabase.auth.getClaims();
  const user = auth ? { id: auth.claims.sub } : null;

  const path = request.nextUrl.pathname;
  const isPublic = path === "/login" || path.startsWith("/invitation");

  const redirect = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = "";
    const r = NextResponse.redirect(url);
    // conserve les cookies de session éventuellement rafraîchis
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  // retour du lien « mot de passe oublié » : la route ouvre elle-même la
  // session, aucun routage par rôle ne doit l'intercepter
  if (path.startsWith("/auth/")) return response;
  // choix du nouveau mot de passe : tout compte connecté, quel que soit son rôle
  if (path === "/nouveau-mot-de-passe") return user ? response : redirect("/login");

  if (!user) {
    if (isPublic) return clearStaleSessionCookies(request, response);
    // Jeton non vérifiable alors que les cookies de session sont toujours là :
    // c'est un incident passager (Supabase injoignable, rafraîchissement du
    // jeton en échec), pas une déconnexion. Renvoyer au login ferait retaper
    // email + mot de passe pour une panne de quelques secondes — on laisse
    // passer, la session reste intacte et la navigation suivante repart bien.
    // Une session réellement expirée voit ses cookies purgés par supabase-js :
    // on tombe alors dans le cas ci-dessous.
    return hasSessionCookie(request)
      ? response
      : clearStaleSessionCookies(request, redirect("/login"));
  }

  const cached = parseNavCookie(request.cookies.get(NAV_COOKIE)?.value, user.id);
  let role: NavRole;

  if (cached) {
    role = cached.role;
  } else {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, players!players_id_fkey(status, onboarding_completed)")
      .eq("id", user.id)
      .maybeSingle();

    // `maybeSingle` sépare les deux cas que `single` confondait : une erreur
    // (base injoignable, timeout) n'est PAS l'absence de profil. Déconnecter
    // sur une erreur passagère renvoyait le joueur au login toutes les 15 min
    // (à l'expiration du cache de rôle) sans qu'il ait rien fait.
    if (profileError) {
      // On laisse passer sans mettre le rôle en cache : le routage par rôle
      // saute pour cette requête, la RLS et les gardes de page restent la
      // vraie barrière d'accès.
      return response;
    }

    if (!profile) {
      // Compte sans profil : la session ne mène nulle part.
      await supabase.auth.signOut({ scope: "local" });
      return redirect("/login");
    }

    role = profile.role as NavRole;

    if (role === "player") {
      const player = Array.isArray(profile.players) ? profile.players[0] : profile.players;
      if (!player || player.status === "archived") {
        await supabase.auth.signOut({ scope: "local" });
        return redirect("/login");
      }
      if (!player.onboarding_completed) {
        // état transitoire : pas de cache, pour que la fin de l'onboarding
        // soit prise en compte immédiatement
        return path === "/onboarding" ? response : redirect("/onboarding");
      }
    }

    response.cookies.set(NAV_COOKIE, `${user.id}|${role}`, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: NAV_TTL_SECONDS,
      path: "/",
    });
  }

  if (role === "player") {
    const isPlayerPath = PLAYER_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
    return isPlayerPath ? response : redirect(PLAYER_HOME);
  }

  // parent : uniquement l'espace /parent (suivi en lecture seule de son enfant)
  if (role === "parent") {
    return path.startsWith("/parent") ? response : redirect(PARENT_HOME);
  }

  // coach et admin partagent l'interface /coach ; l'onglet Club (supervision)
  // est réservé à l'admin, gardé côté page (le middleware ne distingue pas).
  return path.startsWith("/coach") ? response : redirect(COACH_HOME);
}

export const config = {
  matcher: [
    // tout sauf les assets statiques, les fichiers PWA et les routes API
    "/((?!_next/static|_next/image|favicon.ico|api/|sw.js|manifest.webmanifest|icons/|jarvis/|.*\\.(?:png|svg|jpg|jpeg|ico|webp)).*)",
  ],
};

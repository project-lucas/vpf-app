"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { EdPassword } from "@/components/auth/EdPassword";
import { EdButton, EdField, EdInput } from "@/components/editorial/forms";
import { FormError } from "@/components/ui/FormError";

export function LoginForm({ expiredLink = false }: { expiredLink?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    expiredLink
      ? "Ce lien a expiré ou a déjà servi. Saisis ton email et redemande un lien (ouvre-le sur le même téléphone)."
      : ""
  );
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      setLoading(false);
      setError(
        error.message.includes("Invalid login")
          ? "Email ou mot de passe incorrect."
          : error.message.includes("banned") || error.status === 403
            ? "Ton accès est désactivé. Contacte VPF."
            : "Connexion impossible. Réessaie."
      );
      return;
    }
    // rechargement complet : le middleware redirige vers l'accueil du rôle
    window.location.href = "/";
  }

  async function handleForgotPassword() {
    setError("");
    setNotice("");
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError("Saisis ton email ci-dessus, puis clique à nouveau sur « Mot de passe oublié ».");
      return;
    }
    const supabase = createClient();
    // le lien revient sur /auth/callback, qui ouvre la session et fait choisir
    // le nouveau mot de passe (avant : retour à l'accueil, code jamais échangé)
    await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: `${window.location.origin}/auth/callback?next=/nouveau-mot-de-passe`,
    });
    // message neutre volontairement (ne révèle pas si le compte existe)
    setNotice(
      "Si un compte existe pour cet email, un lien vient de partir. Ouvre-le sur cet appareil pour choisir ton nouveau mot de passe."
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <EdField label="Email">
        <EdInput
          type="email"
          autoComplete="email"
          inputMode="email"
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ton@email.fr"
        />
      </EdField>
      <EdField label="Mot de passe">
        <EdPassword
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
      </EdField>

      <div className="text-right">
        <button
          type="button"
          onClick={handleForgotPassword}
          className="-my-2 min-h-11 text-[14px] font-semibold text-meta underline underline-offset-4"
        >
          Mot de passe oublié ?
        </button>
      </div>

      {error && <FormError>{error}</FormError>}
      {notice && (
        <p role="status" className="rounded-2xl bg-card px-4 py-3 text-[15px] leading-relaxed text-ink">
          {notice}
        </p>
      )}
      <EdButton type="submit" variant="red" full disabled={loading} className="!mt-6">
        {loading ? "Connexion…" : "Se connecter"}
      </EdButton>
    </form>
  );
}

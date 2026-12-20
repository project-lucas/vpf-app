"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { EdPassword } from "@/components/auth/EdPassword";
import { EdButton, EdField } from "@/components/editorial/forms";
import { FormError } from "@/components/ui/FormError";

const MIN_LENGTH = 8;

export function NewPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < MIN_LENGTH) return setError(`${MIN_LENGTH} caractères minimum.`);
    if (password !== confirm) return setError("Les deux mots de passe ne correspondent pas.");
    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password });
    if (error) {
      setLoading(false);
      setError(
        error.message.includes("different")
          ? "Choisis un mot de passe différent de l'ancien."
          : error.message.toLowerCase().includes("session")
            ? "Le lien a expiré. Redemande un lien depuis l'écran de connexion."
            : "Changement impossible. Réessaie."
      );
      return;
    }
    // rechargement complet : le middleware envoie vers l'accueil du rôle
    window.location.href = "/";
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <EdField label="Nouveau mot de passe">
        <EdPassword
          autoComplete="new-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="8 caractères minimum"
        />
      </EdField>
      <EdField label="Confirmer">
        <EdPassword
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </EdField>
      {error && <FormError>{error}</FormError>}
      <EdButton type="submit" variant="red" full disabled={loading} className="!mt-6">
        {loading ? "Enregistrement…" : "Enregistrer et entrer"}
      </EdButton>
    </form>
  );
}

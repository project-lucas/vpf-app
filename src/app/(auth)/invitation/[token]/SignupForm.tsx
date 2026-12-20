"use client";

import { useState } from "react";
import { signupWithInvitation } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/client";
import { EdPassword } from "@/components/auth/EdPassword";
import { EdButton, EdField, EdInput } from "@/components/editorial/forms";
import { FormError } from "@/components/ui/FormError";

export function SignupForm({ token }: { token: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setLoading(true);

    const result = await signupWithInvitation(token, email, password);
    if (!result.ok) {
      setLoading(false);
      setError(result.error);
      return;
    }

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (signInError) {
      window.location.href = "/login";
      return;
    }
    // le middleware enverra vers le questionnaire initial
    window.location.href = "/onboarding";
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <EdField label="Email">
        <EdInput
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ton@email.fr"
        />
      </EdField>
      <EdField label="Mot de passe (8 caractères min.)">
        <EdPassword
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </EdField>
      <EdField label="Confirme ton mot de passe">
        <EdPassword
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </EdField>
      {error && <FormError>{error}</FormError>}
      <EdButton type="submit" variant="red" full disabled={loading} className="!mt-6">
        {loading ? "Création…" : "Créer mon compte"}
      </EdButton>
    </form>
  );
}

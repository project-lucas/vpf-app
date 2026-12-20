"use client";

import { useState } from "react";
import { signupParentWithInvitation } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/client";
import { EdPassword } from "@/components/auth/EdPassword";
import { EdButton, EdField, EdInput } from "@/components/editorial/forms";
import { FormError } from "@/components/ui/FormError";

export function ParentSignupForm({ token }: { token: string }) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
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

    const result = await signupParentWithInvitation(token, email, password, firstName, lastName);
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
    // pas d'onboarding pour un parent : direction l'espace de suivi
    window.location.href = "/parent";
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <EdField label="Prénom">
          <EdInput
            autoComplete="given-name"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </EdField>
        <EdField label="Nom">
          <EdInput
            autoComplete="family-name"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </EdField>
      </div>
      <EdField label="Email">
        <EdInput
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="votre@email.fr"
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
      <EdField label="Confirmez votre mot de passe">
        <EdPassword
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </EdField>
      {error && <FormError>{error}</FormError>}
      <EdButton type="submit" variant="red" full disabled={loading} className="!mt-6">
        {loading ? "Création…" : "Créer mon compte parent"}
      </EdButton>
    </form>
  );
}

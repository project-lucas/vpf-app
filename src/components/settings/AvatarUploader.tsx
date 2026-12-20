"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CameraIcon } from "@/components/icons";

/**
 * La photo du joueur (ou ses initiales) : un toucher ouvre le sélecteur. Upload
 * dans le bucket "avatars" (dossier <user_id>/, imposé par les policies) puis
 * mise à jour du profil.
 */
export function AvatarUploader({
  avatarUrl,
  initials,
}: {
  avatarUrl: string | null;
  initials: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choisis une image (JPG, PNG…).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image trop lourde (5 Mo max).");
      return;
    }

    setError("");
    setUploading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("no session");

      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;

      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      // cache-bust : même chemin de fichier à chaque upload
      const url = `${pub.publicUrl}?v=${Date.now()}`;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", user.id);
      if (updateError) throw updateError;

      router.refresh();
    } catch {
      setError("Upload impossible. Réessaie.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        aria-label="Changer ma photo"
        className="relative block h-[108px] w-[108px] rounded-full transition-transform active:scale-95 disabled:opacity-60"
      >
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-4 border-warm bg-ink">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL Supabase externe
            <img src={avatarUrl} alt="" decoding="async" className="h-full w-full object-cover" />
          ) : (
            <span className="ed-display text-[42px] text-white">{initials || "?"}</span>
          )}
        </span>
        <span className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-paper bg-orange text-white">
          <CameraIcon size={16} />
        </span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      {uploading && <p className="mt-2 text-center text-[13px] text-meta">Envoi…</p>}
      {error && (
        <p role="alert" className="mt-2 max-w-[108px] text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

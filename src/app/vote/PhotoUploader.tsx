"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import Avatar from "@/components/Avatar";
import Portal from "@/components/Portal";
import { preparePhoto } from "@/lib/cutout";
import { removePhoto, uploadPhoto } from "./photo-actions";

type Prepared = { cutout: Blob; plain: Blob; cutoutUrl: string; plainUrl: string };

/** Set by the login form: open the photo window as soon as the voter arrives. */
export const PHOTO_PROMPT = "fa_photo_prompt";

export default function PhotoUploader({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  // Opens by itself right after a login when the voter has no photo yet
  // (this component first renders in the browser after the login, never on the server then).
  const [open, setOpen] = useState(
    () => typeof window !== "undefined" && !photoUrl && sessionStorage.getItem(PHOTO_PROMPT) === "1",
  );
  const [prompted] = useState(open);
  const [busy, setBusy] = useState<{ label: string; ratio: number } | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [useCutout, setUseCutout] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (prepared) {
        URL.revokeObjectURL(prepared.cutoutUrl);
        URL.revokeObjectURL(prepared.plainUrl);
      }
    },
    [prepared],
  );

  const close = () => {
    sessionStorage.removeItem(PHOTO_PROMPT);
    setOpen(false);
    setPrepared(null);
    setError(null);
  };

  const pick = async (file: File) => {
    setError(null);
    setPrepared(null);
    setBusy({ label: "Préparation…", ratio: 0 });
    try {
      const { cutout, plain } = await preparePhoto(file, (label, ratio) => setBusy({ label, ratio }));
      setPrepared({ cutout, plain, cutoutUrl: URL.createObjectURL(cutout), plainUrl: URL.createObjectURL(plain) });
      setUseCutout(true);
    } catch {
      setError("Impossible de traiter cette photo. Essaie avec une autre.");
    } finally {
      setBusy(null);
    }
  };

  const save = () => {
    if (!prepared) return;
    const form = new FormData();
    const blob = useCutout ? prepared.cutout : prepared.plain;
    form.append("photo", new File([blob], "photo.webp", { type: blob.type || "image/webp" }));
    startSaving(async () => {
      const res = await uploadPhoto(form);
      if (res.ok) close();
      else setError(res.error);
    });
  };

  const remove = () =>
    startSaving(async () => {
      const res = await removePhoto();
      if (res.ok) close();
      else setError(res.error);
    });

  const previewUrl = prepared ? (useCutout ? prepared.cutoutUrl : prepared.plainUrl) : photoUrl;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="glass flex items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 text-sm transition hover:border-gold/60"
      >
        <Avatar name={name} photoUrl={photoUrl} size={36} />
        <span>{photoUrl ? "Changer ma photo" : "📷 Ajouter ma photo"}</span>
      </button>

      <Portal>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-center bg-black/85 px-4 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && !saving && close()}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              className="glass flex w-full max-w-sm flex-col items-center gap-5 rounded-3xl p-7 text-center"
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 20 }}
            >
              <h2 className="font-display text-2xl font-bold">{prompted && !photoUrl ? `Bienvenue ${name} !` : "Ta photo"}</h2>
              <p className="text-sm text-white/60">
                Elle apparaîtra sur les bulletins et pendant la cérémonie. Le fond est retiré automatiquement.
              </p>

              <div className="relative">
                <Avatar name={name} photoUrl={previewUrl} size={168} />
                {busy && (
                  <div className="absolute inset-0 grid place-items-center rounded-full bg-black/70">
                    <span className="h-10 w-10 animate-spin rounded-full border-4 border-gold/30 border-t-gold" />
                  </div>
                )}
              </div>

              {busy && (
                <div className="w-full space-y-2">
                  <p className="text-sm text-white/70">{busy.label}</p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full bg-gold transition-all" style={{ width: `${Math.round(busy.ratio * 100)}%` }} />
                  </div>
                </div>
              )}

              {prepared && !busy && (
                <div className="flex rounded-full bg-black/50 p-1 text-sm">
                  {[
                    [true, "Sans fond"],
                    [false, "Avec fond"],
                  ].map(([value, label]) => (
                    <button
                      key={String(value)}
                      onClick={() => setUseCutout(value as boolean)}
                      className={`rounded-full px-4 py-1.5 font-bold transition ${
                        useCutout === value ? "bg-gold text-black" : "text-white/60 hover:text-white"
                      }`}
                    >
                      {label as string}
                    </button>
                  ))}
                </div>
              )}

              {error && (
                <p role="alert" className="text-sm text-rose-400">
                  {error}
                </p>
              )}

              <input
                ref={input}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void pick(f);
                  e.target.value = "";
                }}
              />

              <div className="flex w-full flex-col gap-2">
                {prepared ? (
                  <button
                    onClick={save}
                    disabled={saving}
                    className="rounded-full bg-gold py-3 font-bold text-black transition hover:bg-[#ffe08f] disabled:opacity-40"
                  >
                    {saving ? "Enregistrement…" : "Enregistrer"}
                  </button>
                ) : null}
                <button
                  onClick={() => input.current?.click()}
                  disabled={!!busy || saving}
                  className={`rounded-full py-3 font-bold transition disabled:opacity-40 ${
                    prepared ? "border border-white/15 text-white/80 hover:border-gold/60" : "bg-gold text-black hover:bg-[#ffe08f]"
                  }`}
                >
                  {prepared ? "Choisir une autre photo" : "Choisir une photo"}
                </button>
                {photoUrl && !prepared && (
                  <button onClick={remove} disabled={saving || !!busy} className="py-2 text-sm text-rose-300/80 hover:text-rose-300">
                    Retirer ma photo
                  </button>
                )}
                <button onClick={close} disabled={!!busy || saving} className="py-2 text-sm text-white/50 hover:text-white">
                  {prompted && !photoUrl ? "Plus tard" : "Fermer"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </Portal>
    </>
  );
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import Presenter, { type PresenterHandle } from "./Presenter";

/** Recordings the presenter says on the voting site. */
export const VOICE = {
  startVote: "/audio/commence-vote.mp3",
  endVote: "/audio/fin-vote.mp3",
};

type Voice = {
  /** Plays a recording. If the browser blocks it, a "tap to listen" bubble appears. */
  say: (src: string) => void;
  /** Call inside a click handler so the next say() is allowed to play. */
  unlock: () => void;
};

const VoiceContext = createContext<Voice>({ say: () => {}, unlock: () => {} });
export const usePresenterVoice = () => useContext(VoiceContext);

const DESKTOP = "(min-width: 1024px)";

/** True on wide screens. Mobile layout during server render and hydration. */
export function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

// Pages with their own presenter, or none.
const HIDDEN_ON = ["/admin", "/ceremonie", "/presenter-test"];

/**
 * The presenter stays on screen in a corner of the public site (it lives in the
 * root layout, so it keeps talking across page changes) and grows while speaking.
 */
export default function SitePresenter({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hidden = HIDDEN_ON.some((p) => pathname.startsWith(p));
  const presenter = useRef<PresenterHandle>(null);
  const [speaking, setSpeaking] = useState(false);
  // Recording the browser refused to play, and the page it was for: the "tap to
  // listen" bubble only shows on that page.
  const [blockedOn, setBlockedOn] = useState<{ src: string; path: string } | null>(null);
  const blocked = blockedOn?.path === pathname ? blockedOn.src : null;
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const say = useCallback((src: string) => {
    setBlockedOn(null);
    presenter.current?.speak(src).catch((e: unknown) => {
      // NotAllowedError: autoplay refused, wait for a tap.
      if (e instanceof DOMException && e.name === "NotAllowedError") setBlockedOn({ src, path: pathRef.current });
    });
  }, []);

  const unlock = useCallback(() => presenter.current?.unlock(), []);
  const voice = useMemo(() => ({ say, unlock }), [say, unlock]);

  const desktop = useIsDesktop();

  if (hidden) return <VoiceContext.Provider value={voice}>{children}</VoiceContext.Provider>;

  const bubble = (
    <AnimatePresence>
      {blocked && (
        <motion.button
          key="bubble"
          initial={{ opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          onClick={() => {
            presenter.current?.unlock();
            say(blocked);
          }}
          className={`pointer-events-auto z-10 rounded-2xl bg-gold px-4 py-2 text-sm font-bold text-black shadow-lg ${
            desktop
              ? "absolute bottom-[calc(100%+0.5rem)] left-3 whitespace-nowrap rounded-bl-none"
              : "max-w-[11rem] self-center rounded-tl-none text-left leading-snug"
          }`}
        >
          🔊 {desktop ? "Clique" : "Touche ici"} pour m&apos;écouter
        </motion.button>
      )}
    </AnimatePresence>
  );

  const puppet = (
    <Presenter
      ref={presenter}
      onSpeakingChange={setSpeaking}
      className={`h-full ${desktop ? "drop-shadow-[0_0_40px_rgba(243,201,105,0.35)]" : ""}`}
    />
  );

  return (
    <VoiceContext.Provider value={voice}>
      {/* The page never sits under the presenter: a reserved column on desktop,
          a head-and-shoulders band at the top on mobile. One element whose classes
          change, so the presenter (and its audio) is never re-created. */}
      <div className="flex flex-1 flex-col lg:pl-[min(27vh,17rem)]">
        <motion.div
          initial={false}
          animate={{
            height: desktop
              ? speaking
                ? "min(36vh, 22.5rem)"
                : "min(26vh, 16rem)"
              : speaking
                ? "9.5rem"
                : "5.5rem",
          }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
          className={
            desktop
              ? "pointer-events-none fixed bottom-0 left-0 z-30"
              : "pointer-events-none sticky top-0 z-30 flex shrink-0 items-end gap-4 border-b border-gold/20 bg-black/85 px-4 backdrop-blur-md"
          }
        >
          {desktop ? (
            <div className="h-full">{puppet}</div>
          ) : (
            // Head and shoulders, the chest fading out instead of a hard cut.
            <div className="h-full shrink-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_72%,transparent)]">
              <div className="h-[175%]">{puppet}</div>
            </div>
          )}
          {!desktop && !blocked && (
            <div className="self-center">
              <p className="font-display text-xl font-black leading-tight text-foil">FriendAwards</p>
              <p className="text-[11px] uppercase tracking-[0.25em] text-white/55">
                {speaking ? "🎙️ en direct" : "présenté par Homero"}
              </p>
            </div>
          )}
          {bubble}
        </motion.div>
        {children}
      </div>
    </VoiceContext.Provider>
  );
}

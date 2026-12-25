"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
  const [blocked, setBlocked] = useState<string | null>(null);

  const say = useCallback((src: string) => {
    setBlocked(null);
    presenter.current?.speak(src).catch((e: unknown) => {
      // NotAllowedError: autoplay refused, wait for a tap.
      if (e instanceof DOMException && e.name === "NotAllowedError") setBlocked(src);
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
          className={`pointer-events-auto absolute z-10 whitespace-nowrap rounded-2xl bg-gold px-4 py-2 text-sm font-bold text-black shadow-lg ${
            desktop ? "bottom-[calc(100%+0.5rem)] left-3 rounded-bl-none" : "bottom-2 left-1/2 -translate-x-1/2"
          }`}
        >
          🔊 Clique pour m&apos;écouter
        </motion.button>
      )}
    </AnimatePresence>
  );

  const puppet = (
    <Presenter
      ref={presenter}
      onSpeakingChange={setSpeaking}
      className="h-full drop-shadow-[0_0_40px_rgba(243,201,105,0.35)]"
    />
  );

  return (
    <VoiceContext.Provider value={voice}>
      {/* The page never sits under the presenter: a reserved column on desktop,
          a head-and-shoulders band at the top on mobile. */}
      <div className="flex flex-1 flex-col lg:pl-[min(27vh,17rem)]">
        {!desktop && (
          <motion.div
            initial={false}
            animate={{ height: speaking ? "26vh" : "17vh" }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
            className="pointer-events-none sticky top-0 z-30 flex shrink-0 justify-center overflow-hidden bg-gradient-to-b from-black via-black/85 to-transparent"
          >
            {/* Twice the band's height: only the head and shoulders show. */}
            <div className="h-[200%]">{puppet}</div>
            {bubble}
          </motion.div>
        )}
        {children}
      </div>
      {desktop && (
        <div className="pointer-events-none fixed bottom-0 left-0 z-30">
          {bubble}
          {/* Speaking size stays inside the reserved column (height x 0.745 = width). */}
          <motion.div
            initial={false}
            animate={{ height: speaking ? "min(36vh, 22.5rem)" : "min(26vh, 16rem)" }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
          >
            {puppet}
          </motion.div>
        </div>
      )}
    </VoiceContext.Provider>
  );
}

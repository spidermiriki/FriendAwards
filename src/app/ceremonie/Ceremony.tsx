"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import confetti from "canvas-confetti";
import Avatar from "@/components/Avatar";
import Presenter, { type PresenterHandle } from "@/components/Presenter";
import { setStageLights } from "@/components/StageLights";
import type { Participant } from "@/lib/data";
import type { AwardResult, Nominee } from "@/lib/results";
import { crash, drumroll, fanfare, firework, pauseSfx, punch, resumeSfx, whoosh } from "@/lib/sfx";
import Goat, { goatRanking, type GoatRanking } from "./Goat";
import Interlude, { INTERLUDE_HITS } from "./Interlude";
import Parade, { fireworkBurst, type ParadeStage } from "./Parade";
import { RecordNotice, RecorderPanel, useRecorder } from "./Recorder";
import { SCRIPT, awardAudio, nameAudio } from "./script";

type Step =
  | { kind: "lobby" }
  | { kind: "speech"; src: string }
  | { kind: "interlude" }
  | { kind: "voters" }
  | { kind: "parade" }
  | { kind: "award"; result: AwardResult; index: number }
  | { kind: "reveal"; result: AwardResult; index: number }
  | { kind: "goat"; ranking: GoatRanking }
  | { kind: "finale" };

/** How long the video keeps running on the final screen before it stops. */
const FINALE_RECORD_MS = 20000;

/** Runners-up listed under an award's winner (the rest are summed up in one line). */
const SCOREBOARD_ROWS = 6;

/** Optional recording said when the GOAT of the year comes up. */
const GOAT_AUDIO = "/audio/goat.mp3";

const GOLD = ["#f3c969", "#fff4cf", "#b8862b", "#ffffff"];

/** True if an optional recording exists (Next answers 404 pages in HTML). */
async function audioExists(url: string) {
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok && (res.headers.get("content-type") ?? "").startsWith("audio");
  } catch {
    return false;
  }
}

function burst(big = false) {
  const base = { colors: GOLD, disableForReducedMotion: false, zIndex: 50 };
  confetti({ ...base, particleCount: big ? 220 : 120, spread: big ? 120 : 80, startVelocity: 55, origin: { y: 0.65 } });
  confetti({ ...base, particleCount: 80, angle: 60, spread: 60, origin: { x: 0, y: 0.8 } });
  confetti({ ...base, particleCount: 80, angle: 120, spread: 60, origin: { x: 1, y: 0.8 } });
}

export default function Ceremony({
  participants,
  voters,
  results,
  startAt = 0,
}: {
  /** Everyone, presented one by one after the voters' thanks. */
  participants: Participant[];
  voters: Participant[];
  results: AwardResult[];
  /** Step to start from (?etape=N), to rehearse or resume after a refresh. */
  startAt?: number;
}) {
  const steps = useMemo<Step[]>(() => {
    const ranking = goatRanking(results);
    return [
      { kind: "lobby" },
      ...SCRIPT.opening.flatMap((src, i) => [
        { kind: "speech" as const, src },
        ...(i + 1 === SCRIPT.interludeAfter ? [{ kind: "interlude" as const }] : []),
      ]),
      { kind: "voters" },
      ...(participants.length ? [{ kind: "parade" as const }] : []),
      ...SCRIPT.beforeAwards.map((src) => ({ kind: "speech" as const, src })),
      ...results.flatMap((result, index) => [
        { kind: "award" as const, result, index },
        { kind: "reveal" as const, result, index },
      ]),
      ...(ranking ? [{ kind: "goat" as const, ranking }] : []),
      ...SCRIPT.closing.map((src) => ({ kind: "speech" as const, src })),
      { kind: "finale" as const },
    ];
  }, [results, participants.length]);

  const [index, setIndex] = useState(() => Math.min(Math.max(0, startAt), steps.length - 1));
  // Index of the reveal step whose winner is shown (so a new step starts hidden).
  const [revealedAt, setRevealedAt] = useState(-1);
  // Index of the reveal step showing the runners-up scoreboard.
  const [scoresAt, setScoresAt] = useState(-1);
  // Resuming mid-show (?etape=N): start paused, the first Space gives the
  // gesture browsers need before playing sound.
  const [paused, setPaused] = useState(index > 0);
  const pausedRef = useRef(index > 0);
  const presenter = useRef<PresenterHandle>(null);
  // Background music: lowered under the voice and the drumroll.
  const music = useRef<HTMLAudioElement | null>(null);
  const speaking = useRef(false);
  const ducked = useRef(false);
  const finale = useRef(false);
  // Music loudness, for the interlude dancing on the beat.
  const musicAnalyser = useRef<AnalyserNode | null>(null);
  // Interlude progress, tied to its step index (so it restarts from 0 on replay).
  const [interlude, setInterlude] = useState({ at: -1, phase: 0 });
  // GOAT progress (rows of the ranking revealed, then the GOAT), same idea.
  const [goat, setGoat] = useState({ at: -1, phase: 0 });
  // Candidates' presentation: who is on stage and what they are doing.
  const [parade, setParade] = useState<{ at: number; who: number; stage: ParadeStage }>({
    at: -1,
    who: -1,
    stage: "intro",
  });
  // Bumped on every step change so a skipped step's async work stops early.
  const epoch = useRef(0);
  const step = steps[index];
  // Optional video of the show, downloaded at the end.
  const rec = useRecorder();
  const { start: startRec, stop: stopRec, pause: pauseRec, resume: resumeRec } = rec;
  const recording = rec.state.kind === "recording";
  // Read from the launch (a callback) without re-creating it on every change.
  const recStateRef = useRef(rec.state.kind);
  useEffect(() => {
    recStateRef.current = rec.state.kind;
  }, [rec.state.kind]);
  // Space pressed in the lobby, waiting for the browser's "share this tab?" answer.
  const launching = useRef(false);
  // That question has been answered (filmed or not): the next Space starts the show.
  const [askedToRecord, setAskedToRecord] = useState(false);

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.min(steps.length - 1, Math.max(0, i + delta)));
    },
    [steps.length],
  );

  // Must first run inside a key press or click (browser autoplay rules).
  const startMusic = useCallback(() => {
    if (!music.current) {
      const audio = new Audio(SCRIPT.music);
      audio.loop = true;
      audio.volume = 0;
      music.current = audio;
      try {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.5;
        ctx.createMediaElementSource(audio).connect(analyser).connect(ctx.destination);
        musicAnalyser.current = analyser;
      } catch {
        /* no analyser: the interlude dances on a fixed tempo */
      }
    }
    void (musicAnalyser.current?.context as AudioContext | undefined)?.resume();
    music.current.play().catch(() => {});
  }, []);

  // Smooth volume changes: fades in, dips under the voice, swells at the finale.
  useEffect(() => {
    const id = setInterval(() => {
      const audio = music.current;
      if (!audio) return;
      const v = SCRIPT.musicVolume;
      const target = finale.current ? v.finale : speaking.current || ducked.current ? v.underVoice : v.normal;
      const delta = (target - audio.volume) * (target < audio.volume ? 0.25 : 0.08);
      audio.volume = Math.min(1, Math.max(0, audio.volume + delta));
    }, 50);
    return () => {
      clearInterval(id);
      music.current?.pause();
    };
  }, []);

  const onSpeaking = useCallback((s: boolean) => {
    speaking.current = s;
  }, []);

  const togglePause = useCallback(() => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    if (next) {
      presenter.current?.pause();
      pauseSfx();
      music.current?.pause();
      pauseRec();
    } else {
      presenter.current?.unlock(); // no-op while a speech is paused
      presenter.current?.resume();
      resumeSfx();
      startMusic();
      resumeRec();
    }
  }, [startMusic, pauseRec, resumeRec]);

  // Space / click: lifts the curtain from the lobby (the gesture browsers need
  // before playing sound), then pauses and resumes.
  const primary = useCallback(() => {
    if (steps[index].kind === "lobby" && !pausedRef.current) {
      if (launching.current) return;
      presenter.current?.unlock();
      // Full screen for the show (only possible right in a key press): also hides
      // the browser's own bars ("this tab is shared"…).
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen().catch(() => {});
      const curtain = () => {
        startMusic();
        go(1);
      };
      if (askedToRecord) return curtain();
      // First Space: the show is filmed, the browser asks to share this tab
      // ("Annuler" = no video). Its question can leave full screen: then a second
      // Space (shown in the lobby) brings it back and lifts the curtain.
      launching.current = true;
      void (async () => {
        if (recStateRef.current === "idle") await startRec();
        launching.current = false;
        setAskedToRecord(true);
        if (document.fullscreenElement) curtain();
      })();
    } else togglePause();
  }, [steps, index, go, togglePause, startMusic, startRec, askedToRecord]);

  // Run each step, then move on by itself: speech, drumroll, reveal, next award…
  useEffect(() => {
    const mine = ++epoch.current;
    const alive = () => epoch.current === mine;
    presenter.current?.stop();
    ducked.current = false;
    finale.current = step.kind === "finale" || step.kind === "interlude" || step.kind === "parade"; // music up
    const reveal = () => setRevealedAt(index);

    // Waits `ms` of unpaused time; false if the step was left meanwhile.
    const wait = (ms: number) =>
      new Promise<boolean>((resolve) => {
        let left = ms;
        let last = performance.now();
        const tick = () => {
          const now = performance.now();
          if (!pausedRef.current) left -= now - last;
          last = now;
          if (!alive()) resolve(false);
          else if (left <= 0) resolve(true);
          else setTimeout(tick, 100);
        };
        tick();
      });
    // Holds while paused (so a new step does not start talking during a pause).
    const ready = () => wait(0);

    const speak = async (src: string) => {
      if (!(await ready())) return;
      try {
        await presenter.current?.speak(src);
      } catch {
        /* missing or unreadable file: carry on */
      }
    };
    const next = async (ms: number) => {
      if (await wait(ms)) go(1);
    };

    (async () => {
      switch (step.kind) {
        case "lobby":
          setStageLights(0.7);
          break; // waits for Space
        case "speech":
          setStageLights(0.9);
          await speak(step.src);
          await next(600);
          break;
        case "interlude": {
          // FriendAwards dances, the 7 fights the 6 of 2026 and takes its place.
          const phase = (n: number) => setInterlude({ at: index, phase: n });
          if (!(await wait(2800))) return;
          phase(1);
          whoosh(0.5);
          if (!(await wait(1500))) return;
          for (let h = 0; h < INTERLUDE_HITS; h++) {
            phase(2 + h);
            punch();
            if (!(await wait(480))) return;
          }
          phase(2 + INTERLUDE_HITS); // knockout
          punch();
          whoosh(1);
          if (!(await wait(1100))) return;
          phase(3 + INTERLUDE_HITS); // 2027
          crash();
          burst(true);
          await next(3000);
          break;
        }
        case "voters":
          setStageLights(1.1);
          // Thanks speech and the parade of avatars, then a moment to look at them.
          await Promise.all([speak(SCRIPT.thanksVoters), wait((0.4 + voters.length * 0.35 + 1) * 1000)]);
          await next(2500);
          break;
        case "parade": {
          // Intro line, then each candidate: walks in, dances to their name with
          // fireworks, walks out.
          const show = (who: number, stage: ParadeStage) => setParade({ at: index, who, stage });
          setStageLights(0.8);
          if ((await audioExists(SCRIPT.paradeIntro)) && alive()) await speak(SCRIPT.paradeIntro);
          if (!(await wait(800))) return;
          for (let i = 0; i < participants.length; i++) {
            show(i, "enter");
            whoosh(0.9);
            if (!(await wait(1500))) return;
            show(i, "dance");
            const fx = setInterval(() => {
              if (!alive()) return clearInterval(fx);
              if (pausedRef.current) return;
              fireworkBurst();
              firework();
            }, 650);
            const src = nameAudio(participants[i].name);
            await Promise.all([
              (async () => {
                if ((await audioExists(src)) && alive()) await speak(src);
              })(),
              wait(3800),
            ]);
            clearInterval(fx);
            if (!alive()) return;
            show(i, "exit");
            if (!(await wait(950))) return;
          }
          await next(400);
          break;
        }
        case "award": {
          setStageLights(1);
          const src = awardAudio(step.result.title);
          const nominees = Math.min(5, step.result.nominees.length);
          await Promise.all([
            (async () => {
              if (src && (await audioExists(src)) && alive()) await speak(src);
            })(),
            wait((1.9 + nominees * 0.6 + 0.8) * 1000), // nominees animation
          ]);
          await next(2500);
          break;
        }
        case "reveal":
          if (step.result.winners.length === 0) {
            reveal();
            await next(5000);
            break;
          }
          // "Et celui qui remporte cet award est nul autre que…", drumroll,
          // then the name with the victory sound.
          setStageLights(0.6);
          await speak(SCRIPT.revealLine);
          if (!(await ready())) return;
          setStageLights(0.3);
          ducked.current = true; // until the applause dies down
          await drumroll(SCRIPT.drumrollSeconds);
          if (!(await ready())) return;
          crash();
          fanfare();
          burst();
          setStageLights(1.7);
          reveal();
          for (const w of step.result.winners) {
            const src = nameAudio(w.name);
            if (alive() && (await audioExists(src)) && alive()) await speak(src);
          }
          if (!(await wait(2500))) return; // applause
          ducked.current = false;
          // Then the scoreboard of those who did not win, if anyone else got votes.
          const others = Math.min(SCOREBOARD_ROWS, step.result.nominees.length - step.result.winners.length);
          if (others > 0) {
            setScoresAt(index);
            if (!(await wait(4500 + others * 350))) return;
          }
          await next(1500);
          break;
        case "goat": {
          // Ranking from 5th up to 2nd, drumroll, then the GOAT(s).
          const phase = (n: number) => setGoat({ at: index, phase: n });
          setStageLights(1);
          await Promise.all([
            (async () => {
              if ((await audioExists(GOAT_AUDIO)) && alive()) await speak(GOAT_AUDIO);
            })(),
            wait(2500),
          ]);
          for (let i = 1; i <= step.ranking.rest.length; i++) {
            if (!(await wait(i === 1 ? 0 : 1400))) return;
            phase(i);
          }
          if (!(await wait(1600))) return;
          setStageLights(0.3);
          ducked.current = true;
          await drumroll(SCRIPT.drumrollSeconds);
          if (!(await ready())) return;
          crash();
          fanfare();
          burst(true);
          setStageLights(1.8);
          phase(step.ranking.rest.length + 1);
          for (const e of step.ranking.top) {
            const src = nameAudio(e.person.name);
            if (alive() && (await audioExists(src)) && alive()) await speak(src);
          }
          if (!(await wait(3000))) return;
          ducked.current = false;
          await next(5000);
          break;
        }
        case "finale": {
          setStageLights(1.5);
          burst(true);
          const id = setInterval(() => (alive() ? !pausedRef.current && burst() : clearInterval(id)), 2500);
          setTimeout(() => clearInterval(id), 15000);
          // The video ends on the celebration, then its download button shows up.
          if (await wait(FINALE_RECORD_MS)) stopRec();
          break;
        }
      }
    })();
  }, [step, index, go, voters.length, participants, stopRec]);

  // Remote control: Space pause / play, → skip, ← back, F fullscreen, R record.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "r" && !e.repeat) {
        if (recording) stopRec();
        else void startRec();
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) primary();
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        go(-1);
      } else if (e.key.toLowerCase() === "f") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, primary, recording, startRec, stopRec]);

  useEffect(
    () => () => {
      setStageLights(1);
      resumeSfx();
    },
    [],
  );

  const presenterMode =
    step.kind === "lobby" || step.kind === "interlude"
      ? "hidden"
      : step.kind === "speech"
        ? "big"
        : step.kind === "parade"
          ? "host"
          : "small";

  return (
    <div className="fixed inset-0 cursor-pointer select-none overflow-hidden" onClick={primary}>
      {/* Candidates' presentation: full screen, under the presenter (they walk out behind him). */}
      {step.kind === "parade" && (
        <div className="absolute inset-0 z-[5]">
          <Parade
            people={participants}
            who={parade.at === index ? parade.who : -1}
            stage={parade.at === index ? parade.stage : "intro"}
            specialMoves={SCRIPT.specialMoves}
            analyser={musicAnalyser}
          />
        </div>
      )}

      {/* Presenter: centre stage when speaking, in the corner otherwise, on the
          left of the stage while presenting the candidates. */}
      <motion.div
        className="pointer-events-none absolute bottom-0 z-10"
        initial={false}
        animate={
          presenterMode === "big"
            ? { left: "50%", x: "-50%", height: "92vh", opacity: 1 }
            : presenterMode === "host"
              ? { left: "8vw", x: "0%", height: "72vh", opacity: 1 }
              : presenterMode === "small"
                ? { left: "1vw", x: "0%", height: "46vh", opacity: 1 }
                : { left: "50%", x: "-50%", height: "92vh", opacity: 0 }
        }
        transition={{ type: "spring", stiffness: 70, damping: 18 }}
      >
        <Presenter ref={presenter} onSpeakingChange={onSpeaking} className="h-full drop-shadow-[0_0_80px_rgba(243,201,105,0.35)]" />
      </motion.div>

      <div className={`absolute inset-0 flex items-center justify-center px-8 ${presenterMode === "hidden" ? "" : "lg:pl-[36vh]"}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            className="w-full max-w-5xl text-center"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.5 }}
          >
            {step.kind === "lobby" && <Lobby record={<RecordNotice state={rec.state} asked={askedToRecord} />} />}
            {step.kind === "interlude" && (
              <Interlude phase={interlude.at === index ? interlude.phase : 0} analyser={musicAnalyser} />
            )}
            {step.kind === "voters" && <Voters voters={voters} />}
            {step.kind === "award" && <AwardIntro result={step.result} index={step.index} total={results.length} />}
            {step.kind === "reveal" && (
              <Reveal result={step.result} revealed={revealedAt === index} scores={scoresAt === index} />
            )}
            {step.kind === "goat" && <Goat ranking={step.ranking} phase={goat.at === index ? goat.phase : 0} />}
            {step.kind === "finale" && <Finale results={results} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {paused && (
          <motion.div
            className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="text-center">
              <p className="font-display text-7xl font-black text-foil">❚❚ Pause</p>
              <p className="mt-4 text-white/60">Espace pour reprendre</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <RecorderPanel state={rec.state} onDismiss={rec.dismiss} />

      {/* Nothing but the show on screen: the controls are listed in the lobby and on pause only. */}
      {(step.kind === "lobby" || paused) && !recording && (
        <p className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/25">
          Étape {index} · Espace : pause · → : passer · ← : retour · F : plein écran · R : enregistrer
        </p>
      )}
    </div>
  );
}

/* ---------- Scenes ---------- */

function Lobby({ record }: { record: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <p className="text-sm uppercase tracking-[0.6em] text-gold/80">Nouvel An 2026</p>
      <h1 className="font-display text-6xl font-black leading-tight text-foil sm:text-8xl">FriendAwards</h1>
      <p className="font-display text-2xl text-white/80">La cérémonie</p>
      <motion.p
        className="pt-10 text-white/50"
        animate={{ opacity: [0.3, 1, 0.3] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      >
        Appuie sur Espace pour lancer la cérémonie, elle se déroulera toute seule
      </motion.p>
      <div className="pt-2">{record}</div>
    </div>
  );
}

function Voters({ voters }: { voters: Participant[] }) {
  return (
    <div>
      <p className="text-sm uppercase tracking-[0.5em] text-gold/80">Merci à nos</p>
      <h2 className="mt-2 font-display text-5xl font-black text-foil sm:text-6xl">
        {voters.length} votant{voters.length > 1 ? "s" : ""}
      </h2>
      <ul className="mt-12 flex flex-wrap justify-center gap-8">
        {voters.map((v, i) => (
          <motion.li
            key={v.id}
            className="flex flex-col items-center gap-3"
            initial={{ opacity: 0, y: 40, scale: 0.6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.4 + i * 0.35, type: "spring", stiffness: 180, damping: 14 }}
          >
            <Avatar name={v.name} photoUrl={v.photo_url} size={110} />
            <span className="font-display text-xl font-bold">{v.name}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function AwardIntro({ result, index, total }: { result: AwardResult; index: number; total: number }) {
  // Top 5, shown in alphabetical order so the first name doesn't give the winner away.
  const shown = result.nominees.slice(0, 5).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div>
      <p className="text-sm uppercase tracking-[0.5em] text-gold/80">
        Award {index + 1} / {total}
      </p>
      <motion.h2
        className="mt-4 font-display text-5xl font-black leading-tight text-foil sm:text-7xl"
        initial={{ scale: 2.2, opacity: 0, filter: "blur(12px)" }}
        animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: 0.9, ease: [0.2, 0.9, 0.2, 1] }}
      >
        {result.title}
      </motion.h2>
      {result.description && (
        <motion.p
          className="mt-4 text-xl text-white/70"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          {result.description}
        </motion.p>
      )}

      {shown.length > 0 ? (
        <>
          <motion.p
            className="mt-14 font-display text-2xl text-white/80"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.4 }}
          >
            Les nommés sont…
          </motion.p>
          <ul className="mt-8 flex flex-wrap justify-center gap-8">
            {shown.map((n, i) => (
              <motion.li
                key={n.id}
                className="flex flex-col items-center gap-3"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.9 + i * 0.6 }}
              >
                <Avatar name={n.name} photoUrl={n.photo_url} size={96} />
                <span className="font-display text-lg font-bold">{n.name}</span>
              </motion.li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-14 text-xl text-white/60">Personne n&apos;a voté pour cet award…</p>
      )}
    </div>
  );
}

function Reveal({ result, revealed, scores }: { result: AwardResult; revealed: boolean; scores: boolean }) {
  const tie = result.winners.length > 1;
  return (
    <div>
      <p className="font-display text-2xl text-white/70">{result.title}</p>
      <AnimatePresence mode="wait">
        {scores ? (
          <Scoreboard key="scores" result={result} />
        ) : !revealed ? (
          <motion.h2
            key="suspense"
            className="mt-10 font-display text-5xl font-black text-foil sm:text-7xl"
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 0.6, repeat: Infinity }}
            // Own finite transition: the looping one above would never let the winner in.
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.25 } }}
          >
            Et l&apos;award revient à…
          </motion.h2>
        ) : result.winners.length === 0 ? (
          <motion.p key="none" className="mt-10 text-3xl text-white/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            Personne ! Vous êtes tous innocents.
          </motion.p>
        ) : (
          <motion.div key="winner" className="mt-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {tie && <p className="mb-6 font-display text-3xl font-black text-gold">Ex æquo !</p>}
            <ul className="flex flex-wrap justify-center gap-14">
              {result.winners.map((w, i) => (
                <Winner key={w.id} winner={w} delay={i * 0.25} total={result.totalVotes} />
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Winner({ winner, delay, total }: { winner: Nominee; delay: number; total: number }) {
  return (
    <motion.li
      className="flex flex-col items-center gap-5"
      initial={{ scale: 0, rotate: -12 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 160, damping: 11 }}
    >
      <div className="drop-shadow-[0_0_50px_rgba(243,201,105,0.7)]">
        <Avatar name={winner.name} photoUrl={winner.photo_url} size={200} />
      </div>
      <span className="font-display text-6xl font-black text-foil sm:text-8xl">{winner.name}</span>
      <span className="text-lg text-white/60">
        {winner.votes} vote{winner.votes > 1 ? "s" : ""} sur {total}
      </span>
    </motion.li>
  );
}

/** After the winner: a small reminder of who won, then everyone else's score. */
function Scoreboard({ result }: { result: AwardResult }) {
  const winnerIds = new Set(result.winners.map((w) => w.id));
  // Competition ranks over everyone (ties share a rank), so runners-up start after the winners.
  const ranked = result.nominees.map((n) => ({
    ...n,
    rank: result.nominees.filter((o) => o.votes > n.votes).length + 1,
  }));
  const others = ranked.filter((n) => !winnerIds.has(n.id));
  const shown = others.slice(0, SCOREBOARD_ROWS);
  const hidden = others.length - shown.length;
  // "+ 4 autres avec 1 vote" when they all have the same score.
  const rest = others.slice(SCOREBOARD_ROWS).map((n) => n.votes);
  const hiddenVotes = rest.length && rest.every((v) => v === rest[0]) ? rest[0] : null;
  const max = result.winners[0]?.votes || 1;
  return (
    <motion.div
      className="mx-auto mt-6 max-w-2xl"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
    >
      <p className="font-display text-3xl font-black text-foil sm:text-4xl">
        🏆 {result.winners.map((w) => w.name).join(" & ")}
        <span className="ml-3 align-middle text-lg font-normal text-white/60">
          {max} vote{max > 1 ? "s" : ""}
        </span>
      </p>
      <p className="mt-6 text-sm uppercase tracking-[0.4em] text-gold/70">Les autres prétendants</p>
      <ul className="mt-4 space-y-2.5 text-left">
        {shown.map((n, i) => (
          <motion.li
            key={n.id}
            className="glass flex items-center gap-4 rounded-2xl px-4 py-2"
            initial={{ opacity: 0, x: 60 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.3, type: "spring", stiffness: 140, damping: 16 }}
          >
            <span className="w-8 text-center font-display text-2xl font-black text-gold/80">{n.rank}</span>
            <Avatar name={n.name} photoUrl={n.photo_url} size={44} />
            <span className="w-40 truncate font-display text-2xl font-bold">{n.name}</span>
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gold/70"
                initial={{ width: 0 }}
                animate={{ width: `${(n.votes / max) * 100}%` }}
                transition={{ delay: 0.5 + i * 0.3, duration: 0.7, ease: "easeOut" }}
              />
            </div>
            <span className="w-20 text-right text-white/70">
              {n.votes} vote{n.votes > 1 ? "s" : ""}
            </span>
          </motion.li>
        ))}
      </ul>
      {hidden > 0 && (
        <motion.p
          className="mt-3 text-sm text-white/50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 + shown.length * 0.3 }}
        >
          + {hidden} autre{hidden > 1 ? "s" : ""}
          {hiddenVotes !== null && ` avec ${hiddenVotes} vote${hiddenVotes > 1 ? "s" : ""}`}
        </motion.p>
      )}
    </motion.div>
  );
}

function Finale({ results }: { results: AwardResult[] }) {
  return (
    <div>
      <motion.h2
        className="font-display font-black text-foil"
        style={{ fontSize: "min(9vh, 6rem)" }}
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 90, damping: 12 }}
      >
        Bonne année 2027 !
      </motion.h2>
      {/* Two columns sized on the screen height, so every award fits (28 and more). */}
      <ul
        className="mx-auto mt-[3vh] grid grid-cols-2 gap-x-10 text-left"
        style={{ fontSize: `min(${results.length > 16 ? 1.9 : 2.4}vh, 1.1rem)` }}
      >
        {results.map((r, i) => (
          <motion.li
            key={r.id}
            className="flex items-center justify-between gap-4 border-b border-white/10 py-[0.6vh]"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.8 + i * 0.12 }}
          >
            <span className="min-w-0 flex-1 text-white/75">{r.title}</span>
            {/* Long ties wrap instead of squeezing the title. */}
            <span className="max-w-[55%] text-right font-display font-bold text-gold" style={{ fontSize: "1.15em" }}>
              {r.winners.length ? r.winners.map((w) => w.name).join(" & ") : "—"}
            </span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

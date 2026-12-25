/**
 * Synthesized ceremony sounds (no audio files): drumroll and cymbal crash.
 * Must be first called after a user gesture (browser autoplay rules).
 */

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let paused = false;

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (!paused) void ctx.resume();
  return { ctx, noise: noise! };
}

/** Freezes every sound in progress (drumroll, fanfareâ€¦) and their timing. */
export function pauseSfx() {
  paused = true;
  void ctx?.suspend();
}

export function resumeSfx() {
  paused = false;
  void ctx?.resume();
}

/** Snare roll that speeds up and swells for `seconds`. */
export function drumroll(seconds = 3.2): Promise<void> {
  const { ctx, noise } = audio();
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);

  const start = ctx.currentTime + 0.05;
  let t = 0;
  while (t < seconds) {
    const progress = t / seconds;
    const hit = ctx.createBufferSource();
    hit.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1800 + Math.random() * 400;
    band.Q.value = 0.8;
    const env = ctx.createGain();
    const at = start + t;
    const peak = 0.15 + 0.6 * progress * progress;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
    hit.connect(band).connect(env).connect(out);
    hit.start(at, Math.random() * 1.5, 0.08);
    t += 0.07 - 0.035 * progress; // the roll gets faster
  }
  // Follows the audio clock, so a pause also holds the end of the roll.
  const end = start + seconds;
  return new Promise((resolve) => {
    const check = () => (ctx.currentTime >= end ? resolve() : setTimeout(check, 50));
    check();
  });
}

/** Cymbal crash with a bass hit, for the winner reveal. */
export function crash() {
  const { ctx, noise } = audio();
  const at = ctx.currentTime + 0.01;

  const cymbal = ctx.createBufferSource();
  cymbal.buffer = noise;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 5000;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.7, at);
  env.gain.exponentialRampToValueAtTime(0.001, at + 1.8);
  cymbal.connect(high).connect(env).connect(ctx.destination);
  cymbal.start(at);
  cymbal.stop(at + 2);

  const kick = ctx.createOscillator();
  kick.frequency.setValueAtTime(140, at);
  kick.frequency.exponentialRampToValueAtTime(40, at + 0.4);
  const kickEnv = ctx.createGain();
  kickEnv.gain.setValueAtTime(0.9, at);
  kickEnv.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
  kick.connect(kickEnv).connect(ctx.destination);
  kick.start(at);
  kick.stop(at + 0.6);
}

/** Cartoon punch: a low thump with a slap on top. */
export function punch() {
  const { ctx, noise } = audio();
  const at = ctx.currentTime + 0.01;
  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(160, at);
  thump.frequency.exponentialRampToValueAtTime(45, at + 0.18);
  const thumpEnv = ctx.createGain();
  thumpEnv.gain.setValueAtTime(0.9, at);
  thumpEnv.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
  thump.connect(thumpEnv).connect(ctx.destination);
  thump.start(at);
  thump.stop(at + 0.3);

  const slap = ctx.createBufferSource();
  slap.buffer = noise;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 2500;
  const slapEnv = ctx.createGain();
  slapEnv.gain.setValueAtTime(0.6, at);
  slapEnv.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
  slap.connect(low).connect(slapEnv).connect(ctx.destination);
  slap.start(at, Math.random(), 0.1);
}

/** Firework: a soft boom then a short crackle. */
export function firework() {
  const { ctx, noise } = audio();
  const at = ctx.currentTime + 0.01;
  const boom = ctx.createBufferSource();
  boom.buffer = noise;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 400;
  const boomEnv = ctx.createGain();
  boomEnv.gain.setValueAtTime(0.5, at);
  boomEnv.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
  boom.connect(low).connect(boomEnv).connect(ctx.destination);
  boom.start(at, Math.random(), 0.55);

  for (let i = 0; i < 10; i++) {
    const t = at + 0.15 + Math.random() * 0.6;
    const spark = ctx.createBufferSource();
    spark.buffer = noise;
    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 3000;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.12, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    spark.connect(high).connect(env).connect(ctx.destination);
    spark.start(t, Math.random(), 0.05);
  }
}

/** Rising swoosh, for something flying across the screen. */
export function whoosh(seconds = 0.6) {
  const { ctx, noise } = audio();
  const at = ctx.currentTime + 0.01;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 3;
  band.frequency.setValueAtTime(300, at);
  band.frequency.exponentialRampToValueAtTime(2500, at + seconds);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(0.5, at + seconds * 0.6);
  env.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  src.connect(band).connect(env).connect(ctx.destination);
  src.start(at, Math.random(), seconds + 0.05);
}

/**
 * Victory sting: a short brass-like fanfare (ta-ta-taaa) over a burst of applause.
 * Kept fairly quiet so the winner's name stays audible on top of it.
 */
export function fanfare() {
  const { ctx, noise } = audio();
  const t0 = ctx.currentTime + 0.02;
  const master = ctx.createGain();
  master.gain.value = 0.28;
  master.connect(ctx.destination);

  // Brass: detuned sawtooth pairs through a lowpass that opens on each note.
  const note = (freq: number, at: number, dur: number) => {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(600, at);
    filter.frequency.linearRampToValueAtTime(3200, at + 0.06);
    filter.frequency.exponentialRampToValueAtTime(1400, at + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.5, at + 0.03);
    env.gain.setValueAtTime(0.42, at + dur - 0.08);
    env.gain.exponentialRampToValueAtTime(0.001, at + dur + 0.25);
    filter.connect(env).connect(master);
    for (const detune of [-7, 7]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(at);
      osc.stop(at + dur + 0.3);
    }
  };
  // G4 G4 G4 then a held C major chord.
  note(392, t0, 0.14);
  note(392, t0 + 0.17, 0.14);
  note(392, t0 + 0.34, 0.14);
  for (const f of [523.25, 659.25, 783.99]) note(f, t0 + 0.52, 1.4);

  // Applause: dense noise bursts swelling then fading over ~4 s.
  const clap = ctx.createBufferSource();
  clap.buffer = noise;
  clap.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 2500;
  band.Q.value = 0.6;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(0.5, t0 + 0.6);
  env.gain.setValueAtTime(0.5, t0 + 2);
  env.gain.exponentialRampToValueAtTime(0.001, t0 + 4.5);
  clap.connect(band).connect(env).connect(master);
  clap.start(t0);
  clap.stop(t0 + 4.6);
}

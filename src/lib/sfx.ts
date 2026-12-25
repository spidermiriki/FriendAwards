/**
 * Synthesized ceremony sounds (no audio files): drumroll and cymbal crash.
 * Must be first called after a user gesture (browser autoplay rules).
 */

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  void ctx.resume();
  return { ctx, noise: noise! };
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
  return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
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

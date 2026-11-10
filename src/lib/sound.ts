import { store } from './store';

/**
 * Synthesised foley. No audio files: every sound is filtered noise or a couple of sine partials,
 * built on demand with the WebAudio API. Off by default; the toggle lives in the HUD.
 */
type Cue = 'rustle' | 'turn' | 'drawer' | 'clink' | 'tick' | 'thud';

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (!store.get().sound) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  } catch {
    return null;
  }
}

interface NoiseOpts {
  dur: number;
  type: BiquadFilterType;
  from: number;
  to: number;
  q?: number;
  gain: number;
  attack?: number;
  delay?: number;
}

function burst(ac: AudioContext, o: NoiseOpts) {
  const t = ac.currentTime + (o.delay ?? 0);
  const src = ac.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  src.loopStart = Math.random();
  const filter = ac.createBiquadFilter();
  filter.type = o.type;
  filter.Q.value = o.q ?? 0.8;
  filter.frequency.setValueAtTime(o.from, t);
  filter.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(o.gain, t + (o.attack ?? 0.02));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t, Math.random());
  src.stop(t + o.dur + 0.05);
}

function ping(ac: AudioContext, freq: number, dur: number, gainValue: number, delay = 0) {
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.985, t + dur);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainValue, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function play(cue: Cue) {
  const ac = audio();
  if (!ac) return;
  switch (cue) {
    case 'rustle':
      burst(ac, { dur: 0.28, type: 'bandpass', from: 2600, to: 5200, q: 0.6, gain: 0.05, attack: 0.05 });
      burst(ac, { dur: 0.2, type: 'highpass', from: 5000, to: 7500, gain: 0.025, delay: 0.09 });
      break;
    case 'turn':
      burst(ac, { dur: 0.34, type: 'bandpass', from: 1500, to: 6200, q: 0.7, gain: 0.07, attack: 0.08 });
      burst(ac, { dur: 0.12, type: 'highpass', from: 4200, to: 3000, gain: 0.04, delay: 0.24 });
      break;
    case 'drawer':
      burst(ac, { dur: 0.6, type: 'lowpass', from: 420, to: 150, q: 1.2, gain: 0.16, attack: 0.12 });
      burst(ac, { dur: 0.5, type: 'bandpass', from: 900, to: 500, q: 3, gain: 0.03, attack: 0.1 });
      break;
    case 'thud':
      burst(ac, { dur: 0.16, type: 'lowpass', from: 260, to: 70, q: 1, gain: 0.22, attack: 0.005 });
      break;
    case 'clink':
      ping(ac, 2380, 0.5, 0.05);
      ping(ac, 3570, 0.32, 0.028);
      ping(ac, 5210, 0.18, 0.016, 0.004);
      burst(ac, { dur: 0.04, type: 'highpass', from: 6000, to: 6000, gain: 0.03, attack: 0.002 });
      break;
    case 'tick':
      burst(ac, { dur: 0.03, type: 'bandpass', from: 2200, to: 1800, q: 4, gain: 0.05, attack: 0.002 });
      break;
  }
}

export function setSound(on: boolean) {
  store.update((s) => void (s.sound = on));
  if (on) play('clink');
}

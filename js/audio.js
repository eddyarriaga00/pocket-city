/* Sound, all made in WebAudio: soft clicks, coins, a thunk when something is built, a fanfare for a new level, and
   a gentle chiptune that wanders through a pentatonic scale. Nothing to download. */
let ctx = null, master = null, musicGain = null, sfxOn = true, musicOn = true, musicTimer = 0, P = 1, voices = 0;

export function initAudio(settings) {
  sfxOn = settings.sfx !== false; musicOn = settings.music !== false;
  /* iOS: play along with the user's own music, and respect the silent switch */
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
  const unlock = () => {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(comp);
      /* a silent blip finishes the unlock on older iOS */
      const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0);
      musicGain = ctx.createGain(); musicGain.gain.value = musicOn ? 0.18 : 0; musicGain.connect(master);
      startMusic();
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  addEventListener('pointerdown', unlock, { passive: true });
  addEventListener('pointerup', unlock, { passive: true });
  addEventListener('touchend', unlock, { passive: true });
  addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
}
export function setAudio(settings) { sfxOn = settings.sfx !== false; musicOn = settings.music !== false; if (musicGain) musicGain.gain.setTargetAtTime(musicOn ? 0.18 : 0, ctx.currentTime, 0.3); }

function tone(f, t0, dur, type = 'square', vol = 0.12, slide = 0, dest = null) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (!dest) f *= P;
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, vol = 0.1, hp = 800) {
  const n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ctx.createGain(); g.gain.value = vol;
  n.buffer = b; n.connect(f); f.connect(g); g.connect(master); n.start(t0);
}
export function sfx(name, pitch = 0) {
  if (!ctx || !sfxOn || ctx.state !== 'running') return;
  if (voices > 10) return;
  voices++; setTimeout(() => voices--, 120);
  /* a little variety so repeats don't grate */
  P = pitch || (0.96 + Math.random() * 0.08);
  const t = ctx.currentTime;
  switch (name) {
    case 'tick': tone(1319, t, 0.05, 'square', 0.045); tone(1760, t + 0.035, 0.06, 'square', 0.035); break;
    case 'drop': tone(420, t, 0.18, 'triangle', 0.05, 2.2); break;
    case 'thud': noise(t, 0.12, 0.12, 200); tone(170, t, 0.12, 'triangle', 0.22, 0.45); break;
    case 'pop': tone(500, t, 0.07, 'square', 0.06, 1.8); tone(900, t + 0.06, 0.09, 'triangle', 0.07); break;
    case 'fanfare': [392, 523, 659, 784, 1047].forEach((f, k) => tone(f, t + k * 0.09, k === 4 ? 0.5 : 0.14, 'square', 0.07)); [196, 262].forEach((f, k) => tone(f, t + k * 0.18, 0.4, 'triangle', 0.12)); break;
    case 'siren': for (let k = 0; k < 4; k++) { tone(740, t + k * 0.36, 0.18, 'triangle', 0.05); tone(587, t + k * 0.36 + 0.18, 0.18, 'triangle', 0.05); } break;
    case 'bell': tone(1568, t, 0.5, 'triangle', 0.06); tone(2093, t + 0.12, 0.6, 'triangle', 0.05); break;
    case 'tap': tone(880, t, 0.05, 'square', 0.05); break;
    case 'open': tone(520, t, 0.06, 'triangle', 0.1); tone(780, t + 0.05, 0.08, 'triangle', 0.08); break;
    case 'close': tone(620, t, 0.05, 'triangle', 0.08); tone(420, t + 0.04, 0.07, 'triangle', 0.07); break;
    case 'coin': tone(988, t, 0.07, 'square', 0.08); tone(1319, t + 0.07, 0.16, 'square', 0.08); break;
    case 'build': noise(t, 0.18, 0.15, 300); tone(140, t, 0.2, 'triangle', 0.2, 0.5); tone(330, t + 0.12, 0.1, 'square', 0.05); break;
    case 'road': noise(t, 0.08, 0.08, 1200); tone(220, t, 0.06, 'triangle', 0.08); break;
    case 'error': tone(180, t, 0.12, 'sawtooth', 0.07); tone(140, t + 0.1, 0.16, 'sawtooth', 0.07); break;
    case 'collect': [660, 880, 1100].forEach((f, k) => tone(f, t + k * 0.05, 0.09, 'square', 0.06)); break;
    case 'upgrade': [523, 659, 784, 1047].forEach((f, k) => tone(f, t + k * 0.07, 0.14, 'square', 0.07)); break;
    case 'level': [523, 523, 523, 698, 880, 784, 1047].forEach((f, k) => tone(f, t + [0, .12, .24, .36, .56, .72, .9][k], k === 6 ? 0.5 : 0.16, 'square', 0.08)); break;
    case 'whoosh': noise(t, 0.25, 0.08, 2000); break;
    case 'demolish': noise(t, 0.4, 0.2, 150); tone(90, t, 0.35, 'triangle', 0.2, 0.5); break;
  }
}

/* the music: a slow chord loop, an arpeggio over it, a soft bass; a new melody every few bars */
const SCALE = [0, 2, 4, 7, 9];
const CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
function startMusic() {
  const beat = 0.32; let bar = 0, next = ctx.currentTime + 0.3;
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  const loop = () => {
    if (!ctx) return;
    while (next < ctx.currentTime + 1.2) {
      const ch = CHORDS[bar % 4], root = 60;
      if (musicOn && !document.hidden) {
        tone(midi(root - 24 + ch[0]), next, beat * 3.6, 'triangle', 0.16, 0, musicGain);
        for (let k = 0; k < 8; k++) tone(midi(root + ch[k % 3] + (k > 3 ? 12 : 0)), next + k * beat / 2, beat * 0.45, 'square', 0.035, 0, musicGain);
        if (Math.random() < 0.8) for (let k = 0; k < 4; k++) if (Math.random() < 0.6) { const n = SCALE[Math.floor(Math.random() * 5)] + 72 + (Math.random() < 0.3 ? 12 : 0); tone(midi(n), next + k * beat + (Math.random() < 0.3 ? beat / 2 : 0), beat * 0.9, 'triangle', 0.05, 0, musicGain); }
      }
      next += beat * 4; bar++;
    }
    musicTimer = setTimeout(loop, 400);
  };
  loop();
}

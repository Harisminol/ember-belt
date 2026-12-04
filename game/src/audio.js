// WebAudio synth voices — no audio files, nothing loads from the network.
// The context is created lazily on the first user gesture (browsers block
// audio before one); every call is guarded so a missing context is silent.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from any user gesture so the context is allowed to start. */
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  function noiseBurst(dur, gain, lowpass = 1200) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const g = c.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(g).connect(c.destination);
      src.start(t0);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.thrust(false);
      return muted;
    },
    /** A soft hum while thrusting; call with false to stop it. */
    thrust(on) {
      const c = ensure();
      if (!c) return;
      try {
        if (on && !muted) {
          if (thrustNodes) return;
          const osc = c.createOscillator();
          const osc2 = c.createOscillator();
          const g = c.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = 52;
          osc2.type = 'sine';
          osc2.frequency.value = 104;
          g.gain.value = 0.045;
          osc.connect(g);
          osc2.connect(g);
          g.connect(c.destination);
          osc.start();
          osc2.start();
          thrustNodes = { osc, osc2, g };
        } else if (thrustNodes) {
          const { osc, osc2, g } = thrustNodes;
          thrustNodes = null;
          g.gain.setTargetAtTime(0.0001, c.currentTime, 0.05);
          setTimeout(() => {
            try {
              osc.stop();
              osc2.stop();
            } catch {
              // Already stopped.
            }
          }, 300);
        }
      } catch {
        thrustNodes = null;
      }
    },
    zap() {
      noiseBurst(0.09, 0.12, 3200);
      tone(880, 0.07, 'square', 0.05, 0, 320);
    },
    ping() {
      tone(1240, 0.5, 'sine', 0.09, 0, 620);
      tone(1860, 0.35, 'sine', 0.05, 0.08, 930);
    },
    chime() {
      tone(660, 0.18, 'triangle', 0.09);
      tone(990, 0.22, 'triangle', 0.08, 0.07);
      tone(1320, 0.3, 'triangle', 0.06, 0.14);
    },
    alarm() {
      tone(440, 0.22, 'square', 0.07, 0, 330);
      tone(440, 0.22, 'square', 0.07, 0.28, 330);
    },
    refine() {
      // A short rising arpeggio at the Forge.
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.08, i * 0.09));
    },
    thud() {
      noiseBurst(0.16, 0.16, 500);
      tone(120, 0.18, 'sine', 0.12, 0, 55);
    },
    relic() {
      [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.28, 'sine', 0.07, i * 0.08));
    },
  };
}

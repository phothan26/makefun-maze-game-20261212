// Synthesised sound with WebAudio only — no audio files, nothing loaded.
// Water lap whose density follows the tide, mud steps and wading splashes,
// the echo bell with a decaying return, the hedge's warning creak, crab
// snaps, shell chimes and the beacon-lighting swell. Sound is decoration:
// if audio is unavailable or muted, play is never blocked.

export function makeAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let lapTimer = 0;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensureContext()) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq, slideTo) {
    if (!ensureContext()) return;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, context.currentTime);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + seconds);
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start();
  }

  return {
    unlock() { ensureContext(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
    step(wading, hurrying) {
      if (wading) noise(0.16, 0.10, 900, 300);
      else noise(0.07, hurrying ? 0.07 : 0.045, 500, 200);
    },
    bell() {
      tone(1244, 1.4, 'sine', 0.16);
      tone(1866, 1.0, 'sine', 0.07);
      tone(1244, 0.9, 'sine', 0.05);
    },
    glint() { tone(2093, 0.5, 'sine', 0.08, 2637); },
    creak() { tone(140, 0.55, 'sawtooth', 0.035, 90); noise(0.4, 0.03, 700, 250); },
    snap() { noise(0.06, 0.14, 2600, 900); tone(320, 0.08, 'square', 0.05, 180); },
    splash() { noise(0.45, 0.20, 1100, 250); },
    shell() { tone(1568, 0.35, 'sine', 0.10); tone(2349, 0.45, 'sine', 0.07); },
    jar() { tone(880, 0.3, 'triangle', 0.10, 1320); },
    refused() { tone(220, 0.22, 'triangle', 0.09, 165); },
    beaconLit() {
      for (const [freq, delay] of [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.44]]) {
        setTimeout(() => tone(freq, 1.6, 'triangle', 0.13), delay * 1000);
      }
      noise(1.4, 0.05, 600, 1800);
    },
    gull() { tone(1350, 0.5, 'sine', 0.05, 900); },
    /** Ambient water lap; call every frame, denser at flood. */
    lap(dt, waterLevel) {
      lapTimer -= dt;
      if (lapTimer > 0) return;
      lapTimer = 2.6 - waterLevel * 1.7 + Math.random() * 0.8;
      noise(0.7, 0.018 + waterLevel * 0.03, 500 + waterLevel * 500, 220);
    },
  };
}

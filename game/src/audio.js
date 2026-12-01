// Lumen Trawler — all sound is synthesised with WebAudio. No audio files, no network.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let beat = 0;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  const api = {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (muted) api.stopMusic();
      else api.startMusic();
      return muted;
    },
    shard(combo) { tone(620 + combo * 60, 0.16, 'sine', 0.16, 1240 + combo * 60); },
    pulse() { tone(180, 0.28, 'sawtooth', 0.12, 60); noise(0.22, 0.14, 900); },
    shatter() { noise(0.3, 0.2, 2400); tone(320, 0.2, 'triangle', 0.12, 90); },
    snip() { tone(900, 0.25, 'square', 0.12, 220); noise(0.18, 0.12, 1400); },
    hullHit() { noise(0.45, 0.28, 700); tone(140, 0.4, 'sawtooth', 0.18, 45); },
    waveClear() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 90)); },
    gameOver() { [392, 311, 233, 175].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.15), i * 160)); },
    startMusic() {
      if (musicTimer || muted) return;
      ensure();
      // A slow neon bass line: root notes cycle every beat, very quiet.
      const roots = [55, 55, 65.4, 49];
      musicTimer = setInterval(() => {
        if (muted) return;
        const root = roots[beat % roots.length];
        tone(root, 0.5, 'triangle', 0.05);
        if (beat % 2 === 0) tone(root * 2, 0.25, 'sine', 0.03);
        beat++;
      }, 300);
    },
    stopMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    },
  };
  return api;
}

/**
 * Atmospheric 76 BPM Electronic-Noir Background Music & SFX Engine (100% Web Audio API).
 * - Warm Rhodes/electric-piano chord progression (Am9 -> Fmaj7 -> Dm9 -> E7sus4;
 *   shifts subtly brighter during unredacted Truth Replay!)
 * - Delicate delayed pluck arpeggio motif + deep warm sub-bass pulse + soft rain & brush groove
 * - Dynamic stress hum + heartbeat near Mental Limit, velocity-mapped scrub ticks,
 *   Force Recall drop, and glass-shatter unlock chord.
 */

const INVESTIGATION_CHORDS: number[][] = [
  [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
  [164.81, 220.0, 246.94, 293.66, 392.0], // E7sus4(add9)
];

const REPLAY_CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
  [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
  [174.61, 220.0, 261.63, 329.63, 440.0], // Fmaj9
  [196.0, 246.94, 293.66, 329.63, 392.0], // G6
];

const ARP_PATTERN = [0, 2, 4, 2, 3, 1, 4, 2];

class NoirAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private delaySend: DelayNode | null = null;
  private stressGain: GainNode | null = null;
  private stressOsc: OscillatorNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private initialized = false;
  private muted = false;
  private replayMode = false;
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private stepIdx = 0;
  private lastTickAt = 0;
  private lastBeatAt = 0;
  private lastBounceAt = 0;

  isMuted(): boolean {
    return this.muted;
  }

  setReplayMode(enabled: boolean): void {
    this.replayMode = enabled;
  }

  unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.48;
      this.master.connect(this.ctx.destination);

      // Dedicated background music bus with subtle warm low-pass glue
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.62;
      const musicFilter = this.ctx.createBiquadFilter();
      musicFilter.type = "lowpass";
      musicFilter.frequency.value = 2600;
      this.musicBus.connect(musicFilter);
      musicFilter.connect(this.master);

      // Dreamy filtered feedback delay for the noir arpeggio plucks
      this.delaySend = this.ctx.createDelay(1.0);
      this.delaySend.delayTime.value = 0.39; // dotted-eighth feel at ~76 BPM
      const delayFb = this.ctx.createGain();
      delayFb.gain.value = 0.36;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = "lowpass";
      delayFilter.frequency.value = 1400;
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.32;
      this.delaySend.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(this.delaySend);
      delayFilter.connect(delayWet);
      delayWet.connect(this.musicBus);

      // Reusable soft noise buffer (rain bed + subtle brush percussion)
      const bufferSize = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.28;
      }

      // Gentle rain atmosphere beneath the music
      const rain = this.ctx.createBufferSource();
      rain.buffer = this.noiseBuf;
      rain.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = "bandpass";
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.7;
      const rainGain = this.ctx.createGain();
      rainGain.gain.value = 0.022;
      rain.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(this.master);
      rain.start();

      // Dynamic stress hum tied to proximity to Mental Limit
      this.stressOsc = this.ctx.createOscillator();
      this.stressOsc.type = "sawtooth";
      this.stressOsc.frequency.value = 54;
      const stressFilter = this.ctx.createBiquadFilter();
      stressFilter.type = "lowpass";
      stressFilter.frequency.value = 160;
      this.stressGain = this.ctx.createGain();
      this.stressGain.gain.value = 0;
      this.stressOsc.connect(stressFilter);
      stressFilter.connect(this.stressGain);
      this.stressGain.connect(this.master);
      this.stressOsc.start();

      // Start the 76 BPM noir soundtrack lookahead scheduler (8th-note steps)
      this.nextStepTime = this.ctx.currentTime + 0.08;
      this.stepIdx = 0;
      this.schedulerId = window.setInterval(() => this.scheduleMusic(), 180);

      this.initialized = true;
    } catch {
      // Ignore blocked audio contexts cleanly
    }
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicBus || this.ctx.state !== "running") return;
    const eighthSec = 60 / 76 / 2; // 76 BPM -> ~0.395s per eighth note
    const lookahead = 0.35;

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      const bar = Math.floor(this.stepIdx / 8) % 4;
      const stepInBar = this.stepIdx % 8;
      const chords = this.replayMode ? REPLAY_CHORDS : INVESTIGATION_CHORDS;
      const chord = chords[bar];
      const t = this.nextStepTime;

      // Bar downbeat: warm Rhodes-style chord swell + deep sub-bass pulse
      if (stepInBar === 0) {
        this.playPadChord(chord, t, eighthSec * 7.8);
        this.playBassPulse(chord[0] * 0.25, t, eighthSec * 5.2);
      }
      // Subtle off-beat bass ghost note on step 5
      if (stepInBar === 5) {
        this.playBassPulse(chord[0] * 0.25, t, eighthSec * 2.2, 0.09);
      }
      // Haunting minimalist arpeggio pluck motif with filtered echo tail
      const shouldPluck = stepInBar % 2 === 0 || stepInBar === 5 || (this.replayMode && stepInBar === 7);
      if (shouldPluck) {
        const noteFreq = chord[ARP_PATTERN[stepInBar] % chord.length] * (stepInBar === 5 ? 2 : 1);
        this.playNoirPluck(noteFreq, t, eighthSec * 1.45, stepInBar === 0 ? 0.075 : 0.052);
      }
      // Soft noir brush snare on beats 2 & 4 (steps 2 & 6)
      if (stepInBar === 2 || stepInBar === 6) {
        this.playSoftBrush(t, 0.022);
      }
      // Subtle watchmaker rim tick on steps 3 & 7
      if (stepInBar === 3 || stepInBar === 7) {
        this.playRimTick(t);
      }

      this.nextStepTime += eighthSec;
      this.stepIdx++;
    }
  }

  private playPadChord(freqs: number[], t: number, duration: number): void {
    if (!this.ctx || !this.musicBus) return;
    freqs.slice(0, 4).forEach((f, idx) => {
      if (!this.ctx || !this.musicBus) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filt = this.ctx.createBiquadFilter();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f * 0.5, t);
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, t);

      filt.type = "lowpass";
      filt.frequency.setValueAtTime(520, t);
      filt.frequency.exponentialRampToValueAtTime(980, t + duration * 0.35);
      filt.frequency.exponentialRampToValueAtTime(420, t + duration);

      gain.gain.setValueAtTime(0.0008, t);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.032, t + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + duration + 0.08);
    });
  }

  private playBassPulse(freq: number, t: number, duration: number, level = 0.14): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  private playNoirPluck(freq: number, t: number, duration: number, level: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);

    filt.type = "lowpass";
    filt.frequency.setValueAtTime(freq * 4.2, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.1), t + duration);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.musicBus);
    if (this.delaySend) {
      gain.connect(this.delaySend);
    }
    osc.start(t);
    osc.stop(t + duration + 0.08);
  }

  private playSoftBrush(t: number, level: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.setValueAtTime(1900, t);
    filt.Q.setValueAtTime(1.1, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.musicBus);
    src.start(t);
    src.stop(t + 0.18);
  }

  private playRimTick(t: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1480, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.025);
    gain.gain.setValueAtTime(0.016, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.48, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  dispose(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  updateStress(stress: number): void {
    if (!this.ctx || !this.stressGain || !this.stressOsc || this.muted) return;
    const clamped = Math.max(0, Math.min(1, stress));
    const now = this.ctx.currentTime;
    this.stressGain.gain.setTargetAtTime(clamped * 0.11, now, 0.08);
    this.stressOsc.frequency.setTargetAtTime(48 + clamped * 16, now, 0.12);

    if (clamped > 0.28) {
      const interval = Math.max(0.45, 1.05 - clamped * 0.58);
      if (now - this.lastBeatAt > interval) {
        this.lastBeatAt = now;
        this.playHeartbeat(clamped);
      }
    }
  }

  private playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 46, t + offset);
      osc.frequency.exponentialRampToValueAtTime(34, t + offset + 0.12);
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(0.16 * intensity * (idx === 0 ? 1 : 0.7), t + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.15);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.16);
    });
  }

  playScrubTick(velocity: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const minGap = Math.max(0.032, 0.11 - Math.abs(velocity) * 0.004);
    if (now - this.lastTickAt < minGap) return;
    this.lastTickAt = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    const base = velocity < 0 ? 740 : 920;
    osc.frequency.setValueAtTime(base + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.45, now + 0.025);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playUiClick(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.055);
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  playPinClue(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    [660, 990].forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      gain.gain.setValueAtTime(0.075, t + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.16);
    });
  }

  playLimitBounce(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    if (t - this.lastBounceAt < 0.45) return;
    this.lastBounceAt = t;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    const filt = this.ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = 340;
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  playForceRecall(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.85);
    subGain.gain.setValueAtTime(0.32, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    sub.connect(subGain);
    subGain.connect(this.master);
    sub.start(t);
    sub.stop(t + 0.92);

    const shimmer = this.ctx.createOscillator();
    const shGain = this.ctx.createGain();
    shimmer.type = "sine";
    shimmer.frequency.setValueAtTime(1800, t);
    shimmer.frequency.exponentialRampToValueAtTime(420, t + 1.2);
    shGain.gain.setValueAtTime(0.045, t);
    shGain.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    shimmer.connect(shGain);
    shGain.connect(this.master);
    shimmer.start(t);
    shimmer.stop(t + 1.28);
  }

  playTruthShatter(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq * (1 + i * 0.02), t + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq, t + i * 0.04 + 0.35);
      gain.gain.setValueAtTime(0.09, t + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.04 + 1.4);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t + i * 0.04);
      osc.stop(t + i * 0.04 + 1.45);
    });
  }

  playVerdictStamp(): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(98, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.35);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.4);
  }
}

export const audioEngine = new NoirAudioEngine();

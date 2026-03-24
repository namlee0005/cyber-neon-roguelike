type SFXKind = "move" | "hit" | "enemy_hit" | "pickup_shard" | "pickup_health" | "death";

interface OscConfig {
  type:      OscillatorType;
  freq:      number;
  endFreq?:  number;
  duration:  number;
  gain:      number;
}

const SFX_DEFS: Record<SFXKind, OscConfig> = {
  move:           { type: "square",   freq: 120,  endFreq: 80,   duration: 0.06, gain: 0.08 },
  hit:            { type: "sawtooth", freq: 200,  endFreq: 60,   duration: 0.12, gain: 0.25 },
  enemy_hit:      { type: "sawtooth", freq: 300,  endFreq: 100,  duration: 0.10, gain: 0.20 },
  pickup_shard:   { type: "sine",     freq: 660,  endFreq: 880,  duration: 0.15, gain: 0.18 },
  pickup_health:  { type: "sine",     freq: 440,  endFreq: 660,  duration: 0.20, gain: 0.18 },
  death:          { type: "sawtooth", freq: 220,  endFreq: 40,   duration: 0.60, gain: 0.35 },
};

export class AudioManager {
  private ctx:        AudioContext | null = null;
  private masterGain: GainNode    | null = null;
  private musicNodes: AudioNode[]        = [];
  private sfxVolume  = 0.6;
  private musicVolume = 0.25;
  private muted      = false;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  playSFX(kind: SFXKind): void {
    if (this.muted) return;
    const ctx = this.getCtx();
    const def = SFX_DEFS[kind];
    const now = ctx.currentTime;

    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = def.type;
    osc.frequency.setValueAtTime(def.freq, now);
    if (def.endFreq !== undefined) {
      osc.frequency.linearRampToValueAtTime(def.endFreq, now + def.duration);
    }

    gain.gain.setValueAtTime(def.gain * this.sfxVolume, now);
    gain.gain.linearRampToValueAtTime(0, now + def.duration);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + def.duration);
  }

  startMusic(): void {
    const ctx = this.getCtx();
    this.stopMusic();

    // Ambient drone: two detuned oscillators + low-freq pulse
    const notes = [55, 82.5, 110]; // A1, E2, A2 — minor power chord
    notes.forEach((freq, i) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? "sawtooth" : "square";
      osc.frequency.value = freq;
      osc.detune.value    = i * 7; // slight detune for width
      gain.gain.value     = this.musicVolume * (i === 0 ? 0.4 : 0.15);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start();
      this.musicNodes.push(osc, gain);
    });

    // LFO tremolo on music
    const lfo     = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.3;
    lfoGain.gain.value  = 0.05;
    lfo.connect(lfoGain);
    lfo.start();
    this.musicNodes.push(lfo, lfoGain);
  }

  stopMusic(): void {
    for (const node of this.musicNodes) {
      try { (node as OscillatorNode).stop?.(); } catch { /* already stopped */ }
      node.disconnect();
    }
    this.musicNodes = [];
  }

  setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
  }

  setSFXVolume(v: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, v));
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : 1;
    return this.muted;
  }

  /** Must be called from a user-gesture handler (click/keypress) to unlock AudioContext. */
  resume(): void {
    this.ctx?.resume();
  }
}

export const audio = new AudioManager();
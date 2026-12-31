export type MusicMode = 'none' | 'menu' | 'waiting' | 'gameplay' | 'victory';
export type FootstepSurface = 'grass' | 'sand' | 'wood' | 'metal' | 'water';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentMusic: MusicMode = 'none';
  private emoteTimer: number | null = null;
  private emoteStep = 0;
  private currentEmoteId: string | null = null;

  private vehOsc: OscillatorNode | null = null;
  private vehSubOsc: OscillatorNode | null = null;
  private vehGain: GainNode | null = null;

  private masterVol = 0.7;
  private musicVol = 0.5;
  private sfxVol = 0.85;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Crunchy retro noise buffer (11kHz-feel downsampled noise)
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let hold = 0;
      for (let i = 0; i < len; i++) {
        if (i % 4 === 0) hold = Math.random() * 2 - 1;
        data[i] = hold;
      }
      this.noiseBuffer = buf;
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolumes(master: number, music: number, sfx: number): void {
    this.masterVol = master;
    this.musicVol = music;
    this.sfxVol = sfx;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    this.masterGain.gain.setTargetAtTime(this.masterVol, this.ctx.currentTime, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.22, this.ctx.currentTime, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.02);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMusic(mode: MusicMode): void {
    if (this.currentMusic === mode) return;
    this.currentMusic = mode;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (mode === 'none') return;
    this.musicStep = 0;

    const tempoMs = mode === 'victory' ? 165 : mode === 'menu' ? 230 : mode === 'waiting' ? 190 : 280;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      this.playMusicStep(mode, this.musicStep++);
    }, tempoMs);
  }

  private playMusicStep(mode: MusicMode, step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;

    if (mode === 'menu') {
      // Chill 1999 PS1 ambient synth chords + bass pulse
      const bassNotes = [110, 110, 130.8, 146.8, 98, 98, 130.8, 123.5];
      const padNotes = [220, 261.6, 329.6, 392, 196, 246.9, 293.7, 349.2];
      const bFreq = bassNotes[step % bassNotes.length];
      this.tone(bFreq, 'triangle', 0.19, 0.3, this.musicGain, t);
      if (step % 2 === 0) {
        this.tone(padNotes[(step / 2) % padNotes.length], 'sine', 0.35, 0.18, this.musicGain, t);
      }
    } else if (mode === 'waiting') {
      const arp = [261.6, 329.6, 392, 523.2, 392, 329.6, 293.7, 349.2];
      this.tone(arp[step % arp.length], 'square', 0.12, 0.1, this.musicGain, t);
      if (step % 4 === 0) this.tone(130.8, 'triangle', 0.25, 0.25, this.musicGain, t);
    } else if (mode === 'gameplay') {
      // Subtle atmospheric PS1 low drone + sparse pulse so gunshots stand out
      if (step % 8 === 0) {
        const roots = [82.4, 98.0, 73.4, 87.3];
        this.tone(roots[Math.floor(step / 8) % roots.length], 'triangle', 0.85, 0.16, this.musicGain, t);
      }
    } else if (mode === 'victory') {
      const fanfare = [392, 523.2, 659.3, 784, 659.3, 784, 1046.5, 1046.5];
      const idx = step % fanfare.length;
      this.tone(fanfare[idx], 'square', 0.15, 0.2, this.musicGain, t);
      this.tone(fanfare[idx] * 0.5, 'triangle', 0.15, 0.22, this.musicGain, t);
    }
  }

  private tone(
    freq: number,
    type: OscillatorType,
    duration: number,
    gainVal: number,
    dest: AudioNode,
    startTime: number,
    endFreq?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    g.gain.setValueAtTime(gainVal, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private noise(duration: number, filterFreq: number, gainVal: number, filterType: BiquadFilterType = 'bandpass'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + duration + 0.01);
  }

  public playMenuClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.tone(680, 'square', 0.06, 0.14, this.sfxGain, ctx.currentTime, 920);
  }

  public playGunshot(weaponId: string, distanceScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const vol = Math.max(0.05, Math.min(1, distanceScale));
    const jitter = 0.94 + Math.random() * 0.12;

    if (weaponId === 'shockwave_hammer') {
      this.noise(0.42, 420 * jitter, 0.8 * vol, 'lowpass');
      this.tone(110 * jitter, 'sawtooth', 0.36, 0.55 * vol, this.sfxGain, t, 36);
      this.tone(540 * jitter, 'triangle', 0.24, 0.32 * vol, this.sfxGain, t, 180);
    } else if (weaponId === 'infinity_blade') {
      this.noise(0.18, 2200 * jitter, 0.45 * vol, 'highpass');
      this.tone(680 * jitter, 'triangle', 0.2, 0.3 * vol, this.sfxGain, t, 180);
    } else if (weaponId === 'chug_cannon') {
      this.noise(0.16, 1550 * jitter, 0.32 * vol, 'bandpass');
      this.tone(360 * jitter, 'sine', 0.22, 0.28 * vol, this.sfxGain, t, 720);
    } else if (weaponId === 'pump_shotgun' || weaponId === 'tactical_shotgun' || weaponId === 'heavy_shotgun' || weaponId === 'double_barrel' || weaponId === 'the_dub' || weaponId === 'kit_charge_shotgun') {
      const isDouble = weaponId === 'double_barrel' || weaponId === 'the_dub';
      this.noise(isDouble ? 0.27 : 0.22, isDouble ? 760 * jitter : weaponId === 'heavy_shotgun' || weaponId === 'kit_charge_shotgun' ? 980 * jitter : 850 * jitter, (isDouble ? 0.68 : 0.55) * vol, 'lowpass');
      this.tone((isDouble ? 128 : weaponId === 'kit_charge_shotgun' ? 190 : weaponId === 'heavy_shotgun' ? 175 : 150) * jitter, 'sawtooth', isDouble ? 0.19 : 0.14, (isDouble ? 0.44 : 0.35) * vol, this.sfxGain, t, 42);
    } else if (weaponId === 'grappler' || weaponId === 'icy_grappler') {
      this.noise(0.11, weaponId === 'icy_grappler' ? 2500 * jitter : 2100 * jitter, 0.26 * vol, 'bandpass');
      this.tone((weaponId === 'icy_grappler' ? 560 : 460) * jitter, 'triangle', 0.14, 0.24 * vol, this.sfxGain, t, 980);
    } else if (weaponId === 'thermal_ar' || weaponId === 'ocean_burst_ar') {
      this.noise(0.1, 1750 * jitter, 0.38 * vol, 'bandpass');
      this.tone(330 * jitter, 'square', 0.085, 0.24 * vol, this.sfxGain, t, 115);
    } else if (weaponId === 'rocket_launcher' || weaponId === 'grenade_launcher') {
      this.noise(weaponId === 'grenade_launcher' ? 0.25 : 0.45, 520, 0.48 * vol, 'lowpass');
      this.tone(weaponId === 'grenade_launcher' ? 185 : 240, 'sawtooth', 0.28, 0.28 * vol, this.sfxGain, t, 65);
    } else if (weaponId === 'heavy_sniper' || weaponId === 'boom_sniper') {
      this.noise(0.38, 920 * jitter, 0.72 * vol, 'lowpass');
      this.tone((weaponId === 'boom_sniper' ? 230 : 190) * jitter, 'sawtooth', 0.28, 0.42 * vol, this.sfxGain, t, 36);
      this.tone(420 * jitter, 'square', 0.08, 0.2 * vol, this.sfxGain, t, 90);
    } else if (weaponId === 'flint_knock' || weaponId === 'hop_rock_dualies') {
      this.noise(weaponId === 'hop_rock_dualies' ? 0.14 : 0.3, 1150 * jitter, (weaponId === 'hop_rock_dualies' ? 0.42 : 0.65) * vol, 'lowpass');
      this.tone((weaponId === 'hop_rock_dualies' ? 320 : 210) * jitter, 'sawtooth', 0.16, 0.32 * vol, this.sfxGain, t, 68);
    } else if (weaponId === 'boogie_bomb') {
      this.tone(580, 'triangle', 0.14, 0.22 * vol, this.sfxGain, t, 960);
    } else if (weaponId === 'drum_gun' || weaponId === 'midas_drum_gun') {
      this.noise(0.085, 1350 * jitter, 0.34 * vol, 'bandpass');
      this.tone((weaponId === 'midas_drum_gun' ? 245 : 215) * jitter, 'sawtooth', 0.075, 0.22 * vol, this.sfxGain, t, 68);
    } else if (weaponId === 'shadow_tracker') {
      this.noise(0.045, 1450 * jitter, 0.18 * vol, 'lowpass');
      this.tone(290 * jitter, 'triangle', 0.045, 0.14 * vol, this.sfxGain, t, 120);
    } else if (weaponId === 'bolt_sniper' || weaponId === 'hunting_rifle' || weaponId === 'revolver') {
      this.noise(0.24, 1600 * jitter, (weaponId === 'revolver' ? 0.46 : 0.55) * vol, 'bandpass');
      this.tone((weaponId === 'revolver' ? 280 : 320) * jitter, 'square', 0.16, 0.28 * vol, this.sfxGain, t, 55);
    } else if (weaponId === 'suppressed_smg') {
      this.noise(0.05, 1300 * jitter, 0.16 * vol, 'lowpass');
      this.tone(240 * jitter, 'triangle', 0.045, 0.11 * vol, this.sfxGain, t, 95);
    } else if (weaponId === 'smg' || weaponId === 'minigun') {
      this.noise(0.06, (weaponId === 'minigun' ? 1950 : 2200) * jitter, 0.28 * vol, 'bandpass');
      this.tone((weaponId === 'minigun' ? 320 : 380) * jitter, 'square', 0.05, 0.16 * vol, this.sfxGain, t, 110);
    } else if (weaponId === 'pickaxe') {
      this.noise(0.09, 1200, 0.22 * vol, 'highpass');
      this.tone(260, 'triangle', 0.08, 0.18 * vol, this.sfxGain, t, 90);
    } else {
      // Assault Rifle / Burst / Pistol
      this.noise(0.11, 1450 * jitter, 0.36 * vol, 'bandpass');
      this.tone(260 * jitter, 'sawtooth', 0.09, 0.22 * vol, this.sfxGain, t, 75);
    }
  }

  public playBoogieBurst(distanceScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceScale));
    const notes = [261.6, 329.6, 392.0, 523.2, 659.3];
    notes.forEach((f, i) => {
      this.tone(f, 'square', 0.12, 0.16 * vol, this.sfxGain!, t + i * 0.055, f * 1.03);
    });
    this.noise(0.15, 2400, 0.18 * vol, 'highpass');
  }

  public playExplosion(distanceScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceScale));
    this.noise(0.65, 320, 0.7 * vol, 'lowpass');
    this.tone(110, 'sawtooth', 0.5, 0.45 * vol, this.sfxGain, t, 28);
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(420, 'square', 0.05, 0.12, this.sfxGain, t, 280);
    this.tone(580, 'square', 0.06, 0.12, this.sfxGain, t + 0.12, 740);
  }

  public playHitmarker(headshot = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(headshot ? 1320 : 880, 'square', 0.055, 0.22, this.sfxGain, t, headshot ? 1760 : 620);
  }

  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = this.ctx!.currentTime;
    this.tone(190, 'sawtooth', 0.14, 0.26, this.sfxGain, t, 70);
    this.noise(0.1, 600, 0.22, 'lowpass');
  }

  public playElimination(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(523.2, 'square', 0.09, 0.2, this.sfxGain, t);
    this.tone(659.3, 'square', 0.09, 0.2, this.sfxGain, t + 0.08);
    this.tone(1046.5, 'square', 0.18, 0.22, this.sfxGain, t + 0.16);
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(540, 'triangle', 0.06, 0.18, this.sfxGain, t, 880);
  }

  public playChestOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    [440, 554, 659, 880].forEach((f, i) => {
      this.tone(f, 'triangle', 0.18, 0.16, this.sfxGain!, t + i * 0.07);
    });
  }

  public playHarvestHit(weakPoint = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.noise(0.08, weakPoint ? 1800 : 750, 0.26, 'bandpass');
    this.tone(weakPoint ? 740 : 210, 'triangle', 0.08, 0.24, this.sfxGain, t, weakPoint ? 1120 : 120);
  }

  public playBuildPlace(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.noise(0.06, 950, 0.22, 'lowpass');
    this.tone(280, 'square', 0.06, 0.16, this.sfxGain, t, 420);
  }

  public playBuildEdit(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(520, 'triangle', 0.055, 0.18, this.sfxGain, t, 760);
    this.tone(760, 'square', 0.05, 0.12, this.sfxGain, t + 0.045, 980);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.tone(200, 'triangle', 0.1, 0.14, this.sfxGain, ctx.currentTime, 380);
  }

  public playFootstep(surface: FootstepSurface = 'grass'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;
    if (surface === 'water') {
      this.noise(0.08, 1250 * jitter, 0.16, 'bandpass');
      this.tone(175 * jitter, 'sine', 0.06, 0.07, this.sfxGain, t, 280);
    } else if (surface === 'wood') {
      this.noise(0.045, 580 * jitter, 0.13, 'bandpass');
      this.tone(145 * jitter, 'triangle', 0.045, 0.1, this.sfxGain, t, 85);
    } else if (surface === 'metal') {
      this.noise(0.045, 1950 * jitter, 0.11, 'bandpass');
      this.tone(420 * jitter, 'square', 0.04, 0.07, this.sfxGain, t, 240);
    } else if (surface === 'sand') {
      this.noise(0.05, 860 * jitter, 0.11, 'bandpass');
    } else {
      this.noise(0.038, 360 * jitter, 0.095, 'lowpass');
    }
  }

  public playGrappleAttach(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(620, 'square', 0.06, 0.15, this.sfxGain, t, 1240);
    this.noise(0.08, 2200, 0.18, 'bandpass');
  }

  public playDownedAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(330, 'sawtooth', 0.14, 0.24, this.sfxGain, t, 210);
    this.tone(220, 'sawtooth', 0.22, 0.22, this.sfxGain, t + 0.14, 150);
  }

  public playReviveComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    this.tone(440, 'triangle', 0.1, 0.18, this.sfxGain, t);
    this.tone(554.4, 'triangle', 0.1, 0.18, this.sfxGain, t + 0.08);
    this.tone(659.3, 'triangle', 0.18, 0.22, this.sfxGain, t + 0.16);
  }

  public setVehicleAudioState(
    active: boolean,
    kind: 'pickup' | 'motorcycle' = 'pickup',
    speedRatio = 0,
    boosting = false
  ): void {
    if (!active) {
      if (this.vehGain && this.ctx) {
        this.vehGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.vehGain || !this.vehOsc || !this.vehSubOsc) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, ctx.currentTime);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(58, ctx.currentTime);
      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(29, ctx.currentTime);
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start();
      sub.start();
      this.vehOsc = osc;
      this.vehSubOsc = sub;
      this.vehGain = g;
    }
    const t = ctx.currentTime;
    const clampedSpeed = Math.max(0, Math.min(1.4, speedRatio));
    const baseHz = kind === 'motorcycle' ? 76 : 44;
    const targetHz = baseHz + clampedSpeed * (kind === 'motorcycle' ? 92 : 52) + (boosting ? 26 : 0);
    const targetGain = 0.045 + Math.min(1, clampedSpeed) * 0.075 + (boosting ? 0.03 : 0);
    this.vehOsc.frequency.setTargetAtTime(targetHz, t, 0.05);
    this.vehSubOsc.frequency.setTargetAtTime(targetHz * 0.5, t, 0.05);
    this.vehGain.gain.setTargetAtTime(targetGain, t, 0.05);
  }

  public playDefeat(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    [330, 293.7, 246.9, 196].forEach((f, i) => {
      this.tone(f, 'sawtooth', 0.24, 0.18, this.sfxGain!, t + i * 0.16);
    });
  }

  public playDroneTeleport(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    // Drone arrival whir + tractor-beam lock-on + upward digital blue-cube dissolve
    this.tone(180, 'triangle', 0.28, 0.24, this.sfxGain, t, 540);
    this.tone(520, 'sine', 0.55, 0.18, this.sfxGain, t + 0.28, 220);
    this.noise(0.5, 1900, 0.2, 'bandpass');
    [440, 587.3, 880, 1174.7].forEach((f, i) => {
      this.tone(f, 'square', 0.11, 0.14, this.sfxGain!, t + 0.65 + i * 0.08, f * 1.25);
    });
  }

  public playLaunchPad(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    // Punchy spring boing + rising sci-fi whoosh
    this.tone(140, 'triangle', 0.28, 0.34, this.sfxGain, t, 880);
    this.tone(260, 'sine', 0.34, 0.22, this.sfxGain, t + 0.04, 1280);
    this.noise(0.32, 1600, 0.28, 'bandpass');
    this.tone(520, 'square', 0.08, 0.14, this.sfxGain, t + 0.08, 1040);
  }

  public startEmoteMusic(emoteId: string, bpm = 120): void {
    this.stopEmoteMusic();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.currentEmoteId = emoteId;
    this.emoteStep = 0;
    const stepMs = Math.max(90, Math.round((60 / bpm / 2) * 1000));
    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || !this.currentEmoteId) return;
      this.playEmoteStep(this.currentEmoteId, this.emoteStep++);
    };
    tick();
    this.emoteTimer = window.setInterval(tick, stepMs);
  }

  public stopEmoteMusic(): void {
    this.currentEmoteId = null;
    if (this.emoteTimer !== null) {
      window.clearInterval(this.emoteTimer);
      this.emoteTimer = null;
    }
  }

  private playEmoteStep(emoteId: string, step: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const s = step % 16;

    if (emoteId === 'default_dance') {
      // Classic bouncy retro clap-groove feel
      const lead = [329.6, 0, 329.6, 392, 0, 440, 0, 392, 329.6, 0, 293.7, 0, 261.6, 293.7, 329.6, 0];
      if (lead[s] > 0) this.tone(lead[s], 'square', 0.12, 0.13, this.sfxGain, t);
      if (s % 4 === 0) this.tone(88, 'triangle', 0.14, 0.24, this.sfxGain, t, 46);
      if (s % 4 === 2) this.noise(0.055, 1900, 0.16, 'bandpass');
    } else if (emoteId === 'floss') {
      const bass = [130.8, 130.8, 164.8, 164.8, 196, 196, 164.8, 146.8];
      this.tone(bass[s % bass.length], 'sawtooth', 0.1, 0.11, this.sfxGain, t);
      if (s % 2 === 0) this.tone(523.2 + (s % 4) * 65, 'square', 0.06, 0.09, this.sfxGain, t);
      if (s % 4 === 2) this.noise(0.04, 2400, 0.12, 'highpass');
    } else if (emoteId === 'wave') {
      const chime = [523.2, 659.3, 784, 659.3, 587.3, 0, 523.2, 0];
      if (chime[s % chime.length] > 0) {
        this.tone(chime[s % chime.length], 'triangle', 0.18, 0.14, this.sfxGain, t);
      }
    } else if (emoteId === 'orange_justice') {
      const riff = [196, 246.9, 293.7, 392, 293.7, 246.9, 220, 293.7];
      this.tone(riff[s % riff.length], 'square', 0.11, 0.13, this.sfxGain, t);
      if (s % 2 === 0) this.tone(72, 'triangle', 0.11, 0.22, this.sfxGain, t, 42);
      if (s % 4 === 2) this.noise(0.05, 1750, 0.15, 'bandpass');
    } else if (emoteId === 'dab') {
      if (s % 4 === 0) {
        this.tone(110, 'sawtooth', 0.22, 0.24, this.sfxGain, t, 45);
        this.noise(0.06, 2200, 0.15, 'highpass');
      } else if (s % 2 === 1) {
        this.tone(330, 'triangle', 0.08, 0.1, this.sfxGain, t, 220);
      }
    } else if (emoteId === 'robot') {
      const blips = [440, 0, 554.4, 440, 659.3, 0, 329.6, 440];
      if (blips[s % blips.length] > 0) {
        this.tone(blips[s % blips.length], 'square', 0.075, 0.12, this.sfxGain, t);
      }
      if (s % 2 === 0) this.noise(0.025, 3200, 0.09, 'bandpass');
    } else if (emoteId === 'take_the_l') {
      const melody = [392, 0, 392, 466.2, 523.2, 0, 466.2, 392, 349.2, 0, 392, 0, 311.1, 349.2, 392, 0];
      if (melody[s] > 0) this.tone(melody[s], 'sawtooth', 0.1, 0.12, this.sfxGain, t);
      if (s % 4 === 0) this.tone(92, 'triangle', 0.13, 0.2, this.sfxGain, t, 48);
      if (s % 4 === 2) this.noise(0.045, 2100, 0.14, 'bandpass');
    } else if (emoteId === 'hype') {
      const lead = [261.6, 311.1, 392, 523.2, 392, 311.1, 349.2, 466.2];
      this.tone(lead[s % lead.length], 'square', 0.085, 0.12, this.sfxGain, t);
      if (s % 2 === 0) this.tone(68, 'triangle', 0.12, 0.24, this.sfxGain, t, 38);
      if (s % 4 === 2) this.noise(0.05, 2500, 0.14, 'highpass');
    } else if (emoteId === 'best_mates') {
      const groove = [293.7, 369.9, 440, 587.3, 440, 369.9, 329.6, 440];
      this.tone(groove[s % groove.length], 'square', 0.11, 0.12, this.sfxGain, t);
      if (s % 4 === 0) this.tone(98, 'triangle', 0.14, 0.22, this.sfxGain, t, 50);
      if (s % 4 === 2) this.noise(0.055, 1850, 0.15, 'bandpass');
    } else if (emoteId === 'salute') {
      const bugle = [392, 0, 523.2, 0, 659.3, 0, 523.2, 0, 392, 0, 523.2, 523.2, 659.3, 0, 784, 0];
      if (bugle[s] > 0) this.tone(bugle[s], 'triangle', 0.18, 0.13, this.sfxGain, t);
    } else if (emoteId === 'griddy') {
      // Heavy 808 bounce + snappy hi-hat trap groove + brassy pluck
      const lead = [220, 0, 261.6, 220, 0, 329.6, 293.7, 261.6, 220, 0, 246.9, 220, 196, 0, 220, 0];
      if (lead[s] > 0) this.tone(lead[s], 'square', 0.09, 0.11, this.sfxGain, t);
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11) {
        this.tone(72, 'triangle', 0.2, 0.26, this.sfxGain, t, 36);
      }
      if (s % 4 === 2) this.noise(0.055, 2150, 0.16, 'bandpass');
      if (s % 2 === 1) this.noise(0.02, 5200, 0.07, 'highpass');
    } else if (emoteId === 'billy_bounce') {
      // Bouncy upbeat synth-hop bounce with melodic slides
      const bass = [130.8, 0, 155.6, 174.6, 0, 196, 174.6, 155.6];
      const lead = [523.2, 0, 622.3, 587.3, 523.2, 0, 466.2, 523.2];
      if (bass[s % bass.length] > 0) this.tone(bass[s % bass.length], 'sawtooth', 0.1, 0.12, this.sfxGain, t);
      if (lead[s % lead.length] > 0) this.tone(lead[s % lead.length], 'triangle', 0.09, 0.11, this.sfxGain, t);
      if (s % 4 === 0) this.tone(86, 'triangle', 0.12, 0.22, this.sfxGain, t, 44);
      if (s % 4 === 2) this.noise(0.045, 2400, 0.14, 'bandpass');
    } else if (emoteId === 'laugh_it_up') {
      // Comedic donkey-hee-haw alternating sawtooth glissandos
      if (s % 4 === 0) {
        this.tone(360, 'sawtooth', 0.15, 0.14, this.sfxGain, t, 590);
      } else if (s % 4 === 2) {
        this.tone(540, 'sawtooth', 0.16, 0.14, this.sfxGain, t, 290);
        this.noise(0.035, 1400, 0.09, 'bandpass');
      }
      if (s % 8 === 0) this.tone(110, 'triangle', 0.12, 0.16, this.sfxGain, t, 68);
    } else if (emoteId === 'boogie_down') {
      // 70s funky slap-bass disco octave groove + crisp clap
      const discoBass = [110, 220, 110, 196, 130.8, 261.6, 146.8, 293.7, 110, 220, 164.8, 329.6, 146.8, 293.7, 130.8, 261.6];
      this.tone(discoBass[s], 'sawtooth', 0.1, 0.13, this.sfxGain, t);
      if (s % 2 === 1) this.tone(discoBass[s] * 2, 'square', 0.07, 0.07, this.sfxGain, t);
      if (s % 4 === 0) this.tone(82, 'triangle', 0.13, 0.22, this.sfxGain, t, 44);
      if (s % 4 === 2) this.noise(0.06, 2000, 0.17, 'bandpass');
    }
  }

  public dispose(): void {
    this.stopEmoteMusic();
    this.setMusic('none');
    try {
      this.vehOsc?.stop();
      this.vehSubOsc?.stop();
    } catch {
      // Ignore already-stopped oscillators
    }
    this.vehOsc = null;
    this.vehSubOsc = null;
    this.vehGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

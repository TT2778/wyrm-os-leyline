import type { TowerType } from './types';

/**
 * C 大调五声音阶（C4, D4, E4, G4, A4, C5, D5, E5）
 * 所有音效严格锁定在柔和三角波/正弦波与五声音阶内，
 * 配合低通滤镜、动态压缩与触发节流，久听顺滑不爆音。
 */
const PENTATONIC = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
} as const;

const TOWER_SCALES: Record<TowerType, readonly number[]> = {
  ember: [PENTATONIC.C4, PENTATONIC.D4, PENTATONIC.E4, PENTATONIC.G4],
  frost: [PENTATONIC.G4, PENTATONIC.A4, PENTATONIC.C5, PENTATONIC.E5],
  gale: [PENTATONIC.D4, PENTATONIC.E4, PENTATONIC.A4, PENTATONIC.D5],
  prism: [PENTATONIC.C5, PENTATONIC.D5, PENTATONIC.E5, PENTATONIC.A4],
};

export type SfxId =
  | 'ui_click'
  | 'ui_deny'
  | 'overclock_chime'
  | 'mech_reboot'
  | 'crystal_shimmer'
  | 'shield_break'
  | 'boss_bell'
  | 'tower_break'
  | 'energy_pulse';

const SFX_URLS: Record<SfxId, string> = {
  ui_click: './assets/sfx/ui_click.ogg',
  ui_deny: './assets/sfx/ui_deny.ogg',
  overclock_chime: './assets/sfx/overclock_chime.ogg',
  mech_reboot: './assets/sfx/mech_reboot.ogg',
  crystal_shimmer: './assets/sfx/crystal_shimmer.ogg',
  shield_break: './assets/sfx/shield_break.ogg',
  boss_bell: './assets/sfx/boss_bell.ogg',
  tower_break: './assets/sfx/tower_break.ogg',
  energy_pulse: './assets/sfx/energy_pulse.ogg',
};

export interface AudioHealthStats {
  contextState: string;
  activeVoices: number;
  peakVoices: number;
  totalNotesPlayed: number;
  throttledCount: number;
  samplesLoaded: number;
  ambientEnabled: boolean;
  muted: boolean;
  volume: number;
}

export class MusicBoxAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientStarted = false;
  private ambientEnabled = true;
  private muted = false;
  private volume = 0.55;

  private readonly sampleBuffers = new Map<SfxId, AudioBuffer>();
  private preloadStarted = false;
  private lastSampleTime: Partial<Record<SfxId, number>> = {};

  private lastGlobalTime = 0;
  private lastChannelTime: Record<string, number> = {};
  private noteIndex: Record<string, number> = {};
  private activeVoices = 0;
  private peakVoices = 0;
  private totalNotesPlayed = 0;
  private throttledCount = 0;
  private readonly maxVoices = 8;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      // 统一将 CC0 采样响度控制在五声音阶八音盒之下，温润不刺耳
      this.sfxBus.gain.value = 0.56;

      this.lowpass = this.ctx.createBiquadFilter();
      this.lowpass.type = 'lowpass';
      this.lowpass.frequency.value = 2500;
      this.lowpass.Q.value = 0.6;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.2;

      this.sfxBus.connect(this.masterGain);
      this.masterGain.connect(this.lowpass);
      this.lowpass.connect(compressor);
      compressor.connect(this.ctx.destination);
      this.syncMasterGain();
      this.initAmbientBed();
      void this.preloadSamples();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private async preloadSamples(): Promise<void> {
    if (this.preloadStarted || !this.ctx) return;
    this.preloadStarted = true;
    const ctx = this.ctx;
    const entries = Object.entries(SFX_URLS) as Array<[SfxId, string]>;
    await Promise.all(
      entries.map(async ([id, url]) => {
        try {
          const resp = await fetch(url);
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.sampleBuffers.set(id, decoded);
        } catch {
          // 离线或解码异常时自动退回纯 Web Audio 合成层，绝不抛错
        }
      })
    );
  }

  /**
   * 极轻柔 CRT 终端暖粉噪 + 110Hz 地脉低频嗡鸣（不盖过八音盒，可一键开关）
   */
  private initAmbientBed(): void {
    if (this.ambientStarted || !this.ctx || !this.masterGain) return;
    this.ambientStarted = true;
    const ctx = this.ctx;

    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    // 简易一阶粉红噪声滤波，消除刺耳高频嘶声
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.5;
    }

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;

    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 110;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = this.ambientEnabled ? 0.026 : 0;

    src.connect(filter);
    filter.connect(this.ambientGain);
    drone.connect(droneGain);
    droneGain.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    src.start();
    drone.start();
  }

  public setAmbientEnabled(enabled: boolean): void {
    this.ambientEnabled = enabled;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(enabled ? 0.026 : 0, this.ctx.currentTime, 0.08);
    }
  }

  public isAmbientEnabled(): boolean {
    return this.ambientEnabled;
  }

  private playSample(
    id: SfxId,
    gainScale = 0.4,
    playbackRate = 1.0,
    minGapMs = 90
  ): void {
    if (this.muted || !this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    const buffer = this.sampleBuffers.get(id);
    if (!buffer) return;
    const nowMs = performance.now();
    const prev = this.lastSampleTime[id] ?? 0;
    if (nowMs - prev < minGapMs) {
      this.throttledCount++;
      return;
    }
    if (this.activeVoices >= this.maxVoices + 4) {
      this.throttledCount++;
      return;
    }
    this.lastSampleTime[id] = nowMs;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const g = this.ctx.createGain();
    g.gain.value = gainScale;
    src.connect(g);
    g.connect(this.sfxBus);

    this.activeVoices++;
    if (this.activeVoices > this.peakVoices) this.peakVoices = this.activeVoices;

    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        src.disconnect();
        g.disconnect();
      } catch {
        // 忽略已断开
      }
    };
    src.onended = cleanup;
    src.start();
    window.setTimeout(cleanup, Math.round((buffer.duration / Math.max(0.25, playbackRate) + 0.15) * 1000));
  }

  public getStats(): AudioHealthStats {
    return {
      contextState: this.ctx?.state ?? 'uninitialized',
      activeVoices: this.activeVoices,
      peakVoices: this.peakVoices,
      totalNotesPlayed: this.totalNotesPlayed,
      throttledCount: this.throttledCount,
      samplesLoaded: this.sampleBuffers.size,
      ambientEnabled: this.ambientEnabled,
      muted: this.muted,
      volume: Math.round(this.volume * 100),
    };
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume01: number): void {
    this.volume = Math.max(0, Math.min(1, volume01));
    this.syncMasterGain();
  }

  public getVolume(): number {
    return this.volume;
  }

  private syncMasterGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.muted ? 0 : this.volume * 0.32;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  private canTrigger(channel: string, channelGapMs: number, globalGapMs = 65): boolean {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    if (this.activeVoices >= this.maxVoices) {
      this.throttledCount++;
      return false;
    }
    const now = performance.now();
    if (now - this.lastGlobalTime < globalGapMs) {
      this.throttledCount++;
      return false;
    }
    const prev = this.lastChannelTime[channel] ?? 0;
    if (now - prev < channelGapMs) {
      this.throttledCount++;
      return false;
    }
    this.lastGlobalTime = now;
    this.lastChannelTime[channel] = now;
    return true;
  }

  private playTone(
    freq: number,
    wave: 'sine' | 'triangle',
    durationSec: number,
    peakGain: number,
    delaySec = 0,
    detuneCents = 0,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.activeVoices >= this.maxVoices + 3) return;

    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }
    if (detuneCents !== 0) {
      osc.detune.setValueAtTime(detuneCents, now);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(env);
    env.connect(this.masterGain);

    this.activeVoices++;
    this.totalNotesPlayed++;
    if (this.activeVoices > this.peakVoices) {
      this.peakVoices = this.activeVoices;
    }

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // 忽略已断开节点
      }
    };

    osc.onended = release;
    osc.start(now);
    osc.stop(now + durationSec + 0.025);
    window.setTimeout(release, Math.round((delaySec + durationSec + 0.15) * 1000));
  }

  public playTowerNote(type: TowerType, stepBoost = 0, dualChord = false): void {
    const gap = type === 'prism' ? 125 : 135;
    if (!this.canTrigger(`tower_${type}`, gap)) return;

    const scale = TOWER_SCALES[type];
    const idx = ((this.noteIndex[type] ?? 0) + stepBoost) % scale.length;
    this.noteIndex[type] = idx + 1;
    const freq = scale[idx];

    if (type === 'ember') {
      this.playTone(freq, 'triangle', 0.28, 0.2);
      // v3.2 双星连珠：附加柔和五声双音和弦
      if (dualChord) {
        const harmony = scale[(idx + 2) % scale.length];
        this.playTone(harmony, 'sine', 0.3, 0.13, 0.032);
      }
    } else if (type === 'frost') {
      this.playTone(freq, 'sine', 0.4, 0.2);
      this.playTone(freq * 2, 'sine', 0.18, 0.055, 0.006);
    } else if (type === 'gale') {
      this.playTone(freq, 'sine', 0.34, 0.15, 0, -5);
      this.playTone(freq, 'sine', 0.36, 0.11, 0.026, 6);
    } else {
      this.playTone(freq, 'triangle', 0.28, 0.17);
      if (stepBoost > 0) {
        const nextFreq = scale[(idx + 1) % scale.length];
        this.playTone(nextFreq, 'sine', 0.24, 0.1, 0.055);
      }
    }
  }

  public playResonantArc(): void {
    if (!this.canTrigger('arc', 180, 50)) return;
    this.playTone(PENTATONIC.G4, 'triangle', 0.22, 0.16, 0);
    this.playTone(PENTATONIC.C5, 'sine', 0.24, 0.14, 0.04);
    this.playTone(PENTATONIC.E5, 'sine', 0.26, 0.12, 0.08);
  }

  public playPurify(bonus = false): void {
    if (!this.canTrigger('purify', 150, 55)) return;
    this.playTone(bonus ? PENTATONIC.E5 : PENTATONIC.C5, 'sine', 0.22, 0.12);
    if (bonus) {
      this.playSample('crystal_shimmer', 0.26, 1.08, 170);
    }
  }

  public playOrbArrive(): void {
    if (!this.canTrigger('orb', 210, 65)) return;
    this.playTone(PENTATONIC.E5, 'sine', 0.16, 0.065);
  }

  public playDragonNudge(): void {
    if (!this.canTrigger('nudge', 260, 45)) return;
    this.playTone(PENTATONIC.D4, 'triangle', 0.22, 0.16);
    this.playTone(PENTATONIC.C4, 'sine', 0.32, 0.18, 0.07);
  }

  public playWyrmRollChord(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const chord = [
      PENTATONIC.C4,
      PENTATONIC.E4,
      PENTATONIC.G4,
      PENTATONIC.A4,
      PENTATONIC.C5,
      PENTATONIC.E5,
    ];
    chord.forEach((freq, i) => {
      this.playTone(freq, i % 2 === 0 ? 'triangle' : 'sine', 0.58, 0.16, i * 0.065);
    });
  }

  /**
   * 黎明通关清脆五声音阶凯旋和弦
   */
  public playDawnVictoryChord(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const fanfare = [
      { f: PENTATONIC.C4, t: 0, d: 0.45 },
      { f: PENTATONIC.E4, t: 0.08, d: 0.45 },
      { f: PENTATONIC.G4, t: 0.16, d: 0.48 },
      { f: PENTATONIC.C5, t: 0.26, d: 0.65 },
      { f: PENTATONIC.D5, t: 0.36, d: 0.65 },
      { f: PENTATONIC.E5, t: 0.46, d: 0.85 },
    ];
    for (const n of fanfare) {
      this.playTone(n.f, 'sine', n.d, 0.17, n.t);
      this.playTone(n.f * 0.5, 'triangle', n.d * 0.8, 0.08, n.t);
    }
  }

  /**
   * 巨龙被吵醒时的低沉像素龙吟 / 叹息音效（柔和低通，绝不刺耳）
   */
  public playDragonWakeRoar(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playTone(196.0, 'triangle', 0.72, 0.24, 0, 0, 98.0);
    this.playTone(146.83, 'sine', 0.88, 0.22, 0.06, -8, 82.41);
    this.playTone(261.63, 'triangle', 0.45, 0.11, 0.14, 5, 130.81);
  }

  /**
   * 眠龙怒眠护巢反击：低沉厚重龙啸 + 炽金冲击波扩散余韵
   */
  public playWyrmCounterRoar(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    // 低频胸腔龙啸主音 + Kenney 沉重古钟共鸣层
    this.playTone(110.0, 'triangle', 0.65, 0.26, 0, 0, 55.0);
    this.playTone(164.81, 'sine', 0.78, 0.22, 0.03, -6, 73.42);
    this.playTone(329.63, 'triangle', 0.36, 0.14, 0.05, 8, 196.0);
    this.playTone(PENTATONIC.G4, 'sine', 0.48, 0.12, 0.12, 0, PENTATONIC.C4);
    this.playSample('boss_bell', 0.46, 0.82, 300);
  }

  /**
   * 魔导热更新补丁写入终端清脆音效
   */
  public playPatchInstall(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playTone(PENTATONIC.E4, 'triangle', 0.16, 0.15, 0);
    this.playTone(PENTATONIC.G4, 'sine', 0.18, 0.16, 0.06);
    this.playTone(PENTATONIC.C5, 'sine', 0.34, 0.18, 0.12);
    this.playSample('overclock_chime', 0.34, 1.0, 140);
  }

  /**
   * 单塔超频 Lv.2 专属升阶和弦 + 能量脉冲微层
   */
  public playTowerOverclock(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playTone(PENTATONIC.C4, 'triangle', 0.18, 0.16, 0);
    this.playTone(PENTATONIC.G4, 'sine', 0.22, 0.17, 0.05);
    this.playTone(PENTATONIC.C5, 'sine', 0.28, 0.18, 0.1);
    this.playTone(PENTATONIC.E5, 'triangle', 0.36, 0.16, 0.15);
    this.playSample('overclock_chime', 0.4, 1.12, 120);
    this.playSample('energy_pulse', 0.22, 1.25, 200);
  }

  /**
   * 紧急修复 +1 耐久：清脆机械继电器闭合 + 温暖回响
   */
  public playTowerRepair(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playSample('mech_reboot', 0.45, 1.05, 100);
    this.playTone(PENTATONIC.G4, 'triangle', 0.16, 0.14, 0.03);
    this.playTone(PENTATONIC.C5, 'sine', 0.24, 0.15, 0.09);
  }

  /**
   * 节点满载 / 无法建造拒绝音
   */
  public playNodeCapDeny(): void {
    if (!this.canTrigger('deny', 140, 30)) return;
    this.playTone(174.61, 'triangle', 0.14, 0.14, 0, 0, 130.81);
    this.playSample('ui_deny', 0.38, 0.96, 120);
  }

  /**
   * Boss 在场低沉心跳低频脉动音（克制不刺耳，遵守全局静音）
   */
  public playBossHeartbeat(enraged = false): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const gain = enraged ? 0.16 : 0.12;
    this.playTone(68, 'sine', 0.16, gain, 0, 0, 46);
    this.playTone(62, 'triangle', 0.18, gain * 0.78, 0.17, 0, 42);
  }

  /**
   * Boss 点名火球 / 狂暴横扫光束发射音效
   */
  public playBossAttack(heavy = false): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (heavy) {
      this.playTone(180, 'triangle', 0.52, 0.24, 0, 0, 74);
      this.playTone(320, 'sine', 0.36, 0.14, 0.04, 8, 120);
      this.playSample('energy_pulse', 0.36, 0.76, 260);
    } else {
      this.playTone(260, 'triangle', 0.24, 0.18, 0, 0, 110);
    }
  }

  /**
   * 魔法塔耐久归零被摧毁的低沉碎裂音
   */
  public playTowerDestroyed(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playTone(160, 'triangle', 0.34, 0.22, 0, 0, 58);
    this.playTone(240, 'sine', 0.18, 0.12, 0.05, -10, 90);
    this.playSample('tower_break', 0.44, 0.92, 180);
  }

  /**
   * Boss 登场复古合成器低沉雷达警报音（3 声克制低频脉冲，遵守静音开关）
   */
  public playBossRadarAlert(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    [0, 0.42, 0.84].forEach((delay) => {
      this.playTone(220.0, 'triangle', 0.24, 0.2, delay, 0, 164.81);
      this.playTone(440.0, 'sine', 0.14, 0.08, delay + 0.04, 0, 329.63);
    });
    this.playSample('boss_bell', 0.34, 0.95, 400);
  }

  /**
   * 破盾清脆碎裂音效
   */
  public playShieldBreak(): void {
    if (!this.canTrigger('shield', 110, 35)) return;
    this.playTone(PENTATONIC.E5, 'sine', 0.12, 0.16, 0, 12, PENTATONIC.C5);
    this.playTone(PENTATONIC.D5, 'triangle', 0.14, 0.12, 0.03);
    this.playSample('shield_break', 0.38, 1.05, 110);
  }

  /**
   * 手动重启被瘫痪魔法塔（REBOOT）终端重启提示音
   */
  public playTowerReboot(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.playSample('mech_reboot', 0.46, 1.15, 90);
    this.playTone(PENTATONIC.D4, 'triangle', 0.1, 0.16, 0);
    this.playTone(PENTATONIC.A4, 'sine', 0.16, 0.18, 0.055);
    this.playTone(PENTATONIC.E5, 'sine', 0.22, 0.16, 0.11);
  }

  /**
   * Boss 被净化时的史诗五声和弦爆发
   */
  public playBossDefeatBurst(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    [PENTATONIC.C4, PENTATONIC.G4, PENTATONIC.C5, PENTATONIC.E5].forEach((f, i) => {
      this.playTone(f, 'triangle', 0.55, 0.18, i * 0.05);
      this.playTone(f * 2, 'sine', 0.35, 0.07, i * 0.05 + 0.03);
    });
    this.playSample('tower_break', 0.36, 0.78, 300);
    this.playSample('boss_bell', 0.42, 1.1, 300);
  }

  public playUiBlip(confirm = true): void {
    if (!this.canTrigger('ui', 65, 25)) return;
    this.playTone(confirm ? PENTATONIC.G4 : PENTATONIC.D4, 'sine', 0.1, 0.11);
    this.playSample(confirm ? 'ui_click' : 'ui_deny', confirm ? 0.28 : 0.24, 1.0, 65);
  }
}

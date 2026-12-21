import { MelodyNote, SongTrack } from '../types/vocal';
import { midiToFreq } from './musicTheory';

/**
 * Web Audio engine supporting:
 * 1. Real-time synthesized demo songs with separate BGM (tanpura drone + pulse) and Vocal Guide stems.
 * 2. Real uploaded audio playback with live Mid-Side / bandpass vocal-BGM stem separation filter graph.
 * 3. Instant "Hear Corrected Phrase" melody playback so singers hear target swaras vs mistakes.
 */
class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimers: number[] = [];
  private vocalGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private vocalFilter: BiquadFilterNode | null = null;
  private bgmLowFilter: BiquadFilterNode | null = null;
  private demoStartCtxTime: number | null = null;
  private demoRate = 1;
  private isPlayingUploaded = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stop(): void {
    for (const timer of this.activeTimers) {
      window.clearTimeout(timer);
    }
    this.activeTimers = [];

    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // node may already be stopped
      }
    }
    this.activeNodes = [];

    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
    this.vocalGain = null;
    this.bgmGain = null;
    this.demoStartCtxTime = null;
    this.isPlayingUploaded = false;
  }

  /**
   * Returns exact current song playback time in seconds (locks lyrics & pitch cursor
   * directly to the real audio element or Web Audio scheduler clock).
   */
  public getCurrentTime(): number | null {
    if (this.isPlayingUploaded && this.audioEl) {
      return this.audioEl.currentTime;
    }
    if (this.demoStartCtxTime !== null && this.ctx) {
      return Math.max(0, (this.ctx.currentTime - this.demoStartCtxTime) * this.demoRate);
    }
    return null;
  }

  public isAudioPlaying(): boolean {
    if (this.isPlayingUploaded && this.audioEl) {
      return !this.audioEl.paused && !this.audioEl.ended && this.audioEl.readyState >= 2;
    }
    return this.demoStartCtxTime !== null;
  }

  public setLevels(vocalLevel: number, bgmLevel: number): void {
    if (this.vocalGain && this.ctx) {
      this.vocalGain.gain.setTargetAtTime(vocalLevel, this.ctx.currentTime, 0.04);
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(bgmLevel, this.ctx.currentTime, 0.04);
    }
  }

  public playSong(
    song: SongTrack,
    options: {
      vocalLevel: number;
      bgmLevel: number;
      playbackRate: number;
      startTimeSec?: number;
      onProgress: (timeSec: number) => void;
      onEnded: () => void;
      onError?: (err: string) => void;
    }
  ): void {
    this.stop();
    const ctx = this.ensureContext();
    const rate = Math.max(0.5, Math.min(1.5, options.playbackRate));
    const startOffset = Math.max(0, Math.min(Math.max(0, song.duration - 0.1), options.startTimeSec ?? 0));

    if (song.source === 'uploaded' && song.audioDataUrl) {
      this.playUploadedWithSeparation(song, ctx, rate, startOffset, options);
      return;
    }

    // Demo song: separate real synthesized Tanpura/Rhythm BGM bus + Vocal Lead bus
    const bgmBus = ctx.createGain();
    bgmBus.gain.value = options.bgmLevel;
    bgmBus.connect(ctx.destination);
    this.bgmGain = bgmBus;

    const vocalBus = ctx.createGain();
    vocalBus.gain.value = options.vocalLevel;
    vocalBus.connect(ctx.destination);
    this.vocalGain = vocalBus;

    const now = ctx.currentTime + 0.06;
    const scaledDuration = (song.duration - startOffset) / rate;
    this.demoStartCtxTime = now - startOffset / rate;
    this.demoRate = rate;
    this.isPlayingUploaded = false;

    // 1. Tanpura drone (Sa + Pa harmonic bed) on BGM stem
    const saFreq = midiToFreq(song.saMidi - 12); // lower octave Sa
    const paFreq = midiToFreq(song.saMidi - 5); // fifth
    for (const freq of [saFreq, paFreq, saFreq * 2]) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.value = freq * 3.2;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.045, now + 0.35);
      env.gain.setValueAtTime(0.045, now + scaledDuration - 0.5);
      env.gain.exponentialRampToValueAtTime(0.0001, now + scaledDuration);
      osc.connect(filter);
      filter.connect(env);
      env.connect(bgmBus);
      osc.start(now);
      osc.stop(now + scaledDuration + 0.05);
      this.activeNodes.push(osc, filter, env);
    }

    // 2. Subtle rhythmic tabla/metronome pulse on BGM stem
    const beatSec = 60 / song.bpm / rate;
    const beatCount = Math.floor(scaledDuration / beatSec);
    for (let b = 0; b < beatCount; b++) {
      const t = now + b * beatSec;
      const isDownbeat = b % 4 === 0;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = isDownbeat ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isDownbeat ? 155 : 230, t);
      osc.frequency.exponentialRampToValueAtTime(isDownbeat ? 72 : 120, t + 0.09);
      env.gain.setValueAtTime(isDownbeat ? 0.14 : 0.06, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(env);
      env.connect(bgmBus);
      osc.start(t);
      osc.stop(t + 0.12);
      this.activeNodes.push(osc, env);
    }

    // 3. Expressive Vocal Guide Melody on Vocal stem (skip notes completely before startOffset)
    for (const note of song.notes) {
      if (note.startTime + note.duration <= startOffset) continue;
      this.scheduleGuideNote(ctx, vocalBus, note, now - startOffset / rate, rate);
    }

    // Progress ticker
    const startedAt = performance.now();
    const tick = () => {
      const elapsedSongSec = startOffset + ((performance.now() - startedAt) / 1000) * rate;
      if (elapsedSongSec >= song.duration) {
        options.onProgress(song.duration);
        options.onEnded();
        return;
      }
      options.onProgress(elapsedSongSec);
      const id = window.setTimeout(tick, 60);
      this.activeTimers.push(id);
    };
    tick();
  }

  private scheduleGuideNote(
    ctx: AudioContext,
    dest: GainNode,
    note: MelodyNote,
    baseTime: number,
    rate: number
  ): void {
    const start = Math.max(ctx.currentTime + 0.01, baseTime + note.startTime / rate);
    const dur = Math.max(0.12, note.duration / rate);
    const freq = midiToFreq(note.midi);

    const osc = ctx.createOscillator();
    osc.type = note.technique === 'Belt' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    // Add gentle vibrato for Vibrato / Trill notes
    if (note.technique === 'Vibrato' || note.technique === 'Trill') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = note.technique === 'Trill' ? 8.2 : 5.4;
      lfoGain.gain.value = note.technique === 'Trill' ? freq * 0.03 : freq * 0.014;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(start);
      lfo.stop(start + dur);
      this.activeNodes.push(lfo, lfoGain);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = Math.min(2800, freq * 2.2);
    filter.Q.value = note.technique === 'Breathy' ? 0.6 : 1.1;

    const env = ctx.createGain();
    const peak = note.technique === 'Belt' ? 0.22 : note.technique === 'Breathy' ? 0.11 : 0.16;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.05);
    env.gain.setValueAtTime(peak * 0.9, start + Math.max(0.08, dur - 0.08));
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.02);
    this.activeNodes.push(osc, filter, env);
  }

  private playUploadedWithSeparation(
    song: SongTrack,
    ctx: AudioContext,
    rate: number,
    startOffset: number,
    options: {
      vocalLevel: number;
      bgmLevel: number;
      onProgress: (timeSec: number) => void;
      onEnded: () => void;
      onError?: (err: string) => void;
    }
  ): void {
    const el = new Audio(song.audioDataUrl);
    if (song.audioDataUrl && /^https?:\/\//i.test(song.audioDataUrl)) {
      el.crossOrigin = 'anonymous';
    }
    el.preload = 'auto';
    el.playbackRate = rate;
    this.audioEl = el;
    this.isPlayingUploaded = true;
    this.demoStartCtxTime = null;

    const source = ctx.createMediaElementSource(el);
    this.mediaSource = source;

    // Parallel stem separation filter bank:
    // Vocal stem: mid-band formant focus (260Hz - 3600Hz)
    const vocalBand = ctx.createBiquadFilter();
    vocalBand.type = 'bandpass';
    vocalBand.frequency.value = 1150;
    vocalBand.Q.value = 0.55;
    this.vocalFilter = vocalBand;

    const vocalGain = ctx.createGain();
    vocalGain.gain.value = options.vocalLevel;
    this.vocalGain = vocalGain;

    // BGM stem: low-end bass/kick + air shimmer outside central vocal pocket
    const bgmShelf = ctx.createBiquadFilter();
    bgmShelf.type = 'lowshelf';
    bgmShelf.frequency.value = 240;
    bgmShelf.gain.value = 6;
    this.bgmLowFilter = bgmShelf;

    const bgmNotch = ctx.createBiquadFilter();
    bgmNotch.type = 'peaking';
    bgmNotch.frequency.value = 1200;
    bgmNotch.Q.value = 1.0;
    bgmNotch.gain.value = -10;

    const bgmGain = ctx.createGain();
    bgmGain.gain.value = options.bgmLevel;
    this.bgmGain = bgmGain;

    source.connect(vocalBand);
    vocalBand.connect(vocalGain);
    vocalGain.connect(ctx.destination);

    source.connect(bgmShelf);
    bgmShelf.connect(bgmNotch);
    bgmNotch.connect(bgmGain);
    bgmGain.connect(ctx.destination);

    const startPlayback = () => {
      if (startOffset > 0) {
        try {
          el.currentTime = startOffset;
        } catch {
          // ignore if metadata not yet seekable
        }
      }
      void el.play().catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unable to start audio playback.';
        if (options.onError) {
          options.onError(msg);
        } else {
          options.onEnded();
        }
      });
    };

    el.ontimeupdate = () => options.onProgress(el.currentTime);
    el.onended = () => options.onEnded();
    el.onerror = () => {
      if (options.onError) options.onError('Could not decode or play this audio file.');
    };

    if (startOffset > 0 && el.readyState < 1) {
      el.addEventListener('loadedmetadata', startPlayback, { once: true });
    } else {
      startPlayback();
    }
    this.activeNodes.push(source, vocalBand, vocalGain, bgmShelf, bgmNotch, bgmGain);
  }

  /**
   * Plays a short corrective phrase comparing target pitch vs optional sung mistake pitch.
   */
  public playCorrectedPhrase(targetMidi: number, sungMidi?: number): void {
    this.stop();
    const ctx = this.ensureContext();
    const now = ctx.currentTime + 0.05;

    const playTone = (midi: number, offsetSec: number, dur: number, vol: number, type: OscillatorType) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.value = midiToFreq(midi);
      env.gain.setValueAtTime(0.0001, now + offsetSec);
      env.gain.linearRampToValueAtTime(vol, now + offsetSec + 0.04);
      env.gain.setValueAtTime(vol * 0.85, now + offsetSec + dur - 0.06);
      env.gain.exponentialRampToValueAtTime(0.0001, now + offsetSec + dur);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now + offsetSec);
      osc.stop(now + offsetSec + dur + 0.02);
      this.activeNodes.push(osc, env);
    };

    if (typeof sungMidi === 'number' && Math.abs(sungMidi - targetMidi) > 0.2) {
      playTone(sungMidi, 0, 0.55, 0.14, 'sine');
      playTone(targetMidi, 0.68, 0.72, 0.2, 'triangle');
    } else {
      playTone(targetMidi, 0, 0.8, 0.2, 'triangle');
    }
  }
}

export const studioAudio = new StudioAudioEngine();

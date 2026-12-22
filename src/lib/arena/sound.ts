/** 練功場的音效：全部用瀏覽器現場合成（不放別人的音檔）。要玩家按過「開始打」才發得出聲音 */
import type { Sound } from "./world";

export type Effect = Sound | "finish" | "count";
type Tone = { wave: OscillatorType; from: number; to: number; seconds: number; volume: number; delay?: number };
const TONES: Record<Effect, Tone[]> = {
  swing: [],
  hit: [{ wave: "triangle", from: 230, to: 85, seconds: 0.11, volume: 0.5 }],
  crit: [{ wave: "triangle", from: 330, to: 80, seconds: 0.17, volume: 0.6 }, { wave: "square", from: 1250, to: 620, seconds: 0.09, volume: 0.1 }],
  miss: [{ wave: "sine", from: 520, to: 300, seconds: 0.1, volume: 0.13 }],
  kill: [{ wave: "square", from: 660, to: 660, seconds: 0.07, volume: 0.1 }, { wave: "square", from: 990, to: 990, seconds: 0.13, volume: 0.1, delay: 0.07 }],
  jump: [{ wave: "sine", from: 290, to: 540, seconds: 0.11, volume: 0.17 }],
  count: [{ wave: "square", from: 520, to: 520, seconds: 0.09, volume: 0.09 }],
  finish: [523, 659, 784, 1047].map((hz, i) => ({ wave: "square" as const, from: hz, to: hz, seconds: i === 3 ? 0.4 : 0.13, volume: 0.11, delay: i * 0.13 })),
};
/** 揮出去、打到肉的沙沙聲：濾過的雜音 [中心頻率, 秒, 音量] */
const NOISE: Partial<Record<Effect, [number, number, number]>> = { swing: [1900, 0.1, 0.13], hit: [850, 0.07, 0.36], crit: [1300, 0.12, 0.42] };

export type Player = { wake: () => void; play: (effect: Effect) => void; close: () => void };

export function createPlayer(): Player {
  let context: AudioContext | null = null;
  let out: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  const last = new Map<Effect, number>();
  return {
    wake() {
      try {
        if (!context) {
          context = new AudioContext();
          out = context.createGain();
          out.gain.value = 0.5;
          out.connect(context.destination);
          noise = context.createBuffer(1, context.sampleRate / 4, context.sampleRate);
          const data = noise.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        void context.resume().catch(() => {});
      } catch {
        // 這台不能放聲音就安靜玩
        context = null;
      }
    },
    play(effect) {
      if (!context || !out) return;
      if (context.state !== "running") {
        // 剛按開始還沒醒、手機切出去再回來會停住：叫醒它，倒數那聲補放
        const waking = context;
        void waking.resume().then(() => {
          if (effect === "count" && context === waking && waking.state === "running") this.play(effect);
        }).catch(() => {});
        return;
      }
      const now = context.currentTime;
      // 一次打六隻不用同時響六聲
      if (now - (last.get(effect) ?? -1) < 0.04) return;
      last.set(effect, now);
      for (const tone of TONES[effect]) {
        const at = now + (tone.delay ?? 0);
        const wave = context.createOscillator();
        const gain = context.createGain();
        wave.type = tone.wave;
        wave.frequency.setValueAtTime(tone.from, at);
        wave.frequency.exponentialRampToValueAtTime(tone.to, at + tone.seconds);
        gain.gain.setValueAtTime(tone.volume, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + tone.seconds);
        wave.connect(gain).connect(out);
        wave.start(at);
        wave.stop(at + tone.seconds);
      }
      const rustle = NOISE[effect];
      if (!rustle || !noise) return;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = noise;
      filter.type = "bandpass";
      filter.frequency.value = rustle[0];
      gain.gain.setValueAtTime(rustle[2], now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + rustle[1]);
      source.connect(filter).connect(gain).connect(out);
      source.start(now);
      source.stop(now + rustle[1]);
    },
    close() {
      void context?.close().catch(() => {});
      context = null;
    },
  };
}

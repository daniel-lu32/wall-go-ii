"use client";

// Tiny synthesized sound effects (no audio files). Off until the player turns
// sound on; the choice is remembered.

export type Sfx = "click" | "chip" | "flip" | "turn" | "win" | "lose" | "tick" | "error" | "join";

let ctx: AudioContext | null = null;
const KEY = "gg.sound";

export function soundOn(): boolean {
  return typeof window !== "undefined" && localStorage.getItem(KEY) === "1";
}

export function setSound(on: boolean) {
  localStorage.setItem(KEY, on ? "1" : "0");
  if (on) play("chip");
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function play(kind: Sfx) {
  if (!soundOn()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime;
    switch (kind) {
      case "click":
        tone(880, t, 0.05, "triangle", 0.05);
        break;
      case "chip":
        tone(1800, t, 0.06, "square", 0.025);
        tone(2400, t + 0.04, 0.07, "square", 0.02);
        break;
      case "flip":
        tone(420, t, 0.08, "triangle", 0.06);
        tone(640, t + 0.05, 0.08, "triangle", 0.05);
        break;
      case "turn":
        tone(660, t, 0.12, "sine", 0.08);
        tone(990, t + 0.1, 0.18, "sine", 0.06);
        break;
      case "tick":
        tone(1200, t, 0.03, "square", 0.02);
        break;
      case "win":
        [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, 0.3, "triangle", 0.07));
        break;
      case "lose":
        [392, 330, 262].forEach((f, i) => tone(f, t + i * 0.14, 0.32, "sine", 0.07));
        break;
      case "error":
        tone(180, t, 0.18, "sawtooth", 0.03);
        break;
      case "join":
        tone(740, t, 0.1, "sine", 0.05);
        tone(988, t + 0.08, 0.12, "sine", 0.05);
        break;
    }
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

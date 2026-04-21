// Gentle procedural robot-ish sounds via Web Audio API.
// No assets. Very low volume. Toggle with localStorage 'automation.sound'.

let ctx: AudioContext | null = null;
function ac(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function soundsEnabled(): boolean {
  try {
    return localStorage.getItem("automation.sound") !== "off";
  } catch {
    return true;
  }
}

export function setSoundsEnabled(on: boolean) {
  try {
    localStorage.setItem("automation.sound", on ? "on" : "off");
  } catch {}
}

type Blip = { freq: number; dur: number; type?: OscillatorType; slideTo?: number };

function play(blips: Blip[], gain = 0.04) {
  if (!soundsEnabled()) return;
  try {
    const a = ac();
    let t = a.currentTime;
    for (const b of blips) {
      const osc = a.createOscillator();
      const g = a.createGain();
      osc.type = b.type ?? "sine";
      osc.frequency.setValueAtTime(b.freq, t);
      if (b.slideTo) osc.frequency.exponentialRampToValueAtTime(b.slideTo, t + b.dur);
      // gentle envelope — fast attack, smooth release (no clicks)
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + b.dur);
      osc.connect(g).connect(a.destination);
      osc.start(t);
      osc.stop(t + b.dur + 0.02);
      t += b.dur * 0.85;
    }
  } catch {
    // audio may fail before first user gesture — ignore
  }
}

export const sfx = {
  switchProject: () => play([{ freq: 620, dur: 0.06, type: "triangle", slideTo: 720 }]),
  focus: () => play([{ freq: 880, dur: 0.04, type: "sine" }], 0.02),
  execute: () => play([{ freq: 520, dur: 0.05, type: "square", slideTo: 780 }]),
  success: () =>
    play([
      { freq: 660, dur: 0.06, type: "triangle" },
      { freq: 990, dur: 0.08, type: "triangle" },
    ]),
  error: () =>
    play([
      { freq: 220, dur: 0.1, type: "sawtooth", slideTo: 140 },
    ], 0.05),
  show: () => play([{ freq: 440, dur: 0.04, type: "sine", slideTo: 660 }], 0.025),
  hide: () => play([{ freq: 660, dur: 0.04, type: "sine", slideTo: 330 }], 0.02),
};

// Gentle Web Audio API Music-Box Synthesizer ("We Wish You a Merry Christmas")

const NOTES = {
  G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00,
};

// [note, durationBeats]
const MELODY = [
  ['G4', 1], ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
  ['A4', 1], ['A4', 1], ['A4', 1],
  ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5],
  ['B4', 1], ['G4', 1], ['G4', 1],
  ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5],
  ['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
  ['A4', 1], ['D5', 1], ['B4', 1],
  ['C5', 2.5], [null, 0.5],
];

export class MusicBox {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.timer = null;
    this.step = 0;
  }

  toggle() {
    if (this.playing) {
      this.stop();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  start() {
    if (this.playing) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.playing = true;
    this._scheduleNext();
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  _playBell(freq, durationSec) {
    if (!this.ctx || !freq) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Subtle music-box shimmer overtone
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.14, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(durationSec * 1.8, 1.1));

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now);
    const stopAt = now + Math.max(durationSec * 1.9, 1.2);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  _scheduleNext() {
    if (!this.playing) return;
    const [noteName, beats] = MELODY[this.step % MELODY.length];
    const beatMs = 460;
    const durMs = beats * beatMs;

    if (noteName && NOTES[noteName]) {
      this._playBell(NOTES[noteName], durMs / 1000);
    }

    this.step++;
    this.timer = setTimeout(() => this._scheduleNext(), durMs);
  }
}

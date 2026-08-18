/**
 * Web Audio API Synthesizer for Zero-Dependency Sound Effects
 */
class SoundEffects {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  /**
   * Initializes or resumes the Web Audio context upon user interaction.
   */
  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * Toggles audio effect playback on or off.
   * @param {boolean} [enable]
   * @returns {boolean} Updated enabled state
   */
  toggle(enable) {
    this.enabled = enable !== undefined ? enable : !this.enabled;
    return this.enabled;
  }

  /**
   * Internal helper to schedule an oscillator tone with envelope gain.
   * @private
   */
  _scheduleTone({ type = 'sine', duration, configureFreq, configureGain }) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      configureFreq(osc.frequency, now);
      configureGain(gain.gain, now);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {
      console.warn('Audio playback error', e);
    }
  }

  /**
   * Play a soft high-tech chime when receiving a message.
   */
  playReceive() {
    this._scheduleTone({
      type: 'sine',
      duration: 0.25,
      configureFreq: (freq, now) => {
        freq.setValueAtTime(587.33, now); // D5
        freq.exponentialRampToValueAtTime(880.0, now + 0.12); // A5
      },
      configureGain: (gain, now) => {
        gain.setValueAtTime(0.08, now);
        gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      },
    });
  }

  /**
   * Play a crisp pop when sending a message.
   */
  playSend() {
    this._scheduleTone({
      type: 'triangle',
      duration: 0.15,
      configureFreq: (freq, now) => {
        freq.setValueAtTime(440, now);
        freq.exponentialRampToValueAtTime(659.25, now + 0.08);
      },
      configureGain: (gain, now) => {
        gain.setValueAtTime(0.06, now);
        gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      },
    });
  }

  /**
   * Play a gentle notify chime when a user joins or leaves.
   */
  playPresence() {
    this._scheduleTone({
      type: 'sine',
      duration: 0.22,
      configureFreq: (freq, now) => {
        freq.setValueAtTime(329.63, now); // E4
        freq.linearRampToValueAtTime(493.88, now + 0.15); // B4
      },
      configureGain: (gain, now) => {
        gain.setValueAtTime(0.04, now);
        gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      },
    });
  }
}

export const sfx = new SoundEffects();


// All sound is synthesized with WebAudio: boot thumps, a referee's whistle,
// bouncing leather, and a crowd bed of filtered noise that swells when the
// ball crosses the line. No audio files, nothing loaded. The context is
// created lazily on the first user gesture, and every call is safe before
// that or on a browser without WebAudio.

export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let master = null;

  const ensure = () => {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      startCrowd();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  };

  /** A looped buffer of brown-ish noise through a lowpass: the crowd's murmur. */
  const startCrowd = () => {
    const seconds = 2;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.05;
    source.connect(filter).connect(crowdGain).connect(master);
    source.start();
  };

  const tone = (freq, seconds, type, volume, slideTo) => {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  };

  const thump = (volume, freq) => {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), t + 0.12);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.16);
  };

  return {
    unlock: ensure,
    /** A boot meeting the ball; harder kicks land lower and louder. */
    kick(power = 0.5) {
      thump(0.25 + power * 0.5, 130 - power * 50);
    },
    bounce() {
      thump(0.12, 180);
    },
    tackle() {
      thump(0.2, 90);
      tone(220, 0.06, 'square', 0.05, 110);
    },
    catchBall() {
      thump(0.18, 150);
    },
    /** One peep, or several for the final whistle. */
    whistle(times = 1) {
      if (!ensure()) return;
      for (let i = 0; i < times; i += 1) {
        setTimeout(() => tone(2350, i === times - 1 ? 0.55 : 0.16, 'square', 0.06), i * 210);
      }
    },
    /** The crowd rises, roars, and settles back to its murmur. */
    goalCheer() {
      if (!ensure() || !crowdGain) return;
      const t = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
      crowdGain.gain.linearRampToValueAtTime(0.34, t + 0.25);
      crowdGain.gain.exponentialRampToValueAtTime(0.06, t + 3.2);
      tone(523, 0.5, 'triangle', 0.05, 784);
      setTimeout(() => tone(659, 0.5, 'triangle', 0.05, 988), 120);
    },
    /** A near miss: a short collective gasp. */
    nearMiss() {
      if (!ensure() || !crowdGain) return;
      const t = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
      crowdGain.gain.linearRampToValueAtTime(0.16, t + 0.15);
      crowdGain.gain.exponentialRampToValueAtTime(0.05, t + 0.9);
    },
  };
}

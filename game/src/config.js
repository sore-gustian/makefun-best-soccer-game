// Every tuning number, colour and team fact for Dockside Derby in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The pitch rectangle inside the surround. Goals sit on its left and right edges. */
export const PITCH = {
  left: 110,
  top: 102,
  right: 1170,
  bottom: 658,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get midX() { return (this.left + this.right) / 2; },
  get midY() { return (this.top + this.bottom) / 2; },
};

/** Half the goal mouth's height, the goal's depth behind the line, and the bar's height. */
export const GOAL = { halfMouth: 74, depth: 30, barHeight: 50 };

export const MATCH = {
  /** Seconds on the clock for the whole match. */
  duration: 180,
  /** Seconds the teams stand ready at a kickoff before play opens. */
  kickoffPause: 1.4,
  /** Seconds a goal is celebrated before the kickoff that follows it. */
  goalPause: 3.4,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 176,
  sprintSpeed: 262,
  /** How fast a runner reaches full speed, per second. */
  accel: 9,
  /** Sprint stamina drain and recovery, per second. */
  drain: 0.34,
  regen: 0.13,
  /** Seconds between one player's tackle attempts. */
  tackleCooldown: 0.65,
};

export const BALL = {
  radius: 8,
  /** Ground friction, exponential damping per second while the ball rolls. */
  friction: 1.05,
  airFriction: 0.22,
  gravity: 950,
  /** A loose ball slower than this can be gathered by the first boot that reaches it. */
  gatherSpeed: 330,
};

export const TEAMS = [
  {
    name: 'Harbour Athletic',
    short: 'HAR',
    shirt: '#17b6a6',
    trim: '#e8fffb',
    shorts: '#0b5560',
    skin: '#f2c79b',
  },
  {
    name: 'Ember Works',
    short: 'EMB',
    shirt: '#f2762e',
    trim: '#2b1408',
    shorts: '#33231a',
    skin: '#8a5a33',
  },
];

/** Formation spots as fractions of the pitch, for a team attacking +x: goalkeeper first. */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50 },
  { role: 'DF', x: 0.24, y: 0.27 },
  { role: 'DF', x: 0.24, y: 0.73 },
  { role: 'MF', x: 0.46, y: 0.36 },
  { role: 'MF', x: 0.50, y: 0.66 },
  { role: 'FW', x: 0.70, y: 0.50 },
];

export const PALETTE = {
  surround: '#20242e',
  standDark: '#262b36',
  grassA: '#3f9e4d',
  grassB: '#379146',
  line: 'rgba(255,255,255,0.92)',
  panel: 'rgba(16,20,28,0.88)',
  panelEdge: 'rgba(255,255,255,0.18)',
  text: '#f4f7f2',
  muted: '#aeb8ad',
  gold: '#ffd34d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

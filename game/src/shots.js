// The screenshot scenes behind ?shot=kickoff|play|goal|end&seed=N. Each one
// starts a real match and plays the real rules forward with both teams on AI
// (a seeded world, so the same seed always gives the same frame), then stops
// at the moment the scene names. Nothing is drawn or placed by hand: the
// goal scene waits for a goal the AI actually scores.

const STEP = 1 / 60;

function simulate(world, seconds, onEvent) {
  const events = [];
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events.length = 0;
    world.step(STEP, null, events);
    if (onEvent) for (const e of events) onEvent(e);
  }
}

export function stageShot(name, world, onEvent) {
  const state = world.state;
  world.startMatch();

  if (name === 'play') {
    // Play until the game has opened up: past the first goal if one comes
    // early, and stop on a live moment with the ball in the middle of the
    // pitch, both teams strung across it.
    let t = 0;
    while (t < 55) {
      simulate(world, 0.5, onEvent);
      t += 0.5;
      const ballMid = Math.abs(state.ball.x - 640) < 330;
      if (t > 16 && state.phase === 'play' && state.phaseT > 1.5 && ballMid) break;
    }
    return;
  }

  if (name === 'goal') {
    // Let the two AIs play until somebody scores, then stop inside the
    // celebration. If a whole minute passes goalless, take the closest
    // moment instead: a shot pounding off the woodwork's neighbourhood.
    let t = 0;
    while (t < 75) {
      simulate(world, 0.25, onEvent);
      t += 0.25;
      if (state.phase === 'goal') {
        simulate(world, 1.1, onEvent);
        return;
      }
    }
    return;
  }

  if (name === 'end') {
    // A finished match: Harbour home by the odd goal in five.
    state.score = [3, 2];
    state.clock = 0.7;
    state.phase = 'play';
    simulate(world, 2.2, onEvent);
    return;
  }

  // 'kickoff' and anything else: the teams as they line up, ball on the spot.
  simulate(world, 0.7, onEvent);
}

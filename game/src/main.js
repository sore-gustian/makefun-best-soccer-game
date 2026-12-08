// Boot and the frame loop: wires the input, the world and the renderer
// together, drains the world's events into sound and celebration, and —
// behind ?shot=<scene>&seed=<n> — stages one deterministic screenshot scene
// instead of playing, for the maker's screenshot tooling.

import { VIEW } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeRng } from './random.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const audio = createAudio();
const renderer = createRenderer(ctx);
const world = createWorld(makeRng(shotName ? seed : (Date.now() % 2147483647) + 1));
const input = createInput(canvas);
const status = document.getElementById('status');

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'kick') audio.kick(e.power);
    else if (e.type === 'bounce' || e.type === 'post') audio.bounce();
    else if (e.type === 'tackle') audio.tackle();
    else if (e.type === 'catch') audio.catchBall();
    else if (e.type === 'whistle') audio.whistle(e.times);
    else if (e.type === 'nearMiss') audio.nearMiss();
    else if (e.type === 'goal') {
      audio.goalCheer();
      renderer.celebrate(e.team);
    }
  }
}

if (shotName) {
  stageShot(shotName, world, (event) => handleEvents([event]));
  renderer.draw(world.state, 0, 1.2);
  window.__shotReady = true;
} else {
  const events = [];
  let last = performance.now();
  let accumulator = 0;
  let announcedPhase = '';

  const frame = (now) => {
    requestAnimationFrame(frame);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > 0.25) elapsed = 0.25;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const intent = input.intent();
      intent.aim = { x: input.mouse.x, y: input.mouse.y };
      const phase = world.state.phase;
      if ((phase === 'title' || phase === 'fulltime') && intent.start) {
        audio.unlock();
        world.startMatch();
      }
      events.length = 0;
      world.step(STEP, intent, events);
      handleEvents(events);
    }
    renderer.draw(world.state, elapsed, now / 1000);
    const phase = world.state.phase;
    if (phase !== announcedPhase) {
      announcedPhase = phase;
      const s = world.state;
      status.textContent =
        phase === 'title'
          ? 'Dockside Derby. Press Enter to kick off.'
          : phase === 'fulltime'
            ? `Full time. Harbour Athletic ${s.score[0]}, Ember Works ${s.score[1]}.`
            : `Harbour Athletic ${s.score[0]}, Ember Works ${s.score[1]}.`;
    }
  };
  requestAnimationFrame(frame);
}

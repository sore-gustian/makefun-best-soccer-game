// The match simulation: players, the ball, and the rules. Fixed-step friendly
// (the caller passes dt), no rendering, no input devices — the human arrives
// as a plain intent object, and everything the world wants heard or celebrated
// leaves as events the caller drains after each step.

import { BALL, FORMATION, GOAL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';

const PHASE_TITLE = 'title';
const PHASE_KICKOFF = 'kickoff';
const PHASE_PLAY = 'play';
const PHASE_GOAL = 'goal';
const PHASE_FULLTIME = 'fulltime';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

function makePlayer(team, spot, index, rng) {
  const attackDir = team === 0 ? 1 : -1;
  const home = {
    x: attackDir > 0 ? PITCH.left + spot.x * PITCH.width : PITCH.right - spot.x * PITCH.width,
    y: PITCH.top + (team === 0 ? spot.y : 1 - spot.y) * PITCH.height,
  };
  return {
    team,
    role: spot.role,
    num: index + 1,
    x: home.x,
    y: home.y,
    vx: 0,
    vy: 0,
    face: attackDir > 0 ? 0 : Math.PI,
    home,
    stamina: 1,
    tackleCd: 0,
    controlT: 0,
    stumbleT: 0,
    decideT: rng.next() * 0.25,
    tx: home.x,
    ty: home.y,
    speedMul: 1,
    sprinting: false,
    gkHoldT: 0,
  };
}

export function createWorld(rng) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    FORMATION.forEach((spot, i) => players.push(makePlayer(team, spot, i, rng)));
  }
  const ball = {
    x: PITCH.midX, y: PITCH.midY, vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, receiver: null, lastTouch: 0, angle: 0,
  };
  const state = {
    phase: PHASE_TITLE,
    phaseT: 0,
    players,
    ball,
    score: [0, 0],
    clock: MATCH.duration,
    goldenGoal: false,
    goldenT: 0,
    tick: 0,
    lastGoalTeam: -1,
    kickoffTeam: 0,
    controlled: null,
    charge: 0,
    winner: -1,
  };
  state.controlled = players.find((p) => p.team === 0 && p.role === 'FW');

  const attackDir = (team) => (team === 0 ? 1 : -1);
  const ownGoalX = (team) => (team === 0 ? PITCH.left : PITCH.right);
  const foeGoalX = (team) => (team === 0 ? PITCH.right : PITCH.left);
  const teammates = (p) => players.filter((q) => q.team === p.team && q !== p);
  const opponents = (p) => players.filter((q) => q.team !== p.team);
  const nearestOf = (list, x, y) => list.reduce((best, q) => (best === null || dist(x, y, q.x, q.y) < dist(x, y, best.x, best.y) ? q : best), null);

  function formationTarget(p) {
    // The whole formation slides a little toward the ball and toward the
    // attacking end when the player's team holds it.
    const shiftX = (ball.x - PITCH.midX) * 0.15;
    const shiftY = (ball.y - PITCH.midY) * 0.1;
    const push = ball.owner && ball.owner.team === p.team ? 26 * attackDir(p.team) : -8 * attackDir(p.team);
    return {
      x: clamp(p.home.x + shiftX + push, PITCH.left + 16, PITCH.right - 16),
      y: clamp(p.home.y + shiftY, PITCH.top + 16, PITCH.bottom - 16),
    };
  }

  function kickBall(from, dirX, dirY, speed, vz, events, power) {
    const len = Math.hypot(dirX, dirY) || 1;
    ball.owner = null;
    ball.receiver = null;
    ball.vx = (dirX / len) * speed;
    ball.vy = (dirY / len) * speed;
    ball.vz = vz;
    ball.lastTouch = from.team;
    events.push({ type: 'kick', power });
  }

  function doPass(from, to, events) {
    const d = dist(from.x, from.y, to.x, to.y);
    const speed = clamp(d * 2.4, 350, 660);
    const lead = d / speed;
    const tx = to.x + to.vx * lead;
    const ty = to.y + to.vy * lead;
    kickBall(from, tx - from.x, ty - from.y, speed, d > 280 ? 170 : 24, events, 0.35);
    ball.receiver = to;
  }

  function doShoot(from, power, aimY, events) {
    const gx = foeGoalX(from.team);
    const d = dist(from.x, from.y, gx, aimY);
    const error = rng.jitter(10 + power * 26 + d * 0.035);
    const ty = clamp(aimY + error, PITCH.midY - GOAL.halfMouth - 26, PITCH.midY + GOAL.halfMouth + 26);
    kickBall(from, gx - from.x, ty - from.y, 520 + 340 * power, 100 + 250 * power, events, 0.6 + power * 0.4);
  }

  function bestPassTarget(from) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of teammates(from)) {
      if (mate.role === 'GK') continue;
      const d = dist(from.x, from.y, mate.x, mate.y);
      if (d < 30) continue;
      const nearestFoe = nearestOf(opponents(from), mate.x, mate.y);
      const openness = nearestFoe ? dist(mate.x, mate.y, nearestFoe.x, nearestFoe.y) : 200;
      const forward = (mate.x - from.x) * attackDir(from.team);
      const score = openness * 1.4 + forward * 0.95 - d * 0.35 + (forward > 60 ? 60 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function setupKickoff(team) {
    state.kickoffTeam = team;
    for (const p of players) {
      p.x = p.home.x;
      p.y = p.home.y;
      p.vx = 0;
      p.vy = 0;
      p.face = attackDir(p.team) > 0 ? 0 : Math.PI;
      p.gkHoldT = 0;
    }
    const taker = players.find((p) => p.team === team && p.role === 'FW');
    taker.x = PITCH.midX - attackDir(team) * 14;
    taker.y = PITCH.midY;
    ball.x = PITCH.midX;
    ball.y = PITCH.midY;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.owner = taker;
    ball.receiver = null;
    state.controlled = team === 0 ? taker : players.find((p) => p.team === 0 && p.role === 'FW');
    state.phase = PHASE_KICKOFF;
    state.phaseT = 0;
  }

  function startMatch() {
    state.score = [0, 0];
    state.clock = MATCH.duration;
    state.goldenGoal = false;
    state.goldenT = 0;
    state.winner = -1;
    state.lastGoalTeam = -1;
    setupKickoff(0);
  }

  // ---- AI ---------------------------------------------------------------

  function aiCarrier(p, dt, events) {
    const gx = foeGoalX(p.team);
    const goalDist = dist(p.x, p.y, gx, PITCH.midY);
    // A fresh touch is controlled first: no instant kick straight back, and
    // the carrier edges infield rather than into the nearest wall.
    if (p.controlT > 0) {
      p.tx = p.x + attackDir(p.team) * 20;
      p.ty = p.y + (PITCH.midY - p.y) * 0.25;
      p.speedMul = 0.7;
      return;
    }
    p.decideT -= dt;
    if (p.decideT <= 0) {
      p.decideT = 0.24;
      const gk = opponents(p).find((q) => q.role === 'GK');
      // In golden goal the whole ground knows: shoot on sight, from ever
      // farther out, the longer the deadlock runs.
      const shootRange = 275 + Math.min(150, state.goldenT * 1.6);
      const nearestFoe = nearestOf(opponents(p), p.x, p.y);
      const clearLane = nearestFoe && dist(p.x, p.y, nearestFoe.x, nearestFoe.y) > 95;
      // No hopeless shots from the corner flag: wide of the posts, only a
      // point-blank carrier shoots; everyone else dribbles infield first.
      const angleWorks = Math.abs(p.y - PITCH.midY) < 195 || goalDist < 170;
      if (angleWorks && (goalDist < shootRange || (goalDist < 365 && clearLane)) && p.role !== 'GK' && rng.chance(0.85)) {
        const aimY = PITCH.midY + (gk && gk.y < PITCH.midY ? 1 : -1) * GOAL.halfMouth * 0.55 + rng.jitter(12);
        doShoot(p, clamp(goalDist / 520, 0.45, 1), aimY, events);
        return;
      }
      const presser = nearestOf(opponents(p), p.x, p.y);
      if (presser && dist(p.x, p.y, presser.x, presser.y) < 78 && rng.chance(0.75)) {
        const target = bestPassTarget(p);
        if (target) {
          doPass(p, target, events);
          return;
        }
      }
      if (p.role === 'GK' && p.gkHoldT <= 0) {
        const target = bestPassTarget(p);
        if (target) doPass(p, target, events);
      }
    }
    // Dribble at the goal, veering away from the nearest challenger.
    let tx = gx;
    let ty = PITCH.midY + Math.sin(p.x * 0.01 + p.team) * 40;
    const foe = nearestOf(opponents(p), p.x, p.y);
    if (foe && dist(p.x, p.y, foe.x, foe.y) < 74) {
      ty = p.y + (p.y < foe.y ? -120 : 120);
      tx = p.x + attackDir(p.team) * 130;
    }
    p.tx = tx;
    p.ty = ty;
    // A carrier in space runs at full sprint pace; the presser has to cut
    // the angle, not simply run him down from behind.
    p.speedMul = foe && dist(p.x, p.y, foe.x, foe.y) < 110 ? 1.3 : 1.22;
  }

  function aiGoalkeeper(p) {
    const gx = ownGoalX(p.team);
    const out = attackDir(p.team); // from own goal toward the pitch
    const ballThreat = 1 - clamp(dist(ball.x, ball.y, gx, PITCH.midY) / 620, 0, 1);
    p.tx = gx + out * (16 + ballThreat * 42);
    p.ty = clamp(ball.y, PITCH.midY - GOAL.halfMouth + 4, PITCH.midY + GOAL.halfMouth - 4);
    p.speedMul = 1.1;
    // A shot on its way: dive toward where the ball will cross the line.
    const incoming = !ball.owner && ((gx === PITCH.left && ball.vx < -140) || (gx === PITCH.right && ball.vx > 140));
    if (incoming) {
      const t = Math.abs((gx - ball.x) / (ball.vx || 1));
      if (t < 0.85) {
        p.ty = clamp(ball.y + ball.vy * t, PITCH.top + 12, PITCH.bottom - 12);
        p.speedMul = 1.6;
      }
    } else if (ballThreat > 0.45) {
      p.speedMul = 1.45;
    }
    if (!ball.owner && dist(ball.x, ball.y, p.x, p.y) < 120 && nearestOf(teammates(p), ball.x, ball.y) === p) {
      p.tx = ball.x;
      p.ty = ball.y;
      p.speedMul = 1.2;
    }
  }

  function aiOutfield(p) {
    const owner = ball.owner;
    if (p.role === 'GK') {
      aiGoalkeeper(p);
      return;
    }
    if (owner) {
      if (owner.team === p.team) {
        const t = formationTarget(p);
        // With the ball in the other half, the striker lives on the edge of
        // the box, ready for the through ball.
        if (p.role === 'FW') {
          const ballAdvanced = (ball.x - PITCH.midX) * attackDir(p.team) > 40;
          if (ballAdvanced) {
            t.x = foeGoalX(p.team) - attackDir(p.team) * 175;
            t.y = clamp(ball.y, PITCH.midY - 130, PITCH.midY + 130);
          }
        }
        p.tx = t.x;
        p.ty = t.y;
        p.speedMul = 0.9;
      } else {
        const mine = players.filter((q) => q.team === p.team && q.role !== 'GK');
        const ranked = [...mine].sort((a, b) => dist(a.x, a.y, owner.x, owner.y) - dist(b.x, b.y, owner.x, owner.y));
        if (ranked[0] === p) {
          p.tx = owner.x + owner.vx * 0.22;
          p.ty = owner.y + owner.vy * 0.22;
          p.speedMul = 1.22;
        } else if (ranked[1] === p) {
          // Goal-side cover: stand between the carrier and our goal.
          p.tx = owner.x + (ownGoalX(p.team) - owner.x) * 0.3;
          p.ty = owner.y + (PITCH.midY - owner.y) * 0.3;
          p.speedMul = 1.05;
        } else {
          const t = formationTarget(p);
          p.tx = t.x;
          p.ty = t.y;
          p.speedMul = 0.95;
        }
      }
      return;
    }
    // Loose ball: the closest outfielder chases it, the next covers goal-side.
    const mine = players.filter((q) => q.team === p.team && q.role !== 'GK');
    const ranked = [...mine].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (ranked[0] === p) {
      p.tx = ball.x + ball.vx * 0.18;
      p.ty = ball.y + ball.vy * 0.18;
      p.speedMul = 1.2;
    } else {
      const t = formationTarget(p);
      p.tx = t.x;
      p.ty = t.y;
      p.speedMul = 0.9;
    }
  }

  // ---- Human ------------------------------------------------------------

  function humanControl(p, intent, events) {
    const len = Math.hypot(intent.moveX, intent.moveY);
    if (len > 0) {
      p.tx = p.x + (intent.moveX / len) * 90;
      p.ty = p.y + (intent.moveY / len) * 90;
      p.speedMul = intent.sprint ? 1.5 : 1.02;
      p.face = Math.atan2(intent.moveY, intent.moveX);
    } else {
      p.tx = p.x;
      p.ty = p.y;
      p.speedMul = 0;
      p.face = Math.atan2(ball.y - p.y, ball.x - p.x);
    }
    p.sprinting = intent.sprint && len > 0;

    if (ball.owner === p) {
      if (intent.pass) {
        let target = null;
        if (intent.aim) {
          target = nearestOf(teammates(p).filter((q) => q.role !== 'GK'), intent.aim.x, intent.aim.y);
          if (target && dist(target.x, target.y, intent.aim.x, intent.aim.y) > 170) target = null;
        }
        if (!target) target = bestPassTarget(p);
        if (target) {
          doPass(p, target, events);
          state.controlled = target;
        }
        state.charge = 0;
      } else if (intent.shootHeld) {
        state.charge = clamp(state.charge + 1 / 42, 0, 1);
      } else if (state.charge > 0) {
        const aimY = intent.aim ? intent.aim.y : PITCH.midY;
        doShoot(p, 0.25 + state.charge * 0.75, aimY, events);
        state.charge = 0;
      }
    } else {
      state.charge = 0;
      if (intent.pass || intent.switchPlayer) {
        const candidate = nearestOf(
          teammates(p).filter((q) => q.role !== 'GK').concat(p.role === 'GK' ? [] : []),
          ball.x, ball.y,
        );
        const pool = players.filter((q) => q.team === 0 && q.role !== 'GK' && q !== p);
        const next = nearestOf(pool, ball.x, ball.y);
        if (next) state.controlled = next;
        else if (candidate) state.controlled = candidate;
      }
    }
  }

  // ---- Physics ----------------------------------------------------------

  function movePlayer(p, dt) {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = Math.hypot(dx, dy);
    let want = 0;
    if (d > 3) {
      const top = p.speedMul > 1.1 && p.stamina > 0.03 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      want = Math.min(top * clamp(p.speedMul, 0, 1.5), d * 6);
      if (p.speedMul > 1.1 && p.stamina <= 0.03) want = Math.min(PLAYER.walkSpeed, d * 6);
    }
    const dirX = d > 0 ? dx / d : 0;
    const dirY = d > 0 ? dy / d : 0;
    const blend = clamp(PLAYER.accel * dt, 0, 1);
    p.vx += (dirX * want - p.vx) * blend;
    p.vy += (dirY * want - p.vy) * blend;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const moving = Math.hypot(p.vx, p.vy);
    if (moving > 24 && ball.owner !== p) p.face = Math.atan2(p.vy, p.vx);
    if (ball.owner === p && moving > 24) p.face = Math.atan2(p.vy, p.vx);
    // Stamina: sprinting drains, everything else recovers.
    if (p.sprinting && moving > PLAYER.walkSpeed * 0.9) p.stamina = clamp(p.stamina - PLAYER.drain * dt, 0, 1);
    else p.stamina = clamp(p.stamina + PLAYER.regen * dt, 0, 1);
    p.sprinting = false;
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.controlT = Math.max(0, p.controlT - dt);
    p.stumbleT = Math.max(0, p.stumbleT - dt);
    clampPlayer(p);
  }

  /** Keep a player on the pitch; a goalkeeper may guard the mouth itself. */
  function clampPlayer(p) {
    const inMouth = Math.abs(p.y - PITCH.midY) < GOAL.halfMouth + 8;
    if (p.role === 'GK' && inMouth) p.x = clamp(p.x, PITCH.left - GOAL.depth + 6, PITCH.right + GOAL.depth - 6);
    else p.x = clamp(p.x, PITCH.left + 8, PITCH.right - 8);
    p.y = clamp(p.y, PITCH.top + 8, PITCH.bottom - 8);
  }

  function separatePlayers() {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const d = dist(a.x, a.y, b.x, b.y);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0 && d < min) {
          const push = ((min - d) / 2) * 0.6;
          const ux = (b.x - a.x) / d;
          const uy = (b.y - a.y) / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
          clampPlayer(a);
          clampPlayer(b);
        }
      }
    }
  }

  function stepBall(dt, events) {
    if (ball.owner) {
      const o = ball.owner;
      const reach = PLAYER.radius + BALL.radius - 2;
      // The ball at a carrier's feet stays in play, never behind a line.
      ball.x = clamp(o.x + Math.cos(o.face) * reach, PITCH.left + 2, PITCH.right - 2);
      ball.y = clamp(o.y + Math.sin(o.face) * reach, PITCH.top + BALL.radius, PITCH.bottom - BALL.radius);
      ball.vx = o.vx;
      ball.vy = o.vy;
      ball.z = Math.max(0, ball.z - 300 * dt);
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.exp(-(ball.z > 0 ? BALL.airFriction : BALL.friction) * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (Math.abs(ball.vz) > 170) {
          ball.vz = -ball.vz * 0.42;
          events.push({ type: 'bounce' });
        } else ball.vz = 0;
      }
    }
    ball.angle += Math.hypot(ball.vx, ball.vy) * dt * 0.06;

    // Goal posts: small circles the ball bounces off.
    for (const gx of [PITCH.left, PITCH.right]) {
      for (const gy of [PITCH.midY - GOAL.halfMouth, PITCH.midY + GOAL.halfMouth]) {
        const d = dist(ball.x, ball.y, gx, gy);
        if (d < BALL.radius + 5 && ball.z < GOAL.barHeight) {
          const ux = (ball.x - gx) / (d || 1);
          const uy = (ball.y - gy) / (d || 1);
          ball.x = gx + ux * (BALL.radius + 5);
          ball.y = gy + uy * (BALL.radius + 5);
          const dot = ball.vx * ux + ball.vy * uy;
          ball.vx -= 2 * dot * ux;
          ball.vy -= 2 * dot * uy;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
          events.push({ type: 'post' });
        }
      }
    }

    // Top and bottom walls.
    if (ball.y < PITCH.top + BALL.radius) {
      ball.y = PITCH.top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.62;
      events.push({ type: 'bounce' });
    }
    if (ball.y > PITCH.bottom - BALL.radius) {
      ball.y = PITCH.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.62;
      events.push({ type: 'bounce' });
    }

    // Goal lines: a goal inside the mouth and under the bar while play is
    // live; during the celebration the net simply swallows the ball; anything
    // else bounces back into play.
    const inMouth = Math.abs(ball.y - PITCH.midY) < GOAL.halfMouth;
    if (ball.x < PITCH.left + BALL.radius) {
      if (inMouth && ball.z < GOAL.barHeight) {
        if (state.phase === PHASE_PLAY) return onGoal(1, events);
        ball.vx *= 0.8;
        ball.vy *= 0.8;
        if (ball.x < PITCH.left - GOAL.depth + BALL.radius) {
          ball.x = PITCH.left - GOAL.depth + BALL.radius;
          ball.vx = 0;
        }
      } else {
        if (Math.abs(ball.y - PITCH.midY) < GOAL.halfMouth + 46 && ball.vx < -260) events.push({ type: 'nearMiss' });
        ball.x = PITCH.left + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.62;
        events.push({ type: 'bounce' });
      }
    }
    if (ball.x > PITCH.right - BALL.radius) {
      if (inMouth && ball.z < GOAL.barHeight) {
        if (state.phase === PHASE_PLAY) return onGoal(0, events);
        ball.vx *= 0.8;
        ball.vy *= 0.8;
        if (ball.x > PITCH.right + GOAL.depth - BALL.radius) {
          ball.x = PITCH.right + GOAL.depth - BALL.radius;
          ball.vx = 0;
        }
      } else {
        if (Math.abs(ball.y - PITCH.midY) < GOAL.halfMouth + 46 && ball.vx > 260) events.push({ type: 'nearMiss' });
        ball.x = PITCH.right - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.62;
        events.push({ type: 'bounce' });
      }
    }
    return null;
  }

  function onGoal(team, events) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    ball.vx *= 0.12;
    ball.vy *= 0.12;
    events.push({ type: 'goal', team });
    state.phase = PHASE_GOAL;
    state.phaseT = 0;
  }

  function contests(dt, events) {
    if (state.phase !== PHASE_PLAY) return;
    // Tackles on the carrier.
    const owner = ball.owner;
    if (owner) {
      for (const foe of opponents(owner)) {
        if (foe.tackleCd > 0 || ball.z > 14) continue;
        const reach = PLAYER.radius + BALL.radius + (owner.speedMul > 1.1 ? 9 : 4);
        if (dist(foe.x, foe.y, ball.x, ball.y) < reach) {
          foe.tackleCd = PLAYER.tackleCooldown;
          const odds = owner.speedMul > 1.1 ? 0.55 : 0.38;
          if (rng.chance(odds)) {
            ball.owner = null;
            ball.receiver = null;
            owner.stumbleT = 0.9; // the robbed player cannot simply take it back
            ball.vx = foe.vx + Math.cos(foe.face) * 190 + rng.jitter(50);
            ball.vy = foe.vy + Math.sin(foe.face) * 190 + rng.jitter(50);
            events.push({ type: 'tackle' });
          }
        }
      }
      return;
    }
    // Gathering a loose ball: the closest eligible boot wins it, whichever
    // team it belongs to — never simply the first in the list.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (ball.z > 30) return;
    let gatherer = null;
    let gathererDist = Infinity;
    let deflect = false;
    for (const p of players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d > PLAYER.radius + BALL.radius + 3) continue;
      const isReceiver = ball.receiver === p;
      if (p.role === 'GK') {
        const towardOwnGoal = (ownGoalX(p.team) === PITCH.left && ball.vx < 0) || (ownGoalX(p.team) === PITCH.right && ball.vx > 0);
        if (towardOwnGoal && speed > BALL.gatherSpeed) {
          if (speed < 640) {
            ball.owner = p;
            p.controlT = 0.5;
            ball.receiver = null;
            p.gkHoldT = 0.9;
            events.push({ type: 'catch' });
          } else {
            // Parried: knocked wide and away.
            ball.vx = -ball.vx * 0.35 + attackDir(p.team) * 120;
            ball.vy += (ball.y < PITCH.midY ? -1 : 1) * 260 + rng.jitter(60);
            ball.vz = 190;
            ball.receiver = null;
            events.push({ type: 'catch' });
          }
          return;
        }
      }
      if (p.stumbleT > 0) continue;
      const canGather = speed < BALL.gatherSpeed || (isReceiver && speed < 600);
      const canIntercept = !isReceiver && p.team !== ball.lastTouch && speed < 380;
      if ((canGather || canIntercept) && d < gathererDist) {
        gatherer = p;
        gathererDist = d;
      } else if (speed >= BALL.gatherSpeed) {
        deflect = true;
      }
    }
    if (gatherer) {
      ball.owner = gatherer;
      gatherer.controlT = 0.5;
      ball.receiver = null;
      if (gatherer.role === 'GK') gatherer.gkHoldT = 0.9;
      if (gatherer.team === 0 && gatherer.role !== 'GK') state.controlled = gatherer;
      return;
    }
    if (deflect) {
      // A heavy touch from the nearest boot deflects the ball on.
      ball.vx *= 0.32;
      ball.vy *= 0.32;
      ball.vx += rng.jitter(70);
      ball.vy += rng.jitter(70);
    }
  }

  // ---- Step -------------------------------------------------------------

  function step(dt, intent, events) {
    state.phaseT += dt;
    const phase = state.phase;

    if (phase === PHASE_TITLE || phase === PHASE_FULLTIME) {
      for (const p of players) {
        const t = formationTarget(p);
        p.tx = phase === PHASE_TITLE ? p.home.x : t.x;
        p.ty = phase === PHASE_TITLE ? p.home.y : t.y;
        p.speedMul = 0.4;
        movePlayer(p, dt);
      }
      return;
    }

    if (phase === PHASE_KICKOFF) {
      for (const p of players) {
        if (ball.owner === p) {
          p.tx = p.x;
          p.ty = p.y;
          p.speedMul = 0;
        } else {
          p.tx = p.home.x;
          p.ty = p.home.y;
          p.speedMul = 0.85;
        }
        movePlayer(p, dt);
      }
      stepBall(dt, events);
      if (state.phaseT >= MATCH.kickoffPause) {
        state.phase = PHASE_PLAY;
        state.phaseT = 0;
        events.push({ type: 'whistle', times: 1 });
      }
      return;
    }

    if (phase === PHASE_GOAL) {
      for (const p of players) {
        const t = formationTarget(p);
        p.tx = t.x;
        p.ty = t.y;
        p.speedMul = 0.55;
        movePlayer(p, dt);
      }
      stepBall(dt, events);
      if (state.phaseT >= MATCH.goalPause) {
        if (state.goldenGoal || state.clock <= 0) {
          state.phase = PHASE_FULLTIME;
          state.phaseT = 0;
          state.winner = state.score[0] === state.score[1] ? -1 : state.score[0] > state.score[1] ? 0 : 1;
          events.push({ type: 'whistle', times: 3 });
        } else {
          setupKickoff(1 - state.lastGoalTeam);
          events.push({ type: 'whistle', times: 1 });
        }
      }
      return;
    }

    // Play.
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      if (state.score[0] !== state.score[1]) {
        state.phase = PHASE_FULLTIME;
        state.phaseT = 0;
        state.winner = state.score[0] > state.score[1] ? 0 : 1;
        events.push({ type: 'whistle', times: 3 });
        return;
      }
      state.goldenGoal = true;
    }
    if (state.goldenGoal) state.goldenT += dt;

    // The two squads take turns acting first on alternate steps: acting
    // strictly in list order would hand the first-listed team a small edge
    // on every step, and over a match it compounds into a rout.
    state.tick += 1;
    const ordered = state.tick % 2 === 0 ? players : [...players].reverse();
    for (const p of ordered) {
      if (intent && p === state.controlled && p.team === 0) {
        humanControl(p, intent, events);
        if (p.gkHoldT > 0) p.gkHoldT -= dt;
      } else if (ball.owner === p && p.role === 'GK') {
        p.gkHoldT -= dt;
        p.tx = p.x;
        p.ty = p.y;
        p.speedMul = 0;
        if (p.gkHoldT <= 0) aiCarrier(p, dt, events);
      } else if (ball.owner === p) {
        aiCarrier(p, dt, events);
      } else {
        aiOutfield(p);
      }
      if (ball.owner === p && p !== state.controlled) p.sprinting = p.speedMul > 1.1;
      movePlayer(p, dt);
    }
    separatePlayers();
    stepBall(dt, events);
    contests(dt, events);
    // If the AI carrier was tackled or the ball changed hands, keep control sane.
    if (state.controlled && state.controlled.team !== 0) {
      state.controlled = players.find((p) => p.team === 0 && p.role === 'FW');
    }
  }

  return { state, startMatch, setupKickoff, step };
}

export const PHASES = { PHASE_TITLE, PHASE_KICKOFF, PHASE_PLAY, PHASE_GOAL, PHASE_FULLTIME };
export { TEAMS };

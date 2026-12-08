// Canvas drawing: the stands and crowd, the marked pitch, both goals, the
// players and the ball, the scoreboard with the match clock, and the title,
// goal and full-time screens. Everything is drawn from the world state each
// frame; the only state kept here is the confetti and the crowd backdrop,
// which is painted once onto its own canvas.

import { BALL, FONT, GOAL, MATCH, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { makeRng } from './random.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', OVER: 'over' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function makeCrowdBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PALETTE.surround;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const rng = makeRng(20261208);
  // Tiered rows of speckled crowd dots in the two clubs' colours.
  for (let y = 14; y < VIEW.height - 8; y += 11) {
    for (let x = 10; x < VIEW.width - 8; x += 9) {
      const onPitch = x > PITCH.left - 26 && x < PITCH.right + 26 && y > PITCH.top - 26 && y < PITCH.bottom + 26;
      if (onPitch) continue;
      const roll = rng.next();
      ctx.fillStyle = roll < 0.34 ? TEAMS[0].shirt : roll < 0.62 ? TEAMS[1].shirt : roll < 0.8 ? '#cfd6dd' : PALETTE.standDark;
      ctx.globalAlpha = 0.25 + rng.next() * 0.5;
      ctx.fillRect(x + rng.jitter(2), y + rng.jitter(2), 3.4, 3.4);
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

export function createRenderer(ctx) {
  const crowd = makeCrowdBackdrop();
  const confetti = [];

  function celebrate(team) {
    const rng = makeRng((Date.now() % 100000) + team * 7);
    for (let i = 0; i < 130; i += 1) {
      confetti.push({
        x: PITCH.midX + rng.jitter(430),
        y: PITCH.top + rng.jitter(60),
        vx: rng.jitter(46),
        vy: rng.range(40, 150),
        rot: rng.range(0, Math.PI),
        vr: rng.jitter(4),
        color: [TEAMS[team].shirt, TEAMS[team].trim, PALETTE.gold, '#ffffff'][rng.int(4)],
        life: rng.range(1.6, 3.2),
      });
    }
  }

  function drawPitch() {
    ctx.drawImage(crowd, 0, 0);
    // Mowing stripes across the grass.
    const stripes = 12;
    const sw = PITCH.width / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + i * sw, PITCH.top, sw + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(PITCH.midX, PITCH.top);
    ctx.lineTo(PITCH.midX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.midX, PITCH.midY, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.midX, PITCH.midY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Boxes at both ends.
    for (const side of [0, 1]) {
      const dir = side === 0 ? 1 : -1;
      const lineX = side === 0 ? PITCH.left : PITCH.right;
      ctx.strokeRect(
        dir > 0 ? lineX : lineX - 138,
        PITCH.midY - 158,
        138,
        316,
      );
      ctx.strokeRect(
        dir > 0 ? lineX : lineX - 52,
        PITCH.midY - 88,
        52,
        176,
      );
      ctx.beginPath();
      ctx.arc(lineX + dir * 96, PITCH.midY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs, quartered into the pitch.
    for (const [cx, cy, start] of [
      [PITCH.left, PITCH.top, 0],
      [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI],
      [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 15, start, start + Math.PI / 2);
      ctx.stroke();
    }
    for (const side of [0, 1]) drawGoal(side);
  }

  function drawGoal(side) {
    const lineX = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    const x0 = dir < 0 ? lineX - GOAL.depth : lineX;
    // Net: a pale box with a cross-hatch behind the line.
    ctx.fillStyle = 'rgba(240,246,250,0.2)';
    ctx.fillRect(x0, PITCH.midY - GOAL.halfMouth, GOAL.depth, GOAL.halfMouth * 2);
    ctx.strokeStyle = 'rgba(240,246,250,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0 + (GOAL.depth / 4) * i, PITCH.midY - GOAL.halfMouth);
      ctx.lineTo(x0 + (GOAL.depth / 4) * i, PITCH.midY + GOAL.halfMouth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      const y = PITCH.midY - GOAL.halfMouth + ((GOAL.halfMouth * 2) / 6) * i;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL.depth, y);
      ctx.stroke();
    }
    // Posts and bar.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, PITCH.midY - GOAL.halfMouth, 5, 0, Math.PI * 2);
    ctx.arc(lineX, PITCH.midY + GOAL.halfMouth, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(lineX - 2.5, PITCH.midY - GOAL.halfMouth, 5, GOAL.halfMouth * 2);
  }

  function drawPlayer(p, state, time) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(10,20,10,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER.radius * 0.82, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const celebrating = state.phase === 'goal' && state.lastGoalTeam === p.team;
    const bounce = celebrating ? Math.abs(Math.sin(time * 9 + p.num)) * 7 : 0;
    const y = p.y - bounce;
    // Body: shirt with a trim ring and a shorts band across the back half.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, y, PLAYER.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(p.x, y);
    ctx.rotate(p.face);
    ctx.fillStyle = team.shorts;
    ctx.fillRect(-PLAYER.radius - 1, -PLAYER.radius - 1, PLAYER.radius * 0.72, PLAYER.radius * 2 + 2);
    ctx.restore();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(p.x, y, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();
    // Head.
    ctx.fillStyle = team.skin;
    ctx.beginPath();
    ctx.arc(p.x, y, PLAYER.radius * 0.44, 0, Math.PI * 2);
    ctx.fill();
    // Number.
    ctx.fillStyle = team.trim;
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x + Math.cos(p.face) * 7.5, y + Math.sin(p.face) * 7.5);
    // The human's player wears the captain's ring.
    if (state.controlled === p && state.phase !== 'title') {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, y, PLAYER.radius + 5 + Math.sin(time * 5) * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x - 6, y - PLAYER.radius - 16);
      ctx.lineTo(p.x + 6, y - PLAYER.radius - 16);
      ctx.lineTo(p.x, y - PLAYER.radius - 9);
      ctx.closePath();
      ctx.fill();
      // Stamina under the ring.
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 13, y + PLAYER.radius + 8, 26, 4);
      ctx.fillStyle = p.stamina > 0.3 ? '#7be382' : '#e5534b';
      ctx.fillRect(p.x - 13, y + PLAYER.radius + 8, 26 * p.stamina, 4);
      // Shot charge above.
      if (state.charge > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(p.x - 16, y - PLAYER.radius - 30, 32, 5);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(p.x - 16, y - PLAYER.radius - 30, 32 * state.charge, 5);
      }
    }
  }

  function drawBall(ball) {
    const lift = ball.z;
    ctx.fillStyle = 'rgba(10,20,10,0.32)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 5, BALL.radius * (1 - Math.min(lift, 60) / 160), BALL.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const r = BALL.radius * (1 + Math.min(lift, 90) / 300);
    const y = ball.y - lift * 0.55;
    ctx.fillStyle = '#fbfbf7';
    ctx.beginPath();
    ctx.arc(ball.x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,30,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#22262e';
    for (let i = 0; i < 5; i += 1) {
      const a = ball.angle + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, y, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  function clockText(state) {
    if (state.goldenGoal) return 'GOLDEN GOAL';
    const s = Math.max(0, Math.ceil(state.clock));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 430;
    const x = VIEW.width / 2 - w / 2;
    const y = 22;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, 58, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Team chips and names.
    for (const side of [0, 1]) {
      const cx = side === 0 ? x + 26 : x + w - 26;
      ctx.fillStyle = TEAMS[side].shirt;
      roundRect(ctx, cx - 13, y + 10, 26, 16, 4);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 21px ${FONT}`;
      ctx.textAlign = side === 0 ? 'left' : 'right';
      ctx.fillText(TEAMS[side].short, side === 0 ? x + 48 : x + w - 48, y + 21);
    }
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, VIEW.width / 2, y + 22);
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = state.goldenGoal ? PALETTE.gold : PALETTE.muted;
    ctx.fillText(state.phase === 'title' ? 'MOST GOALS IN 3 MINUTES WINS' : clockText(state), VIEW.width / 2, y + 46);
  }

  function banner(lines, accent) {
    ctx.fillStyle = 'rgba(10,13,18,0.55)';
    ctx.fillRect(0, VIEW.height / 2 - 92, VIEW.width, 184);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => {
      ctx.font = line.font;
      ctx.fillStyle = i === 0 ? accent : PALETTE.text;
      ctx.fillText(line.text, VIEW.width / 2, VIEW.height / 2 + line.dy);
    });
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(10,13,18,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 74px ${FONT}`;
    ctx.fillText('DOCKSIDE DERBY', VIEW.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('Six-a-side street rules on the harbour pitch — walls in play, winner takes the quay.', VIEW.width / 2, 224);
    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.fillText(TEAMS[0].name, VIEW.width / 2 - 210, 292);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('vs', VIEW.width / 2, 292);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillText(TEAMS[1].name, VIEW.width / 2 + 210, 292);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `500 21px ${FONT}`;
    const controls = [
      'Move: WASD or arrow keys — Sprint: hold Shift (watch the stamina bar)',
      'Pass: J or X, or right-click — Shoot: hold Space or the mouse button, release to fire',
      'Aim shots and passes with the mouse — Switch player: K or Q',
      `${MATCH.duration / 60} minutes on the clock. Level at the whistle? The next goal wins it.`,
    ];
    controls.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 356 + i * 32));
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 27px ${FONT}`;
    ctx.fillText('Press Enter or click to kick off', VIEW.width / 2, 356 + controls.length * 32 + 26);
  }

  function draw(state, dt, time) {
    drawPitch();
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(p, state, time);
    drawBall(state.ball);
    // Confetti falls over everything but the panels.
    for (let i = confetti.length - 1; i >= 0; i -= 1) {
      const c = confetti[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
      if (c.life <= 0 || c.y > PITCH.bottom + 10) {
        confetti.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.fillStyle = c.color;
      ctx.fillRect(-4, -2.4, 8, 4.8);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    drawScoreboard(state);

    if (state.phase === 'title') {
      drawTitle(state);
      return;
    }
    if (state.phase === 'kickoff') {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 30px ${FONT}`;
      ctx.fillText(state.score[0] + state.score[1] === 0 ? 'KICK OFF' : 'READY', VIEW.width / 2, PITCH.top + 42);
    }
    if (state.phase === 'goal') {
      banner([
        { text: 'GOAL!', font: `900 84px ${FONT}`, dy: -34 },
        { text: `${TEAMS[state.lastGoalTeam].name} score`, font: `700 30px ${FONT}`, dy: 34 },
      ], TEAMS[state.lastGoalTeam].shirt);
    }
    if (state.phase === 'fulltime') {
      const winner = state.winner;
      banner([
        { text: 'FULL TIME', font: `900 62px ${FONT}`, dy: -52 },
        {
          text: winner >= 0 ? `${TEAMS[winner].name} win ${state.score[0]} - ${state.score[1]}` : `Honours even, ${state.score[0]} - ${state.score[1]}`,
          font: `700 30px ${FONT}`,
          dy: 8,
        },
        { text: 'Press Enter or click to play again', font: `600 21px ${FONT}`, dy: 52 },
      ], PALETTE.gold);
    }
    if (state.phase === 'play') {
      ctx.fillStyle = 'rgba(244,247,242,0.66)';
      ctx.font = `500 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('WASD move · Shift sprint · J pass · hold Space to shoot · mouse aims', VIEW.width / 2, VIEW.height - 16);
    }
  }

  return { draw, celebrate };
}

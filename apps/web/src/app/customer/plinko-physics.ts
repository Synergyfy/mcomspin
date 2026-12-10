export type PlinkoPhase = 'sweeping' | 'chaos' | 'guiding' | 'falling' | 'landed';

export type PlinkoPeg = {
  x: number;
  y: number;
  radius: number;
  flash: number;
  isRail?: boolean;
};

export type PlinkoBin = {
  x: number;
  width: number;
  prizeIndex: number;
};

export type PlinkoBall = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isDropping: boolean;
  phase: PlinkoPhase;
  elapsed: number;
  guideAfter: number;
  pegHits: number;
};

export type PlinkoPhysicsState = {
  width: number;
  height: number;
  dpr: number;
  ball: PlinkoBall;
  targetBoxIndex: number | null;
  pegs: PlinkoPeg[];
  bins: PlinkoBin[];
  crossDirection: number;
  sweepDirection: number;
  sweepSpeed: number;
};

export type PlinkoTuning = {
  gravity: number;
  maxVelocity: number;
  bounce: number;
};

export type PlinkoImpact = {
  x: number;
  y: number;
  strength: number;
  pegIndex: number;
};

export type PlinkoStepResult = {
  impacts: PlinkoImpact[];
  landed: boolean;
};

const SWEEPER_Y = 45;
const BIN_TOP_OFFSET = 120;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function createPlinkoPhysicsState(): PlinkoPhysicsState {
  return {
    width: 0,
    height: 0,
    dpr: 1,
    ball: {
      x: 0,
      y: SWEEPER_Y,
      vx: 0,
      vy: 0,
      radius: 10,
      isDropping: false,
      phase: 'sweeping',
      elapsed: 0,
      guideAfter: 5,
      pegHits: 0,
    },
    targetBoxIndex: null,
    pegs: [],
    bins: [],
    crossDirection: 1,
    sweepDirection: 1,
    sweepSpeed: 360,
  };
}

export function resizePlinkoBoard(
  state: PlinkoPhysicsState,
  width: number,
  height: number,
  binCount: number,
  columns: number,
): void {
  if (width <= 0 || height <= 0) return;

  const previousWidth = state.width;
  const previousHeight = state.height;
  const ballRadius = width < 500 ? 7 : 12;

  if (previousWidth > 0 && previousHeight > 0) {
    state.ball.x = clamp(state.ball.x * width / previousWidth, ballRadius, width - ballRadius);
    state.ball.y = clamp(state.ball.y * height / previousHeight, SWEEPER_Y, height - BIN_TOP_OFFSET - ballRadius);
    state.ball.vx *= width / previousWidth;
    state.ball.vy *= height / previousHeight;
  } else {
    state.ball.x = width / 2;
    state.ball.y = SWEEPER_Y;
    state.ball.vx = 0;
    state.ball.vy = 0;
  }

  state.width = width;
  state.height = height;
  state.ball.radius = ballRadius;

  const rows = 14;
  const spacingX = width / columns;
  const pegRadius = clamp(spacingX * 0.16, 4, 6);
  const railY = height - BIN_TOP_OFFSET - ballRadius * 0.45;
  const spacingY = (railY - 75) / (rows + 1);
  state.pegs = [];

  for (let row = 0; row < rows; row++) {
    const isOffset = row % 2 !== 0;
    const pegCount = isOffset ? columns - 1 : columns;
    const offset = isOffset ? 1 : 0.5;
    for (let column = 0; column < pegCount; column++) {
      state.pegs.push({
        x: spacingX * (column + offset) + (Math.random() - 0.5) * spacingX * 0.12,
        y: 75 + row * spacingY + (Math.random() - 0.5) * spacingY * 0.08,
        radius: pegRadius,
        flash: 0,
      });
    }
  }

  const railSpacing = Math.max(14, ballRadius * 1.55);
  const railCount = Math.ceil(width / railSpacing) + 1;
  for (let index = 0; index < railCount; index++) {
    state.pegs.push({
      x: ballRadius + (Math.max(0, width - ballRadius * 2) * index) / (railCount - 1),
      y: railY,
      radius: Math.max(3, pegRadius * 0.72),
      flash: 0,
      isRail: true,
    });
  }

  state.bins = Array.from({ length: Math.max(1, binCount) }, (_, index) => {
    const binWidth = width / Math.max(1, binCount);
    return { x: index * binWidth, width: binWidth, prizeIndex: index };
  });
}

export function beginPlinkoDrop(
  state: PlinkoPhysicsState,
  targetBoxIndex: number,
  random: () => number = Math.random,
): void {
  const ball = state.ball;
  state.targetBoxIndex = targetBoxIndex;
  state.crossDirection = ball.x < state.width * 0.48
    ? 1
    : ball.x > state.width * 0.52
      ? -1
      : random() < 0.5 ? -1 : 1;

  ball.phase = 'chaos';
  ball.isDropping = true;
  ball.elapsed = 0;
  ball.guideAfter = 19 + random() * 2;
  ball.pegHits = 0;
  ball.vx = state.crossDirection * (440 + random() * 220);
  ball.vy = 55 + random() * 75;
}

export function stepPlinkoPhysics(
  state: PlinkoPhysicsState,
  dt: number,
  tuning: PlinkoTuning,
  random: () => number = Math.random,
): PlinkoStepResult {
  const ball = state.ball;
  const impacts: PlinkoImpact[] = [];
  if (!ball.isDropping || ball.phase === 'landed') return { impacts, landed: false };

  ball.elapsed += dt;
  if (ball.phase === 'chaos' && ball.elapsed >= ball.guideAfter) {
    ball.phase = 'guiding';
  }

  const targetBin = state.targetBoxIndex === null ? null : state.bins[state.targetBoxIndex];
  const targetCenter = targetBin ? targetBin.x + targetBin.width / 2 : null;

  if (ball.phase === 'guiding' && targetBin && targetCenter !== null) {
    const urgency = clamp((ball.elapsed - (ball.guideAfter + 1.5)) / 0.9, 0, 1);
    const guidanceRamp = clamp((ball.elapsed - ball.guideAfter) / 1.25, 0, 1);
    const errorX = targetCenter - ball.x;
    const desiredVx = clamp(
      errorX * (1.3 + guidanceRamp * 0.35),
      -tuning.maxVelocity * (0.58 + urgency * 0.3),
      tuning.maxVelocity * (0.58 + urgency * 0.3),
    );
    const maxAcceleration = 420 + guidanceRamp * 850 + urgency * 1600;
    const acceleration = clamp((desiredVx - ball.vx) * 1.8, -maxAcceleration, maxAcceleration);
    ball.vx += acceleration * dt;

    const alignmentTolerance = Math.max(ball.radius * 1.2, Math.min(targetBin.width * 0.26, 22));
    if (
      ball.pegHits > 0
      && (
        (
          ball.elapsed >= ball.guideAfter + 1.2
          && Math.abs(errorX) <= alignmentTolerance
          && Math.abs(ball.vx) < 320
        )
        || ball.elapsed >= ball.guideAfter + 3.2
      )
    ) {
      ball.phase = 'falling';
    }
  }

  const terminal = ball.phase === 'falling';
  const gravity = terminal ? tuning.gravity * 1.55 + 240 : tuning.gravity;
  ball.vy += gravity * dt;

  const drag = Math.exp(-0.035 * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const maxSpeed = tuning.maxVelocity * (terminal ? 1.15 : 1);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > maxSpeed) {
    const scale = maxSpeed / speed;
    ball.vx *= scale;
    ball.vy *= scale;
  }

  for (let index = 0; index < state.pegs.length; index++) {
    const peg = state.pegs[index];
    peg.flash = Math.max(0, peg.flash - dt * 5);
    if (ball.phase === 'falling' && ball.pegHits > 0) continue;
    const dx = ball.x - peg.x;
    const dy = ball.y - peg.y;
    const minDistance = ball.radius + peg.radius;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= minDistance * minDistance) continue;

    const distance = Math.sqrt(distanceSquared);
    const angle = distance > 0.001 ? 0 : random() * Math.PI * 2;
    const normalX = distance > 0.001 ? dx / distance : Math.cos(angle);
    const normalY = distance > 0.001 ? dy / distance : Math.sin(angle);
    const overlap = minDistance - distance;
    ball.x += normalX * (overlap + 0.05);
    ball.y += normalY * (overlap + 0.05);

    const normalVelocity = ball.vx * normalX + ball.vy * normalY;
    if (normalVelocity >= 0) continue;

    const impactSpeed = -normalVelocity;
    const restitution = clamp(
      0.54 + tuning.bounce * 0.34 + (random() - 0.5) * 0.22,
      0.48,
      0.98,
    );
    ball.vx -= (1 + restitution) * normalVelocity * normalX;
    ball.vy -= (1 + restitution) * normalVelocity * normalY;

    const deflection = (random() - 0.5) * (terminal ? 0.12 : 0.34);
    const cosine = Math.cos(deflection);
    const sine = Math.sin(deflection);
    const deflectedVx = ball.vx * cosine - ball.vy * sine;
    ball.vy = ball.vx * sine + ball.vy * cosine;
    ball.vx = deflectedVx;

    ball.pegHits++;
    const crossFactor = terminal ? 0.06 : ball.phase === 'guiding' ? 0.35 : 1;
    if (ball.pegHits % 2 === 0) {
      ball.vx += state.crossDirection * (95 + random() * 220) * crossFactor;
    } else {
      ball.vx += (random() - 0.5) * 115 * (terminal ? 0.12 : 1);
    }
    if (!terminal && random() < 0.18) {
      ball.vx += state.crossDirection * (180 + random() * 320) * crossFactor;
    }
    if (!terminal && random() < 0.2) {
      ball.vy = Math.min(ball.vy, -(150 + random() * 260));
    }

    peg.flash = 1;
    if (impacts.length < 3) {
      impacts.push({ x: peg.x, y: peg.y, strength: clamp(impactSpeed / 700, 0.2, 1), pegIndex: index });
    }
  }

  const wallRestitution = 0.86;
  const ceilingY = SWEEPER_Y + ball.radius;
  if (ball.y < ceilingY) {
    ball.y = ceilingY;
    ball.vy = Math.max(100, Math.abs(ball.vy) * 0.72);
    impacts.push({ x: ball.x, y: ceilingY, strength: 0.55, pegIndex: -1 });
  }

  if (ball.x < ball.radius) {
    ball.x = ball.radius;
    ball.vx = Math.abs(ball.vx) * wallRestitution;
    state.crossDirection = 1;
  } else if (ball.x > state.width - ball.radius) {
    ball.x = state.width - ball.radius;
    ball.vx = -Math.abs(ball.vx) * wallRestitution;
    state.crossDirection = -1;
  }

  const dividerTop = state.height - BIN_TOP_OFFSET;
  if (ball.phase === 'falling') {
    for (let index = 1; index < state.bins.length; index++) {
      const wallX = state.bins[index].x;
      if (ball.y + ball.radius <= dividerTop || Math.abs(ball.x - wallX) >= ball.radius + 2) continue;

      if (ball.x < wallX) {
        ball.x = wallX - ball.radius - 2;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      } else {
        ball.x = wallX + ball.radius + 2;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
    }
  } else if (ball.y + ball.radius > dividerTop && ball.vy > 0) {
    ball.y = dividerTop - ball.radius;
    ball.vy = -Math.max(ball.vy * (0.72 + random() * 0.12), 240 + random() * 150);
    ball.vx += state.crossDirection * (100 + random() * 190);
    impacts.push({ x: ball.x, y: dividerTop, strength: 0.8, pegIndex: -1 });
  }

  if (ball.phase === 'falling' && targetBin && targetCenter !== null) {
    const errorX = targetCenter - ball.x;
    const desiredVx = clamp(errorX * 1.8, -tuning.maxVelocity * 0.52, tuning.maxVelocity * 0.52);
    const correction = clamp((desiredVx - ball.vx) * 1.45, -950, 950);
    ball.vx += correction * dt;

    const floorY = state.height - 20 - ball.radius;
    if (ball.y >= floorY) {
      const minX = targetBin.x + ball.radius + 2;
      const maxX = targetBin.x + targetBin.width - ball.radius - 2;
      ball.x = clamp(ball.x, minX, Math.max(minX, maxX));
      ball.y = floorY;
      ball.vx = 0;
      ball.vy = 0;
      ball.phase = 'landed';
      ball.isDropping = false;
      return { impacts, landed: true };
    }
  }

  return { impacts, landed: false };
}

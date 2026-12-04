export const FIXED_STEP = 1 / 60;
const GRAVITY = 1120;
const MOVE_SPEED = 225;
const JUMP_SPEED = 410;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER = 0.12;
const DASH_TIME = 0.16;
const DASH_SPEED = 470;

export class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.w = 16; this.h = 24;
    this.vx = 0; this.vy = 0; this.facing = 1;
    this.grounded = false; this.coyote = 0; this.jumpBuffer = 0;
    this.dashes = 1; this.dashTimer = 0; this.dashVector = { x: 0, y: 0 };
    this.stamina = 100; this.wallDir = 0; this.dead = false;
    this.springLock = 0; this.invulnerable = 0;
  }

  jumpPressed() { this.jumpBuffer = JUMP_BUFFER; }

  dashPressed(input) {
    if (this.dashes < 1 || this.dashTimer > 0) return false;
    let dx = Number(input.right) - Number(input.left);
    let dy = Number(input.down) - Number(input.up);
    if (!dx && !dy) dx = this.facing;
    const length = Math.hypot(dx, dy) || 1;
    this.dashVector = { x: dx / length, y: dy / length };
    this.vx = this.dashVector.x * DASH_SPEED;
    this.vy = this.dashVector.y * DASH_SPEED;
    this.dashTimer = DASH_TIME;
    this.dashes = 0;
    this.grounded = false;
    return true;
  }

  update(dt, input, solids, onCrumble) {
    const wasGrounded = this.grounded;
    this.coyote = wasGrounded ? COYOTE_TIME : Math.max(0, this.coyote - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.springLock = Math.max(0, this.springLock - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);

    if (this.dashTimer > 0) {
      this.vx = this.dashVector.x * DASH_SPEED;
      this.vy = this.dashVector.y * DASH_SPEED;
    } else {
      const direction = Number(input.right) - Number(input.left);
      if (direction) this.facing = direction;
      const target = direction * MOVE_SPEED;
      const acceleration = this.grounded ? 1900 : 1250;
      this.vx += Math.max(-acceleration * dt, Math.min(acceleration * dt, target - this.vx));
      if (!direction && this.grounded) this.vx *= Math.max(0, 1 - 14 * dt);

      const leftWall = this.touchingWall(-1, solids);
      const rightWall = this.touchingWall(1, solids);
      this.wallDir = input.down ? 0 : (leftWall ? -1 : (rightWall ? 1 : 0));
      if (this.wallDir && !this.grounded && input.left !== input.right && this.stamina > 0) {
        this.vy = Math.min(this.vy, 92);
        this.stamina = Math.max(0, this.stamina - 25 * dt);
      } else {
        this.stamina = Math.min(100, this.stamina + 18 * dt);
      }

      if (this.jumpBuffer > 0 && this.coyote > 0) {
        this.vy = -JUMP_SPEED;
        this.jumpBuffer = 0; this.coyote = 0; this.grounded = false;
      } else if (this.jumpBuffer > 0 && this.wallDir && this.stamina > 0) {
        this.vx = -this.wallDir * 300; this.vy = -JUMP_SPEED * 0.94;
        this.facing = -this.wallDir; this.jumpBuffer = 0; this.stamina = Math.max(0, this.stamina - 16);
      } else {
        this.vy = Math.min(720, this.vy + GRAVITY * dt);
      }
    }

    this.grounded = false;
    this.x += this.vx * dt;
    this.resolveCollisions(solids, "x", onCrumble);
    const previousY = this.y;
    this.y += this.vy * dt;
    this.resolveCollisions(solids, "y", onCrumble, previousY);
    if (this.grounded) {
      this.dashes = 1;
      this.stamina = Math.min(100, this.stamina + 28 * dt);
    }
    this.x = Math.max(0, Math.min(944, this.x));
  }

  touchingWall(direction, solids) {
    const probe = { x: this.x + (direction < 0 ? -2 : this.w), y: this.y + 3, w: 2, h: this.h - 6 };
    return solids.some(s => s.active !== false && !(s.oneWay && this.y >= s.y) && overlap(probe, s));
  }

  resolveCollisions(solids, axis, onCrumble, previousY = this.y) {
    for (const solid of solids) {
      if (solid.active === false || !overlap(this, solid)) continue;
      if (axis === "x") {
        if (solid.oneWay && this.y >= solid.y) continue;
        if (this.vx > 0) this.x = solid.x - this.w;
        else if (this.vx < 0) this.x = solid.x + solid.w;
        this.vx = 0;
      } else {
        if (this.vy > 0) {
          if (solid.oneWay && (previousY + this.h > solid.y || this.y + this.h < solid.y)) continue;
          this.y = solid.y - this.h;
          this.grounded = true;
          if (solid.kind === "spring" && this.springLock <= 0) {
            this.vy = -585; this.grounded = false; this.springLock = .22;
          } else this.vy = 0;
          if (solid.kind === "crumble" && onCrumble) onCrumble(solid);
        } else if (this.vy < 0 && !solid.oneWay) {
          this.y = solid.y + solid.h; this.vy = 0;
        }
      }
    }
  }

  snapshot() {
    return { x: this.x, y: this.y, vx: this.vx, vy: this.vy, dashes: this.dashes, stamina: this.stamina, facing: this.facing };
  }

  restore(state) {
    Object.assign(this, state);
    this.dashTimer = 0; this.grounded = false; this.coyote = 0; this.jumpBuffer = 0;
    this.springLock = 0; this.wallDir = 0; this.invulnerable = .45;
  }
}

export function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function triangleOverlapsRect(triangle, rect) {
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h }
  ];
  const edges = triangle.map((point, index) => {
    const next = triangle[(index + 1) % triangle.length];
    return { x: next.x - point.x, y: next.y - point.y };
  });
  const axes = [{ x: 1, y: 0 }, { x: 0, y: 1 }, ...edges.map(edge => ({ x: -edge.y, y: edge.x }))];
  return axes.every(axis => {
    const triangleProjection = triangle.map(point => point.x * axis.x + point.y * axis.y);
    const rectProjection = corners.map(point => point.x * axis.x + point.y * axis.y);
    return Math.max(...triangleProjection) > Math.min(...rectProjection)
      && Math.max(...rectProjection) > Math.min(...triangleProjection);
  });
}

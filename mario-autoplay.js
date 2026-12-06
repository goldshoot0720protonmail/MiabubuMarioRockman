'use strict';
// Heuristic demo player: follows the course's area route, times jumps for pits,
// ledges and walls, and avoids or stomps enemies. It fills the same input object
// the keyboard produces, so the rest of the game cannot tell the difference.
class MarioAutoPlayer {
  constructor(game) {
    this.game = game;

    this.reset();
  }
  reset(fromStart = false) {
    const demo = fromStart && MARIO_DEMOS[this.game.courseId];
    const choices = demo && (this.game.invincible ? demo.invincible : demo.normal);
    this.recording = demo ? demo.paths[choices[this.game.player.form]] : null;
    this.nextCommand = 0;
    this.remaining = 0;
    this.prevJump = false;
    this.jumpHold = 0;
    this.jumpFresh = false;
    this.fullJump = false;
    this.swimPause = 0;
    this.waitTimer = 0;
    this.backTimer = 0;
    this.stuckTimer = 0;
    this.bestX = 0;
    this.areaKey = '';
    this.routeKey = '';
    this.route = null;
    this.retreatTimer = 0;
    this.threatMemory = 0;
    this.jumpBlocked = 0;
    this.ignoredPickups = new WeakSet();
    this.pickup = null;
    this.bossTarget = null;
  }
  // An automatic opening walk overrides all controller input. If the player
  // enables autoplay during that walk, continue at the corresponding frame.
  skipOpening(ticks) {
    while (ticks > 0 && this.recording && this.nextCommand < this.recording.length) {
      this.command = this.recording[this.nextCommand++];
      const duration = this.recording[this.nextCommand++];
      this.remaining = Math.max(0, duration - ticks);
      ticks -= duration;
    }
  }
  // --- area routing -------------------------------------------------------
  // Walk the area graph backwards from the goal so bonus rooms are ignored.
  routeToGoal() {
    const course = this.game.course;
    if (!course) return null;
    if (this.routeKey === this.game.courseId && this.route) return this.route;
    const areas = course.areas;
    const next = new Array(areas.length).fill(null);
    const queue = [];
    const goalArea = areas.findIndex(a => a.goal);
    if (goalArea >= 0) {
      next[goalArea] = { area: goalArea };
      queue.push(goalArea);
    }
    while (queue.length) {
      const from = queue.shift();
      for (let index = 0; index < areas.length; index++) {
        const area = areas[index];
        if (next[index]) continue;
        let edge = null;
        for (const pipe of area.pipes) {
          if (typeof pipe.target !== 'number') continue;
          const loc = course.locations[pipe.target];
          if (loc && (loc.area ?? 0) === from) { edge = { area: from, pipe }; break; }
        }
        if (!edge && area.exit != null) {
          const loc = course.locations[area.exit];
          if (loc && (loc.area ?? 0) === from) edge = { area: from, pipe: null, exit: area.exit };
        }
        if (edge) { next[index] = edge; queue.push(index); }
      }
    }
    this.routeKey = this.game.courseId;
    this.route = next;
    return next;
  }
  hop() {
    const route = this.routeToGoal();
    return route ? route[this.game.areaIndex] || null : null;
  }
  targetPipe(area) {
    const hop = this.hop();
    return hop && hop.pipe ? hop.pipe : null;
  }
  // --- sensing helpers ----------------------------------------------------
  collectSolids(area, minX, maxX) {
    const rects = [];
    const x0 = Math.max(0, Math.floor(minX / TILE)), x1 = Math.floor(maxX / TILE);
    for (let y = 0; y <= 14; y++) {
      for (let x = x0; x <= x1; x++) {
        const t = area.tiles.get(y * 1024 + x);
        if (t && !t.hidden) rects.push(t);
      }
    }
    for (const s of area.solids) if (s.x + s.w > minX && s.x < maxX) rects.push(s);
    for (const pipe of area.pipes) if (pipe.x + pipe.w > minX && pipe.x < maxX) rects.push(pipe);
    return rects;
  }
  floorAt(area, x, minY, maxY) {
    let best = null;
    const tx = Math.floor(x / TILE);
    if (tx >= 0) {
      for (let ty = Math.max(0, Math.floor(minY / TILE)); ty <= Math.min(14, Math.floor(maxY / TILE)); ty++) {
        const t = area.tiles.get(ty * 1024 + tx);
        if (t && !t.hidden && t.y >= minY && t.y <= maxY && (best === null || t.y < best)) best = t.y;
      }
    }
    for (const list of [area.solids, area.pipes, area.platforms]) {
      for (const s of list) {
        if (s.kind === 'fall' && s.triggered) continue;
        if (x >= s.x && x <= s.x + s.w && s.y >= minY && s.y <= maxY && (best === null || s.y < best)) best = s.y;
      }
    }
    for (const liq of area.liquids || []) {
      if (liq.lava && x >= liq.x && x <= liq.x + liq.w && best !== null && best >= liq.y) return null;
    }
    return best;
  }
  lavaAt(area, x, top) {
    return (area.liquids || []).some(l => l.lava && x >= l.x - 2 && x <= l.x + l.w + 2 && top >= l.y - 10);
  }
  // Nearest support surface below the feet, with the span it covers.
  landingSpan(area, x, feet, maxDrop = 160) {
    let best = null;
    for (const list of [area.solids, area.pipes, area.platforms]) {
      for (const s of list) {
        if (s.kind === 'fall' && s.triggered) continue;
        if (x < s.x || x > s.x + s.w) continue;
        if (s.y < feet - 2 || s.y > feet + maxDrop) continue;
        if (!best || s.y < best.y) best = { y: s.y, x0: s.x, x1: s.x + s.w };
      }
    }
    const tx = Math.floor(x / TILE);
    for (let ty = Math.max(0, Math.floor(feet / TILE)); ty <= Math.min(14, Math.floor((feet + maxDrop) / TILE)); ty++) {
      const t = area.tiles.get(ty * 1024 + tx);
      if (!t || t.hidden || t.y < feet - 2) continue;
      if (!best || t.y < best.y) {
        let x0 = t.x, x1 = t.x + t.w;
        for (let i = 1; i < 8; i++) {
          const l = area.tiles.get(ty * 1024 + tx - i);
          if (!l || l.hidden || l.y !== t.y) break;
          x0 = l.x;
        }
        for (let i = 1; i < 8; i++) {
          const r = area.tiles.get(ty * 1024 + tx + i);
          if (!r || r.hidden || r.y !== t.y) break;
          x1 = r.x + r.w;
        }
        best = { y: t.y, x0, x1 };
      }
    }
    if (best && this.lavaAt(area, x, best.y - 8)) return null;
    return best;
  }
  hasSafeFloor(area, x0, x1, minY = 0, maxY = 224) {
    for (let x = x0; x <= x1; x += 6) {
      if (this.floorAt(area, x, minY, maxY) !== null) return true;
    }
    return false;
  }
  gapAhead(area, p, dir, maxDist = 56) {
    const feet = p.y + p.h;
    const front = dir > 0 ? p.x + p.w : p.x;
    for (let d = 4; d <= maxDist; d += 4) {
      const x = front + dir * d;
      if (this.floorAt(area, x, feet - 4, feet + 20) === null || this.lavaAt(area, x, p.y)) return d;
    }
    return Infinity;
  }
  wallAhead(solids, p, dist, topOffset = 4, bottomOffset = 2) {
    const probe = { x: p.x + p.w, y: p.y + topOffset, w: dist, h: Math.max(4, p.h - topOffset - bottomOffset) };
    let minX = Infinity;
    for (const s of solids) {
      if (overlaps(probe, s) && s.x < minX) minX = s.x;
    }
    if (minX === Infinity) return null;
    let topY = Infinity, blocker = null;
    for (const s of solids) {
      if (s.x <= minX + 16 && s.x + s.w > minX && s.y < p.y + p.h && s.y + s.h > p.y - 84 && s.y < topY) {
        topY = s.y;
        blocker = s;
      }
    }
    return blocker;
  }
  riseTime(rise, vx) {
    const v = Math.abs(vx) > 112 ? 269 : 254;
    const g = 435;
    const disc = v * v - 2 * g * Math.max(0, rise + 4);
    if (disc < 0) return null;
    return (v - Math.sqrt(disc)) / g;
  }
  ledgeAhead(area, p, dir, maxDist) {
    const feet = p.y + p.h;
    const front = dir > 0 ? p.x + p.w : p.x;
    let best = null;
    for (const s of this.collectSolids(area, front - 24, front + maxDist)) {
      if (s.y >= feet - 10 || s.y < feet - 86) continue;
      const edge = dir > 0 ? s.x : s.x + s.w;
      const dist = dir > 0 ? edge - front : front - edge;
      if (dist < -2 || dist > maxDist) continue;
      const rise = feet - s.y;
      const time = this.riseTime(rise, p.vx);
      if (time === null) continue;
      const slack = dist - Math.abs(p.vx) * time;
      if (!best || slack < best.slack) best = { solid: s, dist, rise, time, slack };
    }
    return best;
  }
  ceilingAbove(area, p, height = 84) {
    let ceiling = Infinity;
    const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w) / TILE);
    for (let x = x0; x <= x1; x++) {
      for (let y = Math.floor((p.y - height) / TILE); y <= Math.floor(p.y / TILE); y++) {
        const t = area.tiles.get(y * 1024 + x);
        if (t && !t.hidden && t.y + t.h <= p.y + 2) ceiling = Math.min(ceiling, t.y + t.h);
      }
      for (const s of area.solids) {
        if (x * TILE + 16 > s.x && x * TILE < s.x + s.w && s.y + s.h <= p.y + 2) ceiling = Math.min(ceiling, s.y + s.h);
      }
    }
    return ceiling === Infinity ? 999 : p.y - ceiling;
  }
  enemyThreat(area, p, dir, range) {
    const front = dir > 0 ? p.x + p.w : p.x;
    const feet = p.y + p.h;
    let best = null;
    for (const e of area.enemies) {
      if (e.dead || !e.active || e.h <= 0) continue;
      if (e.type === 'lavaDrop' && !e.leaping) continue;
      if (e.type === 'piranha' && e.h < 2) continue;
      const dx = dir > 0 ? e.x - front : front - (e.x + e.w);
      if (dx < -10 || dx > range) continue;
      if (e.y >= feet + 12 || e.y + e.h <= p.y - 30) continue;
      const closing = Math.max(30, Math.abs((e.vx || 0) - p.vx));
      const eta = Math.max(0, dx) / closing;
      if (!best || eta < best.eta) best = { enemy: e, dx, eta };
    }
    for (const s of area.hostileShots || []) {
      const dx = dir > 0 ? s.x - front : front - (s.x + s.w);
      if (dx < -12 || dx > range) continue;
      if (s.y > feet + 8 || s.y + s.h < p.y - 30) continue;
      if (!best || best.eta > 0.02) best = { enemy: s, dx, eta: 0.02, shot: true };
    }
    return best;
  }
  piranhaAtPipe(area, p, dir, range) {
    const front = dir > 0 ? p.x + p.w : p.x;
    for (const e of area.enemies) {
      if (e.type !== 'piranha' || e.dead) continue;
      const dx = dir > 0 ? e.x - front : front - (e.x + e.w);
      if (dx > -12 && dx < range) return e;
    }
    return null;
  }
  groundFoe(area, p, dir, range) {
    const front = dir > 0 ? p.x + p.w : p.x, feet = p.y + p.h;
    let best = null;
    for (const e of area.enemies) {
      if (e.dead || !e.active || e.h <= 0) continue;
      if (!['goomba', 'koopa', 'beetle', 'shell'].includes(e.type)) continue;
      if (e.winged || e.floating) continue;
      const dx = dir > 0 ? e.x - front : front - (e.x + e.w);
      if (dx < -6 || dx > range) continue;
      if (e.y < feet - 20 || e.y > feet + 10) continue;
      if (!best || dx < best.dx) best = { enemy: e, dx };
    }
    return best;
  }
  hazardAhead(area, p) {
    const front = p.x + p.w, feet = p.y + p.h;
    for (const h of area.hazards || []) {
      if (h.type !== 'firebar' || Math.abs(h.x - front) > 76) continue;
      let danger = false;
      for (const dt of [0, 0.14, 0.28]) {
        courseFireBar(h, this.game.epoch + dt, (fx, fy) => {
          if (fx > p.x - 6 && fx < front + 32 && fy > p.y - 16 && fy < feet + 12) danger = true;
        });
      }
      if (danger) return h;
    }
    return null;
  }
  waitingPlatform(area, p) {
    const front = p.x + p.w, feet = p.y + p.h;
    if (this.floorAt(area, front + 8, feet - 6, 224) !== null) return false;
    if (this.hasSafeFloor(area, front + 20, front + 76, feet - 32, 224)) return false;
    for (const lift of area.platforms) {
      if (lift.x + lift.w < front + 4 || lift.x > front + 170) continue;
      if (lift.x <= front + 66 && lift.x + lift.w >= front + 16 && lift.y >= p.y - 54 && lift.y <= 216) return false;
      if (['slide', 'float', 'lift'].includes(lift.kind) && lift.x <= front + 160) return true;
    }
    return false;
  }
  mazeTarget(area, p) {
    if (!area.gates?.length) return null;
    for (const gate of area.gates) {
      if (gate.pass && !area.sectionMarks.has(gate.section) && gate.x >= p.x - 16 && gate.x < p.x + 900) {
        return { x: gate.x, minY: gate.y + 4, maxY: gate.y + gate.h };
      }
    }
    return null;
  }
  routeDirection(p, exitPipe) {
    if (!exitPipe) return 1;
    const cx = p.x + p.w / 2;
    const px = exitPipe.x + exitPipe.w / 2;
    if (exitPipe.side) return px < cx - 8 ? -1 : 1;
    return px < cx - 4 ? -1 : 1;
  }
  // --- water --------------------------------------------------------------
  decideWater(area, p, exitPipe) {
    let wantUp = false;
    const feet = p.y + p.h, cy = p.y + p.h * 0.5;
    let targetY = 148;
    if (exitPipe && exitPipe.x - (p.x + p.w) < 140) {
      targetY = exitPipe.y + exitPipe.h * 0.5 + p.h * 0.4;
    } else {
      const solids = this.collectSolids(area, p.x, p.x + p.w + 56);
      if (this.wallAhead(solids, p, 38, 2, 2)) {
        // Pick the open vertical lane ahead that is closest to the current depth.
        let openY = null, bestDist = Infinity;
        for (let y = 40; y <= 188; y += 16) {
          const probe = { x: p.x + p.w, y: y - p.h, w: 38, h: p.h + 4 };
          if (!solids.some(s => overlaps(probe, s))) {
            const d = Math.abs(y - feet);
            if (d < bestDist) { bestDist = d; openY = y; }
          }
        }
        targetY = openY !== null ? openY : Math.min(targetY, feet - 24);
      }
      const threat = this.enemyThreat(area, p, 1, 60);
      if (threat) {
        const e = threat.enemy;
        const ty = e.y + (e.h || 16) * 0.5;
        targetY = ty >= cy ? Math.min(targetY, e.y - 14) : Math.max(targetY, e.y + (e.h || 16) + p.h + 12);
      }
    }
    if (feet > targetY || feet > 192) wantUp = true;
    let jump = false;
    // A full stroke rises about 32 pixels. Leave room below the surface.
    if (wantUp && this.swimPause <= 0 && p.y > 60 && p.vy >= 0) {
      jump = true;
      this.swimPause = 0.35;
    }
    return { left: false, right: true, down: false, jump, run: true };
  }
  // --- jump control -------------------------------------------------------
  triggerJump(duration, full = false) {
    this.jumpHold = Math.max(this.jumpHold, duration);
    if (full) this.fullJump = true;
    this.jumpFresh = true;
  }
  castleBoss() {
    const {area, player} = this.game;
    if (player?.form !== 2 || area?.goal?.type !== 'axe') return null;
    return area.enemies.find(e => e.type === 'bowser' && e.hp > 0 && !e.dead &&
      Math.abs(e.x - player.x) < 260);
  }
  // When joining a run mid-course, use brief detours on safe ground.
  pursuePickup(area, p, fire) {
    const wanted = type => ['power', 'mushroom', 'flower', 'star', 'oneUp'].includes(type);
    let target = null, distance = Infinity, isBlock = false;
    for (const candidates of [area.items, area.tiles.values()]) {
      for (const t of candidates) {
        if (t.remove || this.ignoredPickups.has(t) || !wanted(t.type || t.content)) continue;
        const block = !!t.content, dx = t.x + t.w / 2 - (p.x + p.w / 2);
        if (dx < -32 || dx > 86 || (block && (t.y + t.h > p.y + 5 || p.y - t.y - t.h > 72))) continue;
        if (Math.abs(dx) < distance) { target = t; distance = Math.abs(dx); isBlock = block; }
      }
    }
    if (!target) return null;
    if (target !== this.pickup) { this.pickup = target; this.pickupSince = this.game.epoch; }
    if (this.game.epoch - this.pickupSince > 1.7) { this.ignoredPickups.add(target); return null; }
    const dx = target.x + target.w / 2 - (p.x + p.w / 2);
    if (!p.onGround && !this.jumpHold) return null;
    if (distance > 12 && this.gapAhead(area, p, Math.sign(dx), Math.min(distance, 32)) < Infinity) return null;
    if (p.onGround && (isBlock ? distance <= 8 : target.y < p.y && distance <= 36)) this.triggerJump(.5, true);
    const jump = this.jumpHold > 0;
    return this.output(dx < -4, dx > 4, false, jump, false, fire);
  }
  step(dt) {
    if (this.recording) {
      const game = this.game;
      if (game.mode === 'paused') return {};
      if (game.mode === 'death' || game.mode === 'over') this.recording = null;
      else if (this.remaining || this.nextCommand < this.recording.length) {
        const pressed = this.remaining === 0;
        if (pressed) {
          this.command = this.recording[this.nextCommand++];
          this.remaining = this.recording[this.nextCommand++];
        }
        this.remaining--;
        const key = this.command, jump = key === 1 || key === 3 || key === 5;
        return {right:key < 2, left:key === 4 || key === 5, down:key === 6,
          up:jump, jump, run:true, jumpPressed:pressed && jump, fire:pressed || !!this.castleBoss()};
      } else this.recording = null;
    }
    if (this.game.mode !== 'play') return {};
    const g = this.game, area = g.area, p = g.player;
    if (!area || g.mode !== 'play') return this.output(false, false, false, false, false, false);
    if (this.areaKey !== g.courseId + '/' + g.areaIndex) {
      this.areaKey = g.courseId + '/' + g.areaIndex;
      this.bestX = p.x;
      this.stuckTimer = 0;
      this.backTimer = 0;
      this.waitTimer = 0;
    }
    this.jumpHold = Math.max(0, this.jumpHold - dt);
    if (p.onGround || p.vy >= 0) this.fullJump = false;
    this.swimPause = Math.max(0, this.swimPause - dt);
    this.waitTimer = Math.max(0, this.waitTimer - dt);
    this.backTimer = Math.max(0, this.backTimer - dt);
    this.retreatTimer = Math.max(0, this.retreatTimer - dt);
    this.threatMemory = Math.max(0, this.threatMemory - dt);
    this.jumpBlocked = Math.max(0, this.jumpBlocked - dt);
    if (g.climbing) return this.output(false, false, false, true, false, false);

    // Step back from an enemy that cannot be jumped over under a low ceiling.
    if (this.retreatTimer > 0) {
      const back = this.gapAhead(area, p, -1, 20);
      if (back !== Infinity) return this.output(false, false, false, false, false, false);
      return this.output(true, false, false, false, false, false);
    }

    const exitPipe = this.targetPipe(area);
    if (exitPipe && !exitPipe.side && Math.abs(p.x + p.w / 2 - (exitPipe.x + exitPipe.w / 2)) <= 8 &&
        Math.abs(p.y + p.h - exitPipe.y) <= 2 && p.onGround) {
      return this.output(false, false, true, false, false, false);
    }

    if (p.x > this.bestX + 4) {
      this.bestX = p.x;
      this.stuckTimer = 0;
    } else if (this.waitTimer <= 0) {
      this.stuckTimer += dt;
    }
    if (this.backTimer > 0) return this.output(true, false, false, false, false, false);
    if (this.stuckTimer > 1.7) {
      this.stuckTimer = 0;
      this.backTimer = 0.3;
      this.triggerJump(0.5, true);
      return this.output(true, false, false, false, true, true);
    }

    const dir = this.routeDirection(p, exitPipe);
    let left = dir < 0, right = dir > 0, down = false, jump = false, run = true;
    const boss = this.castleBoss();
    const fire = !!boss || p.form === 2 && p.shotDelay === 0 && area.shots.length < 2 &&
      area.enemies.some(e => !e.dead && e.active && e.x > p.x && e.x < p.x + 150 && Math.abs(e.y - p.y) < 42);

    if (area.water) {
      const w = this.decideWater(area, p, exitPipe);
      return this.output(w.left, w.right, w.down, w.jump, w.run, fire);
    }

    if (!boss && !this.enemyThreat(area, p, dir, 48)) {
      const detour = this.pursuePickup(area, p, fire);
      if (detour) return detour;
    }
    const front = p.x + p.w, feet = p.y + p.h;
    const canJump = p.onGround || g.coyote > 0;
    const speed = Math.abs(p.vx);
    const solids = this.collectSolids(area, p.x - 16, front + 110);
    const maze = this.mazeTarget(area, p);
    const lookahead = Math.floor(10 + speed * 0.2);
    const head = this.ceilingAbove(area, p, 100);
    const pipePlant = exitPipe
      ? area.enemies.find(e => e.type === 'piranha' && !e.dead && Math.abs(e.homeX - (exitPipe.x + 8)) <= 4)
      : null;

    // Vertical pipe alignment: line up and climb onto the mouth.
    if (exitPipe && !exitPipe.side) {
      const cx = p.x + p.w / 2, px = exitPipe.x + exitPipe.w / 2;
      if (Math.abs(cx - px) > 4) {
        if (px < cx) { left = true; right = false; } else { right = true; left = false; }
      } else {
        left = right = false;
      }
      const rise = feet - exitPipe.y;
      const clear = !pipePlant || pipePlant.h < 2;
      if (rise > 2 && canJump && clear && head >= Math.min(72, rise + 10)) {
        const dist = Math.max(0, Math.abs(px - cx) - exitPipe.w / 2);
        const t = this.riseTime(rise, p.vx) ?? 0.5;
        if (dist <= speed * t + 16) this.triggerJump(0.62, true);
      }
      if (pipePlant && pipePlant.h >= 2 && p.onGround) {
        left = right = false;
        run = false;
        this.waitTimer = 0.15;
      }
    }

    if (g.riding?.kind === 'fall') this.triggerJump(0.55, true);
    if (p.onGround && this.hazardAhead(area, p)) {
      left = right = false;
      this.waitTimer = 0.12;
    }

    const plant = this.piranhaAtPipe(area, p, dir, 64);
    let plantBlock = false;
    if (plant) {
      const centerDist = Math.abs(p.x + p.w / 2 - (plant.x + plant.w / 2));
      const safe = plant.h < 2 && plant.state === 'waiting' && plant.actionTime > 0.3;
      if (!safe) {
        plantBlock = true;
        run = false;
        left = dir > 0; right = dir < 0;
        this.waitTimer = 0.15;
      }
    }

    // Mid-air landing control: once descending, settle onto the platform below.
    if (!p.onGround && p.vy > 30 && !g.riding) {
      const span = this.landingSpan(area, p.x + p.w / 2, feet, 150);
      if (span) {
        const cx = p.x + p.w / 2, width = span.x1 - span.x0;
        if (cx > span.x1 - 7 && width < 140) { left = true; right = false; }
        else if (cx < span.x0 + 5) { right = true; left = false; }
        else if (width < 56 && cx > span.x0 + width * 0.6) { left = right = false; }
      }
    }

    // Ground walkers: stop early and let them come, then hop straight up.
    const threat = this.enemyThreat(area, p, dir, Math.max(48, Math.floor(26 + speed * 0.32)));
    const foe = p.onGround ? this.groundFoe(area, p, dir, 190) : null;
    let foeHold = false;
    if (foe && (!threat || threat.enemy === foe.enemy)) {
      run = false;
      if (foe.dx > 34) {
        left = right = false;
        foeHold = true;
        this.waitTimer = 0.12;
      } else if (foe.dx > -6) {
        left = right = false;
        foeHold = true;
        this.waitTimer = 0.12;
        if (head >= 42) this.triggerJump(0.62, true);
        else {
          this.retreatTimer = 0.3;
          this.threatMemory = 0.8;
        }
      }
    }

    const gap = this.gapAhead(area, p, dir, Math.max(40, lookahead + 20));
    const wall = this.wallAhead(solids, p, 16 + Math.floor(speed * 0.08));

    // 1. Hole or lava ahead: jump from the edge, or wait for a moving platform.
    if (canJump && gap !== Infinity && !plantBlock && !foeHold) {
      if (this.waitingPlatform(area, p)) {
        left = right = false;
        this.waitTimer = 0.12;
      } else if (gap <= Math.max(16, 8 + speed * 0.09) && head >= 18) {
        this.triggerJump(0.62, true);
      }
    }

    // 2. Wall, stair or pipe ahead.
    if (wall && !plantBlock && !foeHold && !(exitPipe?.side && wall === exitPipe)) {
      const h = feet - wall.y;
      const skipForMaze = maze && feet <= maze.maxY && wall.y < feet - 24;
      if (!skipForMaze && wall.y < feet - 2 && canJump) {
        const t = this.riseTime(Math.max(8, h), p.vx);
        if (t !== null && h <= 86 && wall.x - front <= speed * t + 12 && head >= Math.min(80, h + 8)) {
          this.triggerJump(h <= 24 ? 0.26 : h <= 48 ? 0.42 : 0.62, h > 34);
        } else if (t === null && p.onGround) {
          run = false;
        } else if (p.onGround && head < Math.min(80, h + 8)) {
          this.retreatTimer = 0.3;
          this.threatMemory = 0.8;
        }
      }
    }

    // 3. A higher ledge/platform ahead: jump so the feet clear its top.
    if (canJump && !wall && !plantBlock && !foeHold) {
      const ledge = this.ledgeAhead(area, p, dir, Math.max(44, Math.floor(24 + speed * 0.3)));
      if (ledge && ledge.slack <= 10 && head >= Math.min(86, ledge.rise + 8)) {
        this.triggerJump(0.62, true);
      }
    }

    // 4. Enemies and hostile shots (the closest threat was sampled above).
    if (threat) {
      const e = threat.enemy;
      const stompable = e.type !== 'spiny' && e.type !== 'piranha' && e.type !== 'lavaDrop';
      const panic = e.type === 'bullet' ? 1.45 : 1;
      if (threat.shot) {
        if (p.onGround && threat.dx < 46 && head >= 24) this.triggerJump(0.34, false);
      } else if (e.type === 'piranha') {
        if (p.onGround) { left = right = false; this.waitTimer = 0.12; }
      } else if (p.onGround && !plantBlock && !foeHold) {
        const trigger = Math.max(36, 18 + speed * 0.22) * panic;
        if (threat.dx < 26 && Math.abs(e.vx || 0) < 70) {
          // Too close to clear by moving forward: hop straight up and let it walk under.
          if (head >= 42) {
            this.triggerJump(0.62, true);
            left = right = false;
          } else {
            this.retreatTimer = 0.3;
            this.threatMemory = 0.8;
          }
        } else if (threat.dx < trigger) {
          if (head >= 34) {
            this.triggerJump(stompable ? 0.34 : 0.52, !stompable);
            this.threatMemory = 0;
          } else {
            this.retreatTimer = 0.3;
            this.threatMemory = 0.8;
          }
        } else if (this.threatMemory > 0 && threat.dx < trigger + 70 && head >= 60) {
          this.triggerJump(0.5, true);
          this.threatMemory = 0;
        }
      }
    }

    // 5. Side pipe vertical alignment.
    if (exitPipe?.side && exitPipe.x - front < 46) {
      const cy = p.y + p.h / 2;
      if (cy > exitPipe.y + exitPipe.h - 4) this.triggerJump(0.3, false);
    }

    // 6. Maze upper-route navigation (4-4 / 7-4).
    if (maze && feet > maze.maxY - 2 && canJump) {
      const stepUp = solids.find(s => s.x >= p.x - 6 && s.x <= front + 40 && s.y < feet - 12 && s.y >= feet - 82);
      if (stepUp) this.triggerJump(0.62, true);
    }

    // 7. Flagpole / axe finish.
    const goal = area.goal;
    if (goal?.type === 'flag' && goal.pole - front < 96 && canJump) this.triggerJump(0.62, true);
    if (goal?.type === 'axe') {
      const d = goal.x - front;
      if (d > -10 && d < 170) {
        right = true; left = false;
        if (d < 78 && canJump) this.triggerJump(0.5, true);
      }
    }

    if (boss) {
      if (this.bossTarget !== boss || this.bossHealth !== boss.hp) {
        this.bossTarget = boss; this.bossHealth = boss.hp; this.bossHitAt = g.epoch;
      }
      const dx = boss.x + boss.w / 2 - (p.x + p.w / 2);
      if (p.onGround && Math.abs(dx) < 150 && g.epoch - this.bossHitAt < 4 &&
          !this.lavaAt(area, p.x, feet - 8)) {
        // Brake on the bridge and face the boss while the fireballs travel.
        left = dx < 0 && p.face > 0;
        right = dx > 0 && p.face < 0;
        if (Math.abs(dx) < 36) this.triggerJump(.45, true);
      }
    }
    jump = this.jumpHold > 0 || (this.fullJump && p.vy < 0);
    return this.output(left, right, down, jump, run, fire);
  }
  output(left, right, down, jump, run, fire) {
    const jumpPressed = jump && (this.jumpFresh || !this.prevJump);
    this.jumpFresh = false;
    this.prevJump = jump;
    return { left, right, down, up: jump, jump, run, jumpPressed, fire };
  }
}

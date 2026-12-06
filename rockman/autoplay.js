'use strict';
// Demo player for the Rockman game. It plans a tile-level route through each
// room (walk, drop, jump, ladder), follows it, breaks block walls with the
// electric beam, and fights bosses with the strongest available weapon.
class RockAutoPlayer {
  constructor(game) {
    this.game = game;

    this.reset();
  }
  selectRoute() {
    const game = this.game;
    const id = game.level?.id;
    const solo = id === 'elec' && (!game.weapons().includes('guts') || !game.weapons().includes('cut'));
    const route = (solo ? 'elec-solo' : id) + (game.invincible ? '-inv' : '');
    this.route = ROCK_DEMOS[route];
    if (route === 'elec-solo' && !game.weapons().includes('cut')) {
      this.route = this.route.map(room => room[0] === ROCK_ELEC_BUSTER[0] ? ROCK_ELEC_BUSTER : room);
    }
    this.beamTicks = ROCK_BEAM_TICKS[route];
    if (game.scroll) this.lastRoomTiles = null;
  }
  reset(fromStart = false) {
    const game = this.game;
    this.lastRoomTiles = game.tiles;
    this.selectRoute();
    this.recording = fromStart ? this.route : null;
    this.section = 0;
    this.nextCommand = 1;
    this.remaining = 0;
    this.previousCommand = 0;
    this.roomKey = '';
    this.jumpHold = 0;
    this.weaponTimer = 0;
    this.ladder = null;
    this.ladderTarget = null;
    this.stepOffTimer = 0;
    this.stepOffDir = 1;
    this.plan = null;
    this.planRoom = '';
    this.replanTimer = 0;
    this.stuckTimer = 0;
    this.bestX = 0;
    this.bestY = 0;
    this.jumpClock = 0;
    this.dir = 1;
    this.runs = [];
    this.runsRoom = -1;
    this.airTarget = null;
  }
  // --- tile helpers -------------------------------------------------------
  tile(tx, ty) { return this.game.tile(tx, ty); }
  solid(tx, ty) {
    const c = this.tile(tx, ty);
    if (c === 'V') return this.game.activeTile(c, tx, ty);
    return c === '#' || c === 'B' || c === 'I';
  }
  blocking(tx, ty) {
    // B blocks are passable once the electric beam can cut them.
    const c = this.tile(tx, ty);
    if (c === 'B') return !this.canBreakBlocks();
    return this.solid(tx, ty) && c !== 'V';
  }
  canBreakBlocks() {
    const g = this.game;
    return g.weapons().includes('elec') && g.weaponEnergy('elec') > 0;
  }
  support(tx, ty) {
    const c = this.tile(tx, ty);
    if (c === 'H') return this.tile(tx, ty - 1) !== 'H'; // ladder tops are one-way platforms
    return c === '#' || c === 'B' || c === 'I' || c === '=' || c === 'V';
  }
  standable(tx, sy) {
    if (sy < 1 || sy > 14) return false;
    if (!this.support(tx, sy)) return false;
    if (this.blocking(tx, sy - 1) || this.blocking(tx, sy - 2)) return false;
    return true;
  }
  floorRow(p) {
    const tx = Math.floor((p.x + p.w / 2) / 16);
    const start = Math.max(0, Math.floor((p.y + p.h - 2) / 16));
    for (let ty = start; ty <= 14; ty++) {
      if (this.support(tx, ty)) return ty;
    }
    return null;
  }
  ladderRuns() {
    const g = this.game;
    if (this.runsRoom === g.roomIndex && this.runsLevel === g.level.id) return this.runs;
    const runs = [];
    for (let x = 0; x < 16; x++) {
      let y = 0;
      while (y < 15) {
        if (g.tile(x, y) === 'H') {
          const top = y;
          while (y < 15 && g.tile(x, y) === 'H') y++;
          runs.push({ x, top, bottom: y - 1 });
        } else y++;
      }
    }
    this.runsRoom = g.roomIndex;
    this.runsLevel = g.level.id;
    this.runs = runs;
    return runs;
  }
  // --- room graph ---------------------------------------------------------
  buildGraph() {
    const g = this.game;
    const nodes = new Map(), edges = new Map();
    const key = (x, y) => x + ',' + y;
    const add = (x, y) => {
      const k = key(x, y);
      if (!nodes.has(k)) { nodes.set(k, { x, y }); edges.set(k, []); }
      return k;
    };
    for (let y = 1; y <= 14; y++) for (let x = 0; x < 16; x++) if (this.standable(x, y)) add(x, y);
    const link = (a, b, act) => {
      if (!edges.has(a)) return;
      const pseudo = b.startsWith('TOP:') || b.startsWith('BOTTOM:') || b.startsWith('EDGE:');
      if (!edges.has(b) && !pseudo) return;
      edges.get(a).push({ to: b, act });
    };
    const clearUp = (x, y0, y1) => {
      for (let y = y0; y >= y1; y--) if (this.blocking(x, y)) return false;
      return true;
    };
    for (const [k, n] of [...nodes]) {
      // Walk and drop off ledges.
      for (const dx of [-1, 1]) {
        const nx = n.x + dx;
        if (nx < 0 || nx > 15) continue;
        if (this.standable(nx, n.y)) { link(k, key(nx, n.y), { type: 'walk', dx }); continue; }
        if (this.blocking(nx, n.y - 1) || this.blocking(nx, n.y - 2)) continue;
        let land = null;
        for (let y = n.y + 1; y <= 14; y++) {
          if (this.support(nx, y)) { land = y; break; }
        }
        if (land !== null) link(k, key(nx, land), { type: 'fall', dx, toY: land });
        else link(k, 'EDGE:' + nx, { type: 'edge', dx });
      }
      // Jumps onto ledges and across gaps.
      for (let dx = -5; dx <= 5; dx++) {
        if (!dx) continue;
        const tx = n.x + dx;
        if (tx < 0 || tx > 15) continue;
        for (let sy = Math.max(1, n.y - 3); sy <= Math.min(14, n.y + 6); sy++) {
          if (!this.standable(tx, sy)) continue;
          // The arc can only trade so much height for horizontal reach.
          const rise = Math.max(0, n.y - sy) * 16;
          const maxDx = rise === 0 ? 6 : rise <= 16 ? 6 : rise <= 32 ? 5 : 4;
          if (Math.abs(dx) > maxDx) continue;
          if (n.y > sy && !clearUp(n.x, n.y - 1, sy - 2)) continue;
          const hi = Math.min(n.y, sy);
          let clear = true;
          for (let cx = Math.min(n.x, tx) + 1; cx <= Math.max(n.x, tx) - 1; cx++) {
            if (this.blocking(cx, hi - 1) || this.blocking(cx, hi - 2)) { clear = false; break; }
          }
          if (clear) link(k, key(tx, sy), { type: 'jump', dx, toY: sy });
        }
      }
    }
    // Ladders join the floor at their foot to the floor at their head.
    for (const run of this.ladderRuns()) {
      const feet = [];
      for (const [x, y] of [[run.x, run.bottom + 1], [run.x - 1, run.bottom], [run.x + 1, run.bottom]]) {
        if (x >= 0 && x < 16 && this.standable(x, y)) feet.push(key(x, y));
      }
      const heads = [];
      for (const [x, y] of [[run.x, run.top - 1], [run.x - 1, run.top], [run.x + 1, run.top]]) {
        if (x >= 0 && x < 16 && this.standable(x, y)) heads.push(key(x, y));
      }
      // Standing near the foot (or up to three rows below it) can grab it.
      const access = [];
      for (const [k, n] of nodes) {
        if (Math.abs(n.x - run.x) > 1) continue;
        if (!clearUp(run.x, n.y - 1, run.bottom + 1)) continue;
        if (n.y >= run.bottom - 3 && n.y <= run.bottom + 3) access.push(k);
      }
      for (const a of access) {
        for (const h of heads) link(a, h, { type: 'ladder', run, up: true, toY: run.top });
        for (const b of feet) link(a, b, { type: 'ladder', run, down: true, toY: run.bottom });
        if (run.top === 0) link(a, 'TOP:' + run.x, { type: 'ladder', run, up: true, toY: 0, exit: 'up' });
        if (run.bottom === 14) link(a, 'BOTTOM:' + run.x, { type: 'ladder', run, down: true, toY: 14, exit: 'down' });
      }
      // Jump-grabs from nearby ledges (clear run-up at body height).
      for (const [k, n] of nodes) {
        const span = Math.abs(n.x - run.x);
        if (span > 5 || span < 2) continue;
        if (n.y < run.bottom - 3 || n.y > run.bottom + 3) continue;
        let clear = true;
        for (let cx = Math.min(n.x, run.x) + 1; cx < Math.max(n.x, run.x); cx++) {
          if (this.blocking(cx, n.y - 1) || this.blocking(cx, n.y - 2) || this.blocking(cx, n.y - 3)) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        if (run.top === 0) link(k, 'TOP:' + run.x, { type: 'ladder', run, up: true, toY: 0, exit: 'up', jumpGrab: true });
      }
    }
    return { nodes, edges };
  }
  currentKey(p) {
    const row = this.floorRow(p);
    if (row === null) return null;
    return Math.floor((p.x + p.w / 2) / 16) + ',' + row;
  }
  goalFor(exit) {
    return node => {
      if (exit === 'up') return node.startsWith('TOP:');
      if (exit === 'down') return node.startsWith('BOTTOM:') || node.startsWith('EDGE:');
      const m = /^(\d+),(\d+)$/.exec(node);
      if (!m) return false;
      const x = +m[1], y = +m[2];
      if (exit === 'left') {
        if (x === 0) return true;
        return x <= 3 && this.edgeOpen(-1, y);
      }
      if (x === 15) return true;
      return x >= 12 && this.edgeOpen(1, y);
    };
  }
  edgeOpen(dir, row) {
    const xs = dir > 0 ? [15, 16] : [0, -1];
    for (const x of xs) for (const y of [row - 1, row - 2]) {
      if (this.blocking(x, y)) return false;
    }
    return true;
  }
  findPath(exit) {
    const g = this.game, p = g.player;
    const graph = this.buildGraph();
    const isGoal = this.goalFor(exit);
    let start = this.currentKey(p);
    if (!start || !graph.nodes.has(start)) {
      // Airborne or mid-ladder: plan from the nearest node.
      let best = null, bestDist = Infinity;
      for (const [k, n] of graph.nodes) {
        const dx = n.x * 16 + 8 - (p.x + p.w / 2);
        const dy = n.y * 16 - (p.y + p.h);
        const d = dx * dx + dy * dy;
        if (d < bestDist) { bestDist = d; best = k; }
      }
      start = best;
    }
    if (!start) return null;
    if (isGoal(start)) {
      const dir = exit === 'left' ? -1 : 1;
      return [{ node: 'EDGE:', act: { type: 'edge', dx: dir } }];
    }
    const prev = new Map([[start, null]]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      if (cur !== start && isGoal(cur)) {
        const path = [];
        let node = cur;
        while (node && prev.get(node)) {
          const step = prev.get(node);
          path.unshift({ node, act: step.act });
          node = step.from;
        }
        return path;
      }
      for (const edge of graph.edges.get(cur) || []) {
        if (prev.has(edge.to)) continue;
        prev.set(edge.to, { from: cur, act: edge.act });
        queue.push(edge.to);
      }
    }
    return null;
  }
  replan() {
    const g = this.game, p = g.player;
    const exit = g.room.exit || 'right';
    this.plan = this.findPath(exit);
    this.planRoom = g.roomIndex + '/' + g.level.id;
    this.replanTimer = 0;
    this.ladder = null;
    this.ladderTarget = null;
  }
  // --- input helpers ------------------------------------------------------
  finish(dt, input) {
    if (input.jumpPressed) this.jumpHold = 0.42;
    else this.jumpHold = Math.max(0, this.jumpHold - dt);
    input.jump = input.jump || (this.jumpHold > 0 && this.game.player.vy < 0);
    return this.aim(input);
  }
  aim(input, placeBeam = false) {
    const g = this.game;
    if (g.weapon === 'magnet') {
      input.fire = placeBeam;
      return input;
    }
    const visible = actor => actor && !actor.gone && actor.hp > 0 && actor.build !== 0 &&
      actor.x < ROCK_WIDTH && actor.x + actor.w > 0 && actor.y < ROCK_HEIGHT && actor.y + actor.h > 0;
    input.fire = !!visible(g.boss) || g.enemies.some(visible);
    if (!input.fire && g.weapon === 'guts') input.fire = !!g.liftableBlock();
    if (!input.fire && g.weapon === 'elec') {
      // Thunder Beam breaks blocks along its horizontal and two vertical rays.
      const p = g.player, dir = Number(!!input.right) - Number(!!input.left) || p.face;
      const muzzle = p.x + (dir > 0 ? p.w : -5);
      const column = Math.floor((muzzle + 3.5) / 16), row = Math.floor((p.y + 12) / 16);
      input.fire = g.tiles.some(line => line[column] === 'B');
      for (let x = Math.floor((muzzle + 9) / 16); !input.fire && x >= 0 && x < 16; x += dir) {
        input.fire = this.tile(x, row) === 'B';
      }
    }
    return input;
  }
  idle(dt) {
    return this.finish(dt, { left: false, right: false, up: false, down: false, jump: false, jumpPressed: false });
  }
  // --- navigation ---------------------------------------------------------
  navigate(dt) {
    const g = this.game, p = g.player;
    const exit = g.room.exit || 'right';
    const feet = p.y + p.h;
    const cx = p.x + p.w / 2;
    const tx = Math.floor(cx / 16);
    const row = this.floorRow(p) ?? Math.max(0, Math.min(14, Math.round(feet / 16)));

    // Entering from a ladder shaft: hold the ladder so we do not fall back.
    if (!p.climb) {
      const col = Math.floor(cx / 16);
      const onLadder = this.tile(col, Math.floor((p.y + 3) / 16)) === 'H' ||
        this.tile(col, Math.floor((feet - 2) / 16)) === 'H' ||
        this.tile(col, Math.floor((feet + 1) / 16)) === 'H';
      if (onLadder && feet > 214 && exit !== 'down') {
        return this.finish(dt, { left: false, right: false, up: true, down: false, jump: false, jumpPressed: false });
      }
      if (onLadder && feet < 34 && exit === 'down') {
        return this.finish(dt, { left: false, right: false, up: false, down: true, jump: false, jumpPressed: false });
      }
    }

    // Progress watchdog.
    const vertical = exit === 'up' || exit === 'down';
    const improved = vertical
      ? (exit === 'up' ? p.y < this.bestY - 6 : p.y > this.bestY + 6)
      : (exit === 'left' ? p.x < this.bestX - 6 : p.x > this.bestX + 6);
    if (improved) {
      this.bestX = p.x;
      this.bestY = p.y;
      this.stuckTimer = 0;
    } else if (!p.climb) {
      this.stuckTimer += dt;
    }
    this.replanTimer += dt;
    const needPlan = !this.plan || this.planRoom !== g.roomIndex + '/' + g.level.id ||
      this.replanTimer > 1.2 || this.stuckTimer > 2.2;
    if (needPlan && !p.climb) {
      this.replan();
      this.replanTimer = 0;
      if (this.stuckTimer > 2.2) this.stuckTimer = 0;
    }

    // Break the first block wall in the way.
    if (this.breakAhead(p)) return this.breakInput(dt, exit);

    // Committed ladder climb.
    if (this.ladder) return this.climbInput(dt);
    // Airborne toward a planned landing: hold the line until we touch down.
    if (this.airTarget) {
      if (p.ground) {
        this.airTarget = null;
        this.plan = null;
      } else {
        const dx = this.airTarget.clearTop !== undefined && feet > this.airTarget.clearTop
          ? 0 : this.airTarget.x - cx;
        return this.finish(dt, {
          left: dx < -2, right: dx > 2, up: false, down: false,
          jump: false, jumpPressed: false
        });
      }
    }
    // Carry a step-off clear of the shaft.
    if (this.stepOffTimer > 0) {
      this.stepOffTimer -= dt;
      return this.finish(dt, {
        left: this.stepOffDir < 0, right: this.stepOffDir > 0,
        up: false, down: false, jump: false, jumpPressed: false
      });
    }
    if (!this.plan) {
      // No route found: probe toward the exit.
      this.dir = exit === 'left' ? -1 : 1;
      const jump = p.ground && this.shouldJump(dt);
      return this.finish(dt, { left: this.dir < 0, right: this.dir > 0, up: exit === 'up', down: exit === 'down', jump, jumpPressed: jump });
    }

    const step = this.plan[0];
    const act = step.act;
    const target = /^(\d+),(\d+)$/.exec(step.node);
    const tX = target ? +target[1] : null;
    const tY = target ? +target[2] : null;
    // Arrived at the waypoint?
    if (target && this.currentKey(p) === step.node) {
      this.plan.shift();
      if (!this.plan.length) { this.replan(); return this.navigate(dt); }
      return this.navigate(dt);
    }

    if (act.type === 'ladder') {
      this.ladder = act;
      this.ladderTarget = act.toY;
      return this.climbInput(dt);
    }

    // Horizontal bearing toward the waypoint.
    const aimX = tX !== null ? tX * 16 + 8 : (act.type === 'edge' ? (act.dx > 0 ? 320 : -64) : cx);
    const dx = aimX - cx;
    let left = dx < -3, right = dx > 3;
    this.dir = dx < 0 ? -1 : 1;
    let jump = false, jumpPressed = false;
    const groundRow = this.floorRow(p);
    if (p.ground && act.type === 'jump' && tY < groundRow && this.solid(tX, tY)) {
      // A tile can be reachable from the side while its underside blocks
      // a diagonal takeoff. Clear its lip with the whole body first.
      const side = -Math.sign(act.dx);
      let edge = tX;
      while (this.solid(edge + side, tY)) edge += side;
      const lip = (side > 0 ? edge + 1 : edge) * 16;
      const clearance = (cx - lip) * side - p.w / 2;
      if (clearance < 0) {
        return this.finish(dt, {left:side < 0, right:side > 0});
      }
      if (clearance < 16) {
        this.airTarget = {x:aimX, clearTop:tY * 16};
        return this.finish(dt, {jump:true, jumpPressed:true});
      }
    }
    if (p.ground && tY !== null) {
      if (tY < groundRow) {
        // Climb onto a higher ledge: jump when close enough to reach it.
        const rise = Math.max(0, groundRow - tY) * 16;
        const t = this.riseTime(rise);
        const near = Math.abs(dx);
        if (t !== null && near <= 103 * t + 12) {
          jump = jumpPressed = true;
          this.airTarget = { x: tX * 16 + 8, y: tY };
        }
      } else if (tY >= groundRow) {
        if (this.shouldJump(dt)) {
          jump = jumpPressed = true;
          this.airTarget = { x: tX * 16 + 8, y: tY };
        }
      }
    } else if (p.ground && act.type === 'edge') {
      if (this.shouldJump(dt)) jump = jumpPressed = true;
    }
    if (act.type === 'jump' && p.ground) {
      const rise = Math.max(0, groundRow - act.toY) * 16;
      const t = this.riseTime(rise);
      const near = Math.abs(dx);
      if (t !== null && (near <= 103 * t + 26 || near <= 34)) {
        jump = jumpPressed = true;
        this.airTarget = { x: tX * 16 + 8, y: tY };
      }
    }
    if (step.node.startsWith('TOP:')) {
      return this.finish(dt, { left, right, up: true, down: false, jump, jumpPressed });
    }
    if (step.node.startsWith('BOTTOM:') || step.node.startsWith('EDGE:')) {
      return this.finish(dt, { left, right, up: false, down: false, jump, jumpPressed });
    }
    return this.finish(dt, { left, right, up: false, down: false, jump, jumpPressed });
  }
  riseTime(rise) {
    const v = 238, g = 465;
    const disc = v * v - 2 * g * Math.max(0, rise + 4);
    if (disc < 0) return null;
    return (v - Math.sqrt(disc)) / g;
  }
  climbInput(dt) {
    const g = this.game, p = g.player;
    const run = this.ladder.run;
    const lx = run.x * 16 + 8;
    const cx = p.x + p.w / 2;
    const feet = p.y + p.h;
    let left = false, right = false, up = false, down = false;
    let jump = false, jumpPressed = false;
    if (p.climb) {
      if (this.ladderTarget === 0) up = true;
      else if (this.ladderTarget === 14) down = true;
      else if (feet > this.ladderTarget * 16 + 4) up = true;
      else if (feet < this.ladderTarget * 16 - 4) down = true;
      else {
        const side = this.exitSide(run, this.ladderTarget);
        this.ladder = null;
        this.ladderTarget = null;
        this.stepOffTimer = 0.2;
        this.stepOffDir = side;
        this.plan = null;
        jump = jumpPressed = true;
        if (side > 0) right = true; else left = true;
      }
    } else {
      const dx = lx - cx;
      // In a one-tile shaft the 13 px player has only 1.5 px to either side.
      if (Math.abs(dx) > 1) {
        if (dx > 0) right = true; else left = true;
      } else {
        down = !!this.ladder.down;
        up = !down;
        // A jump-grab when the foot of the ladder is a few rows overhead.
        if (up && p.ground && p.y > (run.bottom + 1) * 16) jump = jumpPressed = true;
      }
    }
    return this.finish(dt, { left, right, up, down, jump, jumpPressed });
  }
  exitSide(run, row) {
    const desired = this.game.room.exit === 'left' ? -1 : 1;
    const leftOk = this.standable(run.x - 1, row);
    const rightOk = this.standable(run.x + 1, row);
    if (leftOk && !rightOk) return -1;
    if (rightOk && !leftOk) return 1;
    return desired;
  }
  breakAhead(p) {
    if (!this.canBreakBlocks()) return false;
    const dir = this.dir || 1;
    const front = dir > 0 ? p.x + p.w : p.x;
    for (const d of [8, 20, 32, 44]) {
      const tx = Math.floor((front + dir * d) / 16);
      for (let ty = Math.floor((p.y + 4) / 16); ty <= Math.floor((p.y + p.h - 4) / 16); ty++) {
        if (this.tile(tx, ty) === 'B') {
          if (this.game.weapon !== 'elec') this.game.changeWeapon('elec');
          return true;
        }
      }
    }
    return false;
  }
  breakInput(dt, exit) {
    const dir = this.dir || (exit === 'left' ? -1 : 1);
    return this.finish(dt, {
      left: dir < 0, right: dir > 0, up: false, down: false,
      jump: false, jumpPressed: false
    });
  }
  shouldJump(dt) {
    const p = this.game.player;
    const feet = p.y + p.h;
    const dir = this.dir;
    const front = dir > 0 ? p.x + p.w : p.x;
    const probeX = front + dir * 22;
    const tx = Math.floor(probeX / 16);
    if (this.blocking(tx, Math.floor((p.y + 8) / 16))) return true;
    if (this.blocking(tx, Math.floor((feet - 6) / 16))) return true;
    const nx = Math.floor((front + dir * 26) / 16);
    const fy = Math.floor((feet + 2) / 16);
    const c = this.tile(nx, fy);
    if (c === '^' || c === '~' || c === '!') return true;
    if (!this.support(nx, fy) && !this.support(nx, fy + 1)) return true;
    this.jumpClock += dt;
    if (this.jumpClock > 1.1) { this.jumpClock = 0; return true; }
    return false;
  }
  // --- boss combat --------------------------------------------------------
  bestWeapon() {
    const g = this.game, b = g.boss;
    const key = rockBossForm(b);
    const canUse=id=>g.weapons().includes(id) && g.weaponEnergy(id)>=ROCK_WEAPONS[id][3] &&
      (id!=='guts'||g.player.rock||g.liftableBlock());
    const preferred=ROCK_WEAKNESS[key];
    if(preferred&&canUse(preferred))return preferred;
    const row = ROCK_DAMAGE[key] || [];
    let best = 'buster', bestDamage = row[0] || 1;
    for (const id of g.weapons()) {
      if (!canUse(id)) continue;
      const col = ROCK_WEAPON_ORDER.indexOf(id);
      if (col < 0) continue;
      const damage = row[col] || 0;
      if (damage > bestDamage && g.weaponEnergy(id) > 0) {
        best = id;
        bestDamage = damage;
      }
    }
    return best;
  }
  fight(dt) {
    const g = this.game, p = g.player, b = g.boss;
    this.weaponTimer -= dt;
    if (this.weaponTimer <= 0) {
      this.weaponTimer = 0.6;
      const weapon = this.bestWeapon();
      if (weapon !== g.weapon) g.changeWeapon(weapon);
    }
    const bossCenter = b.x + b.w / 2, playerCenter = p.x + p.w / 2;
    const wanted = bossCenter >= playerCenter ? 1 : -1;
    let left = wanted < 0, right = wanted > 0, up = false, down = false;
    const box = b.weakBox || b;
    const aimY = box.y + (box.h || b.h) * 0.5;
    const shotY = p.y + 8;
    let jump = false, jumpPressed = false;
    if (p.ground && aimY < shotY - 14) {
      jump = jumpPressed = true;
      this.jumpHold = 0.45;
    }
    const distance = Math.abs(bossCenter - playerCenter);
    if (distance < 24 && p.ground && b.contact && b.vulnerable) {
      left = wanted > 0;
      right = wanted < 0;
    }
    this.jumpHold = jumpPressed ? 0.45 : Math.max(0, this.jumpHold - dt);
    jump = jump || (this.jumpHold > 0 && p.vy < 0);
    return this.aim({ left, right, up, down, jump, jumpPressed });
  }
  recordedInput() {
    const game = this.game;
    // A manually enabled pilot navigates from the player's current position.
    // On actual room entry it can pick up that room's inputs at frame zero.
    if (game.mode === 'play' && game.tiles !== this.lastRoomTiles) {
      this.lastRoomTiles = game.tiles;
      if (this.route && game.roomTime === 0) {
        const index = this.route.findIndex(section => section[0] === game.roomIndex);
        if (index >= 0) {
          this.recording = this.route;
          this.section = index;
          this.nextCommand = 1;
          this.remaining = this.previousCommand = 0;
        }
      }
    }
    if (!this.recording) return null;
    if (game.mode === 'death' || game.mode === 'over') this.recording = null;
    if (!this.recording || game.mode !== 'play' || game.scroll) return {};
    let part = this.recording[this.section];
    if (part && !this.remaining && this.nextCommand >= part.length) {
      part = this.recording[++this.section];
      this.nextCommand = 1;
      this.previousCommand = 0;
    }
    if (!part || part[0] !== game.roomIndex) {
      this.recording = null;
      return null;
    }
    const fresh = this.remaining === 0;
    if (fresh) {
      this.command = part[this.nextCommand++];
      this.remaining = part[this.nextCommand++];
    }
    const bits = this.command, jump = !!(bits & 4);
    this.remaining--;
    if (bits === 512) return {}; // Wait for the rematch teleporter.
    const weapon = game.boss ? this.bestWeapon() : ['buster','elec','magnet','cut','ice','bomb','fire','guts'][bits >> 6];
    if (weapon !== game.weapon) game.changeWeapon(weapon);
    const jumpPressed = fresh && jump && !(this.previousCommand & 4);
    this.previousCommand = bits;
    const placeBeam = weapon === 'magnet' && this.beamTicks?.[game.roomIndex]?.includes(Math.round(game.roomTime * 120));
    const input = {left:!!(bits & 1), right:!!(bits & 2), jump, jumpPressed,
      up:!!(bits & 8), down:!!(bits & 16)};
    // Some boss approaches wait a few ticks to line up the first shot.
    return bits & 32 ? input : this.aim(input, placeBeam);
  }
  step(dt) {
    const recorded = this.recordedInput();
    if (recorded) return recorded;
    const g = this.game;
    if (g.mode !== 'play' || g.scroll) {
      return { left: false, right: false, up: false, down: false, fire: false, jump: false, jumpPressed: false };
    }
    const p = g.player;
    if (this.roomKey !== g.roomIndex + '/' + g.level.id) {
      this.roomKey = g.roomIndex + '/' + g.level.id;
      this.bestX = p.x;
      this.bestY = p.y;
      this.jumpHold = 0;
      this.ladder = null;
      this.ladderTarget = null;
      this.plan = null;
      this.stepOffTimer = 0;
      this.stuckTimer = 0;
      this.airTarget = null;
      this.runsRoom = -1;
      this.dir = 1;
    }
    if (g.boss) {
      this.ladder = null;
      this.plan = null;
      return this.fight(dt);
    }
    return this.navigate(dt);
  }
}

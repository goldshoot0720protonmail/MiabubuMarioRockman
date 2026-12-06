'use strict';
// Replays the public controller inputs at the same fixed timestep as the browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function load(files, exports) {
  const scripts = files.map(file => fs.readFileSync(path.join(root, file), 'utf8'));
  return new Function('window', scripts.join('\n') + '\nreturn ' + exports)({});
}

const [Adventure, MarioAutoPlayer, courses] = load([
  'level.js', 'assets/courses/layouts.js', 'courses.js', 'mario-hazards.js', 'engine.js',
  'assets/courses/autoplay.js', 'mario-autoplay.js'
], '[Adventure, MarioAutoPlayer, COURSE_IDS]');
const [RockGame, RockAutoPlayer, levels, masters, bossBar] = load([
  'rockman/levels.js', 'rockman/content.js', 'rockman/robots.js', 'rockman/engine.js',
  'rockman/level-data/autoplay.js', 'rockman/autoplay.js'
], '[RockGame, RockAutoPlayer, window.ROCK_LEVELS, ROCK_MASTERS, rockBossHealth]');

function play(game, controller, update, stage, finish) {
  controller.reset(true);
  let frames = 0;
  while (game.mode !== finish && frames++ < 18000) {
    const input = controller.step(1 / 120);
    update.call(game, 1 / 120, input);
    assert(!['over', 'death'].includes(game.mode), stage + ' lost a life');
  }
  assert.equal(game.mode, finish, stage + ' did not reach its goal');
}

function checkSwimming(id, resumeAtSurface = false) {
  let tick = 0, lastStroke = -120, strokes = 0;
  const game = new Adventure(event => {
    if (!game.area?.water) return;
    assert.notEqual(event, 'jump', 'Underwater strokes should use their own cue');
    if (event === 'swim') {
      assert(tick - lastStroke >= 40, id + ' repeated its swim sound too quickly');
      lastStroke = tick;
      strokes++;
    }
  });
  game.invincible = true;
  game.view = 533;
  game.restart(id);
  const controller = new MarioAutoPlayer(game);
  controller.reset(true);
  let resumed = false, surfaceTicks = 0;
  for (; tick < 18000 && game.mode !== 'won'; tick++) {
    if (resumeAtSurface && !resumed && game.area.water && game.player.x >= 1110) {
      game.player.y = 12;
      game.player.vy = 0;
      controller.reset();
      resumed = true;
    }
    if (game.area.water && game.player.y < 26) surfaceTicks++;
    game.update(1 / 120, controller.step(1 / 120));
  }
  assert.equal(game.mode, 'won');
  assert.equal(resumed, resumeAtSurface);
  assert(surfaceTicks <= (resumed ? 48 : 0), id + ' stayed at the surface');
  assert(strokes > 0);
}
checkSwimming('2-2');
checkSwimming('7-2');
checkSwimming('7-2', true);

function checkBossDamage() {
  const game = new RockGame(levels);
  assert(game.start('cut'));
  game.enemies = [];
  for (const [type, weapon, damage, phase = 0] of [
    ['cut', 'buster', 3], ['cut', 'guts', 14], ['elec', 'cut', 10], ['ice', 'elec', 10],
    ['fire', 'ice', 4], ['bomb', 'fire', 4], ['guts', 'blast', 10], ['devil', 'elec', 4],
    ['copy', 'fire', 2], ['bubbles', 'guts', 20], ['machine', 'fire', 4],
    ['machine', 'buster', 1, 1], ['machine', 'ice', 0, 1]
  ]) {
    game.boss = {type, phase, x: 40, y: 60, w: 32, h: 32, hurt: 0, hp: 28, vulnerable: true};
    game.hitTargets({type: weapon, x: 42, y: 61, w: 4, h: 4});
    assert.equal(game.boss.hp, 28 - damage, type + ' vs ' + weapon);
  }
  for (let unit = 1; unit <= 7; unit++) {
    assert.equal(bossBar({type: 'bubbles', hp: 1, unit}), (8 - unit) * 4);
  }
}
checkBossDamage();

function checkEmptyRoomFire() {
  let shots = 0;
  const game = new RockGame(levels, event => { if (event === 'fire') shots++; });
  game.start('cut');
  const pilot = new RockAutoPlayer(game);
  pilot.reset(true);
  assert.equal(game.enemies.length, 0);
  for (let tick = 0; tick < 100; tick++) game.step(1 / 120, pilot.step(1 / 120));
  assert.equal(shots, 0, 'The pilot fired in the empty starting room');
  const enemy = {x: 256, y: 50, w: 16, h: 16, hp: 1};
  game.enemies = [enemy];
  for (const recorded of [false, true]) {
    pilot.reset(recorded);
    enemy.x = 256;
    assert(!pilot.step(1 / 120).fire, 'Fired before the enemy entered the screen');
    enemy.x = 220;
    assert(pilot.step(1 / 120).fire, 'Failed to engage a visible enemy');
    enemy.gone = true;
    assert(!pilot.step(1 / 120).fire, 'Kept firing after the last enemy disappeared');
    enemy.gone = false;
  }
  game.enemies = [];
  game.player.shoot = 0;
  game.fire();
  assert.equal(shots, 1, 'Manual fire must still work in an empty room');
}
checkEmptyRoomFire();

function checkTestEnergy() {
  const game = new RockGame(levels, () => {}, { cleared: masters, magnet: true });
  game.start('cut');
  game.player.hp = 9;
  game.player.invul = 0;
  assert.equal(game.invincible, false);
  for (const weapon of game.weapons().filter(id => id !== 'buster')) {
    game.changeWeapon(weapon);
    game.ammo[weapon] = 0;
    game.player.shoot = 0;
    game.player.rock = weapon === 'guts';
    game.fire();
    assert.equal(game.player.shoot, 0, weapon + ' fired with no energy in normal mode');
    game.setInvincible(true);
    assert.equal(game.weaponEnergy(weapon), Infinity);
    game.fire();
    assert(game.player.shoot > 0, weapon + ' failed to fire in test mode');
    game.harm(28, 0);
    assert.equal(game.player.hp, 9);
    game.setInvincible(false);
    assert.equal(game.weaponEnergy(weapon), 0);
  }
  game.harm(2, 0);
  assert.equal(game.player.hp, 7);
}
checkTestEnergy();

// Resume under the upper ledge in Cut Man's seventh room, also reachable
// when a player switches test mode during an automatic run.
function resumeCutMan(fromScreenshot) {
  const game = new RockGame(levels, () => {}, { cleared: masters });
  game.start('cut');
  const pilot = new RockAutoPlayer(game);
  pilot.reset(true);
  let resumed = false;
  if (fromScreenshot) {
    game.enter(6, 128, 128);
    game.player.ground = true;
  }
  const visited = new Set();
  for (let tick = 0; tick < 18000 && game.mode === 'play'; tick++) {
    if (!resumed && game.roomIndex === 6 && (fromScreenshot || game.roomTime > 1.4)) {
      game.setInvincible(true);
      if (fromScreenshot) pilot.reset();
      else pilot.selectRoute();
      resumed = true;
    }
    if (resumed) visited.add(game.roomIndex);
    game.step(1 / 120, pilot.step(1 / 120));
    assert(game.roomIndex !== 6 || game.roomTime < 15, 'Autoplay stalled below the ladder in Cut Man room 7');
  }
  assert(resumed);
  assert.equal(game.mode, 'clear', 'Cut Man did not clear after resuming autoplay');
  for (let room = 6; room < game.level.rooms.length; room++) assert(visited.has(room));
}
resumeCutMan(true);
resumeCutMan(false);

for (const invincible of [false, true]) {
  const mario = new Adventure();
  const pickups = new Set(), burnedBosses = [];
  mario.takeItem = function(item) {
    pickups.add(item.type);
    return Adventure.prototype.takeItem.call(this, item);
  };
  mario.defeat = function(enemy, points) {
    if (enemy.type === 'bowser' && enemy.hp === 0 && points === 5000) burnedBosses.push(this.courseId);
    return Adventure.prototype.defeat.call(this, enemy, points);
  };
  const marioPilot = new MarioAutoPlayer(mario);
  mario.invincible = invincible;
  mario.view = 533;
  mario.restart('1-1');
  for (const [i, id] of courses.entries()) {
    if (i) assert(mario.nextCourse());
    assert.equal(mario.courseId, id);
    play(mario, marioPilot, mario.update, id, 'won');
  }
  assert.deepEqual(burnedBosses, courses.filter(id => id.endsWith('-4')));
  for (const item of ['mushroom','flower','star','oneUp']) assert(pickups.has(item), 'Missing '+item);
  assert.equal(mario.area.goal.npc, 'peach');
  assert(!mario.nextCourse());

  const rock = new RockGame(levels);
  rock.setInvincible(invincible);
  const rockPilot = new RockAutoPlayer(rock);
  const missions = [...masters, 'wily1', 'wily2', 'wily3', 'wily4'];
  for (const id of missions) {
    if (id === 'wily1' && !rock.progress.magnet) {
      assert(rock.start('elec'));
      rockPilot.reset(true);
      for (let frame = 0; frame < 18000 && !rock.progress.magnet && rock.mode === 'play'; frame++) {
        rock.step(1 / 120, rockPilot.step(1 / 120));
      }
      assert(rock.progress.magnet, 'Did not collect the Magnet Beam before the fortress');
    }
    assert(rock.start(id), id + ' was locked');
    play(rock, rockPilot, rock.step, id, id === 'wily4' ? 'ending' : 'clear');
    if (masters.includes(id)) assert(rock.weapons().includes(id), id + ' weapon missing');
  }
  assert(rock.progress.magnet && rock.progress.complete);
  console.log((invincible ? 'Invincible' : 'Normal') + ' — ' + courses.length + ' Mario courses and ' + missions.length + ' Rockman missions cleared.');
}

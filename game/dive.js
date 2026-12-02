'use strict';

const DIVE = (() => {
  const W = 1200, H = 660, TAU = Math.PI * 2, MAX_CABLE = 465;
  const bounds = { left: 75, right: 1125, top: 102, bottom: 563 };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const distanceToWire = (x, y, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const position = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(x - a.x - position * dx, y - a.y - position * dy);
  };

  function seededRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  class SalvageDive {
    constructor(randomSeed, onSound) {
      this.random = seededRandom(randomSeed);
      this.effectRandom = seededRandom(randomSeed ^ 0x671e9c);
      this.cardRandom = seededRandom(randomSeed ^ 0x86c992d5);
      this.onSound = onSound;
      this.player = { x: 602, y: 350, vx: 0, vy: 0, angle: 0, invulnerable: 0 };
      this.anchor = null;
      this.lives = 3;
      this.maxLives = 3;
      this.score = 0;
      this.wave = 1;
      this.mapIndex = 0;
      this.charge = 35;
      this.chain = 1;
      this.bestChain = 1;
      this.hits = 0;
      this.mods = UPGRADES.mods();
      this.owned = Object.create(null);
      this.cards = [];
      this.clock = 0;
      this.serial = 0;
      this.anchorCooldown = 0;
      this.reelTime = 0;
      this.deniedTimer = 0;
      this.enemies = [];
      this.queue = [];
      this.hazards = [];
      this.shots = [];
      this.pearls = [];
      this.particles = [];
      this.ripples = [];
      this.pulseVisual = null;
      this.labels = [];
      this.trailTimer = 0;
      this.shake = 0;
      this.hitFlash = 0;
      this.banner = null;
      this.lastHit = '';
      this.dissolve = null;
      this.wreck = null;
      this.beginPortal(true);
    }

    get isBossWave() { return this.wave % 10 === 0; }
    get cableLength() { return this.anchor ? distance(this.anchor, this.player) : 0; }
    get cableLimit() { return MAX_CABLE * (1 + this.mods.reach); }
    get map() { return BIOMES.maps[this.mapIndex]; }
    get region() { return this.isBossWave && this.stage !== 'travel' ? this.map.boss : this.map.name; }
    get threat() { return 1 + Math.min(.70, (BIOMES.roundInMap(this.wave) - 1) * .035 + this.mapIndex * .035 + Math.floor((this.wave - 1) / 60) * .075); }
    get longWire() { return this.cableLength >= 305; }

    startWave(number = this.wave + 1) {
      this.wave = number;
      this.mapIndex = BIOMES.forWave(number);
      this.stage = 'combat';
      this.portal = null;
      this.wreck = null;
      this.queue = this.isBossWave ? ['boss'] : BIOMES.roster(this.wave, this.random);
      this.spawnIn = this.isBossWave ? .24 : this.wave === 1 ? .95 : .68;
      this.waveIndex = 0;
      this.waveBreak = 0;
      if (!this.isBossWave && BIOMES.roundInMap(number) === 1) {
        this.announce(this.map.name, this.map.message, number === 1 ? 4.1 : 2.95);
        this.onSound('map', this.mapIndex);
      } else if (!this.isBossWave) {
        if (number === 2) this.announce('Storm eels', 'Move out of the marked lane before the lightning fires.', 2.55);
        this.onSound('wave');
      }
    }

    beginPortal(initial = false) {
      this.stage = 'travel';
      this.anchor = null;
      this.pulseVisual = null;
      this.shots = [];
      this.hazards = [];
      this.pearls = [];
      this.labels = [];
      this.banner = null;
      this.wreck = null;
      this.dissolve = null;
      this.portal = { elapsed: 0, initial, entering: initial, next: this.wave + (initial ? 0 : 1),
        from: { x: this.player.x, y: this.player.y }, exit: { x: 962, y: 324 }, entry: { x: 219, y: 341 }, progress: 0 };
      this.onSound('portal', initial ? 0 : 1);
    }

    travel(dt) {
      const travel = this.portal;
      travel.elapsed += dt;
      const departure = travel.initial ? 0 : 1.02;
      const p = this.player;
      if (travel.elapsed >= departure && !travel.entering) {
        travel.entering = true;
        this.mapIndex = BIOMES.forWave(travel.next);
        this.onSound('portal', 0);
      }
      const ease = t => t * t * (3 - 2 * t);
      travel.progress = clamp((travel.elapsed - (travel.entering ? departure : 0)) / (travel.entering ? 1.15 : 1.02), 0, 1);
      const at = ease(travel.progress);
      const { from, entry, exit } = travel;
      if (travel.entering) {
        p.x = entry.x + (550 - entry.x) * at;
        p.y = entry.y + Math.sin(at * Math.PI) * 36;
        p.angle = -.12 + .22 * Math.cos(at * Math.PI);
      } else {
        p.x = from.x + (exit.x - from.x) * at;
        p.y = from.y + (exit.y - from.y) * at - 74 * Math.sin(at * Math.PI);
        p.angle = Math.atan2(exit.y - from.y, exit.x - from.x);
      }
      if (travel.entering && travel.progress >= 1) {
        p.vx = p.vy = 0;
        p.invulnerable = .85;
        this.startWave(travel.next);
      }
    }

    growChain(amount = 1) {
      this.chain += amount;
      this.bestChain = Math.max(this.chain, this.bestChain);
    }

    repair(amount) { this.lives = Math.min(this.maxLives, this.lives + amount); }

    completeWave() {
      this.stage = 'clear';
      this.hazards = [];
      this.shots = [];
      this.waveBreak = this.clock + (this.isBossWave ? .60 : .98);
      const reward = Math.round(275 * this.wave * (1 + this.mods.clearBonus));
      this.score += reward;
      const repair = (this.wave <= 5 || this.wave % 3 === 0 || this.isBossWave) && this.lives < this.maxLives;
      if (repair) this.repair(1);
      this.announce(this.isBossWave ? 'Gate unlocked' : 'Wave clear', `${repair ? '+1 HULL   ·   ' : ''}+${reward} CLEAR BONUS`, .95);
      if (!this.isBossWave) this.onSound('clear');
    }

    advance() {
      if (this.wave % 3 === 0) {
        this.cards = UPGRADES.draw(this);
        this.stage = 'draft';
        this.onSound('draft');
      } else this.nextWave();
    }

    chooseUpgrade(index) {
      const card = this.cards[index];
      if (this.stage !== 'draft' || !card) return false;
      this.owned[card.id] = (this.owned[card.id] || 0) + 1;
      card.apply(this);
      this.cards = [];
      this.onSound('upgrade');
      this.nextWave();
      return true;
    }

    nextWave() {
      if (this.isBossWave) this.beginPortal();
      else this.startWave();
    }

    announce(title, detail, life) { this.banner = { title, detail, until: this.clock + life }; }

    toggleAnchor() {
      if (this.anchorCooldown > 0 || this.lives === 0 || !['combat', 'clear'].includes(this.stage)) return;
      this.anchorCooldown = .16;
      if (this.anchor) {
        this.ripple(this.anchor.x, this.anchor.y, '#79f9e4', 49, .36);
        this.anchor = null;
        this.reelTime = this.mods.reel ? .5 : 0;
        this.onSound('reel');
      } else {
        this.anchor = { x: this.player.x, y: this.player.y };
        this.ripple(this.anchor.x, this.anchor.y, '#66f9dd', 75, .54);
        this.burst(this.anchor.x, this.anchor.y, '#85fff1', 15, 100);
        this.onSound('anchor');
      }
    }

    discharge() {
      if (this.lives === 0 || this.stage !== 'combat') return;
      if (this.charge < 99.99) {
        if (this.deniedTimer <= 0) {
          this.float(this.player.x, this.player.y - 20, 'DISCHARGE CHARGING', '#ffd3ab');
          this.onSound('denied');
          this.deniedTimer = .7;
        }
        return;
      }
      this.charge = this.mods.reserve;
      const a = this.anchor || this.player;
      const b = this.player;
      const spread = distance(a, b);
      const reach = 124 * (1 + this.mods.pulseReach);
      this.pulseVisual = { x: b.x, y: b.y, endX: a.x, endY: a.y, spread, reach, at: this.clock };
      this.burst(b.x, b.y, '#ffe7a4', 14, 185);
      for (const enemy of this.enemies.slice()) {
        if (enemy.hp > 0 && enemy.telegraph <= 0 && distanceToWire(enemy.x, enemy.y, a, b) < reach + enemy.radius) {
          this.strike(enemy, (enemy.kind === 'boss' ? 3 : 2) + this.mods.pulsePower, true);
        }
      }
      this.shots = this.shots.filter(shot => distanceToWire(shot.x, shot.y, a, b) >= reach + 9);
      this.shake = Math.max(this.shake, 7);
      this.onSound('pulse');
    }

    spawnEnemy(kind, position) {
      if (kind === 'boss') { COMBAT.spawnBoss(this); return; }
      const i = this.waveIndex++;
      const earlyAngles = [Math.PI, 0, -2.45, .8, -.78, 2.4];
      const angle = this.wave === 1 && i < earlyAngles.length ? earlyAngles[i] : i * 2.39996 + this.wave * .69 + this.random() * .5;
      const { x, y } = position || { x: 600 + Math.cos(angle) * 480, y: 330 + Math.sin(angle) * 203 };
      const unit = BIOMES.fauna[kind];
      const enemy = { id: ++this.serial, kind, label: unit.label, x, y, hp: unit.hp, maxHp: unit.hp, radius: unit.radius,
        vx: 0, vy: 0, facing: angle + Math.PI, stun: 0, telegraph: .65, age: 0, phase: i * .79, pose: null, poseUntil: 0,
        attackIn: (this.wave === 1 ? 1.9 : 1.05) + this.random() * .85, heading: 0, lunge: null };
      this.enemies.push(enemy);
      this.ripple(x, y, unit.color, unit.radius + 22, .8);
      return enemy;
    }

    steer(dt, input) {
      const p = this.player;
      let { x, y } = input;
      if (!x && !y && input.target) {
        x = input.target.x - p.x;
        y = input.target.y - p.y;
        const magnitude = Math.hypot(x, y);
        if (magnitude < 6) x = y = 0;
        else {
          const response = Math.min(1, magnitude / 38) / magnitude;
          x *= response;
          y *= response;
        }
      }
      const scale = 295 * (1 + this.mods.speed + (this.reelTime > 0 ? this.mods.reel : 0)) / Math.max(1, Math.hypot(x, y));
      const drag = 1 - Math.exp(-dt * 21 * (1 + this.mods.handling));
      p.vx += (x * scale - p.vx) * drag;
      p.vy += (y * scale - p.vy) * drag;
      p.x = clamp(p.x + p.vx * dt, bounds.left, bounds.right);
      p.y = clamp(p.y + p.vy * dt, bounds.top, bounds.bottom);
      if (this.anchor && this.cableLength > this.cableLimit) {
        const dx = p.x - this.anchor.x, dy = p.y - this.anchor.y;
        const stretch = this.cableLimit / this.cableLength;
        p.x = this.anchor.x + dx * stretch;
        p.y = this.anchor.y + dy * stretch;
      }
      if (Math.hypot(p.vx, p.vy) > 14) {
        const angle = Math.atan2(p.vy, p.vx);
        p.angle += Math.atan2(Math.sin(angle - p.angle), Math.cos(angle - p.angle)) * Math.min(dt * 15, 1);
        this.trailTimer -= dt;
        if (this.trailTimer <= 0) {
          this.trailTimer = .035;
          this.burst(p.x - Math.cos(p.angle) * 23, p.y - Math.sin(p.angle) * 23, '#5efce0', 2, 36, .55);
        }
      }
    }

    strike(enemy, damage, pulse = false) {
      if (enemy.hp <= 0 || this.stage !== 'combat') return;
      const boss = enemy.kind === 'boss';
      if (boss && !COMBAT.damageBoss(this, enemy, damage)) return;
      if (!boss) enemy.hp -= damage;
      enemy.stun = boss ? .38 : .32;
      const color = pulse ? '#ffe6a0' : '#82ffee';
      this.burst(enemy.x, enemy.y, color, enemy.hp <= 0 ? 27 : 12, enemy.hp <= 0 ? 216 : 155);
      this.ripple(enemy.x, enemy.y, color, enemy.radius + (enemy.hp <= 0 ? 56 : 32), .46);
      if (enemy.hp > 0) {
        this.shake = Math.max(this.shake, 2.8);
        if (!pulse) {
          this.addCharge(boss ? 12 : 7);
          this.onSound('strike');
        }
        return;
      }
      this.shake = Math.max(this.shake, boss ? 10 : 4);
      const longWire = this.longWire && !pulse;
      const base = boss ? 2800 + this.mapIndex * 460 : BIOMES.fauna[enemy.kind].points;
      const multiplier = this.chain;
      const points = Math.round(base * multiplier * (longWire ? 1.5 + this.mods.longBonus : 1));
      this.growChain();
      this.score += points;
      if (!boss) this.pearls.push({ x: enemy.x, y: enemy.y, age: 0, life: 7.5 });
      if (!pulse) this.addCharge(boss ? 40 : longWire ? 21 : 16);
      if (enemy.kind === 'shoal') COMBAT.shoalDefeated(this, enemy);
      if (boss) {
        this.stage = 'defeat';
        this.wreck = { ...enemy, start: this.clock, duration: 2.66 };
        this.hazards = [];
        this.shots = [];
        this.anchor = null;
        this.announce('Guardian defeated', `+${points.toLocaleString('en-US')}   ·   PORTAL OPEN`, 1.85);
        this.ripple(enemy.x, enemy.y, this.map.color, 243, 1.4);
        this.onSound('bossDefeat', this.mapIndex);
        return;
      }
      const caption = multiplier > 1 ? `${multiplier}× CHAIN   +${points}` : longWire ? `LONG WIRE   +${points}` : `+${points}`;
      this.float(enemy.x, enemy.y - enemy.radius, caption, longWire || pulse ? '#ffe2a3' : '#adfff1', 1.35);
      this.onSound('kill', Math.min(this.chain, 8));
    }

    addCharge(amount) {
      const charged = this.charge < 100;
      this.charge = Math.min(100, this.charge + amount * (1 + this.mods.chargeRate));
      if (charged && this.charge >= 100) {
        this.ripple(this.player.x, this.player.y, '#ffe0a2', 36, .42);
        this.onSound('ready');
      }
    }

    takeHit(label, x, y) {
      const p = this.player;
      if (p.invulnerable > 0 || !this.lives || this.stage !== 'combat') return;
      p.invulnerable = 2 + this.mods.invulnerability;
      const angle = Math.atan2(p.y - y, p.x - x);
      p.vx = Math.cos(angle) * 390;
      p.vy = Math.sin(angle) * 390;
      this.lives--;
      this.hits++;
      if (this.hits === 3) {
        const lost = this.score - Math.floor(this.score * .85);
        this.score -= lost;
        this.hits = 0;
        this.chain = 1;
        this.announce('Multiplier reset to 1×', `−${lost.toLocaleString('en-US')} SCORE   ·   THIRD HIT`, 2.05);
        if (this.lives) {
          this.float(p.x, p.y-44, '−15% SCORE', '#ffc784', 1.55);
          this.onSound('penalty');
        }
      }
      this.lastHit = label;
      this.shake = 10;
      this.hitFlash = .45;
      for (const enemy of this.enemies) {
        const gap = distance(p, enemy);
        if (gap > 106 || enemy.kind === 'boss') continue;
        const bearing = Math.atan2(enemy.y - p.y, enemy.x - p.x);
        enemy.vx += Math.cos(bearing) * 140;
        enemy.vy += Math.sin(bearing) * 140;
      }
      this.ripple(p.x, p.y, '#ff9e78', 101, .6);
      this.burst(p.x, p.y, '#ff9e78', 31, 240);
      this.onSound(this.lives ? 'hit' : 'end');
      if (this.lives) this.float(p.x, p.y - 26, 'HULL BREACH', '#ffc6ac');
    }

    moveEnemy(enemy, dt) {
      const p = this.player;
      enemy.age += dt;
      enemy.stun = Math.max(0, enemy.stun - dt);
      if (enemy.telegraph > 0) {
        if (enemy.kind === 'boss' && enemy.telegraph > .72 && enemy.telegraph - dt <= .72) this.onSound('bossReveal', this.mapIndex);
        enemy.telegraph -= dt;
        return;
      }
      if (enemy.poseUntil <= this.clock) enemy.pose = null;
      const boss = enemy.kind === 'boss';
      const motion = boss ? COMBAT.moveBoss(this, enemy, dt) : COMBAT.moveFauna(this, enemy, dt);
      const { angle } = motion;
      const speed = motion.speed * (enemy.stun > 0 ? .65 : 1);
      const response = Math.min(1, dt * motion.response);
      enemy.vx += (Math.cos(angle) * speed - enemy.vx) * response;
      enemy.vy += (Math.sin(angle) * speed - enemy.vy) * response;
      enemy.x = clamp(enemy.x + enemy.vx * dt, bounds.left + 8, bounds.right - 8);
      enemy.y = clamp(enemy.y + enemy.vy * dt, bounds.top + 8, bounds.bottom - 8);
      const facing = enemy.pose ? enemy.heading : Math.atan2(enemy.vy, enemy.vx);
      enemy.facing += Math.atan2(Math.sin(facing - enemy.facing), Math.cos(facing - enemy.facing)) * dt * 9;
      if (enemy.stun === 0 && this.cableLength >= 36 && distanceToWire(enemy.x, enemy.y, this.anchor, p) <= enemy.radius + 9 * (1 + this.mods.wireWidth)) {
        this.strike(enemy, 1 + this.mods.wirePower);
      }
      if (enemy.hp > 0 && distance(p, enemy) < enemy.radius + 12) this.takeHit(enemy.label, enemy.x, enemy.y);
    }

    updateShots(dt) {
      for (const shot of this.shots) {
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.life -= dt;
        if (shot.life <= 0) continue;
        if (this.cableLength >= 36 && distanceToWire(shot.x, shot.y, this.anchor, this.player) < 9) {
          this.burst(shot.x, shot.y, '#acf9eb', 7, 105);
          this.addCharge(7);
          shot.life = 0;
        } else if (distance(shot, this.player) < 16) {
          this.takeHit(shot.label, shot.x, shot.y);
          shot.life = 0;
        }
      }
      this.shots = this.shots.filter(shot => shot.life > 0 && shot.x > 15 && shot.x < W - 15 && shot.y > 35 && shot.y < H - 43);
    }

    updatePearls(dt) {
      const p = this.player;
      for (const pearl of this.pearls) {
        pearl.age += dt;
        pearl.life -= dt;
        const gap = distance(pearl, p);
        const magnet = 1 + this.mods.magnet;
        if (gap < 83 * magnet) {
          const pull = (1 - gap / (112 * magnet)) * dt * 7;
          pearl.x += (p.x - pearl.x) * pull;
          pearl.y += (p.y - pearl.y) * pull;
        }
        if (gap < 22) {
          pearl.life = 0;
          this.score += Math.round(65 * (1 + this.mods.pearlScore));
          this.addCharge(8 + this.mods.pearlCharge);
          this.onSound('pearl');
          this.ripple(pearl.x, pearl.y, '#e9ffc1', 26, .28);
        }
      }
      this.pearls = this.pearls.filter(pearl => pearl.life > 0);
    }

    update(dt, input) {
      if (this.stage === 'draft' || !this.lives) return;
      this.clock += dt;
      this.updateEffects(dt);
      if (this.stage === 'travel') { this.travel(dt); return; }
      if (this.stage === 'defeat') {
        if (this.clock >= this.wreck.start + this.wreck.duration) this.completeWave();
        return;
      }
      this.anchorCooldown -= dt;
      this.reelTime -= dt;
      this.deniedTimer -= dt;
      this.player.invulnerable = Math.max(0, this.player.invulnerable - dt);
      this.steer(dt, input);
      this.updatePearls(dt);
      if (this.stage === 'clear') {
        if (this.clock >= this.waveBreak) this.advance();
        return;
      }
      this.spawnIn -= dt;
      if (this.queue.length && this.spawnIn <= 0) {
        this.spawnEnemy(this.queue.shift());
        this.spawnIn = Math.max(.62, 1.13 / this.threat);
      }
      for (const enemy of this.enemies) {
        if (!this.lives || this.stage !== 'combat') break;
        if (enemy.hp <= 0) continue;
        this.moveEnemy(enemy, dt);
      }
      if (this.lives && this.stage === 'combat') { COMBAT.updateHazards(this); this.updateShots(dt); }
      this.enemies = this.enemies.filter(enemy => enemy.hp > 0);
      if (this.lives && this.stage === 'combat' && !this.queue.length && !this.enemies.length) this.completeWave();
    }

    burst(x, y, color, count, speed, duration = .82) {
      for (let i = 0; i < count; i++) {
        const angle = this.effectRandom() * TAU;
        const force = speed * (.2 + this.effectRandom() * .8);
        const life = duration * (.38 + .62 * this.effectRandom());
        this.particles.push({ x, y, color, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, life, total: life, size: 1 + this.effectRandom() * 3 });
      }
    }

    ripple(x, y, color, radius, life) { this.ripples.push({ x, y, color, radius, life, total: life }); }
    float(x, y, text, color, life = .85) { this.labels.push({ x, y, text, color, life, total: life }); }

    updateEffects(dt) {
      for (const particle of this.particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.life -= dt;
        particle.vx *= Math.exp(-dt * 2.7);
        particle.vy *= Math.exp(-dt * 2.7);
      }
      this.particles = this.particles.filter(particle => particle.life > 0);
      for (const ripple of this.ripples) ripple.life -= dt;
      this.ripples = this.ripples.filter(ripple => ripple.life > 0);
      for (const label of this.labels) {
        label.y -= dt * 25;
        label.life -= dt;
      }
      this.labels = this.labels.filter(label => label.life > 0);
      this.shake = Math.max(0, this.shake - dt * 24);
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }
  }

  return { W, H, TAU, MAX_CABLE, bounds, clamp, distance, distanceToWire, seededRandom, SalvageDive };
})();

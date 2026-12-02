'use strict';

const RENDER = (() => {
  const { W, H, TAU, clamp } = DIVE;
  const { ellipse, radial, poly, TrenchBackdrop } = REEF;

  function arc(g, x, y, radius, color, width = 1, start = 0, end = TAU) {
    g.beginPath();
    g.arc(x, y, radius, start, end);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  }

  function glow(g, x, y, radius, color, strength = '75') {
    g.fillStyle = radial(g, x, y, radius, [[0, `${color}${strength}`], [.38, `${color}25`], [1, `${color}00`]]);
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawSkiff(g, x, y, angle, time, thrust, invulnerable = 0) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    if (invulnerable > 0) {
      arc(g, 0, 0, 27 + Math.sin(time * 15) * 3, '#ffd49aca', 1.5);
      g.globalAlpha = .66 + .34 * Math.abs(Math.sin(time * 15));
    }
    const lamp = g.createLinearGradient(17, 0, 122, 0);
    lamp.addColorStop(0, '#bcf9c35a');
    lamp.addColorStop(.4, '#a9ffe421');
    lamp.addColorStop(1, '#a4fff000');
    poly(g, [[15, -6], [121, -26], [131, 0], [121, 26], [15, 6]], lamp);
    glow(g, -22, 0, 30 + thrust * .055, '#47ffdc');
    glow(g, 3, 0, 30, '#78e9dd', '99');
    ellipse(g, -3, 7, 26, 12, '#031825a8');
    for (const side of [-1, 1]) {
      poly(g, [[-20, 2 * side], [-8, 3 * side], [3, 8 * side], [-13, 17 * side], [-23, 14 * side]], '#0a4d57', '#78c6b9');
      poly(g, [[-16, 8 * side], [-4, 8 * side], [-13, 14 * side], [-18, 13 * side]], '#4dc3b7');
      ellipse(g, -19, side * 11, 4, 2.3, '#befef4');
      g.beginPath();
      g.moveTo(-22, side * 11);
      g.quadraticCurveTo(-28 - thrust * .04, side * (11 + Math.sin(time * 27) * 3), -29 - thrust * .088, side * 13);
      g.lineWidth = 1.75;
      g.strokeStyle = '#67ffe8af';
      g.stroke();
    }
    const metal = g.createLinearGradient(0, -12, 0, 14);
    metal.addColorStop(0, '#c0f9e9');
    metal.addColorStop(.48, '#76aca9');
    metal.addColorStop(.51, '#285861');
    metal.addColorStop(1, '#23404e');
    g.beginPath();
    g.moveTo(-20, -5);
    g.quadraticCurveTo(-5, -14, 9, -10);
    g.quadraticCurveTo(20, -8, 25, 0);
    g.quadraticCurveTo(20, 8, 9, 10);
    g.quadraticCurveTo(-5, 14, -20, 5);
    g.closePath();
    g.fillStyle = metal;
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = '#baf9e5';
    g.stroke();
    ellipse(g, 6, 0, 11, 7.6, '#062c39');
    ellipse(g, 7, -.9, 8, 5.75, '#449692');
    ellipse(g, 7, -2.7, 6, 2.2, '#a7fada');
    ellipse(g, 22, 0, 3.1, 2.6, '#ffffd4');
    ellipse(g, -16, 0, 3, 2.6, '#ceffee');
    g.restore();
  }

  function drawAdversary(g, world, enemy, time) {
    const { kind, x, y, radius } = enemy;
    const boss = kind === 'boss';
    const color = boss ? world.map.color : BIOMES.fauna[kind].color;
    const spawn = enemy.intro || .65;
    const emerge = clamp(1 - enemy.telegraph / spawn, 0, 1);
    if (enemy.telegraph > 0) {
      if (boss) SPECTACLE.arrival(g, world, enemy, time);
      glow(g, x, y, radius * 2.48, color, '3e');
      arc(g, x, y, radius + 19 - emerge * 10, `${color}a0`, 1.4, time * -3, time * -3 + TAU * emerge);
      arc(g, x, y, radius + 20, `${color}65`);
    }
    if (enemy.link && enemy.telegraph > 0) {
      const source = enemy.link;
      g.save();g.globalAlpha=.7*(1-emerge);g.setLineDash([1.5,6]);g.lineWidth=2;g.strokeStyle='#ffd08d';
      g.beginPath();g.moveTo(source.x,source.y);g.quadraticCurveTo((source.x+x)/2,y+43,x,y);g.stroke();g.restore();
    }
    g.save();
    g.translate(x, y);
    if (enemy.telegraph > 0) g.globalAlpha = boss ? Math.max(0, (emerge-.4)*1.67) : .23 + emerge*.77;
    ellipse(g, 2, 9, radius * 1.09, radius * .57, '#08122083');
    glow(g, 0, -2, radius * 2.02, color, '69');
    if (boss) {
      const shield = world.enemies.some(unit => unit.kind === 'shoal' && unit.hp > 0);
      g.rotate(world.mapIndex === 3 ? enemy.facing : Math.sin(time * 2.8) * .095 - Math.cos(enemy.facing) * .21);
      const surge = 1.12 + enemy.phaseFlash*.10;
      g.scale(surge,surge);
      FAUNA_ART.boss(g,world.mapIndex,time,enemy.phase,Boolean(enemy.pose || enemy.lunge));
      if(shield) {
        arc(g,0,0,65,'#ffdb9ac0',2.7,time*2.5,time*2.5+4.45);
        arc(g,0,0,69,'#ffac796d',1.15,-time*1.3,-time*1.3+4.56);
      }
    } else {
      const profile = BIOMES.fauna[kind];
      if (profile.draw === 'bell') g.rotate(Math.sin(enemy.age*2)*.19 - Math.cos(enemy.facing)*.34);
      else g.rotate(enemy.facing);
      FAUNA_ART.creature(g,kind,time+enemy.phase,Boolean(enemy.pose || enemy.lunge));
    }
    g.restore();
    if (enemy.stun > .24) arc(g, x, y, radius * 1.15, '#deffec99', 2.2);
    if (enemy.pose && enemy.telegraph <= 0) arc(g,x,y,radius+9,'#ffe4abaf',1.92,time*6,time*6+4.44);
    if (enemy.maxHp > 1 && !boss && enemy.telegraph <= 0) {
      g.fillStyle = '#041823';
      g.fillRect(x - 13, y - radius - 12, 26, 4);
      g.fillStyle = color;
      g.fillRect(x - 13, y - radius - 12, 26 * enemy.hp / enemy.maxHp, 3);
    }
  }

  function drawWire(g, world, time) {
    const a = world.anchor, b = world.player;
    if (!a) return;
    const length = world.cableLength, tension = length / world.cableLimit;
    const live = length >= 36;
    const hue = world.longWire ? '#ffcc65' : '#54f6d9';
    const core = world.longWire ? '#fff8cf' : '#d3fff4';
    g.save();
    if (live) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const steps = Math.ceil(length / 12);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(a.x, a.y);
      for (let i = 1; i < steps; i++) {
        const f = i / steps;
        const ripple = Math.sin(f * 38 + time * 19) * (1.2 + tension * 1.5) * Math.sin(f * Math.PI);
        g.lineTo(a.x + dx * f - dy / length * ripple, a.y + dy * f + dx / length * ripple);
      }
      g.lineTo(b.x, b.y);
      for (const [width, stroke] of [[19, `${hue}25`], [12, '#051820'], [7, hue], [2.6, core]]) {
        g.strokeStyle = stroke;
        g.lineWidth = width;
        g.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const position = (time * .8 + i / 4) % 1;
        if (position > .07 && position < .93) ellipse(g, a.x + dx * position, a.y + dy * position, 4.2, 4.2, core);
      }
    }
    glow(g, a.x, a.y, 41, hue);
    arc(g, a.x, a.y, 16, '#051820', 7);
    arc(g, a.x, a.y, 16, hue, 2.4);
    arc(g, a.x, a.y, 22, `${hue}a6`, 1.5, time * 1.5, time * 1.5 + 2.4);
    arc(g, a.x, a.y, 22, `${hue}a6`, 1.5, time * 1.5 + Math.PI, time * 1.5 + Math.PI + 2.4);
    poly(g, [[a.x - 8, a.y], [a.x, a.y - 8], [a.x + 8, a.y], [a.x, a.y + 8]], '#0c2631', core);
    ellipse(g, a.x, a.y, 3, 3, core);
    g.restore();
  }

  function drawDischarge(g, world, reducedMotion) {
    const pulse = world.pulseVisual;
    if (!pulse) return;
    const age = world.clock - pulse.at;
    const duration = .42;
    if (age >= duration) return;

    const { x, y, endX, endY, spread, reach } = pulse;
    const progress = age / duration;
    const fade = (1 - progress) ** .65;
    g.save();
    if (spread < 36) {
      const radius = 12 + reach * (1 - (1 - progress) ** 2);
      g.globalAlpha = fade * .8;
      arc(g, x, y, radius, '#442918', 10);
      arc(g, x, y, radius, '#ffd26f', 5);
      arc(g, x, y, radius, '#fff7d4', 1.8);
      g.restore();
      return;
    }

    const dx = endX - x, dy = endY - y;
    const head = Math.min(1, age / .26);
    const tail = Math.max(0, head - .48);
    const headX = x + dx * head, headY = y + dy * head;
    g.globalAlpha = fade * .55;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(endX, endY);
    g.lineWidth = 16;
    g.strokeStyle = '#805529';
    g.stroke();
    g.globalAlpha = fade;
    g.beginPath();
    g.moveTo(x + dx * tail, y + dy * tail);
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const f = tail + (head - tail) * t;
      const bend = reducedMotion ? 0 : Math.sin(i * 2.7 + age * 35) * Math.sin(t * Math.PI) * 9;
      g.lineTo(x + dx * f - dy / spread * bend, y + dy * f + dx / spread * bend);
    }
    g.lineTo(headX, headY);
    for (const [width, stroke] of [[26, '#ffae4e35'], [14, '#301c26'], [8, '#ffb955'], [3.3, '#fff9db']]) {
      g.lineWidth = width;
      g.strokeStyle = stroke;
      g.stroke();
    }
    glow(g, headX, headY, 38, '#ffbe63');
    arc(g, headX, headY, 13 + age * 22, '#ffda91', 2);
    ellipse(g, headX, headY, 6, 6, '#fff9de');
    g.restore();
  }

  function drawEffects(g, world) {
    for (const ring of world.ripples) {
      const time = 1 - ring.life / ring.total;
      g.globalAlpha = (1 - time) * .75;
      arc(g, ring.x, ring.y, 3 + ring.radius * (1 - (1 - time) ** 2), ring.color, 1.3 + (1 - time) * 3.6);
    }
    for (const spark of world.particles) {
      const remaining = spark.life / spark.total;
      g.globalAlpha = Math.min(1, remaining * 2.15);
      g.beginPath();
      g.moveTo(spark.x, spark.y);
      g.lineTo(spark.x - spark.vx * .03, spark.y - spark.vy * .03);
      g.lineWidth = spark.size * (.38 + remaining * .64);
      g.strokeStyle = spark.color;
      g.stroke();
      if (spark.size > 3) ellipse(g, spark.x, spark.y, spark.size * .48, spark.size * .48, '#fffce3');
    }
    const labels = [];
    const safeTop = world.enemies.some(enemy => enemy.kind === 'boss') ? 132 : 102;
    for (const label of world.labels.slice().reverse()) {
      g.globalAlpha = Math.min(1, label.life / label.total * 2.8);
      g.font = `800 ${label.text.includes('CHAIN') ? 22 : 17}px Bahnschrift, Arial, sans-serif`;
      g.textAlign = 'center';
      const half = g.measureText(label.text).width * .5 + 7;
      const x = clamp(label.x, half + 22, W - half - 22);
      let y = Math.max(safeTop, label.y);
      while (labels.some(inUse => Math.abs(x - inUse.x) < half + inUse.half && Math.abs(y - inUse.y) < 25)) y += 26;
      if (y > H - 74) continue;
      labels.push({ x, y, half });
      g.lineWidth = 4.5;
      g.strokeStyle = '#071a23';
      g.strokeText(label.text, x, y);
      g.fillStyle = label.color;
      g.fillText(label.text, x, y);
    }
    g.globalAlpha = 1;
  }

  function drawBossMeter(g, world, boss) {
    const barX = 457, barY = 107, barWidth = 286;
    g.fillStyle = '#04121af1';
    g.fillRect(barX - 9, barY - 26, barWidth + 18, 39);
    g.font = 'bold 13px Consolas, monospace';
    g.textAlign = 'center';
    g.fillStyle = world.map.color;
    const phase = `PHASE ${boss.phase + 1}/3`;
    const move = world.enemies.some(unit => unit.kind === 'shoal') ? 'SHOAL SHIELD' : boss.moveName?.toUpperCase();
    g.fillText(move ? `${phase}   ·   ${move}` : phase, 600, barY - 8);
    g.fillStyle = '#653947';
    g.fillRect(barX, barY, barWidth, 5);
    g.fillStyle = world.map.color;
    g.fillRect(barX, barY, barWidth * boss.hp / boss.maxHp, 5);
    g.fillStyle = '#071921';
    g.fillRect(barX + barWidth/3, barY, 2, 5);
    g.fillRect(barX + barWidth*2/3, barY, 2, 5);
  }

  function drawTitleArt(g, time) {
    const y = 304 + Math.sin(time * 1.25) * 10;
    const x = 897 + Math.sin(time * .7) * 10;
    g.save();
    glow(g, x - 5, y, 284, '#d85f66', 'bb');
    glow(g, x - 120, y + 86, 174, '#65efda', '85');
    for (let i = 0; i < 46; i++) {
      const key = i * 19.911;
      const drift = 92 + (i * 37 % 138);
      const angle = key + time * (i % 2 ? .072 : -.043);
      const dx = Math.cos(angle) * drift, dy = Math.sin(angle) * drift;
      const flicker = .4 + .36 * Math.cos(key + time * 1.2);
      g.globalAlpha = flicker;
      ellipse(g, x + dx, y + dy, i % 4 ? 1.15 : 2.6, i % 4 ? 1.15 : 2.6, '#ffd69d');
    }
    g.globalAlpha = 1;
    g.translate(x, y);
    g.rotate(-.12);
    const radius = 211;
    for (let i = 0; i < 3; i++) {
      arc(g, 0, 23, radius - i * 13, i % 2 ? '#7dede03c' : '#97f4d677', 1.05, -2.69 + i * 1.13, .7 + i * 1.23);
    }
    for (let i = 0; i < 37; i++) {
      const at = i * TAU / 52 - 2.83;
      const length = i % 5 === 0 ? 11 : 4;
      g.beginPath();
      g.moveTo(Math.cos(at) * radius, 23 + Math.sin(at) * radius);
      g.lineTo(Math.cos(at) * (radius + length), 23 + Math.sin(at) * (radius + length));
      g.lineWidth = i % 5 === 0 ? 1.5 : .7;
      g.strokeStyle = '#a7f4df69';
      g.stroke();
    }
    g.scale(2.8, 2.8);
    FAUNA_ART.boss(g, 0, time, 0, false);
    g.restore();
    g.save();
    g.translate(1008, 479);
    g.rotate(-.49);
    g.scale(1.43, 1.43);
    glow(g, 0, 0, 43, '#ff916b');
    FAUNA_ART.creature(g, 'ray', time * .66, false);
    g.restore();
    g.save();
    g.translate(1081, 163);
    g.rotate(.66);
    g.scale(.78, .78);
    FAUNA_ART.creature(g, 'eel', time * .57, false);
    g.restore();
    g.save();
    g.translate(699, 525);
    g.scale(1.62, 1.62);
    drawSkiff(g, 0, 0, -.29 + Math.sin(time * 1.23) * .04, time, 180);
    g.restore();
    const scan = Math.sin(time * 3.1) * .22 + .77;
    g.globalAlpha = scan;
    arc(g, 665, 544, 9, '#9dffea', 1.45);
    g.globalAlpha = 1;
  }

  class DiveRenderer {
    constructor(canvas, reducedMotion) {
      this.g = canvas.getContext('2d', { alpha: false });
      this.backdrop = new TrenchBackdrop();
      this.reducedMotion = reducedMotion;
    }

    draw(world, mode, time) {
      const g = this.g;
      const title = mode === 'title';
      this.backdrop.draw(g, time, world?.map || BIOMES.maps[0], title);
      if (title) {
        drawTitleArt(g, time);
        return;
      }
      const shake = this.reducedMotion ? 0 : world.shake;
      g.save();
      g.translate(Math.sin(time * 97) * shake, Math.sin(time * 113) * shake * .64);
      SPECTACLE.dangerMarks(g,world,time);
      SPECTACLE.portal(g,world,time,this.reducedMotion);
      SPECTACLE.wreck(g,world,time);
      SPECTACLE.dissolvedShoal(g,world,time);
      for (const pearl of world.pearls) {
        const hover = 2.4 * Math.sin(time * 5.3 + pearl.x);
        g.globalAlpha = Math.min(1, pearl.life * 1.3);
        glow(g, pearl.x, pearl.y + hover, 16, '#edffab');
        poly(g, [[pearl.x - 5, pearl.y + hover], [pearl.x, pearl.y - 6 + hover], [pearl.x + 5, pearl.y + hover], [pearl.x, pearl.y + 6 + hover]], '#f8ffb7', '#ffffd4');
        g.globalAlpha = 1;
      }
      drawWire(g, world, time);
      drawDischarge(g, world, this.reducedMotion);
      for (const enemy of world.enemies) if (enemy.hp > 0) drawAdversary(g, world, enemy, time);
      for (const shot of world.shots) {
        glow(g, shot.x, shot.y, 18, shot.color);
        ellipse(g, shot.x, shot.y, 9, 3.3, shot.color, shot.direction);
        ellipse(g, shot.x, shot.y, 3.4, 2.8, '#fffae5', shot.direction);
      }
      const p = world.player;
      if (world.lives) {
        const travel = world.portal;
        g.save();
        if (travel) g.globalAlpha = travel.entering ? clamp(travel.progress*4,0,1) : clamp((1-travel.progress)*4,0,1);
        drawSkiff(g, p.x, p.y, p.angle, time, travel ? 210 : Math.hypot(p.vx, p.vy), p.invulnerable);
        g.restore();
      }
      drawEffects(g, world);
      g.restore();
      const boss = world.enemies.find(enemy => enemy.kind === 'boss' && enemy.hp > 0);
      if (boss) drawBossMeter(g, world, boss);
      if (world.hitFlash && !this.reducedMotion) {
        const flash = radial(g, W * .5, H * .5, W * .61, [[0, '#ff8c6300'], [.57, '#ff8c6300'], [1, '#ff7f63ba']]);
        g.globalAlpha = world.hitFlash * 1.65;
        g.fillStyle = flash;
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
      }
    }
  }

  return { DiveRenderer };
})();

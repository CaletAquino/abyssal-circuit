'use strict';

const COMBAT = (() => {
  const { clamp, distanceToWire, distance, bounds, TAU } = DIVE;
  const point = (x, y) => ({ x, y });
  const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const fieldPoint = (x, y) => point(clamp(x, 95, 1105), clamp(y, 120, 546));
  const along = (start, angle, length) => point(start.x + Math.cos(angle) * length, start.y + Math.sin(angle) * length);
  const angularGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const center = point(600, 332);

  function danger(world, source, shape, params, warning, duration, delay = 0, action = null) {
    const boss = source.kind === 'boss';
    const color = boss ? world.map.color : BIOMES.fauna[source.kind].color;
    world.hazards.push({ shape, color, ...params, warning, duration, until: world.clock + warning + delay,
      armed: false, spent: false, source: source.id, label: source.moveName || source.label, action, boss });
  }

  const lane = (w,s,a,b,width,t=.65,d=.22,wait=0,action=null) => danger(w,s,'lane',{ a,b,width },t,d,wait,action);
  const disk = (w,s,a,radius,t=.68,d=.31,wait=0,action=null) => danger(w,s,'disk',{ a,radius },t,d,wait,action);
  const ring = (w,s,a,radius,width,t=.72,d=.26,wait=0) => danger(w,s,'ring',{ a,radius,width },t,d,wait);
  const cone = (w,s,a,angle,spread,radius,t=.68,d=.28,wait=0) => danger(w,s,'cone',{ a,angle,spread,radius },t,d,wait);
  const volley = (w,s,angle, offsets, speed, origin = s) => {
    for (const offset of offsets) {
      const heading = angle + offset;
      const start = along(origin, heading, origin === s ? s.radius + 7 : 0);
      w.shots.push({ ...start, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
        direction: heading, life: 5, color: s.kind === 'boss' ? w.map.color : BIOMES.fauna[s.kind].color, label: s.moveName || s.label });
    }
    w.onSound('spines');
  };

  function inside(hazard, target, padding = 0) {
    const { a, b, shape, width, radius, angle, spread } = hazard;
    if (shape === 'lane') return distanceToWire(target.x, target.y, a, b) <= width / 2 + padding;
    const r = distance(a, target);
    if (shape === 'disk') return r <= radius + padding;
    if (shape === 'ring') return Math.abs(r - radius) <= width / 2 + padding;
    return r < radius + padding && angularGap(bearing(a, target), angle) <= spread / 2 + Math.atan2(padding, r);
  }

  function updateHazards(world) {
    world.hazards = world.hazards.filter(hazard => world.clock < hazard.until + hazard.duration);
    for (const hazard of world.hazards) {
      if (world.clock < hazard.until) continue;
      if (!hazard.armed) {
        hazard.armed = true;
        const action = hazard.action;
        const source = action && world.enemies.find(unit => unit.id === hazard.source && unit.hp > 0);
        if (source && action.type === 'lunge') source.lunge = { angle: action.angle, speed: action.speed, time: action.range / action.speed };
        if (source && action.type === 'burrow') {
          source.x = action.target.x;
          source.y = action.target.y;
          world.ripple(source.x,source.y,'#ffcbc3',75,.6);
        }
        if (source && action.type === 'volley') volley(world,source,action.angle,action.offsets,action.speed,action.start);
        if (hazard.boss) {
          world.shake = Math.max(world.shake, 4);
          if (hazard.shape !== 'lane') world.burst(hazard.a.x, hazard.a.y, hazard.color, 11, 120, .43);
        }
        world.onSound(hazard.boss ? 'impact' : 'zap');
      }
      if (!hazard.spent && hazard.damaging !== false && inside(hazard, world.player, 6)) {
        hazard.spent = true;
        world.takeHit(hazard.label, hazard.a.x, hazard.a.y);
      }
    }
  }

  function dash(world, unit, angle, speed, warning, range, width) {
    const start = point(unit.x, unit.y);
    const end = along(start, angle, range);
    lane(world, unit, start, end, width, warning, .23, 0, { type:'lunge',angle,speed,range });
    world.hazards.at(-1).damaging = false;
    unit.pose = 'aim';
    unit.poseUntil = world.clock + warning;
    unit.heading = angle;
  }

  function attackFauna(world, unit, type) {
    const start = point(unit.x, unit.y), p = world.player;
    const target = fieldPoint(p.x + p.vx * .28, p.y + p.vy * .28);
    const angle = bearing(start, target);
    const laneTo = (angleOffset, width, time, range = 560) => lane(world, unit, start, along(start, angle + angleOffset, range), width, time);
    unit.pose = 'aim';
    unit.poseUntil = world.clock + .6;
    unit.heading = angle;
    switch (type) {
      case 'dash': dash(world, unit, angle, 420 + world.threat * 24, .59, 234, 35); break;
      case 'slice': dash(world, unit, angle + (unit.phase % 2 > 1 ? -.16 : .16), 530, .54, 302, 32); break;
      case 'beam': laneTo(0, 29, .70, 490); break;
      case 'splitBeam': laneTo(-.24, 25, .66); laneTo(.24, 25, .66); break;
      case 'cross': laneTo(0, 25, .66); laneTo(Math.PI / 2, 25, .66, 290); laneTo(-Math.PI / 2, 25, .66, 290); break;
      case 'mine': disk(world, unit, target, 49, 1.02, .24); break;
      case 'eruption': disk(world, unit, target, 62, .68, .3); break;
      case 'burrow': disk(world, unit, target, 64, .75, .2, 0, { type:'burrow',target }); break;
      case 'slam': disk(world, unit, fieldPoint(...Object.values(along(start, angle, 63))), 70, .61, .3); break;
      case 'ring': ring(world,unit,start,92,30,.76,.25); break;
      case 'gravity': ring(world,unit,target,75,28,.72,.23); disk(world,unit,target,37,.72,.27,.34); break;
      case 'fan':
      case 'torpedo': {
        const torpedo = type === 'torpedo';
        lane(world,unit,start,along(start,angle,390),torpedo ? 18 : 26,.55,.11,0,
          { type:'volley',angle,offsets:torpedo ? [0] : [-.27,0,.27],speed:torpedo ? 286 : 173,start });
        world.hazards.at(-1).damaging = false;
        break;
      }
    }
  }

  function moveFauna(world, unit, dt) {
    const p = world.player;
    const rules = BIOMES.fauna[unit.kind];
    const gap = distance(unit,p), angle = bearing(unit,p);
    const attackLimit = world.wave <= 3 ? 1 : world.wave <= 16 ? 2 : world.wave <= 60 ? 3 : 4;
    const attackRange = ['dash','slice','slam'].includes(rules.behavior) ? 335 : 540;
    if (!unit.lunge && !unit.pose && unit.attackIn <= 0 && gap < attackRange) {
      const active = new Set(world.hazards.filter(hazard=>!hazard.boss).map(hazard=>hazard.source));
      for (const enemy of world.enemies) if (enemy.lunge && enemy.kind !== 'boss') active.add(enemy.id);
      if (active.size < attackLimit) {
        attackFauna(world,unit,rules.behavior);
        unit.attackIn = rules.period / world.threat + world.random() * .68;
      }
    }
    unit.attackIn -= dt;
    if (unit.lunge) {
      unit.lunge.time -= dt;
      const { angle: heading, speed } = unit.lunge;
      const motion = { angle: heading, speed, response: 26 };
      if (unit.lunge.time <= 0) unit.lunge = null;
      return motion;
    }
    if (unit.pose) return { angle: unit.heading, speed: rules.behavior === 'burrow' ? 27 : 9, response: 12 };
    const orbit = ['beam', 'splitBeam', 'torpedo', 'gravity', 'cross', 'mine', 'eruption', 'fan', 'ring'].includes(rules.behavior);
    const comfort = rules.behavior === 'gravity' ? 212 : rules.behavior === 'torpedo' ? 221 : 150;
    const swing = Math.sin(unit.age * (rules.draw === 'eel' ? 6.4 : 3.2) + unit.phase) * .26;
    let steering = angle + swing;
    if (orbit && gap < comfort) steering += (unit.phase % 2 > 1 ? 1 : -1) * (gap < comfort / 2 ? 2.3 : .93);
    return { angle: steering, speed: rules.speed * world.threat, response: rules.draw === 'crab' ? 9 : 6 };
  }

  const attacks = [
    [
      (w,b,p,a) => { b.moveName = 'Shoal torpedo'; dash(w,b,a,440,.90,345,72); },
      (w,b,p,a) => { b.moveName = 'Split current'; const start = point(b.x,b.y); cone(w,b,start,a-.44,.52,358,.67); cone(w,b,start,a+.44,.52,358,.67); },
      (w,b,p) => { b.moveName = 'Crown tide'; ring(w,b,p,98,40,.64,.25); ring(w,b,p,172,45,.65,.25,.31); disk(w,b,p,48,.67,.24,.59); },
    ], [
      (w,b,p,a) => { b.moveName = 'Wreck broadside'; const start = point(b.x,b.y); for (const o of [-.34,0,.34]) lane(w,b,start,along(start,a+o,650),31,.73,.3); },
      (w,b,p,a) => { b.moveName = 'Depth charges'; for (let i = -2; i <= 2; i++) disk(w,b,along(p,a+Math.PI/2,i*77),50,.77,.30,(i+2)*.12); },
      (w,b,p) => { b.moveName = 'Anchor guillotine'; for (const offset of [-132,0,132]) lane(w,b,point(75,p.y+offset),point(1125,p.y+offset),47,.71,.24,Math.abs(offset)*.002); lane(w,b,point(p.x,103),point(p.x,563),45,.75,.30,.53); },
    ], [
      (w,b,p,a) => { b.moveName = 'Prism refraction'; const origin = point(b.x,b.y); const knot = along(origin,a,178); lane(w,b,origin,knot,44,.74); for (const o of [-.49,0,.49]) lane(w,b,knot,along(knot,a+o,440),25,.77,.27,.11); },
      (w,b,p) => { b.moveName = 'Falling chandeliers'; for (let i=0;i<5;i++) { const spot = fieldPoint(p.x-192+i*96,p.y+(i%2?75:-48)); disk(w,b,spot,58,.64,.25,i*.13); } },
      (w,b,p,a) => { b.moveName = 'Faceted eclipse'; const origin = point(b.x,b.y); cone(w,b,origin,a,1.24,420,.73); cone(w,b,origin,a+Math.PI,.75,402,.75,.26,.31); ring(w,b,p,118,30,.73,.27,.58); },
    ], [
      (w,b,p) => { b.moveName = 'Fault eruption'; for (let i=0;i<5;i++) disk(w,b,fieldPoint(p.x+(i-2)*67,p.y+(i%2?58:-29)),51,.67,.34,i*.12); },
      (w,b,p,a) => { b.moveName = 'Coil breach'; dash(w,b,a,560,.72,420,65); ring(w,b,fieldPoint(p.x,p.y),95,32,.68,.24,.26); },
      (w,b,p) => { b.moveName = 'Molten colonnade'; for (const [i,o] of [0,-185,185,-86,86].entries()) lane(w,b,point(p.x+o-45,101),point(p.x+o+45,568),45,.67,.26,i*.126); },
    ], [
      (w,b,p) => { b.moveName = 'Spore bloom'; for (const [i,r] of [85,156,232].entries()) ring(w,b,p,r,38,.72,.32,i*.22); },
      (w,b,p,a) => { b.moveName = 'Jaw trap'; const left = along(p,a+Math.PI/2,225), right = along(p,a-Math.PI/2,225); cone(w,b,left,bearing(left,p),.70,278,.70); cone(w,b,right,bearing(right,p),.70,278,.70); },
      (w,b,p,a) => { b.moveName = 'Marrow ossuary'; for (let i=0;i<6;i++) { const spot=fieldPoint(...Object.values(along(p,a+i*TAU/6,114))); disk(w,b,spot,47,.70,.30,i*.10); } disk(w,b,p,69,.72,.31,.66); },
    ], [
      (w,b,p) => { b.moveName = 'Parallax split'; for (let i=0;i<4;i++) { const a=i*Math.PI/2+.62; lane(w,b,along(p,a,850),along(p,a,-850),25,.72,.24,(i%2)*.24); } },
      (w,b,p) => { b.moveName = 'Gravity well'; for (const [i,r] of [235,158,84].entries()) ring(w,b,p,r,44,.68,.26,i*.23); disk(w,b,p,51,.71,.28,.82); },
      (w,b,p,a) => { b.moveName = 'Sixfold horizon'; const origin=point(b.x,b.y); for (let i=0;i<3;i++) { cone(w,b,origin,a+i*TAU/3,.60,455,.69); cone(w,b,origin,a+i*TAU/3+TAU/6,.55,455,.66,.25,.49); } },
    ],
  ];

  function spawnBoss(world) {
    const mapIndex = world.mapIndex;
    const maxHp = 16 + mapIndex * 3 + Math.min(18, 3 * Math.floor((world.wave - 1) / 60));
    const boss = { id: ++world.serial, x: center.x, y: center.y - 36, kind: 'boss', label: world.map.boss,
      hp: maxHp, maxHp, radius: 53 + mapIndex, age: 0, facing: 0, phase: 0, phaseFlash: 0, stun: 0,
      vx: 0, vy: 0, telegraph: 2.05, intro: 2.05, attackIn: .86, pose: null, poseUntil: 0, lunge: null, lastSplit: -1, firstImpact: Infinity };
    world.enemies.push(boss);
    world.onSound('bossArrival', mapIndex);
    world.announce(world.map.boss, 'Three phases · Read the warning shapes', 2.65);
  }

  function moveBoss(world, boss, dt) {
    boss.phaseFlash = Math.max(0,boss.phaseFlash-dt);
    boss.attackIn -= dt;
    const p = world.player, gap = distance(boss,p), angle = bearing(boss,p);
    if (boss.lunge) {
      boss.lunge.time -= dt;
      const motion = { angle: boss.lunge.angle, speed: boss.lunge.speed, response: 25 };
      if (boss.lunge.time <= 0) boss.lunge = null;
      return motion;
    }
    if (boss.attackIn <= 0 && world.hazards.length < 8) {
      const target = fieldPoint(p.x + p.vx * .28,p.y + p.vy * .28);
      boss.heading = angle;
      boss.pose = 'aim';
      boss.poseUntil = world.clock + .77;
      attacks[world.mapIndex][boss.phase](world,boss,target,angle);
      if (boss.firstImpact === Infinity) boss.firstImpact = Math.min(...world.hazards.filter(hazard => hazard.source === boss.id).map(hazard => hazard.until + Math.min(.12,hazard.duration*.5)));
      boss.attackIn = Math.max(1.39, (3.1 - boss.phase * .30) / (.95 + world.threat * .14));
      world.onSound('warning');
    }
    if (boss.pose) return { angle: boss.heading, speed: 17, response: 10 };
    const offset = [0,.68,1.1,.09,.86,1.28][world.mapIndex];
    const approach = gap < 125 ? 1.35 : gap < 225 ? offset + .35 : offset * .35;
    return { angle: angle + (boss.phase === 1 ? -approach : approach), speed: (78 + 11 * boss.phase + world.mapIndex * 3) * Math.min(1.23,world.threat), response: 4.5 };
  }

  function damageBoss(world, boss, damage) {
    if (boss.telegraph > 0 || world.enemies.some(unit => unit.kind === 'shoal' && unit.hp > 0)) return false;
    const floor = boss.phase === 0 ? Math.ceil(boss.maxHp * 2 / 3) : boss.phase === 1 ? Math.ceil(boss.maxHp / 3) : 0;
    const limit = floor + (world.clock < boss.firstImpact ? 1 : 0);
    if (boss.hp <= limit) return false;
    boss.hp = Math.max(limit, boss.hp - damage);
    if (world.mapIndex === 0 && boss.lastSplit < boss.phase) {
      boss.lastSplit = boss.phase;
      const side = boss.phase % 2 ? -1 : 1;
      const position = fieldPoint(boss.x + side*(116+boss.phase*17), boss.y+31);
      const shoal = world.spawnEnemy('shoal',position);
      shoal.link = { x: boss.x, y: boss.y };
      world.ripple(shoal.x,shoal.y,'#ffc585',85,.75);
      world.onSound('split');
      // A large hit cannot finish the queen before the third shoal separates.
      if (boss.hp === 0) boss.hp = 1;
    }
    if (floor && boss.hp === floor && !world.enemies.some(unit => unit.kind === 'shoal' && unit.hp > 0)) nextPhase(world,boss);
    return true;
  }

  function nextPhase(world,boss) {
    boss.phase++;
    boss.phaseFlash = .97;
    boss.attackIn = .79;
    boss.firstImpact = Infinity;
    boss.moveName = null;
    world.hazards = world.hazards.filter(hazard => hazard.source !== boss.id);
    world.ripple(boss.x,boss.y,world.map.color,192,.81);
    world.burst(boss.x,boss.y,world.map.color,42,232,1.2);
    world.onSound('bossPhase',boss.phase);
  }

  function shoalDefeated(world,shoal) {
    world.dissolve = { x: shoal.x, y: shoal.y, time: world.clock, color: '#ffd28c', duration: 1.06, count: 39 };
    const boss = world.enemies.find(unit => unit.kind === 'boss' && unit.hp > 0);
    if (!boss || boss.phase === 2) return;
    const floor = Math.ceil(boss.maxHp * (boss.phase === 0 ? 2 : 1) / 3);
    if (boss.hp === floor) nextPhase(world,boss);
  }

  return { spawnBoss, moveBoss, moveFauna, damageBoss, shoalDefeated, updateHazards, inside };
})();

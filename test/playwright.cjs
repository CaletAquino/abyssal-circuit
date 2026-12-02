'use strict';

const assert = require('node:assert/strict');
const { mkdirSync, readdirSync, readFileSync, statSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const root = resolve(__dirname, '..');
const screenshots = join(root, 'screenshots');
const artifacts = join(__dirname, 'artifacts');
const profile = join(artifacts, `chrome-${process.argv[2] || 'smoke'}`);
const temp = join(artifacts, 'temp');
mkdirSync(temp, { recursive: true });
process.env.TEMP = process.env.TMP = temp;
const playwright = require(process.env.ARCADE_PLAYWRIGHT || 'playwright');
const frame = { width: 1280, height: 770 };
const gameURL = pathToFileURL(join(root, 'game', 'index.html')).href;
const chrome = process.env.ARCADE_CHROME || undefined;
const GAME_SCREEN = '#screen';

async function withGame(viewport, job) {
  const context = await playwright.chromium.launchPersistentContext(profile, {
    headless: true,
    executablePath: chrome,
    viewport,
    deviceScaleFactor: 1,
    args: ['--mute-audio', '--disable-background-networking', '--disable-gpu', '--disable-background-timer-throttling'],
  });
  try {
    const page = context.pages()[0];
    await page.goto('about:blank');
    const external = [], errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await context.route('**/*', route => {
      if (/^https?:/.test(route.request().url())) {
        external.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    await page.clock.install({ time: new Date('2026-12-01T20:05:00Z') });
    await page.clock.pauseAt(new Date('2026-12-01T20:05:05Z'));
    await page.goto(gameURL);
    await page.clock.runFor(64);
    await job(page);
    assert.deepEqual(errors, [], 'browser errors');
    assert.deepEqual(external, [], 'network requests');
  } finally {
    await context.close();
  }
}

async function capture(page, folder, filename, quality = 90) {
  const path = join(folder, filename);
  let bytes;
  for (let q = quality; q >= 65; q -= 6) {
    await page.screenshot({ path, type: 'jpeg', quality: q, timeout: 10000 });
    bytes = statSync(path).size;
    if (bytes <= 262144) break;
  }
  assert(bytes > 20000 && bytes <= 262144, `${filename}: ${bytes} bytes`);
  return bytes;
}

const state = page => page.evaluate(() => {
  const world = circuit.world;
  return world ? {
    mode: circuit.mode, clock: world.clock, x: world.player.x, y: world.player.y,
    lives: world.lives, score: world.score, charge: world.charge, lastHit: world.lastHit,
    wave: world.wave, cable: world.cableLength, anchor: world.anchor, chain: world.chain, stage: world.stage, map: world.mapIndex,
    cards: world.cards.map(card => card.id), hazards: world.hazards.length,
    banner: world.banner?.until > world.clock, labels: world.labels.map(label => label.text),
    enemies: world.enemies.map(enemy => ({ kind: enemy.kind, x: enemy.x, y: enemy.y, hp: enemy.hp, radius: enemy.radius })),
    shots: world.shots.length,
  } : { mode: circuit.mode };
});

async function setMouse(page, x, y, button) {
  const rect = await page.locator('canvas').boundingBox();
  await page.mouse.move(rect.x + x * rect.width / 1200, rect.y + y * rect.height / 660);
  if (button) await page.mouse.down({ button }).then(() => page.mouse.up({ button }));
}

async function assertFits(page) {
  const dimensions = await page.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth,
    pageHeight: document.documentElement.scrollHeight, viewportHeight: innerHeight,
  }));
  assert(dimensions.pageWidth <= dimensions.viewportWidth, `horizontal overflow: ${dimensions.pageWidth} > ${dimensions.viewportWidth}`);
  assert(dimensions.pageHeight <= dimensions.viewportHeight, `vertical overflow: ${dimensions.pageHeight} > ${dimensions.viewportHeight}`);
}

async function functionalChecks() {
  await withGame(frame, async page => {
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.clock.runFor(480);
    await assertFits(page);
    assert(await page.getByRole('heading', { name: /abyssal circuit/i }).isVisible());
    await capture(page, artifacts, 'title-review.jpg');
    await page.keyboard.press('Enter');
    await page.clock.runFor(480);
    assert.equal((await state(page)).stage, 'travel');
    assert(await page.locator('#portal-caption').isVisible());
    await capture(page, artifacts, 'portal-review.jpg');
    await page.clock.runFor(800);
    assert.equal((await state(page)).mode, 'play');
    assert.equal(await page.locator('#lives').getAttribute('aria-label'), '3 lives');
    assert.equal(await page.locator('#score').textContent(), '000000');
    assert.equal(await page.locator('#wave').textContent(), '01');
    assert(await page.evaluate(() => circuit.audio.context instanceof AudioContext));
    const initial = await state(page);
    await page.keyboard.press('Space');
    await page.keyboard.down('d');
    await page.clock.runFor(600);
    await page.keyboard.up('d');
    const moving = await state(page);
    assert(moving.x > initial.x + 120 && moving.cable >= 120);
    assert.equal(await page.locator('#anchor-label').textContent(), 'WIRE LIVE');
    await page.keyboard.press('Shift');
    assert((await state(page)).labels.includes('DISCHARGE CHARGING'));

    await page.keyboard.press('Escape');
    const paused = await state(page);
    assert(await page.getByRole('heading', { name: 'Dive paused' }).isVisible());
    await page.clock.runFor(400);
    assert.equal((await state(page)).clock, paused.clock);
    await page.keyboard.press('Escape');
    await setMouse(page, 850, 460, 'left');
    await page.clock.runFor(450);
    const usingMouse = await state(page);
    assert(usingMouse.y > initial.y + 50);
    assert.equal(usingMouse.anchor, null);
    await setMouse(page, 850, 460, 'left');
    await page.clock.runFor(250);
    assert((await state(page)).anchor);
    await page.getByRole('button', { name: 'Sound on' }).click({ force: true });
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false');
    await page.keyboard.press('m');
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true');
    await page.clock.runFor(3950);
    await capture(page, artifacts, 'play-review.jpg');
    await page.evaluate(() => { const w=circuit.world; w.anchor=null; w.player.vx=w.player.vy=0; });
    await page.mouse.move(10,10);
    for (let i = 0; i < 16 && (await state(page)).mode !== 'end'; i++) {
      if ((await state(page)).mode === 'draft') await page.keyboard.press('1');
      await page.clock.runFor(1500);
    }
    assert.equal((await state(page)).mode, 'end');
    assert.equal(await page.locator('#lives').getAttribute('aria-label'), '0 lives');
    await assertFits(page);
    assert(await page.getByRole('heading', { name: 'Game over' }).isVisible());
    assert.match(await page.locator('#end-cause').textContent(), /^Final breach:/);
    assert.equal(await page.locator('#final-score').textContent(), await page.locator('#score').textContent());
    await capture(page, artifacts, 'end-review.jpg');
    await page.keyboard.press('Enter');
    await page.clock.runFor(65);
    assert.equal((await state(page)).lives, 3);
    assert.equal((await state(page)).cable, 0);
  });
}

async function layoutChecks() {
  for (const viewport of [{ width: 900, height: 620 }, { width: 390, height: 740 }]) {
    await withGame(viewport, async page => {
      await page.clock.runFor(300);
      await assertFits(page);
      const heading = await page.locator('h1').boundingBox();
      const screen = await page.locator(GAME_SCREEN).boundingBox();
      assert(heading.x >= screen.x && heading.x + heading.width <= screen.x + screen.width);
      await page.screenshot({ path: join(artifacts, `v2-layout-${viewport.width}.jpg`), type: 'jpeg', quality: 88 });
      await launchFixture(page,3);
      await page.evaluate(() => circuit.world.completeWave());
      await page.clock.runFor(1070);
      await assertFits(page);
      const cards=await page.locator('.upgrade').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
      assert(cards.length===3 && cards.every(card=>card.left>=screen.x && card.right<=screen.x+screen.width));
      await page.screenshot({ path: join(artifacts, `v2-layout-cards-${viewport.width}.jpg`), type: 'jpeg', quality: 88 });
    });
  }
}

async function launchFixture(page, wave) {
  if ((await state(page)).mode === 'title') await page.locator('#start').click({ force: true });
  await page.evaluate(number => {
    const w=circuit.world;
    w.player.x=581; w.player.y=430; w.player.vx=w.player.vy=0;
    w.player.invulnerable=0; w.anchor=null; w.charge=65;
    w.enemies=[]; w.shots=[]; w.hazards=[]; w.pearls=[]; w.labels=[]; w.dissolve=null; w.banner=null;
    w.startWave(number);
  },wave);
}

async function progressionChecks() {
  await withGame(frame, async page => {
    await launchFixture(page,3);
    const catalog = await page.evaluate(() => {
      const choices = new Set(), catalog = UPGRADES.catalog;
      for(let seed=1;seed<=29;seed++) {
        const w=new DIVE.SalvageDive(seed,()=>{});
        const options=UPGRADES.draw(w).map(option=>option.id);
        if(new Set(options).size!==3) throw new Error('duplicate draft cards');
        choices.add(options.join('/'));
      }
      const late=new DIVE.SalvageDive(8512,()=>{});
      late.maxLives=late.lives=6;late.charge=100;
      for(const card of catalog) if(Number.isFinite(card.max)) late.owned[card.id]=card.max;
      return { count:catalog.length, randomSets:choices.size, late:UPGRADES.draw(late).map(card=>card.id).sort() };
    });
    assert.equal(catalog.count,20);
    assert(catalog.randomSets>18);
    assert.deepEqual(catalog.late,['chain','clearBonus','pearlScore']);
    const reset = await page.evaluate(() => {
      const w=circuit.world;
      w.score=10000; w.chain=13;
      const markers=[];
      for(let i=0;i<6;i++) {
        w.player.invulnerable=0;
        w.takeHit('Hull test',100,100);
        markers.push([w.hits,w.chain,w.score,w.lives]);
        w.repair(1);
        if(i===2) w.growChain(4);
      }
      w.player.invulnerable=0;
      w.lives=2; w.hits=0;
      w.completeWave();
      return markers;
    });
    assert.deepEqual(reset,[[1,13,10000,2],[2,13,10000,2],[0,1,8500,2],[1,5,8500,2],[2,5,8500,2],[0,1,7225,2]]);
    await page.clock.runFor(1020);
    assert.equal((await state(page)).mode,'draft');
    assert.equal((await state(page)).lives,3);
    assert.equal(await page.locator('.upgrade').count(),3);
    const before=await state(page);
    await page.clock.runFor(750);
    const after=await state(page);
    assert.equal(after.clock,before.clock);
    assert.deepEqual(after.cards,before.cards);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.upgrade')].indexOf(document.activeElement)),1);
    await page.keyboard.press('2');
    assert.equal((await state(page)).wave,4);
    assert.equal(await page.evaluate(id => circuit.world.owned[id],before.cards[1]),1);

    const layoutNames = await page.evaluate(() => BIOMES.maps.map((map,i) => ({ name:map.name, first:BIOMES.forWave(i*10+1), last:BIOMES.forWave(i*10+10), roster:map.fauna })));
    assert.equal(new Set(layoutNames.flatMap(map=>map.roster)).size,18);
    for(const [i,map] of layoutNames.entries()) assert.equal(map.first,map.last,i);
    await launchFixture(page,60);
    await page.evaluate(() => { const w=circuit.world; w.enemies=[];w.queue=[];w.completeWave(); });
    await page.clock.runFor(700);
    assert.equal((await state(page)).mode,'draft');
    await page.locator('.upgrade').nth(0).click({ force:true });
    assert.equal((await state(page)).stage,'travel');
    assert.equal((await state(page)).map,5);
    await page.clock.runFor(1200);
    assert.equal((await state(page)).map,0);
    assert.equal(await page.locator('#portal-name').textContent(),'Kelp Cathedral');
    await page.clock.runFor(1080);
    assert.equal((await state(page)).stage,'combat');
    assert.equal((await state(page)).wave,61);
    assert.equal(await page.evaluate(() => circuit.audio.score.scene),'dive');

    await launchFixture(page,2);
    await page.evaluate(() => {
      const w=circuit.world;
      w.player.x=590;w.player.y=345;
      w.queue=[];
      const e=w.spawnEnemy('eel',{x:321,y:345});e.telegraph=0;e.attackIn=0;
    });
    await page.clock.runFor(140);
    assert(await page.evaluate(() => circuit.world.hazards.some(h=>h.shape==='lane' && !h.armed && COMBAT.inside(h,circuit.world.player,6))));
    const hull = (await state(page)).lives;
    await page.keyboard.down('ArrowUp');await page.clock.runFor(290);await page.keyboard.up('ArrowUp');
    await page.clock.runFor(520);
    assert.equal((await state(page)).lives,hull,'the eel lane is dodgeable');

    await launchFixture(page,1);
    await page.evaluate(() => {const w=circuit.world;w.queue=[];const r=w.spawnEnemy('ray',{x:352,y:430});r.telegraph=0;r.attackIn=0;});
    await page.clock.runFor(180);
    assert(await page.evaluate(() => {const w=circuit.world;return w.enemies[0].pose==='aim' && w.enemies[0].lunge===null;}));
    await page.clock.runFor(630);
    assert(await page.evaluate(() => {const w=circuit.world;return w.enemies[0].lunge?.speed>400 && Math.hypot(w.enemies[0].vx,w.enemies[0].vy)>240;}));
    console.log('20 cards, all map rosters, two repeated score penalties, actual eel evasion and ray lunge, draft → portal → wave 61');
  });
}

async function bossChecks() {
  const expected = [
    ['Shoal torpedo','Split current','Crown tide'], ['Wreck broadside','Depth charges','Anchor guillotine'],
    ['Prism refraction','Falling chandeliers','Faceted eclipse'], ['Fault eruption','Coil breach','Molten colonnade'],
    ['Spore bloom','Jaw trap','Marrow ossuary'], ['Parallax split','Gravity well','Sixfold horizon'],
  ];
  await withGame(frame, async page => {
    for(let map=0;map<6;map++) {
      await launchFixture(page,10+map*10);
      await page.evaluate(() => { circuit.world.player.invulnerable=100; });
      await page.clock.runFor(610);
      assert.equal(await page.evaluate(() => circuit.audio.score.scene),'rise');
      if (map===0) await capture(page,artifacts,'v2-lantern-shoal-entry.jpg',94);
      await page.clock.runFor(2020);
      assert.equal(await page.evaluate(() => circuit.audio.score.scene),'battle');
      let shoals=0;
      for(let phase=0;phase<3;phase++) {
        await page.clock.runFor(1000);
        const read = await page.evaluate(() => {
          const world=circuit.world,boss=world.enemies.find(enemy=>enemy.kind==='boss');
          return { phase:boss.phase, name:boss.moveName, hazards:world.hazards.map(h=>({ until:h.until-world.clock, warning:h.warning, shape:h.shape })), scorePhase:circuit.audio.score.phase };
        });
        assert.equal(read.phase,phase);
        assert.equal(read.name,expected[map][phase]);
        assert.equal(read.scorePhase,phase);
        assert(read.hazards.some(mark=>mark.warning>=.54 && mark.until>-.36));
        await capture(page,artifacts,`v2-boss-${map+1}-${phase+1}.jpg`,94);
        await page.clock.runFor(880);
        const split = await page.evaluate(() => {
          const w=circuit.world;
          const b=w.enemies.find(enemy=>enemy.kind==='boss');
          const current=b.phase;
          w.strike(b,99,true);
          const child=w.enemies.find(enemy=>enemy.kind==='shoal'&&enemy.hp>0);
          if(child) {
            const protectedHp=b.hp;
            w.strike(b,2,true);
            if(b.hp!==protectedHp) throw new Error('lantern shield did not block damage');
            w.strike(child,99,true);
            if(!w.dissolve) throw new Error('shoal failed to dissolve');
          }
          if(current===2 && b.hp>0) w.strike(b,99,true);
          return Boolean(child);
        });
        if(split) shoals++;
      }
      assert.equal(shoals,map===0?3:0);
      assert.equal((await state(page)).stage,'defeat');
      assert.equal(await page.evaluate(() => circuit.audio.score.scene),'coda');
      await page.clock.runFor(750);
      if(map===0) await capture(page,artifacts,'v2-lantern-shoal-defeat.jpg',94);
      assert.equal((await state(page)).map,map);
      await page.clock.runFor(2740);
      if((await state(page)).mode==='draft') {
        assert.equal(await page.evaluate(() => circuit.audio.score.scene),'coda');
        await page.keyboard.press('1');
        await page.clock.runFor(60);
      }
      assert.equal((await state(page)).stage,'travel');
      assert.equal(await page.evaluate(() => circuit.audio.score.scene),'quiet');
      await page.clock.runFor(1150);
      await capture(page,artifacts,`v2-map-${(map+1)%6+1}-portal.jpg`,92);
      await page.clock.runFor(1250);
      const arrival = await state(page);
      assert.equal(arrival.wave,11+map*10);
      assert.equal(arrival.map,(map+1)%6);
      assert.equal(await page.evaluate(() => circuit.audio.score.scene),'dive');
      console.log(`Boss ${map+1}: ${expected[map].join(' / ')} → portal → wave ${arrival.wave}`);
    }
  });
}

async function audioChecks() {
  await withGame(frame,async page => {
    const metrics=await page.evaluate(async () => {
      async function render(map,scene,seconds) {
        const size=22050;
        const offline=new OfflineAudioContext(2,size*seconds,size);
        let now=0;
        const timed=new Proxy(offline,{get(target,key) {
          if(key==='currentTime') return now;
          const value=Reflect.get(target,key,target);
          return typeof value==='function'?value.bind(target):value;
        }});
        const music=new SCORE.TrenchScore();music.connect(timed,offline.destination);music.setScene(scene,map);
        if(scene!=='coda') for(now=0;now<seconds-.05;now+=.021) music.tick();
        const buf=await offline.startRendering(), l=buf.getChannelData(0), r=buf.getChannelData(1);
        const rms=(from,to)=>{
          let power=0;
          for(let i=Math.floor(from*size);i<Math.floor(to*size);i++) power+=l[i]**2+r[i]**2;
          return Math.sqrt(power/(2*size*(to-from)));
        };
        return { avg:rms(.15,seconds-.25), late:rms(seconds-.34,seconds-.03), fingerprint:[.65,1.13,1.95,2.32].map(time=>rms(time,time+.17).toFixed(5)).join('/') };
      }
      const suites=[];
      for(let map=0;map<SCORE.suites.length;map++) {
        suites.push({ title:SCORE.suites[map].title, dive:await render(map,'dive',5),battle:await render(map,'battle',5),coda:await render(map,'coda',4) });
      }
      return suites;
    });
    assert.equal(metrics.length,6);
    assert.equal(new Set(metrics.map(suite=>suite.battle.fingerprint)).size,6);
    for(const suite of metrics) {
      assert(suite.dive.avg>.006);
      assert(suite.battle.avg>suite.dive.avg*1.36);
      assert(suite.coda.avg>.01);
      assert(suite.coda.late<.001);
      console.log(`${suite.title}: dive ${suite.dive.avg.toFixed(3)}, battle ${suite.battle.avg.toFixed(3)}, coda fades to ${suite.coda.late.toFixed(4)}`);
    }
  });
}

function chooseSteering(style) {
  const real = circuit.world;
  const { clamp, distance, distanceToWire, bounds, MAX_CABLE, TAU } = DIVE;
  const player = real.player;
  if (real.stage !== 'combat' || (!real.waveIndex && !real.enemies.length && real.wave > 1)) {
    return { x: 590, y: 335, pulse: false, toggle: Boolean(real.anchor && real.anchorCooldown <= 0) };
  }
  const candidates = [];
  const tapOptions = real.anchorCooldown > 0 ? [false] : [false, true];
  const pulseOptions = real.charge < 100 ? [false] : [false, true];
  for (const toggle of tapOptions) {
    for (let i = 0; i < 19; i++) {
      const angle = i * TAU / 18;
      const length = i === 18 ? 0 : 400;
      const inset = style === 'cautious' ? 104 : style === 'centered' ? 61 : 10;
      const x = clamp(player.x + Math.cos(angle) * length, bounds.left + inset, bounds.right - inset);
      const y = clamp(player.y + Math.sin(angle) * length, bounds.top + inset * .52, bounds.bottom - inset * .52);
      for (const pulse of pulseOptions) candidates.push({ x, y, toggle, pulse });
    }
  }
  let top = null, topValue = -Infinity;
  for (const candidate of candidates) {
    const trial = Object.assign(Object.create(Object.getPrototypeOf(real)), real);
    trial.player = { ...real.player };
    trial.enemies = real.enemies.map(enemy => ({ ...enemy, lunge: enemy.lunge && { ...enemy.lunge } }));
    trial.shots = real.shots.map(shot => ({ ...shot }));
    trial.pearls = real.pearls.map(pearl => ({ ...pearl }));
    trial.queue = real.queue.slice();
    trial.hazards = real.hazards.map(hazard => ({ ...hazard }));
    trial.portal = real.portal && { ...real.portal };
    trial.cardRandom = DIVE.seededRandom(91752);
    trial.random = DIVE.seededRandom(Math.round(real.clock * 1000));
    trial.onSound = trial.ripple = trial.burst = trial.float = trial.updateEffects = () => {};
    if (candidate.toggle) trial.toggleAnchor();
    if (candidate.pulse) trial.discharge();
    let clearance = 250, pressure = 0;
    for (let step = 0; step < 21 && trial.lives; step++) {
      trial.update(1 / 30, { x: 0, y: 0, target: candidate });
      for (const enemy of trial.enemies) {
        if (enemy.telegraph > .1) continue;
        const margin = distance(enemy, trial.player) - enemy.radius;
        clearance = Math.min(clearance, margin);
        pressure += Math.max(0, 106 - margin);
      }
      for (const spine of trial.shots) {
        const gap = distance(spine, trial.player);
        clearance = Math.min(clearance, gap);
        pressure += Math.max(0, 61 - gap);
      }
    }
    const cautious = style === 'cautious';
    let value = (trial.lives - real.lives) * 5200 + Math.min(105, clearance) * (cautious ? 1.35 : .67) - pressure * (cautious ? .059 : .021);
    const healthLost = real.enemies.reduce((sum, unit) => sum + Math.max(0, unit.hp - (trial.enemies.find(target => target.id === unit.id)?.hp || 0)), 0);
    value += healthLost * 173 + Math.min(255, Math.max(0, trial.score - real.score) / Math.max(1, real.chain) * .24);
    if (candidate.pulse) value -= 145;
    if (!trial.anchor) value -= 18;
    if (candidate.toggle) value -= 9;
    const reach = trial.cableLength;
    if (trial.anchor && reach > 45) {
      value += 17 + Math.min(reach, 332) * .095 - Math.max(0, reach - MAX_CABLE * .89) * .36;
      const nearby = trial.enemies.map(enemy => distanceToWire(enemy.x, enemy.y, trial.anchor, trial.player) - enemy.radius);
      value += Math.max(0, 170 - Math.min(...nearby)) * .28;
    }
    value -= Math.hypot((trial.player.x - 600) * (cautious ? .14 : .068), (trial.player.y - 335) * (cautious ? .19 : .13));
    if (trial.anchor && trial.cableLength > 365 && clearance < 100) value -= (trial.cableLength - 365) * .55;
    if (cautious && trial.hazards.some(hazard => hazard.until < trial.clock + .53 && COMBAT.inside(hazard,trial.player,18))) value -= 71;
    if (value > topValue) { topValue = value; top = candidate; }
  }
  return top;
}

async function playthrough() {
  await withGame(frame, async page => {
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.evaluate(() => { crypto.getRandomValues = words => { words[0] = 3806; return words; }; });
    await page.clock.runFor(860);
    await capture(page, artifacts, 'v2-title.jpg', 94);
    await page.locator('#start').click({ force: true });
    await page.clock.runFor(1350);
    let seenWave = 1, highestCharge = 0, pulses = 0, picked = 0;
    const candidates = new Map();
    const pulseCandidates = new Map();
    let run = await state(page);
    const target = Number(process.env.ARCADE_TARGET_WAVE || 5);
    for (let turn = 0; turn < 875 && run.mode !== 'end'; turn++) {
      if (run.mode === 'draft') {
        if (picked === 0) await capture(page, artifacts, 'v2-draft-live.jpg', 94);
        const preferences = ['wirePower','capacity','speed','reach','pulsePower','chargeRate','chain'];
        const priority = preferences.find(id => run.cards.includes(id));
        await page.keyboard.press(String(priority ? run.cards.indexOf(priority)+1 : 1));
        picked++;
      }
      const action = await page.evaluate(chooseSteering, process.env.ARCADE_PILOT || 'centered');
      if (action.toggle) await page.keyboard.press('Space');
      await setMouse(page, action.x, action.y, action.pulse ? 'right' : null);
      if (action.pulse) {
        assert((await state(page)).charge < 100, 'right click discharged fully charged capacitor');
        pulses++;
        if (run.wave >= 2 && run.cable >= 165 && !run.banner) {
          await page.clock.runFor(160);
          const count = (pulseCandidates.get(run.wave) || 0) + 1;
          await capture(page, artifacts, `v2-pulse-w${run.wave}-${count}.jpg`, 94);
          pulseCandidates.set(run.wave, count);
          await page.clock.runFor(170);
        } else await page.clock.runFor(330);
      } else {
        await page.clock.runFor(330);
      }
      run = await state(page);
      if (run.wave !== seenWave) {
        console.log(`Wave ${run.wave}, score ${run.score}, hull ${run.lives}, elapsed ${run.clock.toFixed(1)}s`);
        seenWave = run.wave;
      }
      highestCharge = Math.max(highestCharge, run.charge);
      const group = run.wave;
      const past = candidates.get(group) || { quality: 0, count: 0 };
      const different = new Set(run.enemies.map(enemy => enemy.kind)).size;
      const spread = run.enemies.filter(enemy => enemy.x > 200 && enemy.x < 1050 && enemy.y > 160 && enemy.y < 510).length;
      const quality = Math.min(run.cable, 400) / 21 + run.enemies.length * 3 + different * 5 + spread * 4 + run.labels.length * 7 + (action.pulse ? 12 : 0) + Math.min(run.shots, 10) * 1.5 + run.hazards * 3;
      if (run.wave >= 2 && run.cable > 155 && run.enemies.length >= 2 && !run.banner && quality > past.quality + 1) {
        const count = past.count + 1;
        const file = `v2-action-w${run.wave}-${count}.jpg`;
        await capture(page, artifacts, file, 93);
        candidates.set(group, { quality, count, file });
        console.log(`${file}: ${quality.toFixed(1)} (chain ${run.chain}, x ${run.x.toFixed(0)}, y ${run.y.toFixed(0)})`);
      }
      if (run.wave >= target) break;
    }
    console.log(`Playthrough: wave ${run.wave}, score ${run.score}, lives ${run.lives}, pulse uses ${pulses}`);
    assert(run.wave >= target, 'continuous play reached the target wave');
    assert(run.score > 2500, 'interceptions and chains earned points');
    assert.equal(highestCharge, 100);
    assert(pulses > 0, 'charged attack used');
    assert(picked >= 1, 'keyboard upgrade choice during uninterrupted play');
    if (run.mode === 'play') {
      if (run.anchor) await page.keyboard.press('Space');
      await page.mouse.move(10, 10);
      for (let i = 0; i < 30 && (await state(page)).mode !== 'end'; i++) {
        if ((await state(page)).mode === 'draft') await page.keyboard.press('1');
        await page.clock.runFor(1200);
      }
    }
    run = await state(page);
    assert.equal(run.mode, 'end');
    assert.equal(await page.locator('#final-score').textContent(), String(run.score).padStart(6, '0'));
    assert.equal(await page.locator('#final-best').textContent(), await page.locator('#final-score').textContent());
    await capture(page, artifacts, 'v2-game-over.jpg', 94);
    await page.reload();
    await page.clock.runFor(65);
    assert.match(await page.locator('#title-record').textContent(), new RegExp(String(run.score)));
    console.log('Action candidates', JSON.stringify(Object.fromEntries(candidates)));
  });
}

async function auditScreenshots() {
  const names = readdirSync(screenshots).filter(name => !name.startsWith('.')).sort();
  assert.equal(names.length, 4);
  await withGame({ width: 768, height: 619 }, async page => {
    const images = names.map(name => {
      assert.match(name, /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$/);
      const bytes = readFileSync(join(screenshots, name));
      assert(bytes.length <= 262144, `${name} exceeds 256 KiB`);
      assert(bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217, `${name} is a complete JPEG`);
      return `<img alt="${name}" src="data:image/jpeg;base64,${bytes.toString('base64')}">`;
    });
    await page.setContent(`<style>body{margin:0;background:#0d1419}img{display:block;width:256px;height:auto}main>img{width:768px}section{display:flex}</style><main>${images[0]}<section>${images.slice(1).join('')}</section></main>`);
    const sizes = await page.locator('img').evaluateAll(async elements => {
      await Promise.all(elements.map(image => image.decode()));
      return elements.map(image => [image.naturalWidth, image.naturalHeight]);
    });
    for (const dimensions of sizes) assert(Math.max(...dimensions) <= 1280 && Math.min(...dimensions) >= 480);
    await page.screenshot({ path: join(artifacts, 'judge-size-contact-sheet.png') });
    console.log(names.map((name, i) => `${name} ${sizes[i].join('×')} ${statSync(join(screenshots, name)).size} bytes`).join('\n'));
  });
}

async function visualGallery() {
  const scenes = [
    ['Kelp Cathedral','v2-boss-1-3.jpg'], ['Graveyard Fleet','v2-boss-2-3.jpg'],
    ['Glass Gardens','v2-boss-3-3.jpg'], ['Furnace Divide','v2-boss-4-1.jpg'],
    ['Whale Fall','v2-boss-5-3.jpg'], ['The Hadal Eye','v2-boss-6-3.jpg'],
  ];
  await withGame({ width: 1280, height: 900 }, async page => {
    const figures=scenes.map(([label,file])=>`<figure><img alt="${label}" src="data:image/jpeg;base64,${readFileSync(join(artifacts,file)).toString('base64')}"><figcaption>${label}</figcaption></figure>`);
    await page.setContent(`<style>
      *{box-sizing:border-box}body{margin:0;padding:28px;background:#07151d;color:#defaf2;font-family:Bahnschrift,Arial,sans-serif}h1{margin:0 0 6px;font-size:34px}p{margin:0 0 22px;color:#9bc6c2;font-size:14px}main{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}figure{margin:0;border:1px solid #3a6267;border-radius:5px;overflow:hidden;background:#10262d}img{width:100%;display:block}figcaption{font-weight:700;padding:9px}
      </style><h1>Abyssal Circuit</h1><p>Seis sectores · Capturas de verificación de los jefes</p><main>${figures.join('')}</main>`);
    await page.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    const area=await page.locator('main').boundingBox();
    await page.screenshot({ path:join(artifacts,'v2-galeria-sectores.jpg'), type:'jpeg', quality:91, clip:{x:0,y:0,width:1280,height:Math.ceil(area.y+area.height+28)} });
  });
}

async function main() {
  const task = process.argv[2] || 'smoke';
  const checks = new Map([['smoke', functionalChecks], ['layouts', layoutChecks], ['progression', progressionChecks], ['bosses', bossChecks], ['audio', audioChecks], ['playthrough', playthrough], ['shots', auditScreenshots], ['gallery', visualGallery]]);
  assert(checks.has(task), `Unknown check: ${task}`);
  await checks.get(task)();
  console.log(`Playwright ${task}: PASS`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });

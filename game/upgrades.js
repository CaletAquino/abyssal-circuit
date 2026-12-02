'use strict';

const UPGRADES = (() => {
  const item = (id, icon, title, detail, max, apply, usable = () => true) => ({ id, icon, title, detail, max, apply, usable });
  const stat = (id, icon, title, detail, max, amount) => item(id, icon, title, detail, max, w => { w.mods[id] += amount; });
  const catalog = [
    item('chain', 'chain', '+1 chain', 'Raise your multiplier.', Infinity, w => w.growChain(1)),
    item('hull', 'hull', '+1 life', 'Repair one hull segment.', Infinity, w => w.repair(1), w => w.lives < w.maxLives),
    item('capacity', 'hull', '+1 max life', 'Add a full hull segment.', 3, w => { w.maxLives++; w.repair(1); }),
    stat('speed', 'drive', '+8% speed', 'Stronger forward thrust.', 4, .08),
    stat('handling', 'drive', '+18% handling', 'Turn and brake faster.', 3, .18),
    stat('reach', 'wire', '+12% cable', 'Extend your anchor range.', 4, .12),
    stat('wireWidth', 'wire', '+25% wire width', 'Intercept from farther away.', 4, .25),
    stat('wirePower', 'wire', '+1 wire damage', 'Cut armor faster.', 2, 1),
    stat('chargeRate', 'spark', '+15% charge gain', 'Fill the capacitor faster.', 4, .15),
    item('full', 'spark', 'Full discharge', 'Fill the capacitor now.', Infinity, w => w.addCharge(100), w => w.charge < 100),
    stat('pulseReach', 'spark', '+18% pulse radius', 'Shock a wider area.', 3, .18),
    stat('pulsePower', 'spark', '+1 pulse damage', 'More damage per discharge.', 3, 1),
    stat('reserve', 'spark', '+12% pulse reserve', 'Keep charge after firing.', 3, 12),
    stat('magnet', 'pearl', '+25% magnet range', 'Collect pearls from farther.', 4, .25),
    stat('pearlScore', 'pearl', '+30% pearl points', 'Earn more on pickup.', Infinity, .30),
    stat('pearlCharge', 'pearl', '+4% pearl charge', 'Pearls restore more energy.', 3, 4),
    stat('invulnerability', 'hull', '+0.4 s hit shield', 'Stay protected after a hit.', 3, .4),
    stat('longBonus', 'chain', '+0.25× long wire', 'Push the cable score bonus.', 4, .25),
    stat('clearBonus', 'chain', '+25% clear points', 'Earn more per cleared wave.', Infinity, .25),
    stat('reel', 'drive', '+30% reel boost', 'Sprint briefly as you reel in.', 3, .30),
  ];

  function mods() { return Object.fromEntries(catalog.map(card => [card.id, 0])); }

  function draw(world) {
    const pool = catalog.filter(card => (world.owned[card.id] || 0) < card.max && card.usable(world));
    const pick = [];
    while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(world.cardRandom() * pool.length), 1)[0]);
    // The three repeatable score upgrades keep a full hand available on long runs.
    return pick;
  }

  return { catalog, mods, draw };
})();

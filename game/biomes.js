'use strict';

const BIOMES = (() => {
  const maps = [
    { name: 'Kelp Cathedral', depth: '−6,004 m', key: 'kelp', colors: ['#215f59','#103440','#041b25','#83ccad','#67f3c8','#316768','#0b323b','#70e4bb'], fauna: ['ray','eel','anemone'], boss: 'The Lantern King', color: '#ffb679', message: 'Set an anchor and pull your live wire across a creature.' },
    { name: 'Graveyard Fleet', depth: '−6,780 m', key: 'wreck', colors: ['#5d4841','#302837','#100f22','#b8876d','#ffc997','#745650','#291e2d','#ffc18a'], fauna: ['lobster','minefish','angler'], boss: 'The Iron Dredge', color: '#ff9c73', message: 'Torpedo tracks and drifting mines mark the wreck lanes.' },
    { name: 'Glass Gardens', depth: '−7,426 m', key: 'glass', colors: ['#37486f','#242957','#100d24','#9c96d7','#bfadff','#575785','#26203f','#bdb4ff'], fauna: ['needle','glassjelly','prism'], boss: 'Vesper, the Prism Manta', color: '#d3afff', message: 'Stay clear of crystal sightlines when they light up.' },
    { name: 'Furnace Divide', depth: '−8,192 m', key: 'vents', colors: ['#663e41','#352331','#160e21','#ca8262','#ff9b65','#815551','#301b31','#ffbf76'], fauna: ['cinder','squid','mantis'], boss: 'The Cinder Wyrm', color: '#ff8957', message: 'Circle the vent marks. The floor erupts a heartbeat later.' },
    { name: 'Whale Fall', depth: '−9,015 m', key: 'bones', colors: ['#446062','#243d4b','#11192c','#c3cbb2','#e4e9bb','#677c78','#26343f','#e4dfb9'], fauna: ['spore','skate','worm'], boss: 'Ossuary Mother', color: '#f3e6af', message: 'Skim between spore rings and the burrowers’ wakes.' },
    { name: 'The Hadal Eye', depth: '−10,846 m', key: 'void', colors: ['#28505c','#181b46','#080d25','#619fbd','#79ebff','#465b85','#201c46','#73e8fb'], fauna: ['stalker','eye','ribbon'], boss: 'The Unblinking Deep', color: '#82efff', message: 'The deep folds into crossing beams and expanding rings.' },
  ];

  function creature(label, draw, behavior, hp, radius, speed, points, color, period) {
    return { label, draw, behavior, hp, radius, speed, points, color, period };
  }

  const fauna = {
    ray: creature('Copper ray', 'ray', 'dash', 1, 18, 94, 140, '#ffa480', 3.3),
    eel: creature('Storm eel', 'eel', 'beam', 1, 18, 108, 210, '#f9d478', 3.6),
    anemone: creature('Walking anemone', 'bell', 'fan', 2, 22, 73, 290, '#edb3dd', 4.2),
    lobster: creature('Dredge lobster', 'crab', 'slam', 2, 23, 101, 245, '#ffa976', 3.2),
    minefish: creature('Cask puffer', 'puffer', 'mine', 1, 19, 80, 230, '#f5cb8e', 4),
    angler: creature('Rust angler', 'fish', 'torpedo', 1, 21, 82, 310, '#ff9c90', 4.15),
    needle: creature('Glass needle', 'eel', 'slice', 1, 16, 125, 235, '#99dfff', 3.05),
    glassjelly: creature('Chandelier jelly', 'bell', 'cross', 2, 23, 77, 290, '#dab0ff', 3.8),
    prism: creature('Mirror skate', 'ray', 'beam', 1, 20, 99, 320, '#f0c1ff', 3.2),
    cinder: creature('Cinderfish', 'fish', 'fan', 1, 18, 121, 235, '#ffc076', 2.8),
    squid: creature('Vent squid', 'squid', 'eruption', 2, 23, 90, 335, '#fc8b8d', 3.7),
    mantis: creature('Forge mantis', 'crab', 'dash', 2, 24, 118, 375, '#ff9d6c', 3.2),
    spore: creature('Spore lantern', 'puffer', 'ring', 1, 20, 79, 255, '#e5ef9b', 3.7),
    skate: creature('Ivory skate', 'bone', 'slice', 1, 21, 110, 290, '#eae3ba', 3.25),
    worm: creature('Marrow worm', 'eel', 'burrow', 2, 20, 102, 390, '#f1abbb', 4),
    stalker: creature('Ink stalker', 'squid', 'cross', 1, 20, 123, 280, '#91e8f2', 3.05),
    eye: creature('Elsewhere eye', 'eye', 'gravity', 2, 24, 75, 380, '#b2afff', 3.65),
    ribbon: creature('Hadal ribbon', 'eel', 'splitBeam', 1, 18, 134, 425, '#76fdd4', 3.4),
    shoal: creature('Lantern shoal', 'shoal', 'dash', 2, 28, 112, 520, '#ffd28a', 2.75),
  };

  function forWave(wave) { return Math.floor((wave - 1) / 10) % maps.length; }
  function roundInMap(wave) { return (wave - 1) % 10 + 1; }

  function roster(wave, random) {
    const round = roundInMap(wave), map = forWave(wave);
    const [first, second, third] = maps[map].fauna;
    if (wave === 1) return Array(5).fill(first);
    if (wave === 2) return [first, second, first, second, first, first];
    const cycle = Math.floor((wave - 1) / 60);
    const order = [first, second, first, third, second, third];
    const n = Math.min(16, 5 + Math.floor(round * .5) + Math.floor(map * .44) + cycle);
    return Array.from({ length: n }, (_, i) => i < 3 ? order[(i + round) % order.length] : order[Math.floor(random() * order.length)]);
  }

  return { maps, fauna, forWave, roundInMap, roster };
})();

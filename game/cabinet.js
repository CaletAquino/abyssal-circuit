'use strict';

const circuit = (() => {
  const $ = id => document.getElementById(id);
  const screen = $('screen'), arena = $('arena');
  const { W, H, SalvageDive } = DIVE;
  const access = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new RENDER.DiveRenderer(arena, access.matches);
  access.addEventListener('change', event => { renderer.reducedMotion = event.matches; });
  const held = new Set();
  const direction = {
    KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
    KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1]
  };
  const store = {
    read(key) {
      try { return localStorage.getItem(`abyssal.${key}`); } catch { return null; }
    },
    write(key, value) {
      try { localStorage.setItem(`abyssal.${key}`, String(value)); } catch { /* Storage is optional in offline browsers. */ }
    }
  };
  const audio = new DiveAudio(store.read('sound') !== 'off');
  const hud = Object.fromEntries(['hud', 'score', 'lives', 'hit-counter', 'wave', 'wave-name', 'announcement', 'anchor-state', 'anchor-label', 'power-value', 'power-fill', 'multiplier'].map(id => [id, $(id)]));
  const lives = Array.from({ length: 6 }, () => Object.assign(document.createElement('span'), { textContent: '◆' }));
  lives.forEach(mark => mark.setAttribute('aria-hidden', 'true'));
  hud.lives.replaceChildren(...lives);
  const strikeMarks = [...hud['hit-counter'].querySelectorAll('i')];
  const icons = { hull: '◆', drive: '↗', wire: '↯', spark: 'ϟ', pearl: '◉', chain: '×' };
  let mode = 'title', world = null, pointer = null, accumulator = 0, time = 0, previous = null;
  let record = Math.max(0, Number(store.read('best')) || 0);
  let lastAnnouncement = null, lastLives = '', lastHits = -1;
  const fixedStep = 1 / 60;
  const points = number => String(number).padStart(6, '0');
  const waveId = number => String(number).padStart(2, '0');
  const put = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  function setScreen(next) {
    mode = next;
    screen.dataset.screen = next;
    $('title-screen').hidden = next !== 'title';
    $('pause-screen').hidden = next !== 'pause';
    $('end-screen').hidden = next !== 'end';
    $('draft-screen').hidden = next !== 'draft';
    $('pause').hidden = next !== 'play';
    hud.hud.hidden = next === 'title';
    $('dive-status').hidden = next !== 'play';
    hud.announcement.hidden = next !== 'play';
    $('portal-caption').hidden = true;
    if (next === 'title') {
      $('title-record').hidden = record === 0;
      put($('title-record'), `CABINET BEST   ${points(record)}`);
      delete screen.dataset.stage;
      screen.classList.remove('boss-fight');
      $('start').focus({ preventScroll: true });
    }
    if (next === 'pause') $('resume').focus({ preventScroll: true });
    if (next === 'end') $('retry').focus({ preventScroll: true });
  }

  function startDive() {
    held.clear();
    pointer = null;
    accumulator = 0;
    lastAnnouncement = null;
    lastLives = '';
    lastHits = -1;
    audio.unlock();
    audio.setDraft(false);
    audio.setPlaying(true);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    world = new SalvageDive(seed, (name, intensity) => audio.cue(name, intensity));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setScreen('play');
    updateHud();
  }

  function pauseDive() {
    if (mode !== 'play') return;
    held.clear();
    pointer = null;
    audio.setPlaying(false);
    setScreen('pause');
  }

  function resumeDive() {
    if (mode !== 'pause') return;
    audio.unlock();
    audio.setPlaying(true);
    accumulator = 0;
    document.activeElement.blur();
    setScreen('play');
    updateHud();
  }

  function surface() {
    audio.setDraft(false);
    audio.setPlaying(false);
    held.clear();
    pointer = null;
    world = null;
    setScreen('title');
  }

  function endDive() {
    const newRecord = world.score > record;
    if (newRecord) {
      record = world.score;
      store.write('best', record);
    }
    audio.setPlaying(false);
    put($('end-kicker'), newRecord ? 'NEW BEST SCORE' : 'SIGNAL LOST');
    put($('end-cause'), `Final breach: ${world.lastHit}.`);
    put($('final-score'), points(world.score));
    put($('final-wave'), waveId(world.wave));
    put($('final-chain'), `×${world.bestChain}`);
    put($('final-best'), points(record));
    setScreen('end');
  }

  function updateHud() {
    const travel = world.portal;
    screen.dataset.stage = world.stage;
    screen.classList.toggle('boss-fight',world.isBossWave && !travel);
    hud.hud.hidden = Boolean(travel);
    $('dive-status').hidden = Boolean(travel) || mode !== 'play';
    $('portal-caption').hidden = !travel || mode !== 'play';
    if (travel) {
      const next = BIOMES.maps[BIOMES.forWave(travel.next)];
      put($('portal-status'), travel.entering ? `SECTOR ${BIOMES.forWave(travel.next)+1} / 6   ·   ENTRY` : 'PORTAL ALIGNMENT');
      put($('portal-name'), next.name);
      put($('portal-depth'), next.depth);
      hud.announcement.hidden = true;
      return;
    }
    put(hud.score, points(world.score));
    put(hud.wave, waveId(world.wave));
    put(hud['wave-name'], world.region);
    const hull = `${world.lives}:${world.maxLives}`;
    if (lastLives !== hull) {
      lastLives = hull;
      hud.lives.setAttribute('aria-label', `${world.lives} ${world.lives === 1 ? 'life' : 'lives'}`);
      lives.forEach((mark, i) => {
        mark.hidden = i >= world.maxLives;
        mark.classList.toggle('spent', i >= world.lives);
        put(mark, i >= world.lives ? '◇' : '◆');
      });
    }
    if (lastHits !== world.hits) {
      lastHits = world.hits;
      hud['hit-counter'].setAttribute('aria-label',`${world.hits} of 3 hits toward multiplier reset`);
      strikeMarks.forEach((mark,i) => mark.classList.toggle('marked',i<world.hits));
    }
    put(hud.multiplier, `×${world.chain}`);
    const charge = Math.floor(world.charge);
    put(hud['power-value'], charge === 100 ? 'READY' : `${charge}%`);
    hud['power-fill'].style.width = `${charge}%`;
    hud['power-fill'].closest('.charge').classList.toggle('ready', charge === 100);
    const length = world.cableLength;
    const connection = world.anchor ? length < 36 ? 'ANCHOR SET / MOVE AWAY' : world.longWire ? `LONG WIRE / ${1.5+world.mods.longBonus}×` : 'WIRE LIVE' : 'ANCHOR STOWED';
    hud['anchor-state'].classList.toggle('live', length >= 36);
    put(hud['anchor-label'], connection);
    const banner = world.banner?.until > world.clock ? world.banner : null;
    hud.announcement.hidden = !banner || mode !== 'play';
    if (banner === lastAnnouncement) return;
    lastAnnouncement = banner;
    if (banner) {
      put(hud.announcement.firstElementChild, banner.title);
      put(hud.announcement.lastElementChild, banner.detail);
    }
  }

  function presentDraft() {
    held.clear();
    pointer = null;
    audio.setDraft(true);
    setScreen('draft');
    put($('draft-kicker'), `WAVE ${waveId(world.wave)} CLEAR   ·   SALVAGE RECOVERED`);
    const cards = world.cards.map((card,i) => {
      const button = document.createElement('button');
      button.className = 'upgrade'; button.type = 'button';
      const key = document.createElement('kbd'), icon = document.createElement('span');
      const title = document.createElement('strong'), detail = document.createElement('small');
      key.setAttribute('aria-hidden','true'); icon.setAttribute('aria-hidden','true');
      key.textContent = i+1; icon.textContent = icons[card.icon]; icon.className = 'upgrade-icon';
      title.textContent = card.title; detail.textContent = card.detail;
      button.append(key,icon,title,detail);
      button.addEventListener('click',() => pickUpgrade(i));
      return button;
    });
    $('upgrade-grid').replaceChildren(...cards);
    cards[0].focus({ preventScroll: true });
  }

  function pickUpgrade(index) {
    if (mode !== 'draft' || !world.chooseUpgrade(index)) return;
    audio.setDraft(false);
    accumulator = 0;
    document.activeElement.blur();
    setScreen('play');
    updateHud();
  }

  function refreshSound() {
    $('sound').setAttribute('aria-pressed', String(audio.enabled));
    put($('sound-text'), audio.enabled ? 'Sound on' : 'Sound off');
  }

  function toggleSound() {
    store.write('sound', audio.toggle() ? 'on' : 'off');
    refreshSound();
  }

  function steerWithPointer(event) {
    const field = arena.getBoundingClientRect();
    pointer = { x: (event.clientX - field.left) * W / field.width, y: (event.clientY - field.top) * H / field.height };
  }

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { code } = event;
    if (mode === 'draft' && !event.repeat && /^(Digit|Numpad)[123]$/.test(code)) {
      event.preventDefault();
      pickUpgrade(Number(code.at(-1))-1);
      return;
    }
    if (mode === 'draft' && code === 'Tab') {
      const cards = [...$('upgrade-grid').children];
      const current = cards.indexOf(document.activeElement);
      cards[(current + (event.shiftKey ? 2 : 1)) % 3].focus();
      event.preventDefault();
      return;
    }
    const enter = code === 'Enter' || code === 'Space';
    if (!event.repeat && enter && (mode === 'title' || mode === 'end') && !event.target.closest?.('button, a')) {
      event.preventDefault();
      startDive();
      return;
    }
    if (code === 'Escape') {
      if (mode === 'play') pauseDive();
      else if (mode === 'pause') resumeDive();
      return;
    }
    if (code === 'KeyM' && !event.repeat) toggleSound();
    if (mode !== 'play') return;
    if (direction[code]) {
      event.preventDefault();
      pointer = null;
      held.add(code);
      if (document.activeElement.closest('button, a')) document.activeElement.blur();
    }
    if (!event.repeat && (code === 'Space' || code.startsWith('Shift')) && !event.target.closest?.('button, a')) {
      event.preventDefault();
      audio.unlock();
      if (code === 'Space') world.toggleAnchor();
      else world.discharge();
    }
  });
  window.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('blur', pauseDive);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseDive(); });
  arena.addEventListener('pointermove', event => { if (mode === 'play') steerWithPointer(event); });
  arena.addEventListener('pointerleave', () => { pointer = null; });
  arena.addEventListener('pointercancel', () => { pointer = null; });
  arena.addEventListener('contextmenu', event => event.preventDefault());
  arena.addEventListener('pointerdown', event => {
    if (mode !== 'play' || (event.button !== 0 && event.button !== 2)) return;
    document.activeElement.blur();
    steerWithPointer(event);
    audio.unlock();
    if (event.button === 0) world.toggleAnchor();
    else world.discharge();
  });
  $('start').addEventListener('click', startDive);
  $('retry').addEventListener('click', startDive);
  $('pause').addEventListener('click', pauseDive);
  $('resume').addEventListener('click', resumeDive);
  $('abort').addEventListener('click', surface);
  $('home').addEventListener('click', surface);
  $('sound').addEventListener('click', toggleSound);

  function animate(tick) {
    const dt = previous === null ? 0 : Math.min(.05, (tick - previous) / 1000);
    previous = tick;
    if (!['pause','draft'].includes(mode) && (mode !== 'title' || !access.matches)) time += dt;
    if (mode === 'play') {
      const motion = { x: 0, y: 0, target: pointer };
      for (const code of held) {
        motion.x += direction[code][0];
        motion.y += direction[code][1];
      }
      accumulator += dt;
      while (accumulator >= fixedStep && world.lives > 0 && world.stage !== 'draft') {
        world.update(fixedStep, motion);
        accumulator -= fixedStep;
      }
      updateHud();
      if (!world.lives) endDive();
      else if (world.stage === 'draft') presentDraft();
    } else if (mode === 'end') world.updateEffects(dt);
    audio.tick();
    renderer.draw(world, mode, time);
    requestAnimationFrame(animate);
  }

  refreshSound();
  setScreen('title');
  requestAnimationFrame(animate);
  return { get world() { return world; }, get mode() { return mode; }, audio };
})();

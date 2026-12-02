'use strict';

const REEF = (() => {
  const { W, H, TAU, seededRandom, clamp } = DIVE;
  function palette(map) {
    const [center, mid, edge, sand, light, rock, dark, coral] = map.colors;
    return { center, mid, edge, sand, light, rock, dark, coral };
  }

  function ellipse(g, x, y, rx, ry, fill, rotation = 0) {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rotation, 0, TAU);
    g.fill();
  }

  function radial(g, x, y, radius, stops) {
    const color = g.createRadialGradient(x, y, 0, x, y, radius);
    for (const [at, shade] of stops) color.addColorStop(at, shade);
    return color;
  }

  function poly(g, points, fill, edge) {
    g.beginPath();
    g.moveTo(...points[0]);
    for (const point of points.slice(1)) g.lineTo(...point);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (edge) {
      g.strokeStyle = edge;
      g.stroke();
    }
  }

  function rock(g, x, y, size, random, t) {
    const lean = (random() - .5) * .4;
    const height = size * (.28 + random() * .38);
    const width = size * (.65 + random() * .47);
    const crest = [x - width * lean, y - height];
    const left = [x - width, y + height * .15];
    const flat = [x - width * .43, y + height * .59];
    const foot = [x + width * .63, y + height * .5];
    const right = [x + width * .94, y - height * .17];
    ellipse(g, x + 3, y + height * .37, width * 1.18, height * .65, '#020f1970');
    poly(g, [left, crest, right, foot, flat], t.dark);
    poly(g, [left, crest, [x + width * .43, y - height * .3], flat], t.rock);
    poly(g, [crest, right, [x + width * .43, y - height * .3]], `${t.sand}36`);
    poly(g, [[x + width * .43, y - height * .3], right, foot, flat], `${t.sand}21`);
    if (size < 6) return;
    g.save();
    g.lineWidth = 1;
    for (let j = 0; j < 4; j++) {
      const shift = random() * height *.8;
      g.beginPath();
      g.moveTo(x - width * (.4 + random() * .3), y + shift * .35);
      g.lineTo(x - width * lean, y - height * .79 + shift);
      g.lineTo(x + width * (.2 + random() * .37), y - height * .3 + shift * .6);
      g.strokeStyle = j % 2 ? `${t.dark}a0` : `${t.sand}36`;
      g.stroke();
    }
    g.restore();
  }

  function branchingCoral(g, x, y, length, angle, depth, random, light, shadow) {
    const bend = (random() - .5) * .52;
    const endX = x + Math.cos(angle + bend) * length;
    const endY = y + Math.sin(angle + bend) * length;
    const cx = x + Math.cos(angle) * length * .7, cy = y + Math.sin(angle) * length * .7;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(cx, cy, endX, endY);
    g.lineWidth = depth * 1.75 + .8;
    g.strokeStyle = shadow;
    g.stroke();
    g.lineWidth = depth * .8 + .45;
    g.strokeStyle = light;
    g.stroke();
    if (depth === 0) {
      ellipse(g, endX, endY, 1.9, 1.55, light);
      return;
    }
    branchingCoral(g, endX, endY, length * (.62 + random() * .14), angle + (.26 + random() * .57), depth - 1, random, light, shadow);
    branchingCoral(g, endX, endY, length * (.57 + random() * .15), angle - (.24 + random() * .63), depth - 1, random, light, shadow);
    if (depth >= 3) branchingCoral(g, x + (endX - x) * .69, y + (endY - y) * .69, length * .73, angle - .56, depth - 2, random, light, shadow);
  }

  function fan(g, x, y, size, tilt, tint, random) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    const bloom = radial(g, 0, -size * .7, size * .8, [[0, `${tint}91`], [.65, `${tint}36`], [1, `${tint}08`]]);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-size * .31, -size * .32, -size * .87, -size * .72, -size * .62, -size * .88);
    g.bezierCurveTo(-size * .42, -size * 1.13, size * .47, -size * 1.1, size * .63, -size * .84);
    g.bezierCurveTo(size * .7, -size * .68, size * .24, -size * .42, 0, 0);
    g.fillStyle = bloom;
    g.fill();
    for (let i = -7; i <= 7; i++) {
      const ex = i / 7 * size * .64, ey = -size * (.99 - Math.abs(i) * .024);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(ex * .38, ey * .7, ex, ey);
      g.strokeStyle = `${tint}${i % 2 ? '70' : '45'}`;
      g.lineWidth = .9 + random();
      g.stroke();
    }
    for (let i = 1; i < 9; i++) {
      const at = i / 9;
      g.beginPath();
      g.moveTo(-size * .58 * at, -size * .8 * at);
      g.quadraticCurveTo(0, -size * at * 1.29, size * .58 * at, -size * .8 * at);
      g.strokeStyle = `${tint}66`;
      g.lineWidth = .8;
      g.stroke();
    }
    g.restore();
  }

  function kelpCanopy(g, random, t) {
    for (let strand = 0; strand < 38; strand++) {
      const edge = strand < 12 ? 0 : strand < 25 ? 1 : 2;
      const x = edge === 0 ? 17 + random() * 159 : edge === 1 ? W - random() * 136 : 156 + random() * 960;
      const y = edge === 2 ? 614 + random() * 61 : 258 + random() * 411;
      const height = (edge === 2 ? 37 : 87) + random() * 111;
      const lean = (random() - .5) * 93;
      const stroke = g.createLinearGradient(x, y, x + lean, y - height);
      stroke.addColorStop(0, '#09232c'); stroke.addColorStop(1, `${t.coral}62`);
      g.beginPath(); g.moveTo(x,y); g.bezierCurveTo(x-lean*.6,y-height*.32,x+lean*.8,y-height*.79,x+lean,y-height);
      g.lineWidth = 2 + random()*3; g.strokeStyle = stroke; g.stroke();
      for (let leaf = 1; leaf < 8; leaf++) {
        const f = leaf / 8, side = leaf % 2 ? -1 : 1;
        const px = x + (f*f*1.6-.6*f)*lean, py = y - f*height;
        const length = (1 - f*.6) * (13 + random()*30);
        const edgeColor = `${t.light}${leaf%3?'37':'56'}`;
        g.beginPath(); g.moveTo(px,py);
        g.bezierCurveTo(px+side*length*.35,py+8,px+side*length*1.28,py-6,px+side*length,py-19);
        g.quadraticCurveTo(px+side*length*.49,py-17,px,py); g.fillStyle = edgeColor; g.fill();
      }
    }
    for (let i=0;i<6;i++) {
      const x=195+i*155, y=185+Math.sin(i*1.8)*48;
      for (let j=0;j<13;j++) {
        const ox=(random()-.5)*106, oy=(random()-.5)*41;
        poly(g,[[x+ox-2,y+oy],[x+ox+5,y+oy-1],[x+ox+2,y+oy+2]],'#96f7cd34');
      }
    }
  }

  function brokenHulk(g, x, y, width, turn, random, t) {
    g.save(); g.translate(x,y); g.rotate(turn);
    ellipse(g,0,17,width*.55,52,'#0a11246e');
    const hull = g.createLinearGradient(0,-55,0,76);
    hull.addColorStop(0,`${t.light}70`); hull.addColorStop(.44,`${t.rock}d9`); hull.addColorStop(1,'#24192d5e');
    const outline = [[-width*.57,12],[-width*.43,-20],[-width*.1,-35],[width*.43,-34],[width*.40,-12],[width*.5,-1],[width*.37,24],[-width*.24,40]];
    poly(g,outline,hull,`${t.sand}72`);
    for(let i=0;i<18;i++) {
      const start=-width*.46+i*width*.048, tall=20+24*Math.sin(i/17*Math.PI);
      g.beginPath();g.moveTo(start,-tall*.64);g.quadraticCurveTo(start+15,4,start-3,tall*.77);
      g.lineWidth=i%3===0?3:1;g.strokeStyle=i%3===0?'#d5a47c55':'#120f2570';g.stroke();
      if (i%3===0) ellipse(g,start-4,-5,6,3.1,`#ffc595${i%2?'65':'33'}`);
    }
    for(let i=0;i<3;i++) poly(g,[[i*28-47,-33],[i*28-52,-64+i*5],[i*28-40,-67+i*5],[i*28-35,-35]],'#57414e',`${t.light}49`);
    for(let i=0;i<35;i++) ellipse(g,(random()-.5)*width,random()*37-16,random()*3+.4,random()*2+.4,'#ffd5aa4f');
    g.restore();
  }

  function crystalBed(g, random, t) {
    for(const [x,y,size] of [[47,152,105],[179,616,103],[1051,620,125],[1163,343,99],[908,117,69],[44,443,74],[463,657,62]]) {
      for (let k=0;k<14;k++) {
        const ox=(random()-.5)*size*1.3, oy=(random()-.5)*24, height=size*(.23+random()*.77), width=height*(.12+random()*.17);
        const lean=(random()-.5)*height;
        const gem=g.createLinearGradient(x+ox,y-height,x+ox,y+oy);
        gem.addColorStop(0,'#e5dcff8e');gem.addColorStop(.38,'#8a9dd880');gem.addColorStop(1,'#2724498a');
        poly(g,[[x+ox-width,y+oy],[x+ox+lean-width*.68,y-height*.72],[x+ox+lean,y-height],[x+ox+lean+width*.7,y-height*.76],[x+ox+width,y+oy]],gem,`${t.light}70`);
        poly(g,[[x+ox,y+oy],[x+ox+lean,y-height],[x+ox+lean+width*.7,y-height*.76],[x+ox+width,y+oy]],'#aa9fff36');
      }
      g.fillStyle=radial(g,x,y-17,size*1.15,[[0,'#a47bff41'],[1,'#aa7cff00']]);g.fillRect(x-size*1.2,y-size*1.45,size*2.4,size*2.2);
    }
  }

  function ventField(g, random, t) {
    for(const [x,y,size] of [[69,241,53],[150,624,72],[351,168,39],[1001,538,42],[1168,203,69],[847,640,51]]) {
      for(let i=0;i<7;i++) {
        const bx=x+(random()-.5)*size*1.94,by=y+(random()-.5)*35, height=size*(.37+random()*.72), radius=7+random()*13;
        const taper = g.createLinearGradient(bx-radius,0,bx+radius,0);
        taper.addColorStop(0,'#2c172b');taper.addColorStop(.5,'#955c54');taper.addColorStop(1,'#382031');
        poly(g,[[bx-radius*1.3,by],[bx-radius*.72,by-height],[bx+radius*.51,by-height],[bx+radius*1.2,by]],taper,`${t.sand}33`);
        ellipse(g,bx,by-height,radius*.67,4,'#ff9b63b0');ellipse(g,bx,by-height,radius*.42,2.8,'#ffdf8e80');
        g.fillStyle=radial(g,bx,by-height,42,[[0,'#ff9a635c'],[1,'#ff795200']]);g.fillRect(bx-42,by-height-42,84,84);
        for(let j=0;j<9;j++) ellipse(g,bx+Math.sin(j*.88+i)*j*3,by-height-j*7,2+j*.49,2+j*.39,`#ffa872${j>4?'20':'3a'}`);
      }
    }
    for(let i=0;i<6;i++) {
      const by=416+i*38;
      g.beginPath();g.moveTo(-30,by);g.bezierCurveTo(280,by-i*21,598,by+110,904,by+19);g.quadraticCurveTo(1071,by-21,1238,by-66);
      g.lineWidth=i%2?2:5;g.strokeStyle=i%2?'#ffa76462':'#53243878';g.stroke();
    }
  }

  function skeleton(g, x, y, width, tilt, t) {
    g.save();g.translate(x,y);g.rotate(tilt);
    ellipse(g,0,43,width*.56,89,'#101b2a70');
    g.lineCap='round';
    for(let i=0;i<16;i++) {
      const pos= -width*.5+i*width/15;
      const arch=30+Math.sin(i/15*Math.PI)*115;
      const side=i%3===0?-.92:1;
      g.beginPath();g.moveTo(pos,0);g.bezierCurveTo(pos-20,-arch*.8*side,pos+46,-arch*1.16*side,pos+51,arch*.14*side);
      g.strokeStyle='#232135b7';g.lineWidth=13-i*.34;g.stroke();
      g.strokeStyle=`${t.light}61`;g.lineWidth=7-i*.28;g.stroke();
    }
    for(let i=0;i<19;i++) ellipse(g,(i-9)*width/18,Math.sin(i*.6)*3,12,8,`#c5c3a5${i%2?'90':'60'}`,.25);
    ellipse(g,-width*.52,1,56,31,'#a5a89172',.24);ellipse(g,-width*.54,-1,13,9,'#2a2e40');
    g.restore();
  }

  function voidReef(g,t) {
    for(const [x,y,size] of [[39,350,122],[1200,459,164],[313,653,102],[784,62,106]]) {
      g.fillStyle=radial(g,x,y,size*1.5,[[0,'#133a655c'],[.38,'#387ca752'],[1,'#3478c200']]);g.fillRect(x-size*1.5,y-size*1.5,size*3,size*3);
      for(let i=0;i<15;i++) {
        const a=i*TAU/15;
        g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+Math.cos(a-.8)*size*.54,y+Math.sin(a-.8)*size*.54,x+Math.cos(a+.18)*size,y+Math.sin(a+.18)*size,x+Math.cos(a+.52)*size*1.22,y+Math.sin(a+.52)*size*1.22);
        g.strokeStyle=i%3===0?`${t.light}75`:'#686cc463';g.lineWidth=i%3===0?2.15:1.06;g.stroke();
      }
      ellipse(g,x,y,size*.33,size*.30,'#10203bdb');ellipse(g,x,y,size*.21,size*.18,'#487daf70');ellipse(g,x,y,size*.09,size*.13,'#0d1830');
    }
  }

  function landmarks(g,key,random,t) {
    if (key === 'kelp') kelpCanopy(g,random,t);
    if (key === 'wreck') {
      brokenHulk(g,88,548,340,-.59,random,t); brokenHulk(g,1058,144,401,.41,random,t); brokenHulk(g,875,609,269,-.12,random,t);
    }
    if (key === 'glass') crystalBed(g,random,t);
    if (key === 'vents') ventField(g,random,t);
    if (key === 'bones') { skeleton(g,205,561,399,-.33,t); skeleton(g,1098,193,423,2.81,t); }
    if (key === 'void') voidReef(g,t);
  }

  function seabed(map) {
    const t = palette(map);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d');
    const random = seededRandom(927301 + map.key.charCodeAt(0) * 131);
    const bed = g.createRadialGradient(570, 305, 36, 570, 337, 651);
    bed.addColorStop(0, t.center);
    bed.addColorStop(.65, t.mid);
    bed.addColorStop(1, t.edge);
    g.fillStyle = bed;
    g.fillRect(0, 0, W, H);

    for (let i = 0; i < 65; i++) {
      const x = random() * W, y = random() * H;
      const radius = 25 + random() * 170;
      g.fillStyle = radial(g, x, y, radius, [[0, i % 2 ? `${t.light}18` : '#020e1b60'], [1, '#00000000']]);
      g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    for (let i = 0; i < 970; i++) {
      const x = random() * W, y = random() * H;
      const size = random() ** 2 * 2.4 + .35;
      ellipse(g, x, y, size * 2.25, size * .58, i % 3 ? `${t.sand}26` : `${t.dark}b2`, -.19);
    }
    for (let row = 0; row < 64; row++) {
      const y = row * 11;
      for (let col = 0; col < 24; col++) {
        const x = col * 58 - random() * 45;
        const start = y + Math.sin(x * .011 + row * .31) * 13 + Math.cos(x * .004 + row * .4) * 10;
        const width = 12 + random() ** .7 * 94;
        if (random() < .24) continue;
        g.beginPath();
        g.moveTo(x, start);
        g.quadraticCurveTo(x + width * .55, start + 3 + Math.sin(x * .03 + row) * 15, x + width, start - 2 + Math.cos(x * .01 + row * .68) * 10);
        g.strokeStyle = random() < .55 ? `${t.sand}32` : `${t.dark}77`;
        g.lineWidth = .4 + random();
        g.stroke();
      }
    }

    for (let i = 0; i < 146; i++) {
      const x = random() * W, y = random() * H;
      const rim = Math.hypot((x - 600) / 530, (y - 325) / 230);
      if (rim < 1.02 && random() > .11) continue;
      const size = (rim > 1.06 ? 7 + random() ** 2 * 38 : 3 + random() * 6) * (y / H * .5 + .75);
      rock(g, x, y, size, random, t);
    }

    for (const [x, y, size, tilt] of [[115, 600, 81, -.55], [36, 509, 77, -.15], [1182, 553, 92, .62], [1103, 650, 108, .33], [995, 647, 70, -.2], [238, 652, 64, .11], [54, 178, 51, .45], [1142, 176, 66, -.35]]) {
      const hue = x % 2 ? t.coral : '#de9e92';
      fan(g, x, y, size, tilt, hue, random);
    }
    g.lineCap = 'round';
    for (const [x, y, size] of [[35, 572, 24], [168, 650, 31], [292, 643, 18], [1161, 606, 29], [1050, 624, 24], [1129, 109, 17], [123, 107, 14], [15, 365, 22], [1184, 377, 24], [872, 642, 13]]) {
      const warm = x % 2 !== 0;
      branchingCoral(g, x, y, size, -Math.PI / 2 + (random() - .5) * .75, 4, random, warm ? '#e8ad91' : t.coral, warm ? '#542c44' : '#143f4b');
    }
    for (let i = 0; i < 70; i++) {
      const x = random() * W, y = random() < .5 ? 63 + random() * 28 : 575 + random() * 75;
      ellipse(g, x, y, 1 + random() * 2.4, .8 + random(), i % 3 === 0 ? '#e2a6859c' : `${t.coral}7f`);
    }
    landmarks(g,map.key,random,t);

    const fade = g.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, '#02121dda');
    fade.addColorStop(.19, '#06151b04');
    fade.addColorStop(.76, '#06151b03');
    fade.addColorStop(1, '#030d1799');
    g.fillStyle = fade;
    g.fillRect(0, 0, W, H);
    return canvas;
  }

  function markArena(g) {
    g.save();
    g.strokeStyle = '#8ae7df48';
    g.lineWidth = 1.15;
    g.beginPath();
    g.roundRect(67, 94, 1066, 477, 45);
    g.setLineDash([2, 7]);
    g.stroke();
    g.setLineDash([]);
    for (const [x, y, sx, sy] of [[67, 94, 1, 1], [1133, 94, -1, 1], [67, 571, 1, -1], [1133, 571, -1, -1]]) {
      g.strokeStyle = '#93e8db8c';
      g.beginPath();
      g.moveTo(x, y + 54 * sy);
      g.lineTo(x, y + 28 * sy);
      g.lineTo(x + 28 * sx, y);
      g.lineTo(x + 54 * sx, y);
      g.stroke();
      ellipse(g, x + 17 * sx, y + 17 * sy, 2.1, 2.1, '#c3ffef');
    }
    for (let x = 104; x <= 1100; x += 24) {
      g.fillStyle = '#b7d9bf60';
      g.fillRect(x, 577, 1, x % 5 === 0 ? 6 : 3);
    }
    g.restore();
  }

  function drawCaustics(g, time, color) {
    g.save();
    g.globalCompositeOperation = 'screen';
    for (let row = 0; row < 12; row++) {
      for (let column = 0; column < 15; column++) {
        const seed = row * 4.81 + column * 3.67;
        const x = 128 + column * 68 + Math.sin(seed + time * .35) * 36;
        const y = 62 + row * 50 + Math.cos(seed * 1.79 - time * .48) * 19;
        const span = 19 + 37 * (.5 + .5 * Math.sin(seed * .86));
        const bend = Math.sin(seed + time * .67);
        const centerLight = Math.max(0, 1 - Math.hypot((x - 720) / 620, (y - 270) / 480));
        g.globalAlpha = centerLight * (.033 + .08 * (.5 + .5 * Math.sin(seed * 2.8 + time * .7)));
        g.beginPath();
        g.moveTo(x - span, y - 9 * bend);
        g.bezierCurveTo(x - span * .6, y + 16 * bend, x - 9, y + 12, x + span * .33, y - 3);
        g.quadraticCurveTo(x + span * .64, y - 14, x + span, y - 5 + bend * 7);
        g.strokeStyle = color;
        g.lineWidth = .7 + .55 * centerLight;
        g.stroke();
      }
    }
    g.restore();
  }

  class TrenchBackdrop {
    constructor() {
      this.cache = { kelp: seabed(BIOMES.maps[0]) };
      const random = seededRandom(6754);
      this.dust = Array.from({ length: 107 }, () => ({ x: random() * W, y: random() * H, phase: random() * TAU, radius: .4 + random() ** 2 * 1.7, speed: 5 + random() * 11 }));
    }

    draw(g, time, map, title) {
      const t = palette(map);
      this.cache[map.key] ||= seabed(map);
      g.drawImage(this.cache[map.key], 0, 0);
      drawCaustics(g, time, t.light);
      g.save();
      g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 8; i++) {
        const drift = Math.sin(time * .25 + i) * 27;
        const base = (title ? 680 : 510) + i * 44 + drift;
        const length = 280 + i * 49;
        const light = g.createLinearGradient(0, -10, 0, length);
        light.addColorStop(0, `${t.light}30`);
        light.addColorStop(.33, `${t.light}1e`);
        light.addColorStop(.79, `${t.light}06`);
        light.addColorStop(1, `${t.light}00`);
        poly(g, [[base, -10], [base + 14 + i * 4, -10], [base - 96 + i * 15, length], [base - 252 + i * 16, length]], light);
      }
      for (const mote of this.dust) {
        const x = (mote.x + Math.sin(time * .41 + mote.phase) * 18 + W) % W;
        const y = (mote.y - time * mote.speed % H + H) % H;
        g.globalAlpha = clamp(.28 + Math.sin(time * .8 + mote.phase) * .23, .02, .6);
        ellipse(g, x, y, mote.radius, mote.radius, t.light);
      }
      g.restore();
      if (!title) markArena(g);
    }
  }

  return { ellipse, radial, poly, TrenchBackdrop };
})();

'use strict';

const FAUNA_ART = (() => {
  const { TAU } = DIVE;
  const { ellipse, radial, poly } = REEF;

  function enamel(g, y0, y1, top, middle, bottom) {
    const paint = g.createLinearGradient(0,y0,0,y1);
    paint.addColorStop(0,top); paint.addColorStop(.36,middle); paint.addColorStop(1,bottom);
    return paint;
  }

  function fill(g, shape, paint, trim, width = 1) {
    g.beginPath(); shape(g); g.closePath(); g.fillStyle=paint; g.fill();
    if (trim) { g.strokeStyle=trim; g.lineWidth=width; g.stroke(); }
  }

  function stroke(g, paint, width, shape) {
    g.beginPath(); shape(g); g.strokeStyle=paint; g.lineWidth=width; g.stroke();
  }

  function glimmer(g,x,y,r,color) {
    g.fillStyle=radial(g,x,y,r,[[0,`${color}b4`],[.38,`${color}3d`],[1,`${color}00`]]);
    g.fillRect(x-r,y-r,r*2,r*2);
  }

  function siphon(g,x,y,dx,dy,bend,girth,color,time,seed) {
    const swing=Math.sin(time*2.4+seed)*bend;
    const points=[];
    for(let k=0;k<=22;k++) {
      const a=k/22;
      points.push([x+dx*a+Math.sin(a*4.6+seed)*swing*a, y+dy*a+Math.sin(a*6.1+seed*.56)*bend*.29*a]);
    }
    const path=()=> { g.moveTo(...points[0]); for(const point of points.slice(1)) g.lineTo(...point); };
    g.lineCap='round';
    stroke(g,'#0f132c9e',girth+3,path);
    stroke(g,`${color}6e`,girth,path);
    stroke(g,`${color}b6`,Math.max(.55,girth*.24),path);
    for(let j=2;j<points.length;j+=3) {
      const [px,py]=points[j];
      const r=(1-j/25)*girth*.34;
      ellipse(g,px,py-1,r+.37,r*.74+.21,`${color}ba`);
      if(j%2===0) ellipse(g,px,py-1,r*.42+.1,r*.34+.1,'#fff4cb9c');
    }
  }

  function fins(g,time,color,scale=1) {
    for(const s of [-1,1]) {
      const flutter=Math.sin(time*6+s*.41)*4*scale;
      fill(g, q=>{q.moveTo(-4,s*4);q.quadraticCurveTo(-14,s*(18+flutter),-31,s*(23+flutter));q.bezierCurveTo(-19,s*(10+flutter),-22,s*3,-20,0);},enamel(g,-21,21,`${color}bb`,`${color}75`,'#242342'),`${color}9a`,.65);
      for(let j=0;j<4;j++) stroke(g,`${color}8a`,.53,q=>{q.moveTo(-9-j*3,s*4);q.quadraticCurveTo(-16-j*2,s*(9+j),-26-j*.8,s*(18+j+flutter));});
    }
  }

  function fish(g,time,color,style) {
    fins(g,time,color);
    const tail=Math.sin(time*7)*5;
    fill(g,q=>{q.moveTo(-12,0);q.quadraticCurveTo(-24,-5,-37,-11+tail);q.quadraticCurveTo(-29,tail-1,-38,11+tail);q.quadraticCurveTo(-23,5,-12,0);},enamel(g,-17,14,color,`${color}80`,'#241d45'),color,.7);
    fill(g,q=>{q.moveTo(-25,0);q.bezierCurveTo(-14,-17,10,-18,21,-7);q.quadraticCurveTo(30,1,21,9);q.bezierCurveTo(7,16,-14,14,-25,0);},enamel(g,-16,17,'#fff1bf',color,'#29213f'),`${color}d8`,.95);
    for(let i=0;i<6;i++) stroke(g,i%2?'#121a30ac':'#fff2d77a',.8,q=>{q.moveTo(-15+i*4,-9-3*Math.sin(i*.59));q.quadraticCurveTo(-19+i*4,1,-12+i*4,9);});
    ellipse(g,13,-3,5.4,4.7,'#281f45');ellipse(g,14,-4,3,2.7,'#fff9c8');ellipse(g,15,-4,1.2,1.6,'#3a2748');
    if(style==='angler') {
      stroke(g,'#efaa94',1.7,q=>{q.moveTo(4,-9);q.bezierCurveTo(5,-24,27,-23,29,-12);});
      glimmer(g,29,-12,16,color);ellipse(g,29,-12,3.6,3.2,'#ffe2a7');
      stroke(g,'#271c30',2.1,q=>{q.moveTo(20,4);q.quadraticCurveTo(25,8,15,10);});
    }
  }

  function ray(g,time,color,bone=false) {
    const flap=5*Math.sin(time*6.4);
    siphon(g,-17,0,-30,2,8,2.3,color,time,1.2);
    fill(g,q=>{q.moveTo(21,0);q.bezierCurveTo(17,-12,-4,-9,-19,-25-flap);q.bezierCurveTo(-26,-22-flap,-17,-9,-25,1);q.bezierCurveTo(-16,10,-26,19+flap,-19,25+flap);q.bezierCurveTo(-7,14,16,12,21,0);},enamel(g,-25,26,bone?'#fff5d2':'#ffdda9',color,'#32243f'),`${color}ec`,1.0);
    for(const side of [-1,1]) {
      for(let i=0;i<5;i++) stroke(g,bone?'#fff3c9d9':'#ffe1ac7a',bone?1.25:.7,q=>{q.moveTo(11-i*4,side*(1.8+i*.6));q.quadraticCurveTo(-4-i*2,side*(6+i*1.7),-18-i*.28,side*(10+i*2.45+flap*.47));});
      ellipse(g,11,side*4.6,3.5,2.1,'#342738');ellipse(g,12,side*4.6,1.8,1.4,'#fff6c0');
    }
  }

  function ribbon(g,time,color,active,boss=false) {
    const count=boss?29:18;
    for(let i=count;i>0;i--) {
      const behind=i*(boss?5.9:3.0);
      const swell=(active?.9:1.35)*Math.sin(i*.43-time*(active?10:6));
      const y=swell*i*(boss?1.60:.68)+Math.sin(i*.21+time*2.4)*i*.31;
      const x=7-behind+(boss?18*Math.sin(i*.16):0);
      const r=(boss?22:8.7)*(1-i/(count+4));
      fill(g,q=>{q.moveTo(x-r*1.56,y);q.quadraticCurveTo(x-r*.67,y-r*1.48,x+r*1.18,y-r*.71);q.quadraticCurveTo(x+r*1.49,y,x+r*1.08,y+r*.79);q.quadraticCurveTo(x-r*.91,y+r*1.13,x-r*1.56,y);},enamel(g,y-r,y+r,'#ffdfa4',color,boss?'#6a273a':'#2a2444'),`${color}e4`,boss?.85:.55);
      if(i%3===0) fill(g,q=>{q.moveTo(x-r*.92,y-r*.47);q.quadraticCurveTo(x-r*.53,y-r*1.57,x-r*.78,y-r*2.37);q.quadraticCurveTo(x+r*.98,y-r*1.57,x+r*.59,y-r*.63);},`${color}55`,`${color}a8`,.6);
      if(i%2===1) ellipse(g,x,y+r*.13,r*.29,r*.22,active?'#fff3ad':'#ffe4af');
    }
    const s=boss?2.15:1;
    g.save();g.scale(s,s);
    fill(g,q=>{q.moveTo(-10,-6);q.bezierCurveTo(-5,-15,10,-15,18,-7);q.quadraticCurveTo(26,-4,26,1);q.quadraticCurveTo(19,5,12,6);q.quadraticCurveTo(9,12,-9,7);},enamel(g,-16,13,'#ffd998',color,'#572740'),`${color}e5`,1.05);
    stroke(g,'#542341',1.8,q=>{q.moveTo(18,2);q.quadraticCurveTo(10,5,4,4);});
    ellipse(g,13,-4,4.4,3.5,'#402743');ellipse(g,14,-4.5,2.4,2.1,active?'#fffad6':'#fff1b7');
    if(boss) for(let i=0;i<4;i++) poly(g,[[16-i*2,3],[15-i*2,7],[14-i*2,4]],'#fff0b7');
    g.restore();
  }

  function bell(g,time,color,style) {
    const spread=Math.sin(time*3.7)*2;
    for(let i=-4;i<=4;i++) siphon(g,i*4,6,i*2,31-Math.abs(i)*1.9+(i%2)*4,8,i%2?2:3,color,time,i);
    fill(g,q=>{q.moveTo(-24-spread,7);q.quadraticCurveTo(-22,-17,-11,-23);q.bezierCurveTo(-4,-29,8,-27,16,-20);q.quadraticCurveTo(24,-13,24+spread,7);q.bezierCurveTo(15,10,12,15,4,11);q.quadraticCurveTo(-6,16,-13,12);q.quadraticCurveTo(-20,11,-24-spread,7);},enamel(g,-27,14,'#f7dcff',color,'#3a285b'),color,1.18);
    for(let i=-4;i<=4;i++) {
      const x=i*4;
      stroke(g,i%2?'#fff1fd77':'#4929629e',i%2?.65:1.4,q=>{q.moveTo(x*.44,-22+Math.abs(i));q.bezierCurveTo(x*.92,-15,x*1.32,-5,x*1.37,7);});
      const y=6-i*i*.10;
      ellipse(g,x*1.22,y,1.8,1.45,i%2?'#ffedd0':'#ffe2fa');
      if(style==='glassjelly') poly(g,[[x-2,y-4],[x,y-9],[x+2,y-4],[x,y]],'#f7f1ffad');
    }
    glimmer(g,0,-7,12,color);ellipse(g,0,-8,4.2,6.2,'#fff2ca');
  }

  function lobster(g,time,color,style) {
    for(const s of [-1,1]) {
      for(let i=0;i<4;i++) {
        const dx=Math.sin(time*12+i)*3;
        stroke(g,'#511d40',4.5,q=>{q.moveTo(-4-i*5,s*6);q.quadraticCurveTo(-11-i*4,s*18,-20-i*4+dx,s*23);});
        stroke(g,color,1.5,q=>{q.moveTo(-4-i*5,s*6);q.quadraticCurveTo(-11-i*4,s*18,-20-i*4+dx,s*23);});
      }
      const pincer=(style==='mantis'?1.24:1)*(6+Math.sin(time*4.1)*3);
      fill(g,q=>{q.moveTo(1,s*8);q.quadraticCurveTo(8,s*21,21,s*22);q.bezierCurveTo(32,s*24,36,s*21,32,s*(18+pincer));q.quadraticCurveTo(28,s*16,23,s*15);q.quadraticCurveTo(30,s*13,34,s*8);q.bezierCurveTo(26,s*3,22,s*5,17,s*10);q.quadraticCurveTo(8,s*5,1,s*8);},enamel(g,-25,26,'#ffd3a2',color,'#503049'),color,.8);
    }
    fill(g,q=>{q.moveTo(-27,0);q.bezierCurveTo(-25,-15,-4,-23,11,-15);q.bezierCurveTo(20,-12,21,10,10,14);q.bezierCurveTo(-5,22,-22,14,-27,0);},enamel(g,-21,22,'#ffe0a9',color,'#472641'),`${color}d9`,1.1);
    for(let i=0;i<5;i++) stroke(g,i%2?'#4e2741':'#ffe3b1b0',1.1,q=>{q.moveTo(-18+i*5,-9-i*.93);q.quadraticCurveTo(-12+i*5,1,-18+i*5,8+i*.95);});
    for(const s of [-1,1]) ellipse(g,12,s*3.6,3.0,2.5,'#fff4ac');
  }

  function puffer(g,time,color,style) {
    const size=15.8+(Math.sin(time*4.1)+1)*2.5;
    for(let i=0;i<14;i++) {
      const a=i*TAU/14;
      const r=size+(i%3===1?9:5);
      fill(g,q=>{q.moveTo(Math.cos(a-.15)*size,Math.sin(a-.15)*size);q.quadraticCurveTo(Math.cos(a+.13)*r,Math.sin(a+.13)*r,Math.cos(a)*r,Math.sin(a)*r);q.quadraticCurveTo(Math.cos(a-.13)*r,Math.sin(a-.13)*r,Math.cos(a+.15)*size,Math.sin(a+.15)*size);},`${color}98`,color,.55);
    }
    ellipse(g,0,1,size,size*.91,enamel(g,-22,20,'#fff1b2',color,'#3d354e'));
    for(let i=0;i<26;i++) {
      const a=i*2.39996,r=(.28+(i%8)/12)*size;
      ellipse(g,Math.cos(a)*r,Math.sin(a)*r,1.1+(i%3)*.3,1.18,style==='spore'?'#ecffc2c6':'#402b4d85');
    }
    ellipse(g,8,-3,4.2,3.4,'#412842');ellipse(g,9,-4,2.4,2,'#fff6d0');
  }

  function squid(g,time,color) {
    for(let i=-4;i<=4;i++) siphon(g,-9,i*2.6,-30-Math.abs(i)*1.4,i*6.8,9,2.7,color,time,i*.8);
    fins(g,time,color,.68);
    fill(g,q=>{q.moveTo(-17,-8);q.quadraticCurveTo(-1,-17,25,0);q.quadraticCurveTo(1,16,-17,8);q.quadraticCurveTo(-12,0,-17,-8);},enamel(g,-17,15,'#ffe1e9',color,'#37315b'),color,.86);
    for(let i=0;i<5;i++) stroke(g,'#fce6ed8d',.8,q=>{q.moveTo(-9+i*3,-7+i*.32);q.quadraticCurveTo(-8+i*3,0,-10+i*3,7-i*.32);});
    ellipse(g,4,-1,4.4,3.4,'#312b4e');ellipse(g,5,-2,2.1,2.1,'#fdf0bc');
  }

  function iris(g,time,color,scale=1) {
    g.save();g.scale(scale,scale);
    const pupil=12+Math.sin(time*3.1)*2.5;
    ellipse(g,0,0,38,31,enamel(g,-28,28,'#f3eeff',color,'#244877'));
    g.save(); g.rotate(Math.sin(time*1.55)*.13);
    ellipse(g,0,0,24,24,'#202449');
    g.globalCompositeOperation='screen';
    for(let i=0;i<72;i++) {
      const a=i*TAU/72, span=18+(i%7)*.93;
      stroke(g,i%4?`${color}a5`:'#f8ffff',i%4?.65:1.12,q=>{q.moveTo(Math.cos(a)*pupil,Math.sin(a)*pupil);q.quadraticCurveTo(Math.cos(a+.16)*18,Math.sin(a+.16)*18,Math.cos(a)*span,Math.sin(a)*span);});
    }
    g.restore();ellipse(g,0,0,pupil,pupil*1.17,'#101332');ellipse(g,-7,-9,5,2.9,'#fff9e6',-.35);
    stroke(g,`${color}b5`,1.3,q=>{q.ellipse(0,0,37.4,30.7,0,0,TAU);});
    g.restore();
  }

  function shoal(g,time,size,phase=0,color='#ffcb84') {
    for(let i=0;i<31;i++) {
      const a=i*2.39996 + time*.83;
      const r=size*(.21+(i%11)*.073);
      const x=Math.cos(a)*r,y=Math.sin(a)*r*.58;
      g.save();g.translate(x,y);g.rotate(a+Math.PI/2+Math.sin(i+time)*.36);
      const f=.7+i%5*.13+phase*.1;
      fill(g,q=>{q.moveTo(-7*f,0);q.quadraticCurveTo(-1*f,-4*f,5*f,0);q.quadraticCurveTo(-1*f,4*f,-7*f,0);},i%4?`${color}d6`:'#fff2c1');
      poly(g,[[-5*f,0],[-10*f,-3*f],[-9*f,3*f]],`${color}9c`);g.restore();
    }
  }

  function drawLantern(g,t,phase,aim) {
    const color=phase===2?'#ff997e':'#ffbd7b';
    glimmer(g,0,0,97,color);
    for(let i=-6;i<=6;i++) siphon(g,i*6.6,8,i*8.8,68-Math.abs(i)*3.1+(i%4)*5,13,3.8+(i%3),color,t,i*.73);
    for(const s of [-1,1]) {
      for(let i=0;i<6;i++) {
        const x=s*(15+i*4.3),y=-13+i*4;
        const tipX=s*(31+i*6.4),tipY=-57+i*4+Math.sin(t*2+i)*3;
        fill(g,q=>{q.moveTo(x*.63,y+15);q.bezierCurveTo(x*1.03,y-17,tipX-s*3,tipY+13,tipX,tipY);q.bezierCurveTo(tipX+s*9,tipY+13,x*1.19,y+6,x,y+15);},enamel(g,-65,27,'#ffca92','#b76068','#352246'),'#ffc49da8',.95);
        stroke(g,'#ffd7a070',.68,q=>{q.moveTo(x,y+9);q.quadraticCurveTo(x*1.18,y-6,tipX,tipY);});
      }
    }
    fill(g,q=>{q.moveTo(-44,14);q.bezierCurveTo(-55,-4,-35,-47,-4,-49);q.bezierCurveTo(28,-53,45,-25,49,4);q.quadraticCurveTo(42,32,24,26);q.quadraticCurveTo(12,40,0,33);q.quadraticCurveTo(-13,41,-24,26);q.quadraticCurveTo(-40,29,-44,14);},enamel(g,-51,35,'#ffdfaf','#c78477','#4c284f'),'#ffcc95',1.03);
    for(let i=-9;i<=9;i++) {
      const x=i*4.65,a=Math.abs(i)/9;
      stroke(g,i%2?'#ffe6b989':'#572b52a0',i%2?.70:1.55,q=>{q.moveTo(x,18+(1-a)*10);q.bezierCurveTo(x*1.19,-5,x*.87,-25,x*.44,-46+a*14);});
      for(let j=0;j<6;j++) ellipse(g,x*(1-j*.08),17-j*9.1+(a*6)+Math.sin(i+j)*2,(1-a)*1.45+.29,.52,'#fff0bead');
    }
    for(let i=-7;i<=7;i++) ellipse(g,i*5.4,30-i*i*.29,2.2,1.5,i%3?'#fff0a8':'#ff9983');
    glimmer(g,0,-9,30,color);
    iris(g,t,color,.34+(aim?.08:0));
  }

  function drawDredge(g,t,phase,aim) {
    const color=phase===2?'#ffe494':'#e6a47c';
    glimmer(g,0,0,102,'#fc946e');
    for(let i=0;i<11;i++) {
      const a=(i/10)*Math.PI*1.17-.26;
      siphon(g,Math.cos(a)*28,Math.sin(a)*25+12,Math.cos(a)*79,Math.sin(a)*60+12,18,6+i%3,color,t,i*.72);
    }
    for(const s of [-1,1]) {
      fill(g,q=>{q.moveTo(s*16,-22);q.quadraticCurveTo(s*56,-27,s*62,0);q.quadraticCurveTo(s*52,30,s*21,24);q.quadraticCurveTo(s*29,2,s*16,-22);},enamel(g,-27,27,'#ffdc98','#ac786d','#342b48'),color,1.2);
      for(let j=0;j<8;j++) ellipse(g,s*(38+j*2.35),Math.sin(j/7*2.8)*14-5,2,1.4,'#ffd3a2a5');
    }
    ellipse(g,0,-6,40,43,enamel(g,-46,38,'#f8cf9d','#a57d73','#312848'));
    ellipse(g,0,-4,31,33,'#52384d');
    stroke(g,'#eec39c',2,q=>q.ellipse(0,-4,35,37,0,0,TAU));
    for(let i=0;i<19;i++) {const a=i*TAU/19;ellipse(g,Math.cos(a)*35,Math.sin(a)*37-4,1.9,1.9,i%2?'#ffd6a1':'#422f42');}
    glimmer(g,0,-6,36,phase===1?'#ff9c74':'#8af9dd');
    ellipse(g,0,-8,24,25,enamel(g,-35,18,'#d7e8cc','#55828a','#242640'));
    fill(g,q=>{q.moveTo(-19,-4);q.quadraticCurveTo(0,-18,19,-4);q.quadraticCurveTo(1,7,-19,-4);},phase===2?'#fff1ad':'#c6f9ca','#243d4c',1.15);
    ellipse(g,0,-4,aim?8:5,7,'#3c2845');
    for(let i=-3;i<=3;i++) stroke(g,'#f4c1908a',1.24,q=>{q.moveTo(i*5,20);q.lineTo(i*6,32);});
  }

  function drawVesper(g,t,phase,aim) {
    const color=phase===2?'#ffd0fb':'#c6b0ff';
    glimmer(g,0,0,128,color);
    for(let i=-3;i<=3;i++) siphon(g,i*8,13,i*16,77-Math.abs(i)*8,16,2.2+i%2,color,t,i);
    for(const s of [-1,1]) {
      const rise=Math.sin(t*3.1+s*.4)*9;
      fill(g,q=>{q.moveTo(0,-21);q.bezierCurveTo(s*24,-58,s*67,-33,s*108,-42+rise);q.bezierCurveTo(s*87,-11,s*68,20,s*33,27);q.quadraticCurveTo(s*13,30,0,10);},enamel(g,-59,33,'#ffe1fa',`${color}ad`,'#413269ba'),`${color}fa`,1.2);
      for(let i=0;i<9;i++) {
        const x=s*(19+i*9.2),y=-32+rise*(.2+i*.10);
        stroke(g,i%3?'#e2effdc0':'#765bc8',i%3?.9:2,q=>{q.moveTo(s*6,9-i*1.9);q.bezierCurveTo(s*(22+i*4),23-i*4,x*.82,y+12,x,y);});
        ellipse(g,x*.71,Math.sin(i*.7)*13,1.8+(i%3)*.4,1.44,'#fff2e7');
      }
    }
    fill(g,q=>{q.moveTo(0,-48);q.bezierCurveTo(-6,-41,-20,-13,-19,8);q.quadraticCurveTo(-14,33,0,35);q.quadraticCurveTo(16,31,20,10);q.bezierCurveTo(22,-15,8,-40,0,-48);},enamel(g,-46,34,'#fff3ee',color,'#3f306c'),color,1.35);
    for(const s of [-1,1]) poly(g,[[0,-40],[s*14,-8],[s*6,16],[0,32]],s===1?'#a984ee99':'#fff3f783');
    ellipse(g,0,-8,aim?7:5.2,12,'#fff1e8');
  }

  function drawOssuary(g,t,phase,aim) {
    const ivory=phase===2?'#ffe4a8':'#e6edc1';
    glimmer(g,0,0,126,'#a7edbb');
    for(let i=-5;i<=5;i++) siphon(g,i*6,20,i*9,65-Math.abs(i)*4,11,3,ivory,t,i*.76);
    for(const s of [-1,1]) {
      const ax=s*(71+Math.sin(t*2)*7);
      fill(g,q=>{q.moveTo(s*15,-18);q.bezierCurveTo(s*44,-28,ax,-42,ax+s*17,-24);q.bezierCurveTo(ax+s*6,-1,s*54,42,s*17,22);q.quadraticCurveTo(s*26,0,s*15,-18);},'#53676b77','#c8deb5aa',1.29);
      for(let i=0;i<9;i++) stroke(g,i%2?'#9fb499d6':'#edf2c3bf',i%2?1.25:2.75,q=>{q.moveTo(s*(18+i*2.6),-15+i*.78);q.quadraticCurveTo(s*(25+i*6.4),-34+i*4,s*(27+i*5.7),18+i*1.21);});
    }
    fill(g,q=>{q.moveTo(0,-54);q.bezierCurveTo(-39,-53,-49,-28,-44,-3);q.quadraticCurveTo(-35,19,-27,22);q.lineTo(-20,30);q.quadraticCurveTo(0,43,20,30);q.lineTo(27,22);q.bezierCurveTo(58,11,63,-53,0,-54);},enamel(g,-54,36,'#fff5cc',ivory,'#59707a'),'#f2ebad',1.2);
    for(const s of [-1,1]) {
      ellipse(g,s*21,-11,13.5,11,'#2a2f4d',s*.22);glimmer(g,s*20,-11,11,'#adf9ab');ellipse(g,s*20,-11,aim?5.8:4,5.9,'#e3ffad');
      stroke(g,'#8b8f90',1,q=>{q.moveTo(s*4,-49);q.quadraticCurveTo(s*16,-29,s*35,-33);q.lineTo(s*37,-25);});
    }
    ellipse(g,0,21,20,aim?13:6,'#372c46');
    for(let i=-4;i<=4;i++) poly(g,[[i*4-1.7,17],[i*4+1.6,17],[i*4,23+(i%3)*1.2]],'#f9e8b1');
  }

  function drawEye(g,t,phase,aim) {
    const color=phase===2?'#89fbdc':'#9ed5ff';
    glimmer(g,0,0,111,color);
    for(let i=0;i<15;i++) {
      const a=i*TAU/15+t*.25;
      const r=92+13*Math.sin(t*2.2+i*1.8);
      siphon(g,Math.cos(a)*21,Math.sin(a)*17,Math.cos(a+.39)*r,Math.sin(a+.39)*r,12,4+(i%4)*.6,i%3?color:'#b79cfa',t,i*.54);
    }
    for(let i=0;i<10;i++) {
      const a=i*TAU/10 + t*.12;
      g.save();g.rotate(a);
      fill(g,q=>{q.moveTo(14,-12);q.bezierCurveTo(36,-20,67,-13,56,0);q.bezierCurveTo(58,13,35,26,14,12);},enamel(g,-22,24,'#ebc9fb','#8d81c5','#26244c'),`${color}b8`,.9);
      stroke(g,'#d1c0ff9a',.88,q=>{q.moveTo(27,-9);q.quadraticCurveTo(51,-13,54,0);q.quadraticCurveTo(49,11,27,10);});g.restore();
    }
    iris(g,t,color,aim?1.11:1.0);
  }

  function boss(g,index,time,phase,aim) {
    g.save();
    if(index===0) drawLantern(g,time,phase,aim);
    if(index===1) drawDredge(g,time,phase,aim);
    if(index===2) drawVesper(g,time,phase,aim);
    if(index===3) {g.translate(33,0);g.rotate(-.24+Math.sin(time*1.8)*.28);glimmer(g,-24,0,127,'#ff8054');ribbon(g,time,phase===2?'#ff775f':'#ffa268',aim,true);}
    if(index===4) drawOssuary(g,time,phase,aim);
    if(index===5) drawEye(g,time,phase,aim);
    g.restore();
  }

  function creature(g,kind,time,active) {
    const { draw, color } = BIOMES.fauna[kind];
    if(draw==='ray'||draw==='bone') ray(g,time,color,draw==='bone');
    if(draw==='eel') ribbon(g,time,color,active);
    if(draw==='bell') bell(g,time,color,kind);
    if(draw==='fish') fish(g,time,color,kind);
    if(draw==='crab') lobster(g,time,color,kind);
    if(draw==='puffer') puffer(g,time,color,kind);
    if(draw==='squid') squid(g,time,color);
    if(draw==='eye') {for(let i=-3;i<=3;i++) siphon(g,-7,i*3,-25,i*7,6,2,color,time,i); iris(g,time,color,.53);}
    if(draw==='shoal') shoal(g,time,37,0,color);
  }

  return { boss, creature, shoal };
})();

'use strict';

const SPECTACLE = (() => {
  const { TAU, clamp } = DIVE;
  const { ellipse, radial, poly } = REEF;

  function sectorPath(g,h) {
    const { a, b, radius, width, angle, spread } = h;
    g.beginPath();
    if (h.shape === 'lane') {
      const theta = Math.atan2(b.y-a.y,b.x-a.x);
      const normal=theta+Math.PI/2, opposite=theta-Math.PI/2;
      const dx = Math.cos(normal)*width/2, dy = Math.sin(normal)*width/2;
      g.moveTo(a.x+dx,a.y+dy);g.lineTo(b.x+dx,b.y+dy);
      g.arc(b.x,b.y,width/2,normal,opposite,true);g.lineTo(a.x-dx,a.y-dy);
      g.arc(a.x,a.y,width/2,opposite,normal,true);g.closePath();
    } else if (h.shape === 'cone') {
      g.moveTo(a.x,a.y);g.arc(a.x,a.y,radius,angle-spread/2,angle+spread/2);g.closePath();
    } else if (h.shape === 'disk') g.arc(a.x,a.y,radius,0,TAU);
    else {
      g.arc(a.x,a.y,radius+width/2,0,TAU);
      g.moveTo(a.x+radius-width/2,a.y);g.arc(a.x,a.y,radius-width/2,0,TAU,true);
    }
  }

  function beam(g,h,time,alpha) {
    const dx=h.b.x-h.a.x,dy=h.b.y-h.a.y,length=Math.hypot(dx,dy);
    for(let filament=0;filament<3;filament++) {
      const steps=Math.ceil(length/34);
      g.beginPath();g.moveTo(h.a.x,h.a.y);
      for(let i=1;i<steps;i++) {
        const gap=Math.sin(i*.83+time*58+filament*2.1)*h.width*(filament===1?.22:.33);
        g.lineTo(h.a.x+dx*i/steps-dy/length*gap,h.a.y+dy*i/steps+dx/length*gap);
      }
      g.lineTo(h.b.x,h.b.y);g.globalAlpha=alpha*(filament===1?.86:.54);
      g.strokeStyle=filament===1?'#fff4d8':h.color;g.lineWidth=filament===1?2.55:1.35;g.stroke();
    }
  }

  function attackTexture(g, h, map, at, time) {
    const { a, b, radius=0 } = h;
    const reach = b ? Math.hypot(b.x-a.x,b.y-a.y) : radius;
    const direction = b ? Math.atan2(b.y-a.y,b.x-a.x) : h.angle || time*.38;
    const power=1-at;
    g.save();sectorPath(g,h);g.clip();g.globalCompositeOperation='screen';
    for(let i=0;i<28;i++) {
      const key=i*2.39996;
      const streak=(i*.417+at*(.58+map*.035))%1;
      const angle=key+(map===5?at*3:0);
      let x,y;
      if(b) {
        const shift=Math.sin(key)*h.width*.5;
        x=a.x+(b.x-a.x)*streak-Math.sin(direction)*shift;
        y=a.y+(b.y-a.y)*streak+Math.cos(direction)*shift;
      } else {
        const radial=h.shape==='ring'?radius+Math.sin(key)*h.width*.41:radius*(streak*.84+.17);
        x=a.x+Math.cos(angle)*radial;y=a.y+Math.sin(angle)*radial;
      }
      g.globalAlpha=power*(.44+(i%4)*.13);
      if(map===0) fishSilhouette(g,x,y,b?direction:angle,1.2+i%4*.18,i%3?h.color:'#fff5c4');
      if(map===1 || map===3) {
        const head=2+i%3, tail=10+i%9+reach*.017;
        const axis=map===3&&!b?-Math.PI/2+Math.sin(key)*.46:direction;
        ellipse(g,x-Math.cos(axis)*head,y-Math.sin(axis)*head,tail,head*.87,map===3?'#ffc078':'#ffe1aa',axis);
        ellipse(g,x,y,head*1.75,head*.68,'#ffffd1',axis);
      }
      if(map===2) {
        const k=3+i%5;
        poly(g,[[x-k,y],[x,y-k*2.6],[x+k,y],[x,y+k*1.5]],i%3?'#c4caff':'#fff1ff');
      }
      if(map===4) {
        g.beginPath();g.ellipse(x,y,5+i%6,2.6,direction+Math.sin(key),0,Math.PI*1.3);
        g.strokeStyle='#f4edbd';g.lineWidth=i%4===0?2.2:1.15;g.stroke();
      }
      if(map===5) {
        const k=6+i%8;
        g.beginPath();g.moveTo(x-k,y-k);g.quadraticCurveTo(x+k,y-7,x-k*.74,y+k);g.lineWidth=i%4===0?2.4:1.24;g.strokeStyle=i%2?'#a8ffee':'#e0bcff';g.stroke();
      }
    }
    g.restore();
  }

  function dangerMarks(g,world,time) {
    g.save();g.lineJoin='round';
    for(const h of world.hazards) {
      const left=h.until-world.clock;
      if(left>h.warning) continue;
      const phase=left>0?1-left/h.warning:clamp(-left/h.duration,0,1);
      sectorPath(g,h);
      if(left>0) {
        const warning=h.boss?'#ffc27d':'#ffaf9d';
        g.globalAlpha=.14+phase*.10;g.fillStyle=warning;g.fill();
        g.globalAlpha=.58+phase*.35;g.strokeStyle=warning;g.lineWidth=h.boss?1.7:1.35;g.setLineDash(h.boss?[9,6]:[5,5]);g.lineDashOffset=-time*20;g.stroke();g.setLineDash([]);
        if(h.shape==='disk'||h.shape==='ring') {
          g.beginPath();g.arc(h.a.x,h.a.y,h.shape==='ring'?h.radius:h.radius*(.35+.63*phase),-Math.PI/2,-Math.PI/2+phase*TAU);
          g.lineWidth=h.boss?3.0:2.1;g.stroke();
          if(h.shape==='disk') {
            g.beginPath();g.moveTo(h.a.x-7,h.a.y);g.lineTo(h.a.x+7,h.a.y);g.moveTo(h.a.x,h.a.y-7);g.lineTo(h.a.x,h.a.y+7);g.lineWidth=1.35;g.stroke();
          }
        }
        if(h.shape==='lane') {
          const a = Math.atan2(h.b.y-h.a.y,h.b.x-h.a.x);
          const d = Math.hypot(h.b.x-h.a.x,h.b.y-h.a.y);
          for(let step=38;step<Math.min(d,1600);step+=57) {
            const x=h.a.x+Math.cos(a)*step,y=h.a.y+Math.sin(a)*step;
            g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(-5,-4);g.lineTo(0,0);g.lineTo(-5,4);g.stroke();g.restore();
          }
        }
      } else {
        const power=1-phase;
        g.globalAlpha=.16+power*.37;g.fillStyle=h.color;g.fill();
        g.globalAlpha=.19+power*.79;g.strokeStyle='#fff2c6';g.lineWidth=1.55+power*3.4;g.stroke();
        if(h.shape==='lane') beam(g,h,time,power);
        if(h.boss) attackTexture(g,h,world.mapIndex,phase,time);
        if(h.shape==='disk'||h.shape==='ring') {
          const radius=h.radius*(.51+phase*.49);
          g.globalAlpha=power;
          for(let i=0;i<(h.boss?21:10);i++) {
            const angle=i*2.39996;
            const x=h.a.x+Math.cos(angle)*radius*(.27+(i%7)*.11),y=h.a.y+Math.sin(angle)*radius*(.27+(i%7)*.11);
            ellipse(g,x,y,1.8+(i%3),1.3,'#fff2cf',angle);
          }
        }
      }
    }
    g.restore();
  }

  function fishSilhouette(g,x,y,angle,size,color) {
    g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size);
    g.beginPath();g.moveTo(8,0);g.quadraticCurveTo(0,-5,-7,-.9);g.lineTo(-12,-4);
    g.lineTo(-10,0);g.lineTo(-12,4);g.lineTo(-7,1);g.quadraticCurveTo(1,4.7,8,0);
    g.fillStyle=color;g.fill();g.restore();
  }

  function fishCloud(g,x,y,time,amount,into,color,count) {
    g.save();
    for(let i=0;i<count;i++) {
      const angle=i*2.39996 + time*.61, radius=29+(i%19)*13.8;
      const at=into?1-amount:amount;
      const swing=angle+at*2.2+Math.sin(time*.8+i)*.09;
      const offset=16+radius*at;
      const offsetY=(into?-1:1)*Math.pow(at,1.8)*86;
      g.globalAlpha=into ? .44+.39*amount : .82*(1-amount);
      const ink=i%8===0?color:i%3?'#112a37':'#365261';
      fishSilhouette(g,x+Math.cos(swing)*offset,y+Math.sin(swing)*offset*.54+offsetY,swing+(into?Math.PI:.24),(.58+(i%5)*.18)*(into?1:.91-amount*.43),ink);
    }
    g.restore();
  }

  function arrival(g,world,boss,time) {
    const at=clamp(1-boss.telegraph/boss.intro,0,1);
    const {x,y}=boss;
    const color=world.map.color;
    if(world.mapIndex===0) fishCloud(g,x,y,time,at,true,color,96);
    g.save();g.globalAlpha=.32+at*.53;
    for(let i=0;i<4;i++) {
      g.beginPath();g.ellipse(x,y,(66+i*28)*(1.46-at*.43),(33+i*12)*(1.63-at*.48),0,time*.77+i,time*.77+i+4.4);
      g.lineWidth=1.3+i*.4;g.strokeStyle=`${color}${i%2?'78':'ac'}`;g.stroke();
    }
    g.fillStyle=radial(g,x,y,150,[[0,`${color}8f`],[1,`${color}00`]]);g.fillRect(x-150,y-150,300,300);
    g.restore();
  }

  function wreck(g,world,time) {
    const dead=world.wreck;
    if (!dead) return;
    const t=clamp((world.clock-dead.start)/dead.duration,0,1);
    const {x,y}=dead;
    const paint=world.map.color;
    if(world.mapIndex===0) fishCloud(g,x,y,time,t,false,paint,146);
    g.save();
    if(world.mapIndex>0) for(let i=0;i<48;i++) {
      const a=i*2.39996+time*.2, r=(19+i%11*14)*(Math.sin(t*Math.PI/2)*1.74+.14);
      const dx=x+Math.cos(a)*r,dy=y+Math.sin(a)*r*.64+t*t*88;
      g.globalAlpha=(1-t)*.87;
      const size=(2.5+i%5)*Math.max(.1,1-t);
      poly(g,[[dx-size,dy],[dx,dy-size*1.8],[dx+size,dy],[dx,dy+size]],`${paint}${i%2?'ad':'62'}`);
    }
    g.globalAlpha=Math.max(0,1-t*2.2);
    g.translate(x,y+t*t*64);g.scale(1.13-t*.54,1.13-t*.52);g.rotate(t*.7);
    FAUNA_ART.boss(g,world.mapIndex,time,2,false);
    g.restore();
  }

  function dissolvedShoal(g,world,time) {
    const trail=world.dissolve;
    if (!trail) return;
    const at=(world.clock-trail.time)/trail.duration;
    if(at<1) fishCloud(g,trail.x,trail.y,time,at,false,trail.color,trail.count);
  }

  function portal(g,world,time,reduced) {
    const ride=world.portal;
    if(!ride) return;
    const { x,y } = ride.entering?ride.entry:ride.exit;
    const at=ride.progress;
    const strength=(ride.entering ? 1-at*.81 : .28+at*.72);
    const spin=reduced ? .25 : time;
    const color=world.map.colors[4];
    g.save();g.globalCompositeOperation='screen';
    const radius=191;
    g.globalAlpha=.25+.62*strength;
    g.fillStyle=radial(g,x,y,radius,[[0,'#ddfff18f'],[.16,`${color}9f`],[.52,`${color}34`],[1,`${color}00`]]);
    g.fillRect(x-radius,y-radius,radius*2,radius*2);
    for(let i=0;i<10;i++) {
      const r=(39+i*7)*(strength*.42+.62), theta=spin*(1+i*.11)+i*1.64;
      g.beginPath();g.ellipse(x,y,r*.64,r*1.28,.19,theta,theta+3.8);
      g.strokeStyle=i%3===0?'#ecfff0':color;g.lineWidth=i%3===0?2.95:1.13;
      g.globalAlpha=strength*(1-i*.064);g.stroke();
    }
    for(let i=0;i<67;i++) {
      const a=i*2.39996+spin*(1+i%3*.14),r=21+(i%21)*5.4;
      const dx=x+Math.cos(a)*r*.60,dy=y+Math.sin(a)*r;
      g.globalAlpha=strength*(.32+i%4*.13);
      ellipse(g,dx,dy,i%4===0?2.65:1.16,i%4===0?2.27:.72,i%5===0?'#ffffff':color,a);
    }
    g.restore();
  }

  return { dangerMarks, arrival, wreck, dissolvedShoal, portal };
})();

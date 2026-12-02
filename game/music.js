'use strict';

const SCORE = (() => {
  // Semitone motifs are shared by calm and battle arrangements of each original suite.
  const suites = [
    { title: 'Procession of the Shoal', root: 38, pace: [82,141], bar: 8, theme:[0,7,10,12,10,7,3,5,0,7,12,14,15,14,10,7], chords:[0,-2,-4,3], third:[3,3,3,3], voice:'cello', ally:'horn', air:'choir', drum:[0,4,6], accents:[2,5,7] },
    { title: 'Bell of the Drowned Fleet', root: 35, pace: [75,136], bar: 8, theme:[0,2,5,7,9,5,2,-2,0,7,9,12,10,9,5,2], chords:[0,-3,2,-5], third:[3,4,3,3], voice:'reed', ally:'brass', air:'organ', drum:[0,3,4], accents:[2,6,7] },
    { title: 'A Thousand Refractions', root: 41, pace: [95,149], bar: 8, theme:[0,12,7,14,5,12,9,16,7,14,11,17,9,16,14,19], chords:[0,5,2,7], third:[4,4,3,4], voice:'glass', ally:'bow', air:'glass', drum:[0,4,7], accents:[2,3,6] },
    { title: 'Breath Below the Fault', root: 36, pace: [99,166], bar: 8, theme:[0,1,0,6,7,6,3,1,0,7,6,10,13,12,7,3], chords:[0,1,-5,3], third:[3,3,3,4], voice:'bow', ally:'brass', air:'drone', drum:[0,2,4,5,7], accents:[1,3,6] },
    { title: 'The Ivory Requiem', root: 40, pace: [72,121], bar: 12, theme:[0,3,5,10,7,5,3,0,-2,0,5,12,10,7,3,2], chords:[0,-2,5,-5], third:[3,4,3,3], voice:'choir', ally:'reed', air:'bow', drum:[0,3,6,9], accents:[2,5,8,11] },
    { title: 'The Eye Without a Night', root: 33, pace: [86,158], bar: 7, theme:[0,8,7,13,12,6,3,11,7,15,13,8,6,19,12,3], chords:[0,3,-1,6], third:[3,3,4,3], voice:'pluck', ally:'organ', air:'choir', drum:[0,3,5], accents:[2,4,6] },
  ];

  const instruments = {
    cello:  { partials:[1,.58,.29,.30,.12,.08,.03], attack:.083, release:.42, cutoff:1400, tremolo:.42 },
    horn:   { partials:[1,.76,.43,.19,.10,.09,.06], attack:.043, release:.36, cutoff:2050, tremolo:.49 },
    reed:   { partials:[1,.24,.61,.09,.29,.07,.08], attack:.055, release:.40, cutoff:2130, tremolo:.36 },
    brass:  { partials:[1,.81,.64,.48,.30,.24,.13], attack:.045, release:.31, cutoff:2400, tremolo:.41 },
    glass:  { partials:[1,.10,.15,.06,.26,.03,.14], attack:.007, release:.56, cutoff:3780, tremolo:.04 },
    bow:    { partials:[1,.62,.48,.40,.18,.15,.09], attack:.066, release:.48, cutoff:1900, tremolo:.56 },
    choir:  { partials:[1,.33,.19,.38,.35,.06,.08], attack:.17, release:.54, cutoff:1310, tremolo:.23 },
    organ:  { partials:[1,.43,.35,.06,.11,.20,.09], attack:.048, release:.45, cutoff:1960, tremolo:.19 },
    drone:  { partials:[1,.22,.15,.11,.04,.02], attack:.21, release:.58, cutoff:900, tremolo:.29 },
    pluck:  { partials:[1,.51,.40,.14,.18,.08,.07], attack:.011, release:.37, cutoff:2450, tremolo:.09 },
  };

  const freq = midi => 440 * 2 ** ((midi - 69) / 12);

  class TrenchScore {
    constructor() {
      this.map = 0;
      this.scene = 'quiet';
      this.phase = 0;
      this.step = 0;
      this.nextBeat = 0;
      this.waves = new Map();
      this.noise = null;
    }

    connect(context, destination) {
      this.context = context;
      this.destination = destination;
      this.track = context.createGain();
      this.track.gain.value = 1;
      this.track.connect(destination);
      const tail = context.createDelay(.6);
      tail.delayTime.value = .205;
      const swell = context.createGain(); swell.gain.value = .135;
      const tone = context.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1400;
      tail.connect(tone).connect(swell).connect(destination);
      this.echo = tail;
    }

    note(name, midi, when, duration, volume, pan=0) {
      const context=this.context;
      if(!context) return;
      const spec=instruments[name];
      if(!this.waves.has(name)) {
        const harmonics=new Float32Array([0,...spec.partials]);
        this.waves.set(name,context.createPeriodicWave(new Float32Array(harmonics.length),harmonics));
      }
      const oscillator=context.createOscillator(), amp=context.createGain(), color=context.createBiquadFilter();
      oscillator.setPeriodicWave(this.waves.get(name));
      oscillator.frequency.value=freq(midi);
      oscillator.detune.value=(midi%3-1)*2.8;
      color.type='lowpass'; color.frequency.setValueAtTime(spec.cutoff,when);
      color.frequency.exponentialRampToValueAtTime(spec.cutoff*.71,when+duration+spec.release);
      const peak=when+Math.min(spec.attack,duration*.49), sustain=when+duration;
      amp.gain.setValueAtTime(.0001,when);
      amp.gain.exponentialRampToValueAtTime(volume,peak);
      amp.gain.exponentialRampToValueAtTime(volume*.63,sustain);
      amp.gain.exponentialRampToValueAtTime(.0001,sustain+spec.release);
      const spatial=context.createStereoPanner(); spatial.pan.value=pan;
      oscillator.connect(color).connect(amp).connect(spatial);
      spatial.connect(this.track); spatial.connect(this.echo);
      if(spec.tremolo>.15 && duration>.35) {
        const vibrato=context.createOscillator(), depth=context.createGain();
        vibrato.frequency.value=4.8+spec.tremolo;depth.gain.value=spec.tremolo*9;
        vibrato.connect(depth).connect(oscillator.detune);vibrato.start(when);vibrato.stop(sustain+spec.release+.01);
      }
      oscillator.start(when); oscillator.stop(sustain+spec.release+.02);
    }

    drum(when, type, volume) {
      const context=this.context;
      if(!context) return;
      const gain=context.createGain();
      const body=type==='floor'||type==='taiko';
      const length=body ? (type==='floor'?.47:.24) : type==='wash' ? .74 : .12;
      gain.gain.setValueAtTime(.0001,when);
      gain.gain.exponentialRampToValueAtTime(volume,when+.013);
      gain.gain.exponentialRampToValueAtTime(.0001,when+length);
      if(body) {
        const oscillator=context.createOscillator(); oscillator.type='triangle';
        oscillator.frequency.setValueAtTime(type==='floor'?126:195,when);
        oscillator.frequency.exponentialRampToValueAtTime(type==='floor'?37:53,when+length*.68);
        oscillator.connect(gain);oscillator.start(when);oscillator.stop(when+length+.02);
      } else {
        if(!this.noise) {
          this.noise=context.createBuffer(1,context.sampleRate,context.sampleRate);
          const data=this.noise.getChannelData(0);
          let seed=741563;
          for(let i=0;i<data.length;i++) {seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=2*seed/4294967296-1;}
        }
        const source=context.createBufferSource(),filter=context.createBiquadFilter();
        source.buffer=this.noise;filter.type='bandpass';filter.frequency.value=type==='wash'?2250:4700;filter.Q.value=.86;
        source.connect(filter).connect(gain);source.start(when);source.stop(when+length+.01);
      }
      gain.connect(this.track);
    }

    setScene(scene, map = this.map) {
      this.scene=scene;
      this.map=map;
      this.phase=0;
      this.step=0;
      const now=this.context?.currentTime ?? 0;
      this.nextBeat=now+.045;
      if(scene==='rise') this.riser(now+.025);
      if(scene==='coda') this.coda(now+.018);
    }

    riser(at) {
      const s=suites[this.map];
      this.drum(at,'floor',.13);
      for(let i=0;i<5;i++) {
        const offset=i*.213;
        this.note(s.air,s.root+12+s.theme[i],at+offset,.45+i*.045,.075+i*.027,(i-2)*.18);
        if(i>1) this.drum(at+offset,'taiko',.07+i*.022);
      }
      this.drum(at+.77,'wash',.11);
    }

    coda(at) {
      const s=suites[this.map];
      this.drum(at,'floor',.33);this.drum(at+.39,'taiko',.17);this.drum(at+1.01,'wash',.10);
      [s.theme[0]+12,s.theme[3]+12,s.theme[1]+12,24].forEach((note,i)=> {
        this.note(s.ally,s.root+note,at+[0,.24,.57,.99][i],i===3?1.04:.29, i===3?.14:.19,i%2?.23:-.22);
      });
      for(const [i,interval] of [0,7,12,s.third[0]+12].entries()) {
        this.note(s.air,s.root+interval,at+.94,1.16+i*.03,.071,(i-1.5)*.32);
      }
      this.note('drone',s.root-12,at,.93,.22,0);
    }

    tick() {
      if(!this.context || !['dive','battle'].includes(this.scene)) return;
      const now=this.context.currentTime;
      if(this.nextBeat<now-.11) this.nextBeat=now+.032;
      const s=suites[this.map], battle=this.scene==='battle';
      const pace=s.pace[battle?1:0]+(battle?this.phase*5:0);
      const interval=60/pace/(s.bar===12?3:2);
      while(this.nextBeat<now+.085) {
        const absolute=this.step++, beat=absolute%s.bar, bar=Math.floor(absolute/s.bar)%s.chords.length;
        const at=this.nextBeat, chord=s.root+s.chords[bar];
        const note = (name,pitch,duration,level,pan=0,delay=0) => this.note(name,pitch,at+delay,duration,level,pan);
        if(beat===0) {
          note('drone',chord-12,interval*s.bar*.88,battle?.22:.105);
          [0,s.third[bar],7].forEach((pitch,i)=> note(s.air,chord+pitch+12,interval*s.bar*.84,battle?.082:.045,(i-1)*.43));
          if(battle&&bar===0) this.drum(at,'wash',.17+this.phase*.03);
        }
        if((battle&&s.drum.includes(beat))||(!battle&&beat===0&&bar%2===0)) this.drum(at,beat===0?'floor':'taiko',battle?.24+this.phase*.033:.071);
        if(battle&&s.accents.includes(beat)) this.drum(at,'hat',.079+this.phase*.02);
        const melodic=battle ? beat%2!==1 || this.phase>0 || beat===s.bar-1 : beat===0 || beat===Math.floor(s.bar*.57);
        if(melodic) {
          const index = (bar * 4 + Math.floor(beat*(battle?.87:.50))) % s.theme.length;
          const pitch = s.root + 12 + s.theme[index];
          note(s.voice,pitch,interval*(battle?1.53:2.3),battle?.164:.086,-.22);
          if(battle) {
            note(s.ally,pitch+(beat%4===0?-12:7),interval*1.74,.113+this.phase*.021,.36,.022);
            if(beat%2===0) note(this.map===2?'glass':'cello',chord+(beat%4===0?0:7),interval*1.28,.118,.08);
          }
        }
        if((battle||this.map===2||this.map===5)&&beat%2===1) {
          const counter=chord+[12,19,24,15,22][(beat+bar)%5];
          note(this.map===4?'choir':'pluck',counter,interval*.81,battle?.076:.038,.54);
        }
        this.nextBeat+=interval;
      }
    }
  }

  return { TrenchScore, suites };
})();

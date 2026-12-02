'use strict';

class DiveAudio {
  constructor(enabled) {
    this.enabled = enabled;
    this.context = null;
    this.playing = false;
    this.drafting = false;
    this.score = new SCORE.TrenchScore();
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const context = new Audio();
      this.context = context;
      this.master = context.createGain();
      this.master.gain.value = .63;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -16;
      this.master.connect(limiter).connect(context.destination);
      this.fx = context.createGain();
      this.fx.gain.value = .68;
      this.fx.connect(this.master);
      this.music = context.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.master);
      this.score.connect(context,this.music);
      this.startAmbience();
      this.setPlaying(this.playing);
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.unlock();
    if (this.context) this.master.gain.setTargetAtTime(this.enabled ? .63 : 0, this.context.currentTime, .04);
    return this.enabled;
  }

  setPlaying(playing) {
    this.playing = playing;
    if (!this.context) return;
    const now = this.context.currentTime;
    this.music.gain.setTargetAtTime(playing ? this.drafting ? .50 : .78 : 0, now, .11);
    this.ambienceLevel();
  }

  startAmbience() {
    const context=this.context;
    this.ambience=context.createGain(); this.ambience.gain.value=0;
    const flow=context.createBufferSource(), low=context.createBiquadFilter(), high=context.createBiquadFilter();
    flow.buffer=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
    const data=flow.buffer.getChannelData(0);
    let random=91404, moving=0;
    for(let i=0;i<data.length;i++) {
      random=(Math.imul(random,1664525)+1013904223)>>>0;
      moving=moving*.962+(random/2147483648-1)*.074;
      data[i]=moving*(.79+.21*Math.sin(i/data.length*Math.PI*2));
    }
    low.type='lowpass';low.frequency.value=390;
    high.type='highpass';high.frequency.value=48;
    flow.loop=true;flow.connect(low).connect(high).connect(this.ambience).connect(this.master);flow.start();
  }

  ambienceLevel() {
    if(!this.context) return;
    const quiet = ['quiet','coda'].includes(this.score.scene);
    this.ambience.gain.setTargetAtTime(this.playing ? quiet ? .24 : .10 : 0,this.context.currentTime,.28);
  }

  setDraft(drafting) {
    this.drafting = drafting;
    this.setPlaying(this.playing);
  }

  tone(frequency, end, duration, level, shape = 'sine', when, music = false) {
    const context = this.context;
    if (!context || !this.enabled) return;
    const at = when ?? context.currentTime;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = shape;
    osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + duration);
    amp.gain.setValueAtTime(.0001, at);
    amp.gain.exponentialRampToValueAtTime(level, at + Math.min(.045, duration * .12));
    amp.gain.exponentialRampToValueAtTime(.0001, at + duration);
    osc.connect(amp).connect(music ? this.music : this.fx);
    osc.start(at);
    osc.stop(at + duration + .02);
  }

  cue(event, intensity = 1) {
    if(event === 'map') this.score.setScene('dive',intensity);
    if(event === 'bossArrival') this.score.setScene('rise',intensity);
    if(event === 'bossReveal') this.score.setScene('battle',intensity);
    if(event === 'bossPhase') this.score.phase = intensity;
    if(event === 'bossDefeat') this.score.setScene('coda',intensity);
    if(event === 'portal') this.score.setScene('quiet');
    if (['map','bossArrival','bossReveal','bossDefeat','portal'].includes(event)) this.ambienceLevel();
    if (!this.context || !this.enabled) return;
    const at = this.context.currentTime;
    const t = (...spec) => this.tone(...spec);
    switch (event) {
      case 'anchor': t(360, 86, .25, .24, 'triangle'); t(692, 590, .32, .065); break;
      case 'reel': t(110, 510, .16, .15, 'triangle'); break;
      case 'strike': t(155, 69, .21, .24, 'triangle'); t(720, 132, .13, .045, 'sawtooth'); break;
      case 'kill': {
        const f = 245 * 1.147 ** (intensity - 1);
        t(f * 1.55, f, .26, .18, 'triangle');
        t(f * 2.02, f * 1.43, .35, .06, 'sine', at + .047);
        break;
      }
      case 'pulse': t(86, 32, .58, .5, 'triangle'); t(174, 50, .48, .16, 'sawtooth'); t(910, 110, .42, .065, 'sine'); break;
      case 'pearl': t(690, 818, .15, .06); t(910, 1130, .21, .06, 'sine', at + .055); break;
      case 'ready': [440, 550, 660, 880].forEach((f, i) => t(f, f * .997, .4, .087, 'triangle', at + i * .075)); break;
      case 'clear': [293.7, 440, 587.3, 880].forEach((f, i) => t(f, f * .997, .58, .09, 'triangle', at + i * .082)); break;
      case 'wave': t(98, 81, .59, .13); t(369, 350, .72, .079, 'sine', at + .11); break;
      case 'spines': t(188, 90, .18, .085, 'triangle'); break;
      case 'denied': t(158, 140, .13, .07, 'triangle'); break;
      case 'hit': t(205, 31, .43, .44, 'triangle'); t(370, 72, .25, .086, 'sawtooth'); break;
      case 'end': [190, 160, 104].forEach((f, i) => t(f, f * .53, .65, .19, 'triangle', at + i * .16)); break;
      case 'zap': t(650,218,.19,.06,'triangle');t(140,68,.12,.05,'sawtooth');break;
      case 'warning': t(182,206,.28,.082,'triangle');t(356,393,.24,.045,'sine',at+.10);break;
      case 'impact': t(104,39,.28,.19,'triangle');t(454,123,.17,.06,'sawtooth');break;
      case 'portal': t(intensity ? 124 : 69,intensity ? 54 : 226,.95,.17,'triangle');t(343,960,.86,.063,'sine',at+.11);t(79,52,1.17,.091);break;
      case 'split': t(236,417,.28,.075,'triangle');t(384,530,.33,.055,'sine',at+.07);break;
      case 'bossPhase': t(145,64,.45,.22,'triangle');t(697,417,.46,.082,'sawtooth');break;
      case 'draft': [449,567,674].forEach((f,i)=>t(f,f*.998,.34,.075,'sine',at+i*.065));break;
      case 'upgrade': [440,659,880,1110].forEach((f,i)=>t(f,f*.998,.26,.11,'triangle',at+i*.056));break;
      case 'penalty': t(145,69,.38,.14,'sawtooth');break;
    }
  }

  tick() {
    if (!this.enabled || !this.playing || this.context?.state !== 'running') return;
    this.score.tick();
  }
}

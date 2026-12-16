// One audio element lives outside the rendered game screens.
(() => {
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  function chooseNext(tracks,lastId,random=Math.random){
    const choices=tracks.filter(t=>t.src&&t.id!==lastId);
    return choices.length ? choices[Math.min(choices.length-1,Math.floor(random()*choices.length))] : null;
  }
  class MusicBox {
    constructor({tracks,audio,muted=false,storage=null,storageKey='mystery.music.session.v1',random=Math.random,onMute=()=>{}}){
      this.tracks=tracks;this.audio=audio;this.muted=muted;this.storage=storage;
      this.storageKey=storageKey;this.random=random;this.onMute=onMute;
      this.listeners=new Set();this.failed=new Set();this.current=null;
      this.status='idle';this.lastSaved=0;this.restoring=0;this.generation=0;
      audio.preload='metadata';audio.loop=false;audio.volume=.4;audio.muted=muted;
      audio.addEventListener('ended',()=>this.advance());
      audio.addEventListener('error',()=>this.handleError());
      audio.addEventListener('playing',()=>{this.status='playing';this.emit();});
      audio.addEventListener('waiting',()=>{if(this.current){this.status='loading';this.emit();}});
      audio.addEventListener('loadedmetadata',()=>{
        if(this.restoring>0){audio.currentTime=Math.min(this.restoring,Math.max(0,audio.duration-1)||this.restoring);this.restoring=0;}
      });
      audio.addEventListener('timeupdate',()=>{if(Date.now()-this.lastSaved>4000)this.remember();});
      let saved;try{saved=JSON.parse(storage?.getItem(storageKey));}catch{}
      const track=tracks.find(t=>t.id===saved?.id&&t.src)||chooseNext(tracks,null,random);
      if(track)this.select(track,saved?.id===track.id?Number(saved.time)||0:0);
    }
    subscribe(listener){this.listeners.add(listener);return()=>this.listeners.delete(listener);}
    emit(){for(const listener of this.listeners)listener(this);}
    remember(){
      if(!this.current)return;
      try{this.storage?.setItem(this.storageKey,JSON.stringify({id:this.current.id,time:this.restoring||this.audio.currentTime||0}));}catch{}
      this.lastSaved=Date.now();
    }
    select(track,time=0){
      this.generation++;
      this.current=track;this.status='ready';this.restoring=time;
      this.scrollEpoch=performance.now()-time*1000;
      const gain=Number.isFinite(track.gainDb)?Math.pow(10,track.gainDb/20):1;
      this.audio.volume=Math.min(1,.4*gain);
      this.audio.src=track.src;this.emit();this.remember();
    }
    async play(){
      if(!this.current)return;
      const generation=this.generation;
      try{await this.audio.play();if(generation===this.generation&&!this.audio.paused){this.status='playing';this.emit();}}
      catch(error){
        if(generation!==this.generation)return;
        if(error.name==='NotAllowedError'){this.status='blocked';this.emit();}
        else if(error.name!=='AbortError')this.handleError();
      }
    }
    start(){return this.play();}
    unlock(){if(this.status==='blocked'||this.status==='ready')return this.play();}
    setMuted(muted){
      this.muted=Boolean(muted);this.audio.muted=this.muted;
      this.onMute(this.muted);this.remember();this.emit();
    }
    toggle(){
      if(this.status==='error'){
        this.failed.clear();const next=chooseNext(this.tracks,null,this.random);
        if(next)this.select(next);return this.play();
      }
      if(!this.current){this.setMuted(!this.muted);return;}
      if(this.audio.paused&&!this.muted){this.play();return;}
      this.setMuted(!this.muted);
      if(this.audio.paused)this.play();
    }
    advance(){
      const next=chooseNext(this.tracks.filter(t=>!this.failed.has(t.id)),this.current?.id,this.random);
      if(!next){this.status='ended';this.emit();return;}
      this.select(next);this.play();
    }
    handleError(){
      if(this.status==='error')return;
      if(this.current)this.failed.add(this.current.id);
      const next=chooseNext(this.tracks.filter(t=>!this.failed.has(t.id)),this.current?.id,this.random);
      if(next){this.select(next);this.play();}
      else{this.status='error';this.emit();}
    }
    label(){
      if(!this.current)return '音乐盒 · 等待音源';
      return this.current.title+' — '+this.current.artist;
    }
    action(){
      if(!this.current)return this.muted?'取消静音':'静音';
      if(this.status==='error')return '重试音乐';
      if(this.muted)return '取消静音';
      if(this.audio.paused)return '播放音乐';
      return '静音';
    }
    button(){
      return `<button type="button" class="wf-button quiet small gx-music-toggle" data-act="toggle-mute" data-music-control aria-label="${this.action()}" title="${this.action()}" aria-pressed="${this.muted}">${this.icon()}</button>`;
    }
    icon(){
      const glyph=this.muted?'<path d="m17 9 5 6m0-6-5 6"/>':'<path d="M17 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>';
      return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>${glyph}</svg>`;
    }
    display(place='home'){
      return `<div class="gx-music-display gx-music-${place}" data-music-display data-ui="music.${place}" data-we-media="音乐盒 · 当前曲目" role="status" aria-label="${esc(this.label())}" title="${esc(this.label())}"><span class="gx-music-scroll-text" data-music-title data-repeat="${esc(this.label())}">${esc(this.label())}</span></div>`;
    }
    refreshUI(root=document){
      for(const node of root.querySelectorAll('[data-music-display]')){
        const label=this.label(),text=node.querySelector('[data-music-title]');
        if(text&&text.textContent!==label)text.textContent=label;
        if(text)text.dataset.repeat=label;
        node.title=label;node.setAttribute('aria-label',label);node.dataset.musicState=this.status;
        node.style.setProperty('--music-duration',Math.max(12,Math.min(28,label.length*.25))+'s');
        // Screens recreate the display, but its scroll keeps the track's phase.
        if(text && text.dataset.musicTrack!==this.current?.id){
          for(const animation of text.getAnimations())animation.currentTime=performance.now()-this.scrollEpoch;
          text.dataset.musicTrack=this.current?.id || '';
        }
      }
      for(const button of root.querySelectorAll('[data-music-control]')){
        button.disabled=false;button.title=this.action();
        button.setAttribute('aria-label',this.action());button.setAttribute('aria-pressed',String(this.muted));
        const iconState=this.muted?'muted':'audible';
        if(button.dataset.musicIcon!==iconState){button.innerHTML=this.icon();button.dataset.musicIcon=iconState;}
      }
    }
  }
  let instance;
  function init(options={}){
    if(instance)return instance;
    const audio=document.createElement('audio');audio.id='duel-music-audio';audio.hidden=true;
    audio.setAttribute('aria-hidden','true');document.body.append(audio);
    let storage;try{storage=sessionStorage;}catch{}
    instance=new MusicBox({tracks:globalThis.MYSTERY_MUSIC_TRACKS||[],audio,storage,...options});
    instance.subscribe(()=>instance.refreshUI());
    const unlock=event=>{
      if(event.isTrusted&&!event.target.closest('[data-act=toggle-mute]'))instance.unlock();
    };
    document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
    document.addEventListener('keydown',unlock,{capture:true});
    window.addEventListener('pagehide',()=>instance.remember());
    window.addEventListener('duel:render',()=>instance.refreshUI());
    window.addEventListener('wireframe:render',()=>instance.refreshUI());
    instance.start();return instance;
  }
  globalThis.DuelMusic={MusicBox,chooseNext,init,get current(){return instance;}};
})();

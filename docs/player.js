(() => {
  "use strict";
  const e = (tag, text="", attrs={}) => {
    const item=document.createElement(tag);
    if (text) item.textContent=text;
    Object.entries(attrs).forEach(([k,v])=>item.setAttribute(k,v));
    return item;
  };
  const button = (label, run, attrs={}) => {
    const b=e("button",label,{type:"button","aria-label":label,...attrs});
    b.addEventListener("click", run);
    return b;
  };
  const el = (tag,props,...children) => {
    const item=e(tag,"",props);
    children.flat().filter(Boolean).forEach(child=>item.append(child));
    return item;
  };
  const symbols = {
    play: '<path d="M8 5l12 7-12 7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
    restart: '<path d="M4 11a8 8 0 1 1 1 6M4 5v6h6"/>',
    volume: '<path d="M4 10v4h4l4 4V6l-4 4zm12-1a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
    muted: '<path d="M4 10v4h4l4 4V6l-4 4zm12 0 5 5m0-5-5 5"/>',
    wave: '<path d="M2 12h4l3-7 4 14 3-8 2 1h4"/>',
    spectrum: '<path d="M4 19V5m0 14h16M8 15v-3m4 3V7m4 8v-5m4 5v-9"/>',
    compare: '<path d="M5 7h14l-3-3m3 3-3 3M19 17H5l3-3m-3 3 3 3"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  };
  function icon(name) {
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("class","ui-icon");
    svg.setAttribute("aria-hidden","true");
    svg.setAttribute("focusable","false");
    svg.setAttribute("fill","none");
    svg.setAttribute("stroke","currentColor");
    svg.setAttribute("stroke-width","1.9");
    svg.setAttribute("stroke-linecap","round");
    svg.setAttribute("stroke-linejoin","round");
    svg.innerHTML=symbols[name];
    return svg;
  }
  function labelButton(control,name,label) {
    control.replaceChildren(icon(name),e("span",label));
    return control;
  }
  const clamp = (x,lo,hi) => Math.min(Math.max(x,lo),hi);
  const time = x => Number.isFinite(x) ? x.toFixed(2)+" s" : "—";
  let globalVolume=.8, globalMuted=false;

  function makePlayer(tracks, settings={}) {
    const player=e("section","",{class:"audio-player",tabindex:"0","aria-label":"音訊播放器與鍵盤操作"});
    const audio=e("audio","",{preload:"metadata"});
    const status=e("p","",{class:"audio-status",role:"status"});
    const current=e("strong");
    const clock=e("span","",{class:"clock"});
    const seek=e("input","",{type:"range",min:"0",max:"1",value:"0",step:".01","aria-label":"播放時間"});
    const volume=e("input","",{type:"range",min:"0",max:"1",step:".01","aria-label":"音量"});
    const speed=e("select","",{"aria-label":"播放速度"});
    const lock=e("input","",{type:"checkbox","aria-label":"鎖定比較音量"});
    const mainControls=e("div","",{class:"transport"});
    const trackRow=e("div","",{class:"track-row",role:"group","aria-label":"音軌清單"});
    const volumeByTrack=new Map();
    const images=new Map();
    let track=-1, pending=null, revealed=false, disposed=false, frame=0, mode="both", zoom=null;
    let focusMarkers=[];
    audio.volume=globalVolume;
    audio.muted=globalMuted;
    volume.value=String(globalVolume);
    lock.checked=true;
    for(const value of [.75,1,1.25]) speed.append(e("option",value+"×",{value:String(value)}));
    speed.value="1";

    const tracksLabel = i => revealed ? tracks[i].name : (tracks[i].label || tracks[i].name);
    const initial=settings.comparison || [0,Math.min(1,tracks.length-1)];
    const a=e("select","",{"aria-label":"A/B 左側音軌"}), b=e("select","",{"aria-label":"A/B 右側音軌"});
    function options() {
      const av=a.value||String(initial[0]), bv=b.value||String(initial[1]);
      for(const sel of [a,b]) sel.replaceChildren(...tracks.map((_,i)=>e("option",tracksLabel(i),{value:String(i)})));
      a.value=av; b.value=bv;
    }
    options();

    const mediaFor=()=>window.LAB_MEDIA.tracks[tracks[track]?.file];
    function updateLabels() {
      const item=tracks[track];
      const title=tracksLabel(track)+(revealed ? " · "+item.file.split("/").pop() : "");
      current.textContent=title;
      audio.setAttribute("aria-label",title);
      trackRow.querySelectorAll("button").forEach((node,i)=>{
        const playing=i===track&&!audio.paused;
        labelButton(node,playing?"pause":"play",tracksLabel(i));
        node.setAttribute("aria-label",(playing?"暫停 ":"播放 ")+tracksLabel(i));
        node.setAttribute("aria-pressed",String(i===track));
      });
      options();
    }

    function seekTo(value) {
      const duration=audio.duration || mediaFor()?.seconds || 1;
      const target=clamp(value,0,Math.max(0,duration-.015));
      if(audio.readyState) audio.currentTime=target;
      else pending=target;
      seek.value=String(target);
      refresh();
    }
    function select(index,play=true) {
      if (!tracks[index]) return;
      if(index!==track) {
        const position = pending ?? (audio.ended ? 0 : audio.currentTime);
        if(!lock.checked && track>=0) volumeByTrack.set(track,audio.volume);
        track=index;
        pending=position;
        if(!lock.checked) {
          audio.volume=volumeByTrack.get(track) ?? globalVolume;
          volume.value=String(audio.volume);
        }
        status.textContent="載入音訊…";
        const data=mediaFor();
        seek.max=String(data?.seconds || 1);
        audio.src=tracks[track].file;
        audio.playbackRate=Number(speed.value);
        updateLabels();
        settings.onTrack?.(track);
        refresh();
      }
      if(play) audio.play().catch(error=>{
        if(error.name!=="AbortError") status.textContent="目前無法播放。請確認資料夾已完整解壓縮，或再按一次播放。";
      });
    }
    audio.addEventListener("loadedmetadata",()=>{
      const target=pending;
      pending=null;
      if(target!==null) seekTo(target);
      seek.max=String(audio.duration);
      status.textContent="";
      refresh();
    });
    audio.addEventListener("waiting",()=>status.textContent="載入音訊…");
    audio.addEventListener("playing",()=>status.textContent="");
    audio.addEventListener("error",()=>status.textContent="音訊無法載入。請先解壓縮完整交付包，再開啟 Audio Lab。");
    const toggle=()=>{ if(audio.paused) select(track); else audio.pause(); };
    const reset=()=>seekTo(0);
    const setMute=()=>{
      audio.muted=!audio.muted; globalMuted=audio.muted;
      const label=audio.muted ? "取消靜音" : "靜音";
      labelButton(mute,audio.muted?"muted":"volume",label);
      mute.setAttribute("aria-pressed",String(audio.muted));
      mute.setAttribute("aria-label",label);
    };
    const play=labelButton(button("播放",toggle,{class:"main-play"}),"play","播放");
    const muteLabel=audio.muted?"取消靜音":"靜音";
    const mute=labelButton(button(muteLabel,setMute,{"aria-pressed":String(audio.muted)}),
      audio.muted?"muted":"volume",muteLabel);
    const resetBtn=labelButton(button("回到開頭",reset),"restart","回到開頭");
    const syncPlay=()=>{
      const label=audio.paused ? "播放" : "暫停";
      labelButton(play,audio.paused?"play":"pause",label);
      play.setAttribute("aria-label",label);
      trackRow.querySelectorAll("button").forEach((node,i)=>{
        const glyph=node.querySelector("svg");
        const playing=i===track&&!audio.paused;
        glyph?.replaceWith(icon(playing?"pause":"play"));
        node.setAttribute("aria-label",(playing?"暫停 ":"播放 ")+tracksLabel(i));
      });
      refresh();
    };
    audio.addEventListener("play",syncPlay);
    audio.addEventListener("pause",syncPlay);
    audio.addEventListener("ended",syncPlay);
    audio.addEventListener("timeupdate",refresh);
    seek.addEventListener("input",()=>seekTo(Number(seek.value)));
    volume.addEventListener("input",()=>{
      audio.volume=Number(volume.value);
      if(lock.checked) globalVolume=audio.volume;
      else volumeByTrack.set(track,audio.volume);
    });
    lock.addEventListener("change",()=>{
      if(lock.checked) globalVolume=audio.volume;
      else volumeByTrack.set(track,audio.volume);
    });
    speed.addEventListener("change",()=>audio.playbackRate=Number(speed.value));
    tracks.forEach((item,i)=>trackRow.append(button(item.label||item.name,()=>{
      if(i===track) toggle();
      else select(i);
    },{"aria-pressed":"false"})));
    const chooseAB = e("div","",{class:"compare-picks",role:"group","aria-label":"在同一時刻比較兩軌"});
    chooseAB.append(el("label",{}, "比較 A",a),el("label",{},"比較 B",b),
      el("div",{class:"compare-play"},
        labelButton(button("播放 A",()=>select(Number(a.value)),{"aria-label":"播放比較 A"}),"play","播放 A"),
        labelButton(button("播放 B",()=>select(Number(b.value)),{"aria-label":"播放比較 B"}),"play","播放 B")));
    mainControls.append(resetBtn,mute,el("label",{},"速度",speed),el("label",{},"音量",volume),
                        el("label",{class:"lock"},lock,"鎖定比較音量"));
    const views=e("div","",{class:"view-buttons",role:"group","aria-label":"圖形顯示模式"});
    const graph=e("div","",{class:"graphs"});
    const graphLabel=e("p","點按或拖曳圖形可定位，圖形聚焦時也可用左右鍵。",{class:"quiet graph-help"});
    const plots = ["wave","spec"].map(kind=>{
      const canvas=e("canvas","",{tabindex:"0",role:"img","aria-label":kind==="wave"
        ? "音訊波形。橫軸是秒，縱軸是振幅，游標隨播放時間變動。"
        : "固定分析窗的音訊頻譜。橫軸是秒，縱軸是赫茲，顏色為相對滿刻度的 dB。"});
      const wrapper=el("div",{class:"plot"},
        e("h4",kind==="wave"?"波形":"頻譜 · 0–4 kHz"),canvas);
      if(kind==="spec") wrapper.append(el("div",{class:"color-key"},"−66 dBFS",e("span"),"0 dBFS"));
      const record={kind,canvas,wrapper};
      graph.append(wrapper);
      let dragging=false;
      function grab(ev) {
        const rect=canvas.getBoundingClientRect();
        const [start,end]=bounds();
        if(rect.width<=62) return;
        seekTo(start+clamp((ev.clientX-rect.left-42)/(rect.width-55),0,1)*(end-start));
      }
      canvas.addEventListener("pointerdown",ev=>{
        dragging=true; canvas.setPointerCapture?.(ev.pointerId); grab(ev);
      });
      canvas.addEventListener("pointermove",ev=>{if(dragging)grab(ev);});
      for(const name of ["pointerup","pointercancel","lostpointercapture"])
        canvas.addEventListener(name,()=>dragging=false);
      return record;
    });
    ["波形","頻譜","雙圖"].forEach((t,i)=>views.append(labelButton(button(t,()=>{
      mode=["wave","spec","both"][i];
      [...views.children].forEach((item,k)=>item.setAttribute("aria-pressed",String(k===i)));
      plots.forEach(p=>p.wrapper.hidden=mode!=="both"&&mode!==p.kind);
      refresh();
    },{"aria-pressed":String(i===2)}),["wave","spectrum","compare"][i],t)));
    const annotations=e("div","",{class:"plot-annotations"});
    function setMarkers(markers) {
      focusMarkers=markers;
      annotations.replaceChildren(...markers.map(m=>button(m.title,()=>{
        zoom=m.range??null;
        seekTo(m.at);
        if(m.play) select(track);
        annotationText.textContent=m.body;
      },{title:m.body})),button("完整時間軸",()=>{
        zoom=null; annotationText.textContent=""; refresh();
      }));
      const note = annotations.lastElementChild;
      note.hidden=!markers.length;
    }
    const annotationText=e("p","",{class:"quiet",role:"status"});
    function bounds() {
      const duration=mediaFor()?.seconds || audio.duration || 1;
      return zoom ? [clamp(zoom[0],0,duration-.01),clamp(zoom[1],.01,duration)] : [0,duration];
    }
    function getImage(src) {
      if(!images.has(src)) {
        const img = new Image();
        img.onload=refresh; img.src=src; images.set(src,img);
      }
      return images.get(src);
    }
    function draw(plot,data) {
      const {canvas,kind,wrapper}=plot;
      if(wrapper.hidden) return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const ratio=window.devicePixelRatio||1;
      if(canvas.width!==Math.round(w*ratio) || canvas.height!==Math.round(h*ratio)) {
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      }
      const c=canvas.getContext("2d");
      c.setTransform(ratio,0,0,ratio,0,0);
      c.clearRect(0,0,w,h);
      const left=42,right=w-13, top=10,bottom=h-25,dw=right-left,dh=bottom-top;
      if(dw<=0 || dh<=0) return;
      const [lo,hi]=bounds();
      const x=t=>left+(t-lo)/(hi-lo)*dw;
      c.fillStyle=kind==="spec"?"#10182d":"#f4f8fa";
      c.fillRect(left,top,dw,dh);
      if(kind==="spec") {
        const pixels=getImage(data.image);
        if(pixels.complete && pixels.naturalWidth) {
          const factor=(pixels.naturalWidth-1)/Math.max(data.gridEnd,.01);
          const from=lo*factor, span=Math.max(1,(hi-lo)*factor);
          c.drawImage(pixels,from,0,span,pixels.naturalHeight,left,top,dw,dh);
        }
      } else {
        c.strokeStyle="#2563eb";
        c.beginPath();
        const [i0,i1]=[Math.floor(lo/data.seconds*data.wave.length),Math.ceil(hi/data.seconds*data.wave.length)];
        for(let i=i0;i<Math.min(i1,data.wave.length);i++) {
          const xx=x((i+.5)*data.seconds/data.wave.length);
          const [mn,mx]=data.wave[i];
          c.moveTo(xx,top+(.5-.5*mx)*dh);
          c.lineTo(xx,top+(.5-.5*mn)*dh);
        }
        c.stroke();
      }
      c.font="11px 'Noto Serif TC', serif";c.fillStyle="#334155";
      c.textAlign="right";c.textBaseline="middle";
      [0,.5,1].forEach((v,i)=>c.fillText(kind==="spec"?["4k","2k","0"][i]:["1","0","−1"][i],left-6,top+v*dh));
      c.textAlign="center";c.textBaseline="top";
      const ticks=w<385?3:5;
      for(let i=0;i<ticks;i++){
        const t=lo+(hi-lo)*i/(ticks-1);
        c.fillText((hi-lo>=3?t.toFixed(1):t.toFixed(2))+"s",x(t),bottom+6);
      }
      const visibleTime = pending ?? audio.currentTime;
      if(visibleTime>=lo&&visibleTime<=hi) {
        const xx=x(visibleTime);
        c.strokeStyle=kind==="spec"?"#fff":"#a03e08"; c.lineWidth=2;
        c.beginPath();c.moveTo(xx,top);c.lineTo(xx,bottom);c.stroke(); c.lineWidth=1;
      }
      if(kind==="spec") {
        c.strokeStyle="#ffdf85";
        c.setLineDash([4,3]);
        for(const mark of focusMarkers) if(mark.at>=lo && mark.at<=hi) {
          if(mark.hz && mark.horizontal) {
            const yy=bottom-mark.hz/data.freq*dh;
            c.beginPath();c.moveTo(left,yy);c.lineTo(right,yy);c.stroke();
          } else if(mark.hz) {
            const yy=bottom-mark.hz/data.freq*dh;
            c.beginPath();c.arc(x(mark.at),yy,5,0,Math.PI*2);c.stroke();
          } else {
            c.beginPath();c.moveTo(x(mark.at),top);c.lineTo(x(mark.at),bottom);c.stroke();
          }
        }
        c.setLineDash([]);
      }
    }
    function refresh() {
      if(disposed)return;
      const d=mediaFor();
      const pos=pending??audio.currentTime;
      clock.textContent=time(pos)+" / "+time(audio.duration||d?.seconds);
      seek.value=String(pos);
      seek.setAttribute("aria-valuetext",time(pos));
      if(d) plots.forEach(p=>draw(p,d));
    }
    function animate() {
      if(disposed)return;
      if(!audio.paused) refresh();
      frame=requestAnimationFrame(animate);
    }
    const onResize = new ResizeObserver(refresh);
    onResize.observe(graph);
    const keys=e("details","",{class:"keys"});
    keys.append(e("summary","播放器快捷鍵"),
      e("p","焦點在播放器或圖形時，空白鍵播放／暫停；←／→ 移動 1 秒；Shift 配合方向鍵移動 5 秒。A／B 比較，R 回開頭，M 靜音。"));
    player.addEventListener("keydown",ev=>{
      if(ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest("input,select,button,summary")) return;
      const lookup={
        " ":toggle, a:()=>select(Number(a.value)),b:()=>select(Number(b.value)),r:reset,m:setMute,
        arrowleft:()=>seekTo((pending??audio.currentTime)-(ev.shiftKey?5:1)),
        arrowright:()=>seekTo((pending??audio.currentTime)+(ev.shiftKey?5:1))
      };
      const action=lookup[ev.key.toLowerCase()];
      if(action) {ev.preventDefault();action();}
    });
    player.append(el("div",{class:"player-controls"},
      el("div",{class:"player-caption"},icon("volume"),e("h3","播放與定位")),
      el("div",{class:"play-bar"},play,el("div",{class:"timeline"},el("div",{class:"track-head"},current,clock),seek)),
      trackRow,mainControls,status),
      el("div",{class:"player-comparison"},
        el("div",{class:"player-caption"},icon("compare"),e("h3","同一時刻比較")),chooseAB),
      el("div",{class:"player-visuals"},
        el("div",{class:"player-caption"},icon("spectrum"),e("h3","同步觀察")),
        views,graph,annotations,annotationText,graphLabel,keys),audio);
    select(0,false); animate();
    return {
      node:player,audio,select,seekTo,setMarkers,track:()=>track,
      position:()=>pending ?? audio.currentTime,
      reveal:()=>{revealed=true;updateLabels();},
      conceal:()=>{revealed=false;audio.pause();select(initial[0],false);updateLabels();},
      destroy:()=>{disposed=true;audio.pause();cancelAnimationFrame(frame);onResize.disconnect();}
    };
  }
  window.AudioLabUI={e,button,el,icon,labelButton,makePlayer};
})();

(() => {
  "use strict";
  const blue = "#2563eb", rust = "#9a4d16", pale = "#dbeafe", rule = "#8298ae";
  const svg = document.querySelector("#scene-graphic");
  const play = document.querySelector("#motion-play");
  const back = document.querySelector("#motion-back");
  const next = document.querySelector("#motion-next");
  const progress = document.querySelector("#motion-progress");
  const captions = document.querySelector("#scene-caption");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scenes = {
    window: {
      title:"同一個混音，為什麼要換窗？", question:"先找敲擊發生的位置，再試著數出兩條靠近的頻率。",
      lab:"lab02.html", captions:[
        "波形中的敲擊只佔一小段。把窗沿著時間推過去，每個窗都只讀取其中一小段訊號。",
        "短窗把敲擊集中在較少的時間格，因此起點比較好找；靠得太近的兩條頻率可能連在一起。",
        "長窗會把同一敲擊影響到較多格時間，卻能把兩條相鄰頻率分開。先決定要看哪一種細節，再選窗。"
      ], draw:drawWindow
    },
    mask: {
      title:"一個時頻格，要分給誰？", question:"先把一格看成一份混音，再看分成兩份後還缺什麼。",
      lab:"lab01.html", captions:[
        "用乾淨參考觀察這一格，假設 A 的振幅比 B 大。二值遮罩把整格交給 A，B 在這一格就沒有輸出。",
        "軟遮罩把同一格按比例分給 A、B。示意採 70% 與 30%，兩份加起來仍是原本的混音。",
        "遮罩乘的是實數，兩份箭頭方向都跟混音相同。若原來兩個來源在這格的相位不同，只調比例就難以各自還原。"
      ], draw:drawMask
    },
    fusion: {
      title:"哪一步讓長窗的優勢流失？", question:"從同一張長窗遮罩出發，追到最後拿哪一組係數重建。",
      lab:"research.html", captions:[
        "短窗和長窗看的是同一段混音，畫面上的格點可以對齊，每個格點涵蓋的時間與頻率範圍卻可能不同。",
        "原版把融合後的遮罩套回短窗係數。消融保留長窗遮罩但改用短窗重建，用來檢查這一步的影響。",
        "新版讓每路用自己的窗和係數重建，對齊樣本後再混合。部分重疊案例追回了分數差距，固定長窗仍最高。"
      ], draw:drawFusion
    },
    hpss: {
      title:"只有混音，如何找到和聲與敲擊？", question:"在同一張圖上，試著往右看一次，再往上看一次。",
      lab:"lab04.html", captions:[
        "持續音高在同一列亮很久，短促敲擊則在同一欄同時點亮許多頻率。",
        "固定頻率往左右取中值，孤立的敲擊很難提高中值。固定時間往上下取中值，寬頻敲擊才較容易留下。",
        "把敲擊排密後，同一個時間鄰域內會出現更多亮點，中值也可能被抬高。實驗中的密集打擊因此更容易互相混入。"
      ], draw:drawHpss
    }
  };

  const text = (x,y,value,css="sub",align="start") =>
    `<text x="${x}" y="${y}" class="${css}" text-anchor="${align}">${value}</text>`;
  const rect = (x,y,width,height,fill,stroke="none",opacity=1) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" fill="${fill}" stroke="${stroke}" opacity="${opacity}"/>`;
  const line = (x,y,X,Y,color=rule,width=2,arrow=false) =>
    `<path d="M${x} ${y} L${X} ${Y}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none"${arrow?' marker-end="url(#arrow)"':''}/>`;
  const dot = (x,y,color) => `<circle cx="${x}" cy="${y}" r="5" fill="${color}"/>`;
  const box = (x,y,w,h,heading,sub,fill=pale) =>
    rect(x,y,w,h,fill,rule)+text(x+w/2,y+27,heading,"label","middle")+text(x+w/2,y+51,sub,"small","middle");

  function drawWindow(step,t) {
    const wave = Array.from({length:210},(_,i)=>{
      const peak=Math.exp(-((i-104)**2)/45);
      return [50+i*2.6,71+8*Math.sin(i*.95)+28*peak*Math.sin(i*2.6)];
    });
    const width=[140,65,160][step], x=224+48*t-(width-65)/2;
    const event=[70,39,126][step];
    return rect(x,34,width,71,pale,blue)+
      `<polyline points="${wave.map(v=>v.join(",")).join(" ")}" fill="none" stroke="#183d69" stroke-width="1.8"/>`+
      text(50,26,"同一段含敲擊的波形","small")+line(50,112,595,112,rule,2,true)+
      text(595,133,"時間","small","end")+
      rect(47,148,258,97,"white",rule)+rect(333,148,258,97,"white",rule)+
      text(60,173,"敲擊沿時間擴開","sub")+text(346,173,"相鄰頻率分得開嗎？","sub")+
      rect(173-event/2,193,event,24,pale,blue)+
      (step===2 ? rect(441,198,12,27,blue)+rect(473,197,12,28,blue) : rect(432,197,62,28,blue))+
      line(69,227,282,227)+line(352,227,572,227)+
      text(292,265,["滑動分析窗","短窗","長窗"][step],"label","middle");
  }

  function drawMask(step,t) {
    if(step===2){
      return text(47,39,"相位是箭頭的方向","label")+
        line(90,205,210,106,blue,4,true)+line(90,205,213,244,rust,4,true)+
        line(90,205,333,145,"#21384f",5,true)+text(191,91,"原 A")+text(213,270,"原 B")+
        text(305,126,"混音方向")+
        line(372,205,505.65,172,blue,5,true)+line(372,205,429.28,190.86,rust,5,true)+
        text(490,231,"兩個估計沿同一方向","small","middle")+dot(90,205,blue)+dot(372,205,blue);
    }
    const share = step ? 1-.3*t : 1;
    return text(48,48,"一個時頻格的混音","label")+rect(48,71,544,25,"#293c54")+
      line(320,114,320,152,rule,2,true)+rect(48,168,544,29,"#e2e8f0")+
      rect(48,168,544*share,29,blue)+
      (step && t>0 ? rect(48+544*share,168,544*(1-share),29,rust) : "")+
      text(48,233,step?"A 最後取得 70%":"A 取得 100%","label")+
      text(592,233,step?"B 最後取得 30%":"B 取得 0%","label","end")+
      text(48,263,"比例為示意，實際值依該格的參考振幅決定。","small");
  }

  function drawFusion(step,t) {
    const common = box(35,102,154,68,"同一混音","已知參考給遮罩")+
      line(189,136,216,136)+line(216,68,216,205)+line(216,68,247,68,rule,2,true)+
      line(216,205,247,205,rule,2,true)+box(253,34,173,68,"短窗","各自的遮罩與係數")+
      box(253,171,173,68,"長窗","各自的遮罩與係數");
    const join = step===0 ? text(451,141,"同一格也有不同展寬","small") :
      step===1 ? line(426,205,455,205,rust,3)+line(455,205,455,101,rust,3)+
        line(455,101,486,101,rust,3,true)+box(488,66,136,68,"原版融合","短窗合成","#fef3e6") :
        line(426,68,451,68,blue,3)+line(451,68,451,136,blue,3)+
        line(426,205,451,205,blue,3)+line(451,205,451,136,blue,3)+
        line(451,136,484,136,blue,3,true)+box(488,102,136,68,"波形融合","樣本對齊後加權");
    return common+join+(step===2?dot(451,69+67*t,blue):"");
  }

  function drawHpss(step,t) {
    const cols=20, rows=9, left=50, top=39, cell=22;
    const events=step===2?[4,6,8,10,12,14]:[5,15];
    let grid="";
    for(let k=0;k<rows;k++)for(let m=0;m<cols;m++){
      const horizontal=k===2 || k===5 || k===7;
      const vertical=events.includes(m);
      grid+=rect(left+m*cell,top+k*cell,19,19,
        horizontal&&vertical?"#243d59":horizontal?blue:vertical?rust:"#e7edf4");
    }
    if(step===1){
      const m=6+7*t, k=5;
      grid+=line(left+m*cell,top+k*cell+9,left+(m+3)*cell,top+k*cell+9,"#fff",4,true)+
        line(left+5*cell+9,top+10,left+5*cell+9,top+7*cell,"#fff",3,true);
    }
    if(step===2){
      grid+=rect(left+3*cell,top+3*cell,13*cell,21,"none",blue);
    }
    return grid+text(527,91,"持續音","sub")+rect(506,76,13,13,blue)+
      text(527,128,"敲擊","sub")+rect(506,113,13,13,rust)+
      text(48,259,"時間 →","small")+text(52,26,"頻率 ↑","small");
  }

  let stage=0, animation=0, started=null, elapsed=0, active=false, current;
  const duration=4000;
  function draw(t) {
    svg.innerHTML='<defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="#334d65"/></marker></defs>'+current.draw(stage,reduced.matches?1:t);
    progress.value=(stage+t)/current.captions.length*100;
  }
  function show(t=0) {
    draw(t);
    captions.textContent=current.captions[stage];
    document.querySelector("#motion-step").textContent=`${stage+1} / ${current.captions.length}`;
    back.disabled=stage===0;
    next.disabled=stage===current.captions.length-1;
  }
  function pause() {
    cancelAnimationFrame(animation);
    active=false; started=null;
    play.textContent="▶ "+(elapsed===0&&stage===0?"播放動圖":"繼續播放");
  }
  function tick(now) {
    if(started===null) started=now-elapsed;
    elapsed=now-started;
    if(elapsed>=duration) {
      if(stage===current.captions.length-1){draw(1);pause();play.textContent="↻ 重播";return;}
      stage++; started=now; elapsed=0; show();
    } else if(!reduced.matches) draw(elapsed/duration);
    animation=requestAnimationFrame(tick);
  }
  function route() {
    pause(); elapsed=0;stage=0;
    const key=Object.hasOwn(scenes,location.hash.slice(1))?location.hash.slice(1):"window";
    current=scenes[key];
    document.querySelector("#scene-title").textContent=current.title;
    document.querySelector("#scene-question").textContent=current.question;
    document.querySelector("#scene-lab").href=current.lab;
    for(const anchor of document.querySelectorAll(".motion-topics a")){
      if(anchor.hash==="#"+key)anchor.setAttribute("aria-current","page");
      else anchor.removeAttribute("aria-current");
    }
    play.textContent="▶ 播放動圖"; show(1); progress.value=0;
  }
  play.addEventListener("click",()=>{
    if(active){pause();return;}
    if(elapsed>=duration){stage=0;elapsed=0;show();}
    active=true;play.textContent="暫停";animation=requestAnimationFrame(tick);
  });
  function advance(amount){pause();stage+=amount;elapsed=0;show(1);}
  back.addEventListener("click",()=>advance(-1));
  next.addEventListener("click",()=>advance(1));
  window.addEventListener("hashchange",route);
  route();
})();

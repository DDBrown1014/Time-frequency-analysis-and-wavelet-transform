(() => {
  "use strict";
  const {e,el,button,icon,labelButton,makePlayer}=window.AudioLabUI;
  const labs=window.LAB_DATA, media=window.LAB_MEDIA, main=document.querySelector("main");
  const progress=new Map();
  let player=null, currentRoute;
  const link=(label,href)=>e("a",label,{href});
  const para=t=>e("p",t);
  const pdf=n=>window.LAB_PUBLIC ? "#reference" : "../Tutorial_v2.pdf#page="+n;
  const report=(label,page)=>link(window.LAB_PUBLIC?"查閱網站理論":label,pdf(page));
  const researchHref=document.body.dataset.researchHref;
  const motionLinks=[["mask","看一格如何分給兩軌"],["window","看短窗與長窗的差異"],["fusion","看重建路徑怎麼換"],["hpss","看水平與垂直中值"]];
  const motionHref=document.body.dataset.motionHref;
  const motion=([topic,label])=>link(label,motionHref+"#"+topic);
  const db=n=>n.toFixed(1)+" dB";
  const titles=["二值或軟遮罩","短窗或長窗","適應式雙窗融合","只用混音的 HPSS"];
  const pages=["第 2 章，頁 7–10","第 1、3 章，頁 6、11–12","第 4 章，頁 13–16","第 6 章，頁 20–22"];
  const activities=[
    {goal:"辨認整格分配與按比例分配，聽出敲擊附近的殘留。",listen:"先聽混音和參考 A，再定位到 1.20 秒，切換試聽 A、B，注意敲擊後的短暫殘音。",
      question:"哪一個匿名輸出使用軟遮罩？",choices:["試聽 A","試聽 B","我還分不出來"],correct:1,
      hint:"回到約 1.20 秒比較兩軌。先聽敲擊後的殘音，再注意持續音有沒有突然變化。"},
    {goal:"用同一時刻比較兩個窗，分辨相鄰頻率與定位起音是兩件事。",listen:"先在 A 軌甲、乙之間切換，比較持續音。再切換兩個 B 軌，比較敲擊開始的位置。",
      question:"哪個輸出較能保留來源 A 的持續音，減少附近掃頻的混入？",choices:["A 軌乙","A 軌甲","我還分不出來"],correct:0,
      hint:"跳到約 2.31 秒，來回聽 A 軌甲、乙，留意持續音旁有沒有滑動的音高。"},
    {goal:"檢查哪個估計較接近參考，再用消融找出造成差異的步驟。",listen:"先聽參考 A，再比較匿名 A、B。定位到約 2.3 秒，用同一時刻比較持續音旁的掃頻殘留。",
      question:"哪個匿名估計和參考 A 的整段 SI-SDR 較高？",choices:["試聽 A","我還分不出來","試聽 B"],correct:2,
      hint:"先聽參考 A 的持續音，再回到兩個匿名估計。局部殘留可以幫你判斷，整段差異會在解析中驗證。"},
    {goal:"從聽感和頻譜辨認水平諧波與短促打擊，理解 HPSS 的分類依據。",listen:"先播混音，再切換兩條匿名輸出。比對哪一軌保留持續音高，哪一軌主要是短促敲擊。",
      question:"哪一條匿名輸出主要保留打擊聲？",choices:["試聽 A","試聽 B","我還分不出來"],correct:0,
      hint:"聽每次敲擊結束後有沒有持續的音高，再看頻譜上的垂直亮帶。"},
  ];
  const descriptions={
    short_A:"短窗遮罩乘同一短窗混音係數，再以短窗 WOLA 重建。",
    long_A:"長窗遮罩乘原生長窗混音係數，保留長窗的頻率選擇性。",
    long_mask_short_A:"保留長窗遮罩，換成短窗係數與短窗合成。這是遮罩移植控制組。",
    equal_A:"兩張遮罩各占一半，以短窗混音係數重建。",
    adaptive_A:"混音的譜通量決定短窗權重，兩張被融合的遮罩仍取自乾淨參考。",
    smoothed_A:"適應式融合後做三幀時間中值，再用同一短窗表示合成。"
  };
  const metrics=[
    ["si","SI-SDR","估計波形對參考的相似程度，允許一個整體縮放。越高越接近。"],
    ["nmse","NMSE","原幅度尺度的正規化平方誤差。越小越接近。"],
    ["delta","ΔSI-SDR","相對未分離混音的 SI-SDR 改善量。"],
    ["closure","重建一致性","兩路估計加總與混音的相對誤差。越小越接近。"]
  ];
  const markers=[[],[
    {title:"看打擊起音",at:1.2,range:[.92,1.50],body:"1.20 秒有寬頻敲擊。先聽 B 軌的起音，再看亮帶沿時間展寬多少。"},
    {title:"看相鄰頻率",at:2.31,range:[1.70,2.95],hz:880,body:"掃頻約在 2.31 秒接近第二諧波 880 Hz。比較 A 軌是否仍帶有掃頻。"}
  ],[],[
    {title:"水平線",at:1.1,hz:440,horizontal:true,body:"約 440 Hz 的持續音沿時間形成水平線。",play:true},
    {title:"垂直事件",at:1.4,body:"約 1.40 秒的敲擊同時激發許多頻率。",play:true},
    {title:"交會區域",at:1.4,hz:440,body:"水平與垂直結構相交時，該格可能同時含兩種成分。",play:true}
  ]];
  document.querySelector(".skip").addEventListener("click",event=>{event.preventDefault();main.focus();});
  function nav(host,items) {
    items.forEach(([text,key])=>{
      const a=link(text,"#"+key);
      a.dataset.route=key;host.append(a);
    });
  }
  nav(document.querySelector("#top-nav"),[["首頁","home"],["失效案例","failure"],["公式與文獻","reference"],["重現方式","about"]]);
  if(researchHref)document.querySelector("#top-nav").append(link("雙窗研究",researchHref));
  if(motionHref)document.querySelector("#top-nav").append(link("看圖理解",motionHref));
  nav(document.querySelector("#lab-navigation"),labs.map((lab,i)=>["Lab 0"+(i+1)+"　"+titles[i],lab.id]));

  function diagram(file,alt,caption) {
    return el("figure",{},e("img","",{src:file,alt,loading:"lazy"}),e("figcaption",caption));
  }
  function pageIntro(title,goal) {
    return el("div",{class:"page-intro"},e("h1",title),
      el("div",{class:"page-purpose"},icon("target"),el("div",{},e("strong","這頁要做什麼"),para(goal))));
  }
  function stepHeading(step,title) {
    return el("h2",{class:"step-heading"},e("span",String(step),{class:"step-number"}),e("span",title));
  }
  function stageLinks(id) {
    return el("nav",{"aria-label":"本實驗步驟",class:"stage-links"},
      [["listen","聆聽","play"],["predict","判斷","target"],["results","看解析","eye"]].map(([anchor,label,glyph],i)=>
        el("a",{href:"#"+id+"-"+anchor,"data-stage":anchor},e("span",String(i+1),{class:"stage-number"}),icon(glyph),e("span",label))));
  }
  function equation(key) {
    const box=e("div","",{class:"equation"});
    box.innerHTML=window.LAB_EQUATIONS[key];
    return box;
  }
  function scoreTable(labels,scores,caption) {
    const table=e("table");table.append(e("caption",caption));
    const head=table.createTHead().insertRow();
    head.append(e("th","條件",{scope:"col"}),e("th","SI-SDR（dB）",{scope:"col"}));
    const body=table.createTBody();
    labels.forEach((label,i)=>body.insertRow().append(e("th",label,{scope:"row"}),e("td",scores[i].toFixed(1))));
    return table;
  }
  function metricCards(host, track) {
    host.replaceChildren();
    if(!track.metrics) {
      host.append(e("p","這軌作為比較基準。選擇分離後的估計可查看逐來源指標。",{class:"quiet"}));
      return;
    }
    host.append(e("h4",track.name),
      el("div",{class:"metric-grid"},metrics.map(([key,name])=>{
        const x=track.metrics[key];
        return el("div",{class:"metric"},e("span",name),
          e("strong",key==="si"||key==="delta"?db(x):x===0?"0":x.toExponential(2)));
      })),
      el("details",{},e("summary","指標怎麼看？"),metrics.map(([,name,desc])=>para(name+"。"+desc)),
        para("聽感可聚焦於一個敲擊，SI-SDR 則涵蓋全段。兩路加總幾乎回到混音時，單一輸出仍可能有洩漏。")));
  }
  function home() {
    main.append(el("section",{class:"hero"},
      el("div",{class:"hero-copy"},e("h1","Interactive Audio Lab"),
        e("h2","時頻分析與聲源分離"),
        para("挑一個實驗，試聽同一時刻的兩條音軌。完成判斷後，用頻譜與量測解釋你聽到的差異。"),
        el("div",{class:"hero-actions"},el("a",{href:"#lab01",class:"primary"},icon("play"),e("span","開始 Lab 01")),
          ...(motionHref?[link("先看一段動畫",motionHref)]:[]),report("閱讀 Tutorial",2))),
      el("figure",{class:"hero-figure"},
        e("img","",{src:"figures/v2_roadmap.png",alt:"混音波形經時頻表示與遮罩分配，重建為兩條音軌。"}),
        e("figcaption","部分重疊案例的混音、時頻圖、遮罩與重建波形"))));
    const path=[["看見訊號","第 1 章 · 混音在不同時間有哪些頻率？"],
      ["分配成分","第 2–3 章 · 遮罩和窗長怎麼改變輸出？"],["檢查融合","第 4–5 章 · 多窗的優勢在哪一步流失？"],
      ["從混音分離","第 6 章 · 和聲與打擊聲有什麼形狀？"]];
    main.append(e("h2","選一個聆聽實驗"),el("div",{class:"lab-cards"},labs.map((lab,i)=>el("article",{},
        e("h3","Lab 0"+(i+1)+"　"+titles[i]),para(activities[i].goal),
        el("a",{href:"#"+lab.id},e("span","開啟實驗"),icon("arrow"))))),
      e("h2","學習路徑"),el("ol",{class:"learning"},path.map(([a,b])=>el("li",{},e("strong",a),para(b)))));
  }

  function showLab(lab,index) {
    const activity=activities[index];
    const state=progress.get(lab.id)||{guess:null,shown:false,attempts:0,checked:null};
    progress.set(lab.id,state);
    const metricsBox=e("div","",{class:"selected-metrics"});
    const explainBox=e("p","",{class:"method-note"});
    const explorer=index===2?e("select","",{"aria-label":"消融方法"}):null;
    let ready=false;
    function selected(i) {
      const item=lab.tracks[i];
      if(!ready)return;
      metricCards(metricsBox,item);
      if(explorer) {
        explorer.value=item.metrics?String(i):"";
        explainBox.textContent=item.metrics
          ? descriptions[item.file.split("/").pop().replace(".wav","")]||""
          : "";
      }
    }
    const start=el("section",{id:lab.id+"-listen",class:"lab-step"},stepHeading(1,"聆聽"),
      e("p",activity.listen,{class:"step-lead"}));
    player=makePlayer(lab.tracks,{comparison:lab.compare,onTrack:selected});
    player.setMarkers(markers[index]);
    start.append(player.node);
    main.append(pageIntro("Lab 0"+(index+1)+"　"+titles[index],activity.goal),
      ...(motionHref?[el("p",{class:"motion-primer"},motion(motionLinks[index]))]:[]),
      stageLinks(lab.id),start);
    const form=e("form","",{class:"quiz-form"});
    const group=e("fieldset");group.append(e("legend",activity.question));
    const options=e("div","",{class:"quiz-options"});
    const inputs=activity.choices.map((option,i)=>{
      const input=e("input","",{type:"radio",name:"guess",value:String(i)});
      input.checked=state.guess===i;
      options.append(el("label",{class:"choice"},input,e("span",option)));
      return input;
    });
    group.append(options);
    const feedback=e("p","",{role:"status",class:"quiz-feedback",hidden:""});
    const check=labelButton(e("button","",{type:"submit",class:"primary"}),"check","檢查答案");
    const skip=labelButton(button("直接看解析",()=>revealResults(true),{hidden:""}),"eye","直接看解析");
    const retry=labelButton(button("重新挑戰",resetQuiz,{hidden:""}),"restart","重新挑戰");
    form.append(group,feedback,el("div",{class:"quiz-actions"},check,skip,retry));
    const results=el("section",{id:lab.id+"-results",class:"revealed lab-step",hidden:""});
    const prediction=el("section",{id:lab.id+"-predict",class:"prediction lab-step"},stepHeading(2,"判斷"),form);
    main.append(prediction,results);
    function syncQuiz() {
      check.disabled=state.guess===null || state.guess===state.checked;
      check.hidden=state.shown;
      skip.hidden=state.shown || state.attempts===0;
      retry.hidden=!state.shown;
      group.disabled=state.shown;
      const selected=state.checked;
      const needsHint=!state.shown && selected!==null;
      feedback.hidden=!needsHint;
      feedback.textContent=needsHint
        ? (activity.choices[selected].startsWith("我還")?"可以先再聽一次。":"這個選項還不正確，可以重選。")+" "+activity.hint
        : "";
      main.querySelector('[data-stage="results"]').classList.toggle("stage-done",state.shown);
    }
    function resetQuiz() {
      Object.assign(state,{guess:null,shown:false,attempts:0,checked:null});
      inputs.forEach(item=>item.checked=false);
      results.hidden=true;
      results.replaceChildren();
      ready=false;
      player.conceal();
      syncQuiz();
      if(location.hash!=="#"+lab.id+"-predict") location.hash=lab.id+"-predict";
      inputs[0].focus();
    }
    form.addEventListener("change",()=>{
      state.guess=inputs.findIndex(item=>item.checked);
      syncQuiz();
    });
    function revealResults(focus) {
      if(!results.hidden)return;
      state.shown=true;results.hidden=false;syncQuiz();
      player.reveal();
      const heading=stepHeading(3,"解析與比較");
      heading.tabIndex=-1;
      const answered=state.checked===activity.correct;
      results.append(heading,e("p",answered?"答對了":"對照答案",{class:"answer-status"}),
        e("p","正確選項是「"+activity.choices[activity.correct]+"」。",{class:"answer-key"}),para(lab.answer));
      if(explorer) {
        const x=media.baseline;
        results.append(el("aside",{class:"negative"},e("strong","這次固定長窗表現高於適應式融合"),
          para("部分重疊兩源平均 SI-SDR。固定長窗 "+db(x.long)+"，適應式 "+db(x.adaptive)+"。長窗遮罩換到短窗係數後為 "+db(x.mismatch)+"。")));
        explorer.replaceChildren(e("option","請選擇消融方法",{value:"",disabled:""}),...lab.tracks.flatMap((item,i)=>
          item.metrics?[e("option",item.name,{value:String(i)})]:[]));
        explorer.onchange=()=>player.select(Number(explorer.value),false);
        results.append(e("h3","消融比較"),el("label",{class:"explorer-label"},"選擇方法",explorer),explainBox);
      }
      results.append(metricsBox);
      if(explorer) {
        results.append(para("切換方法會一起更新播放器、波形和頻譜。"),link("查看目前軌的同步頻譜","#"+lab.id+"-listen"));
        if(researchHref)results.append(para("延伸比較各窗重建後再融合的結果。"),link("開啟雙窗重建研究",researchHref));
      }
      ready=true;
      if(!lab.tracks[player.track()].metrics)player.select(lab.compare[0],false);
      selected(player.track());
      results.append(diagram(lab.figure,lab.alt,lab.caption),
        scoreTable(lab.scores.map(x=>x.name),lab.scores.map(x=>x.score),"對照條件的逐來源 SI-SDR"),e("h3","為什麼會這樣？"));
      if(index===0)results.append(equation("binary"),equation("soft"),para("白色表示保留，黑色表示抑制。灰階讓兩軌分攤同一格。"));
      if(index===1)results.append(para("上方同步頻譜一律用 32 ms Hann 顯示 WAV，便於比較輸出。雙音和脈衝圖則顯示不同分析窗的本身響應。"));
      if(index===2)results.append(diagram("figures/v2_fusion.png","兩窗、遮罩、混音權重與重建流程","乾淨軌估兩張遮罩，混音譜通量決定其權重。"),
        equation("flux"),equation("fusion"),para("較好的遮罩仍須配合相容的複係數及合成方式。短窗中的同一格可能含有兩路成分。"));
      if(index===3)results.append(el("ol",{class:"workflow"},["混音頻譜","沿時間和頻率各取中值","形成互補軟遮罩","重建和聲與打擊聲"].map(x=>e("li",x))),
        equation("hpss"),para("可用播放器上方的同步圖標記對照水平線、垂直事件及交會區。"));
      results.append(para(lab.takeaway));
      results.append(button("再練習一次",resetQuiz));
      if(focus)heading.focus();
    }
    form.addEventListener("submit",event=>{
      event.preventDefault();
      if(check.disabled || state.shown)return;
      state.attempts++;
      state.checked=state.guess;
      if(state.guess===activity.correct) revealResults(true);
      else syncQuiz();
    });
    if(state.shown)revealResults(false);else syncQuiz();
    main.append(el("details",{class:"study-note"},e("summary","實驗設定與延伸閱讀"),
      para(index===3?"遮罩來自混音，乾淨參考只用於評分。":
        index===2?"頻譜通量由混音估計，兩張遮罩則由已知的乾淨來源建立。":
        "本實驗用已知的乾淨來源建立遮罩並評分。"),
      report("閱讀 Tutorial · "+pages[index],lab.page)),
      el("div",{class:"bottom links"},link("回到四個實驗","#home"),
      link(index===3?"接著看失效案例":"前往下一個 Lab",index===3?"#failure":"#"+labs[index+1].id)));
  }
  function failure() {
    main.append(pageIntro("什麼條件會讓分離失效","選一個條件，先辨認改變的因素，再用圖與分數說明分離為何變難。"));
    const tabs=e("div","",{class:"track-row",role:"group","aria-label":"失效條件"});
    const panel=e("section");
    function choose(i) {
      player?.destroy();player=null;
      const item=media.failures[i];
      [...tabs.children].forEach((b,k)=>b.setAttribute("aria-pressed",String(k===i)));
      panel.replaceChildren(e("h2",item.name),para(item.description));
      if(item.tracks.length) {
        panel.append(e("h3","聆聽對照"));
        player=makePlayer(item.tracks);player.reveal();panel.append(player.node);
      }
      const alt=item.file==="10_robustness"?"加噪與來源比例的分數曲線":
        item.case==="hpss_repeating"?"密集敲擊的混音、和聲與打擊頻譜":"三種頻率重疊條件的分數比較";
      panel.append(e("h3","圖與量測"),diagram("figures/"+item.file+".png",alt,alt),
        scoreTable(item.labels,item.values,"MATLAB 量測"));
    }
    media.failures.forEach((item,i)=>tabs.append(button(item.name,()=>choose(i),{"aria-pressed":"false"})));
    main.append(e("h2","選擇比較條件"),tabs,panel,el("div",{class:"bottom"},report("回到 Tutorial 第 5 章",17)));choose(0);
  }

  function reference() {
    main.append(pageIntro("公式與文獻","依照分析、重建與分離的順序查公式。先看每個符號的意思，再回到實驗比較。"),
      e("h2","分析與重建"),e("h3","短時傅立葉變換"),equation("stft"),
      para("mH 是幀中心，L 是窗長，H 是跳距，K 是 FFT 長度。公式採與報告相同的置中取樣索引。"),
      e("h3","從逆 FFT 到加權重疊相加"),equation("wola"),
      para("分子的 z 下標 m 表示第 m 幀逆 FFT 後的訊號。分析與合成各乘一次同一個 Hann 窗，所以用各幀平方窗的總和正規化。"),
      e("h3","Gaussian 窗的時頻尺度"),equation("gaussian"),
      para("a 越大，時域窗越窄、頻域越寬。這裡的標準差以各自的能量分布計算，頻率以 Hz 為單位。"),
      e("h2","時頻分離"),e("h3","軟遮罩與相位"),equation("soft"),para("非零遮罩保留混音相位，兩路係數相加可回到混音。"),
      e("h3","適應式雙窗"),equation("fusion"),para("兩張遮罩用乾淨參考估計，權重取自混音。"),
      e("h3","只用混音的 HPSS"),equation("hpss"),para("V_H 沿時間取中值，V_P 沿頻率取中值。"),
      e("h2","常用術語"),el("dl",{},[
        e("dt","Hann STFT／Gaussian DGT"),e("dd","用窗做時頻定位。常見窗形和分析、合成格點不同。"),
        e("dt","Oracle mask"),e("dd","使用已知的乾淨來源建立遮罩。"),
        e("dt","WOLA"),e("dd","逆 FFT 後重疊加窗，再以重疊窗的權重正規化。"),
        e("dt","HPSS"),e("dd","依混音的時頻形狀估計持續音與短促打擊聲。")]),
      e("h2","延伸閱讀"),el("ul",{class:"references"},[
        ["MathWorks · Gabor 時頻分離","https://www.mathworks.com/help/wavelet/ug/using-gabor-based-time-frequency-filtering-for-audio-source-separation.html"],
        ["Griffin & Lim · 修改 STFT 後的重建","https://doi.org/10.1109/TASSP.1984.1164317"],
        ["Le Roux 等 · SI-SDR","https://arxiv.org/abs/1811.02508"],
        ["Jaillet 與 Torrésani · 多視窗 Gabor","https://hal.science/hal-00350152/document"],
        ["FitzGerald · HPSS","https://www.dafx.de/paper-archive/2010/DAFx10/DerryFitzGerald_DAFx10_P15.pdf"],
        ["Driedger 等 · 擴充 HPSS","https://zenodo.org/records/1415226"]
      ].map(([text,url])=>el("li",{},link(text,url)))),...(window.LAB_PUBLIC?[]:[report("完整文獻與課堂講義頁次",26)]));
  }
  function about() {
    main.append(pageIntro("重現實驗結果","依序執行 MATLAB、檢查分數與音檔，再更新離線網站素材。"),
      e("h2","執行 MATLAB R2026a Update 5"),
      para("將解壓後的目錄設為 Current Folder，執行以下命令。"),
      el("pre",{},e("code","addpath('matlab')\nmain\nrun_all_experiments")),
      e("h2","核對數據與音檔"),
      el("ul",{class:"references"},[["音檔規格與來源","audio_manifest.csv"],["MATLAB 原始數據","data/all_metrics.csv"],
        ["離線操作、部署及限制","README.md"],...(window.LAB_PUBLIC?[]:[["回到 Tutorial 附錄",pdf(27)]])].map(([text,url])=>el("li",{},link(text,url)))),
      e("h2","更新網站素材"),para("從專案根目錄執行 python Interactive_Audio_Lab/build_media.py。"),
      e("h2","資料與限制"),para("合成資料隨附生成程式。真人語音採 LibriSpeech test-clean，同組音軌共用防削波增益。"),
      link("OpenSLR 資料與 CC BY 4.0 授權","https://www.openslr.org/12"),
      para("前五章使用乾淨來源做控制分析。振幅遮罩沿用混音相位。長時間重疊會限制分離，只用混音的 HPSS 也會受混合形態及密集敲擊影響。"));
  }
  function route() {
    const hash=location.hash.slice(1)||"home";
    const match=hash.match(/^(lab0[1-4])(?:-(listen|predict|results))?$/);
    const key=match?match[1]:["home","failure","reference","about"].includes(hash)?hash:"home";
    if(currentRoute!==key) {
      player?.destroy();player=null;main.replaceChildren();currentRoute=key;
      main.dataset.view=match?"lab":key;
      if(match) {const i=Number(key.slice(-1))-1;showLab(labs[i],i);}
      else ({failure,reference,about}[key]||home)();
      for(const a of document.querySelectorAll("[data-route]")){
        if(a.dataset.route===key)a.setAttribute("aria-current","page");
        else a.removeAttribute("aria-current");
      }
      main.focus({preventScroll:true});window.scrollTo(0,0);
    }
    if(match?.[2]) {
      const target=document.getElementById(hash);
      if(target?.hidden)document.getElementById(key+"-predict")?.scrollIntoView();
      else target?.scrollIntoView();
    }
  }
  window.addEventListener("hashchange",route);route();
})();

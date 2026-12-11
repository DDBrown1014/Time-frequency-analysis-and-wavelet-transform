(() => {
  "use strict";
  const {makePlayer, e, labelButton} = window.AudioLabUI;
  const {tracks, scores} = window.LAB_RESEARCH;
  const playerHost = document.querySelector("#research-player");
  const reveal = document.querySelector("#reveal");
  const feedback = document.querySelector("#feedback");
  const answer = () => document.querySelector("input[name='answer']:checked")?.value;
  const source = () => document.querySelector("input[name='source']:checked").value;
  const average = row => (row.A.SI_SDR_db + row.B.SI_SDR_db) / 2;
  const first = scores.Long, second = scores["Waveform flux"];
  const winner = average(first) >= average(second) ? "first" : "second";
  let player, exposed = false;

  function renderPlayer() {
    const time = player?.position() ?? 0;
    const active = player?.track() ?? 0;
    const playing = player ? !player.audio.paused : false;
    player?.destroy();
    const target = source();
    const clip = stem => tracks[stem + "_" + target];
    const options = [
      { ...clip("long"), label: exposed ? undefined : "版本一" },
      { ...clip("native_flux"), label: exposed ? undefined : "版本二" },
      tracks.mixture, tracks["reference_" + target]
    ];
    if (exposed) {
      options.push(clip("short"), clip("adaptive"), clip("native_equal"), clip("native_median"));
    }
    player = makePlayer(options, {comparison:[0,1]});
    playerHost.replaceChildren(player.node);
    player.seekTo(time);
    player.select(active,playing);
  }

  labelButton(reveal, "reveal", reveal.textContent);
  document.querySelectorAll("input[name='source']").forEach(input => {
    input.addEventListener("change", renderPlayer);
  });
  document.querySelectorAll("input[name='answer']").forEach(input => {
    input.addEventListener("change", () => {
      reveal.disabled = false;
      feedback.textContent = exposed ? "已更改選項，可再對照一次。" : "已選擇。可以重聽或直接揭曉。";
    });
  });
  reveal.addEventListener("click", () => {
    const picked = answer();
    if (!picked) return;
    const tie = Math.abs(average(first)-average(second)) < .005;
    feedback.textContent = tie ? "兩個版本的平均分數幾乎相同。" :
      picked === winner ? "你選中的版本在這組比較中分數較高。" :
      "另一個版本分數較高，仍可切換選項，再回到播放器聽交疊處。";
    if (exposed) return;
    exposed = true;
    renderPlayer();
    const long = average(first);
    const flux = average(second);
    const higher = long >= flux ? first.label : second.label;
    document.querySelector("#summary").textContent =
      `版本一為${first.label}，版本二為${second.label}。本段中${higher}的平均 SI-SDR 高 ${Math.abs(long-flux).toFixed(2)} dB；分開看兩路，才能看到每個來源分別得失。`;
    const table = document.querySelector("#scores");
    for (const row of Object.values(scores)) {
      const entry = e("tr");
      entry.append(e("th",row.label,{scope:"row"}), ...[
        row.A.SI_SDR_db,row.B.SI_SDR_db,average(row)
      ].map(value => e("td",value.toFixed(2))));
      table.append(entry);
    }
    document.querySelector("#awaiting").hidden = true;
    document.querySelector("#evidence").hidden = false;
  });
  renderPlayer();
})();

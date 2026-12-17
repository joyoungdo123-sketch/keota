// 카페 TV: 채널 영상을 보는 만큼 카페 머니 적립. 실제로 재생 중이고(탭이 보이고, 재생 시간이 늘 때) 1초 = WON_PER_SEC원
import { VIDEOS, WON_PER_SEC } from './data.js';

let apiP = null;
function api() {
  if (apiP) return apiP;
  apiP = new Promise(ok => {
    if (window.YT?.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  });
  return apiP;
}

export function createTv({ host, list, onEarn, onTick }) {
  let player = null, cur = 0, lastT = -1, earnedSec = 0, perVideo = new Map(), timer = 0, pending = 0;

  list.innerHTML = '';
  VIDEOS.forEach((v, i) => {
    const b = document.createElement('button'); b.className = 'tv-item';
    b.innerHTML = `<img loading="lazy" alt="" src="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg"><span>${v.title}</span>`;
    b.onclick = () => play(i);
    list.appendChild(b);
  });
  const mark = () => [...list.children].forEach((b, i) => b.classList.toggle('on', i === cur));

  async function play(i) {
    cur = (i + VIDEOS.length) % VIDEOS.length; mark(); lastT = -1;
    const sub = document.getElementById('tv-sub'); if (sub) sub.href = `https://www.youtube.com/watch?v=${VIDEOS[cur].id}`;
    const YT = await api();
    if (player) { player.loadVideoById(VIDEOS[cur].id); return; }
    host.innerHTML = '<div id="ytp"></div>';
    player = new YT.Player('ytp', {
      videoId: VIDEOS[cur].id, width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, autoplay: 1 },
      events: { onStateChange: e => { if (e.data === YT.PlayerState.ENDED) play(cur + 1); } },
    });
  }

  function tick() {
    if (!player?.getPlayerState) return;
    const playing = player.getPlayerState() === 1 && !document.hidden;
    const t = player.getCurrentTime?.() || 0;
    const dur = player.getDuration?.() || 0;
    const id = VIDEOS[cur].id, got = perVideo.get(id) || 0;
    // 1초 사이에 0.5~2.5초 늘었을 때만 인정(건너뛰기·멈춤 제외), 영상 한 편당 길이만큼까지
    if (playing && lastT >= 0 && t - lastT > 0.5 && t - lastT < 2.5 && (!dur || got < dur)) {
      perVideo.set(id, got + 1); earnedSec++; pending += WON_PER_SEC;
      if (pending >= WON_PER_SEC * 10) { onEarn(pending); pending = 0; }
    }
    lastT = playing ? t : -1;
    onTick?.(playing, pending);
  }

  return {
    open() { clearInterval(timer); timer = setInterval(tick, 1000); if (!player) play(Math.floor(Math.random() * VIDEOS.length)); else player.playVideo?.(); },
    close() { clearInterval(timer); if (pending) { onEarn(pending); pending = 0; } player?.pauseVideo?.(); },
    get earnedSec() { return earnedSec; },
  };
}

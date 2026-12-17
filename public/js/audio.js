// 소리: 환경음 두 겹(날씨 + 카페 웅성임)은 반복, 효과음은 한 번. 첫 터치 뒤에 켜진다
const ctx = new (window.AudioContext || window.webkitAudioContext)();
const master = ctx.createGain(); master.connect(ctx.destination);
const bufs = new Map();
let muted = localStorage.getItem('keota.mute') === '1';
master.gain.value = muted ? 0 : 1;

function buf(name) {
  if (!bufs.has(name)) bufs.set(name, fetch(`sfx/${name}.mp3`).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).catch(() => null));
  return bufs.get(name);
}

const loops = {};
async function loop(slot, name, vol) {
  const old = loops[slot];
  if (old?.name === name) { old.g.gain.setTargetAtTime(vol, ctx.currentTime, 0.4); return; }
  if (old) { old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.5); setTimeout(() => old.src.stop(), 2500); }
  const b = await buf(name); if (!b) return;
  const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
  const g = ctx.createGain(); g.gain.value = 0; src.connect(g).connect(master); src.start();
  g.gain.setTargetAtTime(vol, ctx.currentTime, 0.8);
  loops[slot] = { name, src, g };
}

export const sfx = {
  async play(name, vol = 1, rate = 1) {
    const b = await buf(name); if (!b) return;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol; s.connect(g).connect(master); s.start();
    return s;
  },
  preload(names) { names.forEach(buf); },
  space(name) { loop('weather', name, 0.55); loop('room', 'cafe', 0.35); },
  // 유튜브를 볼 때는 환경음을 줄인다
  duck(on) { for (const l of Object.values(loops)) l.g.gain.setTargetAtTime(on ? 0.05 : (l === loops.room ? 0.35 : 0.55), ctx.currentTime, 0.3); },
  unlock() { if (ctx.state !== 'running') ctx.resume(); },
  get muted() { return muted; },
  toggle() { muted = !muted; localStorage.setItem('keota.mute', muted ? '1' : '0'); master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.1); return muted; },
};

export function speak(text) {
  // 바리스타 목소리 파일(sfx/voice_*.mp3)이 없으면 글로만
  return sfx.play(text, 0.9);
}

// 장면 위에 얹는 것들: 내 잔(한 모금씩 줄어듦), 진동벨, 다른 손님 잔·이름표·말풍선, 김
import { menuOf } from './data.js';
import { esc } from './ui.js';

const src = (id, s) => `art/d/${id}_${s}.webp`;
// 김이 나오는 높이(잔 상자 바닥에서 위로, 상자 높이 비율)
const STEAM_Y = { latte: 0.68, choco: 0.86 };
// 유리잔은 수위선이 내려간다: [가득일 때 수면, 바닥] (상자 위에서부터 비율). 나머지는 서서히 바뀜
const GLASS = { ame: [0.1, 0.87], vanilla: [0.08, 0.89] };

function cupEl(id) {
  const c = document.createElement('div'); c.className = 'cup'; c.dataset.id = id;
  c.innerHTML = `<img alt="" draggable="false" src="${src(id, 'empty')}"><img alt="" draggable="false" src="${src(id, 'full')}">`;
  return c;
}
function setLevel(cup, lvl) {
  const f = cup.children[1], g = GLASS[cup.dataset.id];
  if (g) {
    const y = (g[0] + (1 - lvl) * (g[1] - g[0])) * 100;
    const m = lvl <= 0 ? 'linear-gradient(transparent,transparent)' : `linear-gradient(to bottom, transparent ${y - 1.5}%, #000 ${y + 1.5}%)`;
    f.style.maskImage = f.style.webkitMaskImage = m;
  } else f.style.opacity = Math.pow(Math.max(0, lvl), 0.6);
}

export function createCafe({ scene, world, steam, onSip, onEmpty, onPagerTap, onPeerTap }) {
  let view = null;
  const me = { drink: null, lvl: 0, warm: 0, el: null, pager: null };
  const peers = new Map();
  const g = steam.getContext('2d');
  let parts = [];

  // 김 한 알 모양(부드러운 원)을 미리 그려 둔다
  const puff = document.createElement('canvas'); puff.width = puff.height = 64;
  { const p = puff.getContext('2d'), r = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,248,240,.55)'); r.addColorStop(1, 'rgba(255,248,240,0)'); p.fillStyle = r; p.fillRect(0, 0, 64, 64); }

  function setView(v) { view = v; for (const p of peers.values()) placePeer(p); }

  // ── 내 잔
  function serve(id) {
    clearPager(); me.el?.remove();
    me.drink = id; me.lvl = 1; me.warm = menuOf(id).hot ? 1 : 0;
    const el = document.createElement('div'); el.className = 'mine arrive';
    el.innerHTML = '<div class="shadow"></div>'; el.appendChild(cupEl(id)); world.appendChild(el); me.el = el;
    setLevel(el.querySelector('.cup'), 1);
    setTimeout(() => el.classList.remove('arrive'), 800);
    let down = 0, hold = 0;
    el.onpointerdown = e => { e.preventDefault(); down = performance.now();
      hold = setInterval(() => { if (performance.now() - down > 380) { el.classList.add('gulp'); drink(0.006, true); } }, 60); };
    const up = () => { if (!down) return; clearInterval(hold); const quick = performance.now() - down < 380; down = 0;
      el.classList.remove('gulp'); if (quick) { el.classList.add('sip'); setTimeout(() => el.classList.remove('sip'), 420); drink(0.04, false); } };
    el.onpointerup = up; el.onpointerleave = up; el.onpointercancel = up;
  }
  let lastSipSound = 0;
  function drink(amount, gulp) {
    if (!me.drink || me.lvl <= 0) return;
    me.lvl = Math.max(0, me.lvl - amount);
    setLevel(me.el.querySelector('.cup'), me.lvl);
    const now = performance.now();
    if (!gulp || now - lastSipSound > 750) { lastSipSound = now; onSip(me.drink, me.lvl); }
    if (me.lvl <= 0) setTimeout(() => onEmpty(me.drink), 600);
  }
  function clearCup() { me.el?.remove(); me.el = null; me.drink = null; me.lvl = 0; }

  // ── 진동벨
  function startPager() {
    clearPager();
    const p = document.createElement('div'); p.className = 'pager';
    p.innerHTML = '<img alt="" draggable="false" src="art/d/pager.webp"><div class="led"></div>';
    p.onclick = () => onPagerTap(p.classList.contains('buzz'));
    world.appendChild(p); me.pager = p;
  }
  const buzz = on => me.pager?.classList.toggle('buzz', on);
  function clearPager() { me.pager?.remove(); me.pager = null; }

  // ── 다른 손님: 빈 자리에 차례로 앉힌다(자리가 모자라면 표시만 안 함)
  function freeSlot() {
    const used = new Set([...peers.values()].map(p => p.slot));
    for (let i = 0; i < (view?.slots.length || 0); i++) if (!used.has(i)) return i;
    return -1;
  }
  function addPeer(p) {
    if (peers.has(p.id)) return updatePeer(p);
    const el = document.createElement('div'); el.className = 'peer';
    const lab = document.createElement('div'); lab.className = 'lab';
    lab.innerHTML = `<div class="tag">${esc(p.name)}</div>`;
    el.onclick = lab.onclick = () => onPeerTap(p.id);
    const o = { ...p, el, lab, slot: freeSlot(), cup: null, bubbleT: 0 };
    peers.set(p.id, o); world.appendChild(el); world.appendChild(lab); updatePeer(p); placePeer(o);
  }
  function placePeer(o) { o.el.hidden = o.lab.hidden = o.slot < 0 || !view; }
  function updatePeer({ id, drink, lvl }) {
    const o = peers.get(id); if (!o) return;
    if (drink !== o.drink || (drink && !o.cup)) {
      o.cup?.remove(); o.cup = null; o.drink = drink;
      if (drink) { o.cup = cupEl(drink); o.el.prepend(o.cup); o.warm = menuOf(drink).hot ? 1 : 0; }
    }
    o.lvl = lvl ?? o.lvl;
    if (o.cup) setLevel(o.cup, o.lvl);
  }
  function removePeer(id) {
    const o = peers.get(id); if (!o) return; o.el.remove(); o.lab.remove(); peers.delete(id);
    // 빈자리가 생기면 자리 없이 기다리던 사람을 앉힌다
    for (const w of peers.values()) if (w.slot < 0) { w.slot = o.slot; placePeer(w); break; }
  }
  function clearPeers() { for (const id of [...peers.keys()]) removePeer(id); }
  function peerSip(id) { const o = peers.get(id); if (!o) return; o.el.classList.add('sip'); setTimeout(() => o.el.classList.remove('sip'), 500); }
  function say(id, text) {
    const o = peers.get(id); if (!o || o.slot < 0) return false;
    o.lab.querySelector('.bubble')?.remove();
    const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text; o.lab.appendChild(b);
    o.lab.classList.add('talk');
    clearTimeout(o.bubbleT); o.bubbleT = setTimeout(() => { b.remove(); o.lab.classList.remove('talk'); }, 5500); return true;
  }

  // 내 테이블 물건이 화면 아래로 잘리지 않게: 폰은 아래 막대 위, 넓은 화면은 바닥에서 4%
  const bottomY = () => { const h = steam.clientHeight, bar = document.getElementById('bar');
    return innerWidth >= 900 && innerWidth > innerHeight ? h * 0.96 : bar.getBoundingClientRect().top - 6; };

  // ── 매 프레임: 화면 위치 맞추기 + 김
  function frame(dt) {
    if (!view) return;
    const H = scene.pxPerImgH();
    if (me.el) {
      const s = view.cup[2] * H, [x, y0] = scene.toScreen(view.cup[0], view.cup[1], 0.95), y = Math.min(y0, bottomY());
      me.el.style.cssText = `width:${s}px;height:${s}px;transform:translate(${x - s / 2}px,${y - s}px)`;
      me.el.style.setProperty('--pos', `translate(${x - s / 2}px,${y - s}px)`);
      if (me.warm > 0) { me.warm = Math.max(0, me.warm - dt / 420); if (me.lvl > 0.03) emit(x, y - s * (STEAM_Y[me.drink] || 0.5), s, me.warm); }
    }
    if (me.pager) {
      const s = view.pager[2] * H, [x, y0] = scene.toScreen(view.pager[0], view.pager[1], 0.95), y = Math.min(y0, bottomY() - s * 0.05);
      me.pager.style.cssText = `width:${s}px;height:${s}px;transform:translate(${x - s / 2}px,${y - s}px)`;
    }
    const placed = [];
    for (const o of [...peers.values()].sort((a, b) => a.slot - b.slot)) {
      if (o.slot < 0) continue;
      const [sx, sy, ss] = view.slots[o.slot];
      const [x, y] = scene.toScreen(sx, sy, 0.45), s = ss * H;
      // 이름표끼리 겹치면 위로 한 줄씩 올린다
      const top = y - (o.cup ? s : 0), w = (o.tagW ||= o.lab.querySelector('.tag').offsetWidth || 60);
      let lift = 0;
      for (let k = 0; k < 6; k++) {
        if (!placed.some(p => Math.abs(p.x - x) < (p.w + w) / 2 + 2 && Math.abs(p.y - (top - lift)) < 21)) break;
        lift += 22;
      }
      placed.push({ x, y: top - lift, w });
      o.lab.style.setProperty('--lift', lift + 'px');
      o.el.style.transform = o.lab.style.transform = `translate(${x}px,${top}px)`;
      if (o.cup) { o.cup.style.width = o.cup.style.height = s + 'px'; o.cup.style.top = '0'; }
      if (o.warm > 0 && o.cup && o.lvl > 0.03) emit(x, y - s * (STEAM_Y[o.drink] || 0.5), s, o.warm * 0.6);
    }
    drawSteam(dt);
  }

  function emit(x, y, size, k) {
    if (Math.random() > 0.35 * k) return;
    parts.push({ x: x + (Math.random() - 0.5) * size * 0.25, y, vx: (Math.random() - 0.5) * 6, vy: -(14 + Math.random() * 10) * (size / 160 + 0.4),
      life: 1, r: size * (0.08 + Math.random() * 0.06), seed: Math.random() * 6.28, k });
  }
  function drawSteam(dt) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = steam.clientWidth, h = steam.clientHeight;
    if (steam.width !== Math.round(w * dpr)) { steam.width = Math.round(w * dpr); steam.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const t = performance.now() / 1000;
    parts = parts.filter(p => (p.life -= dt / 3.2) > 0);
    for (const p of parts) {
      p.x += (p.vx + Math.sin(t * 1.3 + p.seed + p.y * 0.03) * 9) * dt; p.y += p.vy * dt; p.r += dt * 9;
      g.globalAlpha = Math.sin(p.life * Math.PI) * 0.22 * p.k;
      g.drawImage(puff, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    g.globalAlpha = 1;
  }

  return { setView, serve, clearCup, startPager, buzz, clearPager, addPeer, updatePeer, removePeer, clearPeers, peerSip, say, frame,
    get me() { return me; }, get peers() { return peers; } };
}

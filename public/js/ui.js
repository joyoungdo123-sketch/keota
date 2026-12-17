// 작은 화면 도구: 알림, 채팅 기록, 시트 열고 닫기, 안내 문구, 동전 튀기
export const $ = s => document.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(text, ms = 2600) {
  const p = document.createElement('p'); p.textContent = text; $('#toast').appendChild(p);
  setTimeout(() => p.classList.add('out'), ms); setTimeout(() => p.remove(), ms + 600);
}

export function log(name, text, sys = false) {
  const box = $('#log'), p = document.createElement('p');
  if (sys) { p.className = 'sys'; p.textContent = text; }
  else p.innerHTML = `<b>${esc(name)}</b>${esc(text)}`;
  box.appendChild(p);
  while (box.children.length > 7) box.firstChild.remove();
  setTimeout(() => p.classList.add('old'), 14000);
}

let openSheet = null;
export function sheet(id, on = true) {
  const el = $(id);
  if (on) { if (openSheet && openSheet !== el) openSheet.hidden = true; el.hidden = false; openSheet = el; }
  else { el.hidden = true; if (openSheet === el) openSheet = null; el.dispatchEvent(new Event('closed')); }
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-close]'); if (c) sheet('#' + c.closest('.sheet').id, false);
  const s = e.target.classList?.contains('sheet') && !e.target.classList.contains('center') ? e.target : null;
  if (s) sheet('#' + s.id, false);
});

let hintT = 0;
export function hint(text, ms = 4000) {
  const h = $('#hint'); h.textContent = text; h.classList.toggle('on', !!text);
  clearTimeout(hintT); if (text && ms) hintT = setTimeout(() => h.classList.remove('on'), ms);
}

export function coin(text, x, y) {
  const c = document.createElement('div'); c.className = 'coin'; c.textContent = text;
  c.style.left = x + 'px'; c.style.top = y + 'px'; document.body.appendChild(c); setTimeout(() => c.remove(), 1300);
}

export function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

// 아무 닉네임: 직장인 쉬는 시간 느낌
const A = ['퇴근각', '월요병', '야근러', '점심후', '눈꺼풀', '카페인', '연차각', '칼퇴', '회의끝', '멍때림'];
export const randomName = () => A[Math.floor(Math.random() * A.length)] + ' ' + (10 + Math.floor(Math.random() * 90));

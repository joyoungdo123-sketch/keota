// 닉네임·채팅 정리: 제어문자·보이지 않는 글자 제거 → 길이 자르기 → 욕설은 '*'로 가림
export const NAME_MAX = 10, CHAT_MAX = 60;

const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const T = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';

// 단어는 음절을 자모로 풀어 맞춘다. 낱자모(ㅅㅣ발)·끼워 넣은 기호(시1발, 시.발)·띄운 낱글자(시 발)를 잡는다
const WORDS = ['시발', '씨발', '씨바', '씨빨', '시빨', '씨팔', '시팔', '쓰발', '씌발', '십새', '씹새', '씹년', '씹창',
  '병신', '븅신', '빙신', '병쉰', '좆', '존나', '개새끼', '개색기', '개세끼', '개새기', '개쉐이', '미친놈', '미친년', '미친새끼',
  '지랄', '썅', '쌍년', '쌍놈', '엠창', '느금마', '느개비', '니애미', '니미럴', '애미뒤', 'fuck', 'shit', 'bitch', 'asshole'];
// 초성 줄임말은 낱자모로 쓴 것만(갑시다의 ㅂㅅ 같은 음절 속 자모는 안 잡음)
const ABBR = ['ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ', 'ㄱㅅㄲ', 'ㅅㄲ', 'ㅈㄴ', 'ㅁㅊ'];
const ALLOW = ['시발점', '시발역'];

// 글자 하나를 [자모, 자리] 단위로. 자리: L 첫소리, V 가운데, T 받침, X 낱자모(아무 자리나), A 영문
function units(ch) {
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) {
    const s = c - 0xac00, t = s % 28;
    const u = [[L[Math.floor(s / 588)], 'L'], [V[Math.floor(s / 28) % 21], 'V']];
    if (t) u.push([T[t], 'T']);
    return u;
  }
  if (c >= 0x3131 && c <= 0x318e) return [[ch, 'X']];
  if (c >= 0x1100 && c <= 0x1112) return [[L[c - 0x1100], 'X']];
  if (c >= 0x1161 && c <= 0x1175) return [[V[c - 0x1161], 'X']];
  if (c >= 0x11a8 && c <= 0x11c2) return [[T[c - 0x11a7], 'X']];
  if (/[a-z]/i.test(ch)) return [[ch.toLowerCase(), 'A']];
  return null; // 숫자·기호·이모지: 사이에 끼워도 무시
}

const pat = w => [...w].flatMap(ch => units(ch).map(([j, r]) => ({ j, r })));
const WORD_P = WORDS.map(pat), ALLOW_P = ALLOW.map(pat);
const ABBR_P = ABBR.map(w => [...w].map(j => ({ j, r: 'ABBR' })));

const fits = (u, p) => u.j === p.j && (p.r === 'ABBR' ? u.r === 'X' : u.r === 'X' || u.r === p.r);
function* find(us, p) {
  for (let i = 0; i + p.length <= us.length; i++) {
    let k = 0;
    while (k < p.length && fits(us[i + k], p[k])) k++;
    if (k === p.length) yield [i, i + k - 1];
  }
}

export function maskBad(text) {
  // 한 글자짜리 토막 사이 공백만 건너뛴다("시 발"). "다시 발표"처럼 여러 글자 낱말 사이 공백은 끊는 자리로 남긴다
  const skipSpace = new Set();
  text.replace(/(?<=(?:^|\s)\S)\s+(?=\S(?:\s|$))/gu, (m, at) => { for (let i = 0; i < m.length; i++) skipSpace.add(at + i); });
  const us = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) { if (!skipSpace.has(i)) us.push({ j: ' ', r: ' ', src: i }); continue; }
    for (const [j, r] of units(ch) || []) us.push({ j, r, src: i });
  }
  const allowed = new Set();
  for (const p of ALLOW_P) for (const [a, b] of find(us, p)) for (let k = a; k <= b; k++) allowed.add(k);
  const out = [...text];
  // text 인덱스는 UTF-16 단위, out은 코드포인트 단위라 인덱스를 맞춘다
  const cp = []; for (let i = 0, n = 0; i < text.length; n++) { cp[i] = n; i += text.codePointAt(i) > 0xffff ? 2 : 1; }
  for (const p of [...WORD_P, ...ABBR_P]) for (const [a, b] of find(us, p)) {
    if (allowed.has(a)) continue;
    for (let k = cp[us[a].src]; k <= cp[us[b].src]; k++) if (!/\s/.test(out[k])) out[k] = '*';
  }
  return out.join('');
}

export function cleanText(s, max) {
  if (typeof s !== 'string') return '';
  s = s.normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/[­ᅟᅠ​-‏‪-‮⁠-⁯ㅤ︀-️ﾠ﻿]/g, '')
    .replace(/\s+/g, ' ').trim();
  return maskBad([...s].slice(0, max).join('').trim());
}

export const cleanName = s => cleanText(s, NAME_MAX);
export const cleanChat = s => cleanText(s, CHAT_MAX);

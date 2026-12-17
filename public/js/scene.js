// 실사 배경 한 장을 그린다: 화면 꽉 채우기(cover) + 깊이 지도 시차(폰 기울기·마우스) + 유리창 빗방울/눈 + 촛불 일렁임 + 필름 그레인
// WebGL이 안 되는 기기(옛 폰·일부 앱 안 브라우저)는 같은 그림을 2D로 그린다
import { FRAG } from './shader.js';

const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0., 1.); }';

function glRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const u = { img: U('uImg'), dep: U('uDep'), msk: U('uMsk'), res: U('uRes'), scale: U('uScale'), off: U('uOff'), par: U('uPar'),
    t: U('uT'), aspect: U('uAspect'), fx: U('uFx'), candles: U('uCandles'), nc: U('uNc'), dim: U('uDim') };

  const gray = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  const tex = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gray(); return t; };
  const T = { img: tex(0), dep: tex(1), msk: tex(2) };
  gl.uniform1i(u.img, 0); gl.uniform1i(u.dep, 1); gl.uniform1i(u.msk, 2);
  const put = (unit, t, src) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gray(); };

  return {
    load(img, dep, msk) { put(0, T.img, img); put(1, T.dep, dep); put(2, T.msk, msk); },
    viewport(w, h) { gl.viewport(0, 0, w, h); },
    draw(s) {
      if (gl.isContextLost()) throw new Error('GL 끊김');
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform2f(u.scale, s.fit.scale[0], s.fit.scale[1]); gl.uniform2f(u.off, s.fit.off[0], s.fit.off[1]);
      gl.uniform2f(u.par, s.par.x * 0.018, s.par.y * 0.018);
      gl.uniform1f(u.t, s.t / 1000); gl.uniform1f(u.aspect, s.view.aspect); gl.uniform1i(u.fx, s.fx);
      const arr = new Float32Array(12); s.candles.forEach(([x, y], i) => { arr[i * 2] = x; arr[i * 2 + 1] = 1 - y; });
      gl.uniform2fv(u.candles, arr); gl.uniform1i(u.nc, s.candles.length);
      gl.uniform1f(u.dim, s.dim);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

function flatRenderer(canvas) {
  const g = canvas.getContext('2d'); let img = null;
  return {
    flat: true,
    load(i) { img = i; },
    viewport() {},
    draw(s) {
      if (!img) return;
      const { scale, off } = s.fit, iw = img.naturalWidth, ih = img.naturalHeight, W = canvas.width, H = canvas.height;
      g.drawImage(img, off[0] * iw, (1 - off[1] - scale[1]) * ih, scale[0] * iw, scale[1] * ih, 0, 0, W, H);
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${0.45 + s.dim * 0.4})`);
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    },
  };
}

export function createScene(canvas) {
  let R = null;
  try { if (!location.search.includes('flat')) R = glRenderer(canvas); } catch (e) { console.warn('WebGL 대신 2D로 그립니다', e); }
  // GL을 한 번 잡은 캔버스는 2D로 못 바꾸니 새 캔버스로 갈아 끼운다
  const swap = () => { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; return c; };
  if (!R) R = flatRenderer(canvas.getContext('webgl') ? swap() : canvas);

  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  // 창 다각형 → 부드러운 가장자리 마스크
  function maskOf(poly, w = 512, h = 288) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.filter = 'blur(3px)'; g.fillStyle = '#fff';
    g.beginPath(); poly.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * w, y * h)); g.closePath(); g.fill(); return c;
  }

  let view = null, fxKind = 0, candles = [], lastImg = null;
  const par = { x: 0, y: 0, tx: 0, ty: 0 };
  let dim = 0, dimT = 0;

  async function setView(v, fx) {
    const [img, dep] = await Promise.all([loadImg(v.img), loadImg(v.depth).catch(() => null)]);
    lastImg = img; R.load(img, dep, maskOf(v.glass || []));
    view = v; fxKind = { rain: 1, snow: 2, sea: 3 }[fx] || 0;
    candles = (v.candles || []).slice(0, 6);
    resize();
  }

  // cover 맞춤: 그림 uv = 화면 uv * scale + off. 세로 화면에서는 v.focus(가로 중심)를 기준으로 자른다
  const fit = { scale: [1, 1], off: [0, 0], w: 1, h: 1 };
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    R.viewport(canvas.width, canvas.height);
    if (!view) return;
    const ca = w / h, ia = view.aspect, z = 1.04; // 시차 여유분만큼 살짝 확대
    let sx = 1 / z, sy = 1 / z;
    if (ca > ia) sy = ia / ca / z; else sx = ca / ia / z;
    const fxc = view.focus ?? 0.5, fyc = 1 - (view.focusY ?? 0.5);
    const ox = Math.min(Math.max(fxc - sx / 2, 0.0), 1 - sx), oy = Math.min(Math.max(fyc - sy / 2, 0), 1 - sy);
    Object.assign(fit, { scale: [sx, sy], off: [ox, oy], w, h });
  }
  window.addEventListener('resize', resize);

  // 화면 좌표(px) ← 그림 좌표(0~1, y는 위가 0). d: 그 점의 깊이(0 먼 곳 ~ 1 가까운 곳)
  function toScreen(x, y, d = 0.5) {
    const k = d - 0.35;
    const ux = x - par.x * k * 0.018, uy = (1 - y) - par.y * k * 0.018;
    return [((ux - fit.off[0]) / fit.scale[0]) * fit.w, (1 - (uy - fit.off[1]) / fit.scale[1]) * fit.h];
  }
  const pxPerImgH = () => fit.h / fit.scale[1]; // 그림 높이 1 = 화면 px

  // -1~1. 2D에서는 배경이 시차 없이 그려지니 위에 얹은 물건도 움직이지 않게 끈다
  function pointer(nx, ny) { par.tx = R.flat ? 0 : nx; par.ty = R.flat ? 0 : ny; }
  function flash(amount) { dim = amount; dimT = performance.now(); }

  function frame(t) {
    if (!view) return;
    par.x += (par.tx - par.x) * 0.06; par.y += (par.ty - par.y) * 0.06;
    const k = Math.max(0, 1 - (t - dimT) / 900);
    try { R.draw({ t, fit, par, view, fx: fxKind, candles, dim: dim * k }); }
    catch (e) {   // 그리다 GL이 죽으면(메모리 부족 등) 2D로 이어 그린다
      if (R.flat) return;
      console.warn('2D로 바꿉니다', e); R = flatRenderer(swap()); R.load(lastImg); par.tx = par.ty = 0; resize();
    }
  }

  return { setView, frame, toScreen, pointer, resize, flash, pxPerImgH, get fit() { return fit; } };
}

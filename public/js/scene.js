// 실사 배경 한 장을 WebGL로 그린다: 화면 꽉 채우기(cover) + 깊이 지도 시차(폰 기울기·마우스) + 유리창 빗방울/눈 + 촛불 일렁임 + 필름 그레인
import { FRAG } from './shader.js';

const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0., 1.); }';

export function createScene(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const u = { img: U('uImg'), dep: U('uDep'), msk: U('uMsk'), res: U('uRes'), scale: U('uScale'), off: U('uOff'), par: U('uPar'),
    t: U('uT'), aspect: U('uAspect'), fx: U('uFx'), candles: U('uCandles'), nc: U('uNc'), dim: U('uDim') };

  const tex = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255])); return t; };
  const T = { img: tex(0), dep: tex(1), msk: tex(2) };
  gl.uniform1i(u.img, 0); gl.uniform1i(u.dep, 1); gl.uniform1i(u.msk, 2);
  const put = (unit, t, src) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };

  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  // 창 다각형 → 부드러운 가장자리 마스크
  function maskOf(poly, w = 512, h = 288) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.filter = 'blur(3px)'; g.fillStyle = '#fff';
    g.beginPath(); poly.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * w, y * h)); g.closePath(); g.fill(); return c;
  }

  let view = null, fxKind = 0, candles = [];
  const par = { x: 0, y: 0, tx: 0, ty: 0 };
  let dim = 0, dimT = 0;

  async function setView(v, fx) {
    const [img, dep] = await Promise.all([loadImg(v.img), loadImg(v.depth).catch(() => null)]);
    put(0, T.img, img);
    if (dep) put(1, T.dep, dep);
    else { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.dep); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255])); }
    put(2, T.msk, maskOf(v.glass || []));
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
    gl.viewport(0, 0, canvas.width, canvas.height);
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
    const k = (d - 0.35);
    const ux = x - par.x * k * 0.018, uy = (1 - y) - par.y * k * 0.018;
    return [((ux - fit.off[0]) / fit.scale[0]) * fit.w, (1 - (uy - fit.off[1]) / fit.scale[1]) * fit.h];
  }
  const pxPerImgH = () => fit.h / fit.scale[1]; // 그림 높이 1 = 화면 px

  function pointer(nx, ny) { par.tx = nx; par.ty = ny; } // -1~1
  function flash(amount) { dim = amount; dimT = performance.now(); }

  function frame(t) {
    if (!view) return;
    par.x += (par.tx - par.x) * 0.06; par.y += (par.ty - par.y) * 0.06;
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform2f(u.scale, fit.scale[0], fit.scale[1]); gl.uniform2f(u.off, fit.off[0], fit.off[1]);
    gl.uniform2f(u.par, par.x * 0.018, par.y * 0.018);
    gl.uniform1f(u.t, t / 1000); gl.uniform1f(u.aspect, view.aspect); gl.uniform1i(u.fx, fxKind);
    const arr = new Float32Array(12); candles.forEach(([x, y], i) => { arr[i * 2] = x; arr[i * 2 + 1] = 1 - y; });
    gl.uniform2fv(u.candles, arr); gl.uniform1i(u.nc, candles.length);
    const k = Math.max(0, 1 - (t - dimT) / 900); gl.uniform1f(u.dim, dim * k);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { setView, frame, toScreen, pointer, resize, flash, pxPerImgH, get fit() { return fit; } };
}

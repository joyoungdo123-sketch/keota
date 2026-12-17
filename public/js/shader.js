// 배경 셰이더. uImg 실사 그림, uDep 깊이(흰=가까움), uMsk 창 영역. 그림 uv는 아래가 0
export const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D uImg, uDep, uMsk;
uniform vec2 uRes, uScale, uOff, uPar;
uniform float uT, uAspect, uDim;
uniform int uFx, uNc;
uniform vec2 uCandles[6];

float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 h23(vec2 p){ return vec3(h21(p), h21(p + 17.1), h21(p + 31.7)); }

// 시차: 깊이를 두 번 읽어 가까운 것일수록 더 움직인다
vec2 parallax(vec2 b){
  float d = texture2D(uDep, b).r;
  vec2 uv = b + uPar * (d - 0.35);
  d = texture2D(uDep, uv).r;
  return b + uPar * (d - 0.35);
}

// 유리 위 빗방울: 맺힌 방울(생겼다 사라짐) 두 겹 + 흘러내리는 방울과 그 자국. xy=방울 안 위치(가장자리 1), z=방울, w=맑은 자국
vec4 rain(vec2 uv){
  vec2 P = uv * vec2(uAspect, 1.0);
  vec4 o = vec4(0.0);
  for (int i = 0; i < 2; i++){
    float sc = i == 0 ? 24.0 : 52.0;
    vec2 g = P * sc + float(i) * 3.7;
    vec2 id = floor(g), gv = fract(g) - 0.5;
    vec3 n = h23(id);
    vec2 c = (n.xy - 0.5) * 0.55;
    float r = mix(0.06, 0.2, n.z * n.z * n.z);
    float life = fract(uT * 0.04 + n.x * 7.0);
    float on = step(0.5, n.y) * smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.9, life);
    vec2 d = (gv - c) / r;
    float m = smoothstep(1.0, 0.82, length(d)) * on;
    o.xy += d * m; o.z = max(o.z, m);
  }
  float cols = 9.0;
  vec2 q = P * vec2(cols, 1.0);
  float cid = floor(q.x);
  vec3 n = h23(vec2(cid, 11.3));
  float y = fract(n.x - uT * (0.035 + n.y * 0.06));
  float x = cid + 0.5 + (n.z - 0.5) * 0.6 + sin(P.y * 22.0 + n.x * 6.0) * 0.05;
  vec2 dd = vec2((q.x - x) / cols, P.y - y);
  float R = 0.0045 + n.z * 0.004;
  vec2 e = dd / vec2(R, R * 1.35);
  float alive = step(0.35, n.y);
  float m = smoothstep(1.0, 0.8, length(e)) * alive;
  o.xy = mix(o.xy, e, m); o.z = max(o.z, m);
  o.w = smoothstep(R, 0.0, abs(dd.x)) * step(0.0, dd.y) * smoothstep(0.3, 0.0, dd.y) * alive;
  return o;
}

// 창밖 눈: 세 겹, 먼 것일수록 작고 느리게
float snow(vec2 uv){
  float s = 0.0;
  for (int i = 0; i < 3; i++){
    float f = 1.0 + float(i) * 0.8;
    vec2 p = uv * vec2(uAspect, 1.0) * (6.0 * f);
    p.y += uT * (0.5 / f + 0.15);
    p.x += sin(uT * 0.4 + p.y * 0.7 + float(i)) * 0.35;
    vec2 id = floor(p), gv = fract(p) - 0.5;
    vec3 n = h23(id + float(i) * 13.0);
    float r = (0.05 + n.z * 0.06) / f;
    s += smoothstep(r, r * 0.3, length(gv - (n.xy - 0.5) * 0.7)) * step(0.5, n.x) * (1.2 - float(i) * 0.3);
  }
  return s;
}

void main(){
  vec2 base = v * uScale + uOff;
  vec2 uv = parallax(base);
  float msk = texture2D(uMsk, uv).r;
  vec3 col = texture2D(uImg, uv).rgb;

  if (uFx == 1 && msk > 0.01){
    vec4 r = rain(uv);
    // 창틀(깊이 지도에서 가까운 곳)에는 맺히지 않게: 유리 너머는 깊이가 어둡다
    float glassOnly = smoothstep(0.32, 0.18, texture2D(uDep, uv).r);
    float m = clamp(r.z, 0.0, 1.0) * msk * glassOnly;
    float l = length(r.xy);
    // 방울은 작은 렌즈: 반대편 풍경이 뒤집혀 맺히고, 가장자리는 어둡고, 왼쪽 위에 작은 반짝임
    vec3 drop = texture2D(uImg, uv - r.xy * 0.01).rgb * 1.06;
    drop *= 1.0 - smoothstep(0.78, 1.0, l) * 0.35;
    drop += smoothstep(0.28, 0.0, length(r.xy - vec2(-0.4, 0.45))) * 0.22;
    // 유리 김: 방울·흘러내린 자국은 맑게
    float fog = msk * glassOnly * (1.0 - clamp(r.w, 0.0, 1.0)) * (1.0 - m);
    col = mix(col, col * 0.9 + vec3(0.04, 0.045, 0.055), fog * 0.3);
    col = mix(col, drop, m);
  }
  if (uFx == 2 && msk > 0.01){
    col += vec3(0.9, 0.93, 1.0) * snow(uv) * msk * 0.85;
  }
  if (uFx == 3){
    // 물결 반짝임: 그림 아래 절반 밝은 곳에서만
    float lum = dot(col, vec3(0.3, 0.6, 0.1));
    float w = sin(uv.x * 220.0 + uT * 1.7 + sin(uv.y * 90.0 + uT) * 2.0) * sin(uv.x * 97.0 - uT * 1.1 + uv.y * 300.0);
    col += vec3(1.0, 0.85, 0.6) * smoothstep(0.75, 1.0, w) * smoothstep(0.45, 0.8, lum) * msk * 0.35;
  }
  // 촛불 일렁임
  for (int i = 0; i < 6; i++){
    if (i >= uNc) break;
    vec2 c = uCandles[i];
    float d = length((uv - c) * vec2(uAspect, 1.0));
    float fl = 0.75 + 0.25 * sin(uT * 9.0 + float(i) * 2.1) * sin(uT * 5.3 + float(i));
    col += vec3(1.0, 0.6, 0.25) * exp(-d * d * 900.0) * 0.18 * fl;
  }
  // 비네트 + 필름 그레인 + 깜빡(진동벨 등)
  vec2 sv = v - 0.5;
  col *= 1.0 - dot(sv, sv) * 0.55;
  col += (h21(v * uRes + fract(uT * 7.0) * 100.0) - 0.5) * 0.035;
  col *= 1.0 - uDim;
  gl_FragColor = vec4(col, 1.0);
}`;

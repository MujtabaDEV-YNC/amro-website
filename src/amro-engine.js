/*!
 * AMRO — Cinematic Coastal Hero v2 (dependency-free WebGL2)
 * Photographic panorama projected on calibrated geometry, flow-animated sea, PBR GLB models,
 * depth-of-field + colour grade composite. Exposes AmroEngine.Hero.
 */
(function (global) {
  'use strict';
  var D2R = Math.PI / 180;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function scl(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.hypot(a[0], a[1], a[2]); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mixv(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  // ---- 4x4 matrices (column-major)
  function mat() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function trs(t, q, s) {
    var x = q[0], y = q[1], z = q[2], w = q[3], sx = s[0], sy = s[1], sz = s[2];
    return new Float32Array([(1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0,
      (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0,
      (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, t[0], t[1], t[2], 1]);
  }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function translate(t) { var m = mat(); m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; return m; }
  function apply(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
  function lookAtM(e, f, u, r) { return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]); }
  function persp(fovy, asp, n, fa) { var f = 1 / Math.tan(fovy / 2); return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); }
  function ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); }

  // ---- sea state shared by shaders and buoyancy
  var WAVES = [[0.13, 21.0, 32, 0.0], [0.08, 12.5, 8, 1.7], [0.05, 7.4, 52, 4.1], [0.035, 4.6, 18, 2.3], [0.022, 2.9, 66, 5.2], [0.014, 1.8, 2, 0.8]];
  var NW = WAVES.length;
  function waveField(x, z, t) {
    var h = 0, sx = 0, sz = 0;
    for (var i = 0; i < NW; i++) {
      var w = WAVES[i], k = 2 * Math.PI / w[1], om = Math.sqrt(9.81 * k) * 0.85, dx = Math.cos(w[2] * D2R), dz = Math.sin(w[2] * D2R);
      var ph = k * (dx * x + dz * z) - om * t + w[3]; h += w[0] * Math.sin(ph); var c = w[0] * k * Math.cos(ph); sx += c * dx; sz += c * dz;
    }
    return { h: h, sx: sx, sz: sz };
  }

  // ------------------------------------------------------------- shaders --
  var HDR = '#version 300 es\nprecision highp float;\n';
  var REF = [
    'uniform vec4 uRef; uniform vec2 uRefSC; uniform vec2 uImg;',
    'vec2 refProjDir(vec3 d){ float cy=d.y*uRefSC.y-d.z*uRefSC.x; float cz=d.y*uRefSC.x+d.z*uRefSC.y; float iz=1.0/max(-cz,1e-4); return vec2(uRef.y+uRef.x*d.x*iz, uRef.z-uRef.x*cy*iz); }',
    'vec2 refProj(vec3 p){ return refProjDir(p-vec3(0.0,uRef.w,0.0)); }',
    'uniform sampler2D uBase;',
    'vec3 skyCol(vec3 d, float lod){ vec2 uv=refProjDir(normalize(vec3(d.x,max(d.y,0.004),d.z))); float above=-uv.y; uv.y=clamp(uv.y,4.0,uRef.z-uRef.x*0.012);',
    '  uv.y=min(uv.y,uRef.z-uRef.x*0.06); uv.x=clamp(uv.x,430.0,740.0); if(above>0.0) uv.y=4.0+min(above*0.02,20.0); return textureLod(uBase, uv/uImg, lod+clamp(above/80.0,0.0,4.0)).rgb; }',
    'vec3 skyBg(vec3 d){ vec2 uv=refProjDir(d); float above=-uv.y; uv.y=clamp(uv.y,4.0,uRef.z-uRef.x*0.004); uv.x=clamp(uv.x,6.0,uImg.x-6.0);',
    '  if(above>0.0) uv.y=4.0+min(above*0.02,20.0); return textureLod(uBase, uv/uImg, clamp(above/70.0,0.0,5.0)).rgb; }',
    'float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }',
    'float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }',
    'float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<3;i++){ s+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }',
    'uniform vec4 uWaves[' + NW + '];',
    'vec3 waves(vec2 xz, float t){ float h=0.0; vec2 s=vec2(0.0); for(int i=0;i<' + NW + ';i++){ vec4 w=uWaves[i]; float k=6.2831853/w.y; float om=sqrt(9.81*k)*0.85;',
    '  vec2 dir=vec2(cos(radians(w.z)),sin(radians(w.z))); float ph=k*dot(dir,xz)-om*t+w.w; h+=w.x*sin(ph); s+=w.x*k*cos(ph)*dir; } return vec3(h,s); }',
    ''].join('\n');

  var VS_TRI = HDR + 'layout(location=0) in vec2 aP; out vec2 vN; void main(){ vN=aP; gl_Position=vec4(aP,0.0,1.0);} ';

  var FS_ENV = HDR + REF + [
    'in vec2 vN; out vec4 oC;',
    'uniform sampler2D uMask;',
    'uniform vec3 uCamPos, uCamR, uCamU, uCamF; uniform vec2 uTan; uniform mat4 uVP; uniform float uTime;',
    'uniform vec2 uFlow; uniform vec3 uSun; uniform vec4 uFloat[4]; uniform int uFloatN; uniform float uSeabed;',
    'vec3 uwFog(vec3 d){ return mix(vec3(0.006,0.05,0.075), vec3(0.05,0.30,0.34), clamp(d.y*0.55+0.5+uCamPos.y*0.018,0.0,1.0)); }',
    'void main(){',
    '  vec3 dir = normalize(uCamF + uCamR*vN.x*uTan.x + uCamU*vN.y*uTan.y);',
    '  if (uCamPos.y < 0.0){',
    '    vec3 fogc = uwFog(dir); vec3 col = fogc; float dpt = 1.0;',
    '    if (dir.y < -0.001){',
    '      float t = (uSeabed-uCamPos.y)/dir.y; vec3 Pb = uCamPos + dir*t;',
    '      float cau = pow(abs(sin(Pb.x*1.9+fbm(Pb.xz*0.7+uTime*0.3)*6.0)*sin(Pb.z*1.7+fbm(Pb.zx*0.6-uTime*0.25)*6.0)), 6.0);',
    '      vec3 sand = vec3(0.47,0.44,0.36)*(0.7+0.3*fbm(Pb.xz*1.3))*(0.55+0.45*fbm(Pb.xz*0.12));',
    '      vec3 sb = sand*(0.42+1.1*cau);',
    '      col = mix(sb, fogc, 1.0-exp(-t*0.075)); vec4 cp = uVP*vec4(Pb,1.0); dpt = clamp(cp.z/cp.w*0.5+0.5,0.0,1.0);',
    '    } else {',
    '      float t = -uCamPos.y/max(dir.y,1e-3); vec3 Ps = uCamPos + dir*t; vec3 w = waves(Ps.xz, uTime);',
    '      float win = smoothstep(0.6, 0.72, dir.y + (w.y+w.z)*0.6 + (fbm(Ps.xz*0.8+uTime*0.4)-0.5)*0.06);',
    '      vec3 sky = skyBg(normalize(vec3(dir.x*1.33, max(dir.y,0.2), dir.z*1.33)))*1.15;',
    '      vec3 tir = vec3(0.02,0.14,0.17)*(0.8+0.4*fbm(Ps.xz*0.5+uTime*0.2));',
    '      col = mix(fogc, mix(tir, sky, win), exp(-t*0.06));',
    '    }',
    '    float rays = pow(fbm(vec2(dir.x*3.2+uTime*0.03, dir.z*3.2-uTime*0.02)+vec2(atan(dir.x,dir.z)*1.5,0.0)), 3.0)*smoothstep(-0.3,0.9,dir.y);',
    '    col += vec3(0.32,0.62,0.6)*rays*0.55*exp(uCamPos.y*0.05);',
    '    vec2 gp = gl_FragCoord.xy/7.0 + vec2(uTime*2.0, -uTime*5.0); float sp = step(0.9975, hash(floor(gp)));',
    '    col += vec3(0.7,0.85,0.85)*sp*0.35;',
    '    oC = vec4(col,1.0); gl_FragDepth = dpt; return; }',
    '  if (dir.y > -0.0002){ oC = vec4(skyBg(dir),1.0); gl_FragDepth = 1.0; return; }',
    '  float t = -uCamPos.y/dir.y; vec3 P = uCamPos + dir*t;',
    '  vec4 cp = uVP*vec4(P,1.0); gl_FragDepth = clamp(cp.z/cp.w*0.5+0.5, 0.0, 1.0);',
    '  vec2 ip = refProj(P); vec2 uv = ip/uImg;',
    '  bool inImg = uv.x>0.0 && uv.x<1.0 && uv.y>0.0 && uv.y<1.0;',
    '  vec3 mk = inImg ? texture(uMask, uv).rgb : vec3(1.0,0.0,0.0);',
    '  // the beach and the sea plane share sea level: on photographed land the water must never win the depth test',
    '  if (inImg && mk.r < 0.5) gl_FragDepth = 1.0;',
    '  vec3 wv = waves(P.xz, uTime); vec2 s = wv.yz;',
    '  float fpx = length(fwidth(ip));            // reference pixels per screen pixel',
    '  float fpw = length(fwidth(P.xz));          // metres per screen pixel',
    '  vec2 q = P.xz*1.6 + vec2(uTime*0.35, uTime*0.12); float e=0.22; float n0=fbm(q);',
    '  vec2 gn = vec2(fbm(q+vec2(e,0.0))-n0, fbm(q+vec2(0.0,e))-n0)/e; float aaN = 1.0-smoothstep(0.05,0.35,fpw);',
    '  s += gn*0.10*aaN;',
    '  // ripples + contact foam around floating models',
    '  float foam = 0.0;',
    '  for (int i=0;i<4;i++){ if(i>=uFloatN) break; vec4 fl=uFloat[i]; vec2 dv=P.xz-fl.xy; float d=length(dv); float r=fl.z;',
    '    float env = exp(-max(d-r,0.0)/(r*1.1))*step(r*0.7,d); s += normalize(dv+1e-4)*sin(d*14.0/r - uTime*3.2)*env*0.05*fl.w;',
    '    foam += smoothstep(r*1.12, r*0.96, d)*step(r*0.75,d)*(0.45+0.55*vnoise(P.xz*9.0+uTime*1.5))*0.75*fl.w; }',
    '  // ---- photographic water, flow-animated toward the beach (two-phase flow map, no texture swimming)',
    '  float speed = 0.55 + 1.1*mk.g; vec2 fl = uFlow*speed;',
    '  float T = 3.2; float p0 = fract(uTime/T), p1 = fract(uTime/T+0.5); float w0 = 1.0-abs(1.0-2.0*p0);',
    '  vec2 refr = s*0.35;',
    '  vec2 qa = P.xz - fl*(p0-0.5)*T + refr, qb = P.xz - fl*(p1-0.5)*T + refr + vec2(0.37,0.21);',
    '  vec2 lo = vec2(2.0, uRef.z-uRef.x*uRefSC.x/uRefSC.y+1.0), hi = uImg-2.0;',
    '  vec3 ca = texture(uBase, clamp(refProj(vec3(qa.x,0.0,qa.y)),lo,hi)/uImg).rgb, cb = texture(uBase, clamp(refProj(vec3(qb.x,0.0,qb.y)),lo,hi)/uImg).rgb;',
    '  vec3 painted = mix(cb, ca, w0);',
    '  // ---- procedural water for close-ups (when the photo runs out of pixels) and outside the photo',
    '  vec3 bodyAvg = textureLod(uBase, clamp(uv,vec2(0.001),vec2(0.999)), 5.5).rgb;',
    '  vec3 N = normalize(vec3(-s.x, 1.0, -s.y)); vec3 V = -dir;',
    '  float F = 0.02+0.98*pow(1.0-max(dot(N,V),0.0),5.0), F0 = 0.02+0.98*pow(1.0-max(V.y,0.0),5.0);',
    '  vec3 R = reflect(dir,N); vec3 refl = skyCol(R, 1.5), refl0 = skyCol(vec3(dir.x,-dir.y,dir.z), 1.5);',
    '  float dif = dot(N,uSun)-uSun.y;',
    '  vec3 proc = bodyAvg*(1.0+0.6*dif) + (refl*F - refl0*F0)*0.9;',
    '  float outK = smoothstep(0.0, 0.08, max(max(-uv.x, uv.x-1.0), uv.y-1.0));',
    '  float magn = max(smoothstep(0.3, 0.1, fpx), outK);',
    '  vec3 col = mix(painted*(1.0+0.18*dif) + (refl*F-refl0*F0)*0.35, proc, magn);',
    '  float sp = max(dot(R,uSun),0.0); col += vec3(1.0,0.96,0.88)*pow(sp,900.0)*0.6*(0.3+0.7*aaN);',
    '  col = mix(col, vec3(0.93,0.96,0.97), clamp(foam,0.0,1.0)*0.85);',
    '  oC = vec4(col,1.0);',
    '}'].join('\n');

  var VS_MESH = HDR + 'layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; uniform mat4 uVP; out vec2 vUV; void main(){ vUV=aUV; gl_Position=uVP*vec4(aPos,1.0); }';
  var FS_MESH = HDR + 'in vec2 vUV; out vec4 oC; uniform sampler2D uBase; uniform sampler2D uMask; uniform vec2 uImg; uniform float uTearK; uniform float uTime; uniform float uSwash;\n' +
    'void main(){ float a = 1.0-texture(uMask, vUV).r; if (a < 0.5) discard;\n' +
    '  vec2 ip = vUV*uImg; float da = length(dFdx(ip)), db = length(dFdy(ip)); float an = max(da,db)/max(min(da,db),1e-3);\n' +
    '  if (uTearK > 0.0 && an > uTearK) discard;   // rubber-sheet triangle between depth layers\n' +
    '  vec3 m = texture(uMask, vUV).rgb; vec3 c = texture(uBase, vUV).rgb;\n' +
    '  float wet = smoothstep(0.08, 0.6, m.g) * step(m.b, 0.02);   // baked wet-swash strip (mask G on land)\n' +
    '  if (wet > 0.01 && uSwash > 0.0){ float ph = 0.5 - 0.5*cos(uTime*0.75); vec2 o = vec2(0.6, 0.8)*ph*5.0/uImg;\n' +
    '    c = mix(c, texture(uBase, vUV - o).rgb, wet*0.85); }\n' +
    '  if (m.b > 0.02){ float T = 26.0; float p0 = fract(uTime/T), p1 = fract(uTime/T+0.5); float w0 = 1.0-abs(1.0-2.0*p0);\n' +
    '    vec2 o0 = vec2((p0-0.5)*14.0, 0.0)/uImg, o1 = vec2((p1-0.5)*14.0, 0.0)/uImg;\n' +
    '    vec3 d = mix(texture(uBase, vUV-o1).rgb, texture(uBase, vUV-o0).rgb, w0); c = mix(c, d, m.b); }\n' +
    '  oC = vec4(c, 1.0); }';

  var VS_SPR = HDR + 'layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; uniform mat4 uVP; out vec2 vUV; void main(){ vUV=aUV; gl_Position=uVP*vec4(aPos,1.0); }';
  var FS_SPR = HDR + 'in vec2 vUV; out vec4 oC; uniform sampler2D uTex; void main(){ vec4 c=texture(uTex,vUV); if(c.a<0.01) discard; oC=c; }';

  var VS_PBR = HDR + REF + [
    'layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aCol;',
    'uniform mat4 uModel, uVP, uLightVP; uniform float uMirror; uniform float uTime;',
    'out vec3 vW; out vec3 vN; out vec2 vUV; out vec4 vCol; out vec4 vL;',
    'void main(){ vec4 w = uModel*vec4(aPos,1.0); vN = normalize(mat3(uModel)*aNor); vUV=aUV; vCol=aCol; vL = uLightVP*w; vW = w.xyz;',
    '  if (uMirror > 0.5){ w.y = -w.y; w.x += sin(w.y*5.0+uTime*2.1)*0.035*(-w.y); }',
    '  gl_Position = uVP*w; }'].join('\n');
  var FS_PBR = HDR + REF + [
    'in vec3 vW; in vec3 vN; in vec2 vUV; in vec4 vCol; in vec4 vL; out vec4 oC;',
    'uniform vec4 uBaseCol; uniform vec3 uEmis; uniform float uMetal, uRough, uHasTex, uEmisK, uMirror, uTime; uniform sampler2D uTex;',
    'uniform sampler2D uShadow; uniform vec3 uCamPos, uSun, uSunCol, uWater;',
    'vec3 uwFogL(vec3 d){ return pow(mix(vec3(0.006,0.05,0.075), vec3(0.05,0.30,0.34), clamp(d.y*0.55+0.5+uCamPos.y*0.018,0.0,1.0)), vec3(2.2)); }',
    'float shadowAt(vec4 l){ vec3 p = l.xyz/l.w*0.5+0.5; if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0) return 1.0; float s=0.0; vec2 ts=1.0/vec2(textureSize(uShadow,0));',
    '  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ float d=texture(uShadow,p.xy+vec2(x,y)*ts).r; s += (p.z-0.0025 > d) ? 0.0 : 1.0; } return s/9.0; }',
    'vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); } vec3 toSrgb(vec3 c){ return pow(max(c,0.0), vec3(1.0/2.2)); }',
    'void main(){',
    '  vec3 alb = uBaseCol.rgb * vCol.rgb; if (uHasTex>0.5) alb *= toLin(texture(uTex, vUV).rgb);',
    '  vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N; vec3 V = normalize(uCamPos - vW); vec3 L = uSun; vec3 H = normalize(V+L);',
    '  float NdL = max(dot(N,L),0.0), NdV = max(dot(N,V),1e-3), NdH = max(dot(N,H),0.0), VdH = max(dot(V,H),0.0);',
    '  float a = uRough*uRough, a2 = a*a; float Dd = a2/(3.14159*pow(NdH*NdH*(a2-1.0)+1.0,2.0));',
    '  float k = (uRough+1.0)*(uRough+1.0)/8.0; float Gg = (NdL/(NdL*(1.0-k)+k))*(NdV/(NdV*(1.0-k)+k));',
    '  vec3 F0 = mix(vec3(0.04), alb, uMetal); vec3 Fs = F0 + (1.0-F0)*pow(1.0-VdH,5.0);',
    '  vec3 spec = Dd*Gg*Fs/max(4.0*NdL*NdV,1e-3);',
    '  float sh = shadowAt(vL);',
    '  vec3 kd = (1.0-Fs)*(1.0-uMetal);',
    '  vec3 direct = (kd*alb/3.14159 + spec)*uSunCol*NdL*sh*3.14159;',
    '  // image-based ambient from the panorama sky and the sea',
    '  vec3 skyA = toLin(skyCol(vec3(0.0,1.0,-0.4), 4.0)); vec3 seaA = toLin(uWater)*0.9;',
    '  vec3 irr = mix(seaA, skyA, clamp(N.y*0.5+0.5,0.0,1.0));',
    '  vec3 R = reflect(-V,N); vec3 env = R.y>0.0 ? toLin(skyCol(R, uRough*6.0)) : mix(toLin(uWater), skyA*0.6, pow(1.0+R.y,6.0));',
    '  vec3 Fr = F0 + (max(vec3(1.0-uRough),F0)-F0)*pow(1.0-NdV,5.0);',
    '  float ao = 0.55+0.45*clamp(N.y*0.5+0.6,0.0,1.0);',
    '  vec3 col = direct + (kd*alb*irr*0.95 + env*Fr*(1.0-uRough*0.6))*ao + uEmis*uEmisK;',
    '  // waterline: submerged parts fade into the sea, with a thin foam contact line',
    '  vec3 wv = waves(vW.xz, uTime); float under = wv.x - vW.y;',
    '  if (uCamPos.y < 0.0){',
    '    if (under < -0.02) discard;',
    '    float dd = length(vW-uCamPos); vec3 vd = normalize(vW-uCamPos);',
    '    float cau = 0.65+0.7*pow(vnoise(vW.xz*2.2+vec2(uTime*0.6,-uTime*0.4))*vnoise(vW.xz*3.1-uTime*0.5),1.2);',
    '    vec3 uc = (kd*alb*irr*0.5 + direct*0.6*cau*max(N.y,0.15))*exp(-max(under,0.0)*0.05) + alb*vec3(0.10,0.16,0.17)*max(dot(N,-vd),0.0) + vec3(0.04,0.11,0.12)*pow(1.0-max(dot(N,-vd),0.0),3.0);',
    '    uc = mix(uc, uwFogL(vd), 1.0-exp(-dd*0.085));',
    '    oC = vec4(toSrgb(uc),1.0); return; }',
    '  if (uMirror < 0.5){',
    '    if (under > 0.7) discard;',
    '    col = mix(col, toLin(uWater)*0.85, clamp(1.0-exp(-max(under,0.0)*7.0),0.0,1.0));',
    '    col = mix(col, vec3(0.85,0.9,0.92), smoothstep(0.05,0.0,abs(under))*0.55*(0.5+0.5*vnoise(vW.xz*12.0+uTime*2.0)));',
    '    oC = vec4(toSrgb(col),1.0); return; }',
    '  // mirrored pass: reflection in the sea, darker and fading with depth',
    '  if (vW.y < wv.x) discard;',
    '  float fade = exp(-max(vW.y,0.0)*0.55);',
    '  oC = vec4(mix(toSrgb(col)*0.8, uWater, 0.45), 1.0)*0.42*fade;',
    '}'].join('\n');
  var VS_SHADOW = HDR + 'layout(location=0) in vec3 aPos; uniform mat4 uModel, uLightVP; void main(){ gl_Position = uLightVP*uModel*vec4(aPos,1.0); }';
  var FS_SHADOW = HDR + 'out vec4 oC; void main(){ oC=vec4(1.0); }';

  var FS_COMP = HDR + [
    'in vec2 vN; out vec4 oC; uniform sampler2D uCol; uniform sampler2D uDep; uniform vec2 uRes;',
    'uniform float uNear, uFar, uFocus, uAperture, uGrade, uTime; uniform float uVignette;',
    'float lin(float d){ float z=d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }',
    'float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }',
    'void main(){',
    '  vec2 uv = vN*0.5+0.5; vec2 px = 1.0/uRes; vec3 c = texture(uCol, uv).rgb;',
    '  { vec3 L3=vec3(0.299,0.587,0.114); float lN=dot(texture(uCol,uv+vec2(0,-px.y)).rgb,L3), lS=dot(texture(uCol,uv+vec2(0,px.y)).rgb,L3), lE=dot(texture(uCol,uv+vec2(px.x,0)).rgb,L3), lW=dot(texture(uCol,uv+vec2(-px.x,0)).rgb,L3), lM=dot(c,L3);',
    '    float mn=min(lM,min(min(lN,lS),min(lE,lW))), mx=max(lM,max(max(lN,lS),max(lE,lW)));',
    '    if (mx-mn > max(0.06, mx*0.16)){ vec2 d = vec2(-(lN-lS), lE-lW); float dm = max(min(abs(d.x),abs(d.y)), 0.02); d = clamp(d/dm, -2.0, 2.0)*px;',
    '      vec3 a = 0.5*(texture(uCol,uv-d*0.166).rgb+texture(uCol,uv+d*0.166).rgb); vec3 b = a*0.5+0.25*(texture(uCol,uv-d*0.5).rgb+texture(uCol,uv+d*0.5).rgb);',
    '      float lb = dot(b,L3); c = (lb<mn||lb>mx) ? a : b; } }',
    '  if (uAperture > 0.001){',
    '    float d = lin(texture(uDep, uv).r); float coc = clamp(abs(1.0/max(d,0.1) - 1.0/uFocus)*uAperture, 0.0, 1.0);',
    '    if (coc > 0.02){ vec3 acc = vec3(0.0); float wsum=0.0; float r = coc*14.0; float lod = log2(max(r*0.6,1.0));',
    '      for (int i=0;i<12;i++){ float a = float(i)*2.39996+hash(uv*uRes)*0.6; float rr = sqrt((float(i)+0.5)/12.0)*r;',
    '        vec2 o = vec2(cos(a),sin(a))*rr/uRes; acc += textureLod(uCol, uv+o, lod).rgb; wsum += 1.0; }',
    '      c = mix(c, acc/wsum, smoothstep(0.02,0.25,coc)); } }',
    '  // cinematic grade: gentle S-curve, warm highlights / cool shadows, controlled saturation, vignette',
    '  vec3 g = c; float l = dot(g, vec3(0.2126,0.7152,0.0722));',
    '  g = mix(vec3(l), g, 1.06);',
    '  g = g + (g-0.5)*0.08 - (g-0.5)*abs(g-0.5)*0.14;',
    '  g *= mix(vec3(0.97,1.0,1.04), vec3(1.03,1.005,0.97), smoothstep(0.25,0.85,l));',
    '  vec2 vc = uv-0.5; g *= 1.0 - uVignette*dot(vc*vec2(1.0,0.82),vc*vec2(1.0,0.82))*1.35;',
    '  c = mix(c, g, uGrade);',
    '  c += (hash(uv*uRes)-0.5)/255.0;',   // static dither (no per-frame grain)
    '  oC = vec4(c,1.0);',
    '}'].join('\n');

  // ------------------------------------------------------------- GL utils --
  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { var e = gl.getShaderInfoLog(s); throw new Error(e + '\n' + src.split('\n').map(function (l, i) { return (i + 1) + ': ' + l; }).join('\n')); }
    return s;
  }
  function program(gl, vs, fs) {
    var p = gl.createProgram(); gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var inf = gl.getActiveUniform(p, i); u[inf.name.replace('[0]', '')] = gl.getUniformLocation(p, inf.name); }
    return { p: p, u: u };
  }
  function loadImage(src) { return new Promise(function (res, rej) { var im = new Image(); im.decoding = 'async'; im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('image ' + String(src).slice(0, 60))); }; im.src = src; }); }
  // Embedded (data:) models are decoded in place: some sandboxed viewers block fetch() even for data URIs.
  function loadBuf(src) {
    if (/^data:/.test(src)) return new Promise(function (res, rej) {
      try { var b64 = src.slice(src.indexOf(',') + 1), bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); res(u.buffer); } catch (e) { rej(e); }
    });
    return fetch(src).then(function (r) { if (!r.ok) throw new Error('model ' + src + ' HTTP ' + r.status); return r.arrayBuffer(); })
      .catch(function () { return new Promise(function (res, rej) { var x = new XMLHttpRequest(); x.open('GET', src); x.responseType = 'arraybuffer';
        x.onload = function () { (x.status === 200 || x.status === 0) && x.response ? res(x.response) : rej(new Error('model ' + src)); }; x.onerror = function () { rej(new Error('model ' + src)); }; x.send(); }); });
  }
  function tex(gl, img, o) {
    o = o || {}; var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premul);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    var wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso && o.mip) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); return t;
  }

  // ------------------------------------------------------------- GLB loader --
  function parseGLB(gl, buf) {
    var dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not glb');
    var jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
    var binOff = 20 + jl + 8, bin = buf.slice(binOff, binOff + dv.getUint32(20 + jl, true));
    var TYPES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    function accessor(i) {
      var a = json.accessors[i], v = json.bufferViews[a.bufferView], off = (v.byteOffset || 0) + (a.byteOffset || 0), n = a.count * TYPES[a.type];
      return a.componentType === 5126 ? new Float32Array(bin, off, n) : a.componentType === 5125 ? new Uint32Array(bin, off, n) : new Uint16Array(bin, off, n);
    }
    var images = (json.images || []).map(function (im) {
      var v = json.bufferViews[im.bufferView]; var blob = new Blob([new Uint8Array(bin, v.byteOffset || 0, v.byteLength)], { type: im.mimeType });
      return loadImage(URL.createObjectURL(blob));
    });
    return Promise.all(images).then(function (imgs) {
      var texs = imgs.map(function (im) { return tex(gl, im, { mip: true, repeat: true }); });
      var mats = (json.materials || []).map(function (m) {
        var pb = m.pbrMetallicRoughness || {};
        return { base: pb.baseColorFactor || [1, 1, 1, 1], metal: pb.metallicFactor == null ? 1 : pb.metallicFactor, rough: pb.roughnessFactor == null ? 1 : pb.roughnessFactor,
          emis: m.emissiveFactor || [0, 0, 0], tex: pb.baseColorTexture ? texs[json.textures[pb.baseColorTexture.index].source] : null, name: m.name };
      });
      var meshes = json.meshes.map(function (me) {
        return me.primitives.map(function (pr) {
          var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
          function attr(loc, name, size, def) {
            var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
            var data = pr.attributes[name] != null ? accessor(pr.attributes[name]) : def;
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
          }
          var pos = accessor(pr.attributes.POSITION), nv = pos.length / 3;
          attr(0, 'POSITION', 3); attr(1, 'NORMAL', 3); attr(2, 'TEXCOORD_0', 2, new Float32Array(nv * 2));
          var ones = new Float32Array(nv * 4).fill(1); attr(3, 'COLOR_0', 4, ones);
          var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); var idx = accessor(pr.indices); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
          gl.bindVertexArray(null);
          return { vao: vao, count: idx.length, type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, mat: mats[pr.material] };
        });
      });
      var nodes = json.nodes.map(function (n) { return { name: n.name, mesh: n.mesh, children: n.children || [], local: n.matrix ? new Float32Array(n.matrix) : trs(n.translation || [0, 0, 0], n.rotation || [0, 0, 0, 1], n.scale || [1, 1, 1]) }; });
      var roots = (json.scenes[json.scene || 0].nodes);
      return { nodes: nodes, meshes: meshes, roots: roots, byName: function (nm) { return nodes.filter(function (n) { return n.name === nm; })[0]; } };
    });
  }

  var E_add = add;
  // ----------------------------------------------------------------- Hero --
  function Hero(root, cfg) {
    this.root = root; this.cfg = cfg; this.S = cfg.scene;
    this.canvas = root.querySelector('[data-amro-canvas]'); this.fx = root.querySelector('[data-amro-fx]'); this.ctx = this.fx.getContext('2d');
    this.reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.time = 0; this.running = false; this.visible = true; this.quality = 1; this.frameTimes = [];
    var cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    this.dprCap = 1.5; if (cores <= 4 || mem <= 4) this.quality = 0.8;
    this.mouse = { x: 0, y: 0, sx: 0, sy: 0 }; this.drag = { v: 0, off: 0 };
    this.scrollP = 0; this.scrollS = 0; this.intro = this.reduced ? 1 : 0; this.introStart = 0;
    this.focus = null; this.focusK = 0;
  }
  var P = Hero.prototype;

  P.refRay = function (u, v) { var S = this.S, sp = Math.sin(S.pitch), cp = Math.cos(S.pitch), dx = (u - S.W / 2) / S.f, dy = -(v - S.H / 2) / S.f; return [dx, dy * cp - sp, -dy * sp - cp]; };
  P.groundPoint = function (u, v) { var d = this.refRay(u, v), t = -this.S.camH / Math.min(d[1], -1e-4); return [d[0] * t, 0, d[2] * t]; };
  P.cardPoint = function (u, v, bu, bv) { var g = this.groundPoint(bu, bv), d = this.refRay(u, v), t = g[2] / d[2]; return [d[0] * t, this.S.camH + d[1] * t, d[2] * t]; };
  P.refPxDir = function (d) { var S = this.S, sp = Math.sin(S.pitch), cp = Math.cos(S.pitch); var cy = d[1] * cp - d[2] * sp, cz = d[1] * sp + d[2] * cp, iz = 1 / Math.max(-cz, 1e-4); return [S.W / 2 + S.f * d[0] * iz, S.H / 2 - S.f * cy * iz]; };
  P.refPx = function (p) { return this.refPxDir(sub(p, [0, this.S.camH, 0])); };

  P.init = function () {
    var self = this, A = this.cfg.assets;
    var gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!this.cfg.preserve });
    if (!gl) return Promise.reject(new Error('webgl2'));
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.root.classList.add('amro-hero--fallback'); self.stop(); });
    var mk = Object.keys(this.cfg.models); this.modelKeys = mk;
    var jobs = [loadImage(A.base), loadImage(A.mask), loadImage(A.depth), loadImage(A.sprites)].concat(mk.map(function (k) { return loadBuf(A.models[k]); }));
    var done = 0, prog = this.cfg.onProgress || function () { };
    return Promise.all(jobs.map(function (j) { return j.then(function (r) { prog(++done / jobs.length); return r; }); }))
      .then(function (r) { return self.build(r); }).then(function () { return self; });
  };

  P.build = function (r) {
    var gl = this.gl, S = this.S, self = this;
    this.texBase = tex(gl, r[0], { mip: true }); this.texMask = tex(gl, r[1]); this.texSpr = tex(gl, r[3], { premul: false });
    this.pEnv = program(gl, VS_TRI, FS_ENV); this.pMesh = program(gl, VS_MESH, FS_MESH); this.pSpr = program(gl, VS_SPR, FS_SPR);
    this.pPbr = program(gl, VS_PBR, FS_PBR); this.pShadow = program(gl, VS_SHADOW, FS_SHADOW); this.pComp = program(gl, VS_TRI, FS_COMP);
    this.vaoTri = gl.createVertexArray(); gl.bindVertexArray(this.vaoTri);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buildMesh(r[2]);
    // airplane sprite quad (far card above the horizon)
    this.vaoPlane = gl.createVertexArray(); gl.bindVertexArray(this.vaoPlane); this.planeBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.planeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 6 * 5 * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    // shadow map
    this.shadowSize = 1024; this.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.shadowFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    this.shadowColor = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.shadowColor); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, this.shadowSize, this.shadowSize);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.shadowColor);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // scene constants
    this.sun = norm(this.cfg.sun || [-0.55, 0.62, -0.25]);
    this.waveU = new Float32Array(NW * 4); WAVES.forEach(function (w, i) { self.waveU.set(w, i * 4); });
    var fd = this.cfg.flow || [0.55, 0.85]; var fl = Math.hypot(fd[0], fd[1]); this.flow = [fd[0] / fl, fd[1] / fl];
    this.anchors = {};
    Object.keys(this.cfg.anchors).forEach(function (k) {
      var a = self.cfg.anchors[k];
      var w = a.model ? null : a.card ? self.cardPoint(a.px[0], a.px[1], a.card[0], a.card[1]) : self.groundPoint(a.px[0], a.px[1]);
      self.anchors[k] = { def: a, world: w, screen: [0, 0, 1], vis: false };
    });
    this.baseCam = { pos: [0, S.camH, 0], target: add([0, S.camH, 0], scl(this.refRay(S.W / 2, S.H / 2), 400)), fov: 40 };
    var MC = this.cfg.models, keys = this.modelKeys;
    return Promise.all(keys.map(function (k, i) { return parseGLB(gl, r[4 + i]); })).then(function (g) {
      self.models = keys.map(function (k, i) { var c = MC[k]; return { key: k, glb: g[i], cfg: c, pos: c.px ? self.groundPoint(c.px[0], c.px[1]) : null }; });
      self.byKey = {}; self.models.forEach(function (m) { self.byKey[m.key] = m; });
      self.buoy = self.byKey.buoy;
      self.models.forEach(function (m) { if (m.cfg.attach) { var b = self.byKey[m.cfg.attach]; m.pos = E_add(b.pos, m.cfg.offset || [0, 0, 0]); } });
    });
  };

  P.buildMesh = function (depthImg) {
    var gl = this.gl, S = this.S;
    var c = document.createElement('canvas'); c.width = S.gw; c.height = S.gh; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(depthImg, 0, 0);
    var px = x.getImageData(0, 0, S.gw, S.gh).data, gw = S.gw, gh = S.gh, pos = new Float32Array(gw * gh * 3), uv = new Float32Array(gw * gh * 2);
    for (var j = 0; j < gh; j++) for (var i = 0; i < gw; i++) {
      var k = j * gw + i, u = Math.min(i * S.step, S.W), v = Math.min(j * S.step, S.H), code = px[k * 4], d = this.refRay(u, v), t;
      if (code === 0) { t = d[1] < -0.0004 ? -S.camH / d[1] : 4000 / -d[2]; if (-d[2] * t > 4000) t = 4000 / -d[2]; }
      else if (code === 255) t = 6000 / -d[2];
      else t = Math.exp(S.logMin + (code - 1) / 253 * (S.logMax - S.logMin)) / -d[2];
      pos[k * 3] = d[0] * t; pos[k * 3 + 1] = S.camH + d[1] * t; pos[k * 3 + 2] = d[2] * t; uv[k * 2] = u / S.W; uv[k * 2 + 1] = v / S.H;
    }
    var idx = new Uint32Array((gw - 1) * (gh - 1) * 6), q = 0;
    for (j = 0; j < gh - 1; j++) for (i = 0; i < gw - 1; i++) { var a0 = j * gw + i, a1 = a0 + 1, a2 = a0 + gw, a3 = a2 + 1; idx[q++] = a0; idx[q++] = a2; idx[q++] = a1; idx[q++] = a1; idx[q++] = a2; idx[q++] = a3; }
    this.vaoMesh = gl.createVertexArray(); gl.bindVertexArray(this.vaoMesh);
    var pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    var ub = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ub); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    this.meshCount = idx.length; gl.bindVertexArray(null);
  };

  P.ensureTargets = function () {
    var gl = this.gl, w = this.canvas.width, h = this.canvas.height;
    if (this.rtW === w && this.rtH === h) return;
    if (this.rtCol) { gl.deleteTexture(this.rtCol); gl.deleteTexture(this.rtDep); gl.deleteFramebuffer(this.rtFbo); }
    this.rtCol = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.rtCol);
    var levels = Math.floor(Math.log2(Math.max(w, h))) + 1; gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.rtDep = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.rtDep); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.rtFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.rtCol, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.rtDep, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.rtW = w; this.rtH = h;
  };

  // ------------------------------------------------------------ camera --
  // Cover-fit framing: the panorama always fills the viewport (no stretching, no empty edges).
  P.framing = function () {
    var S = this.S, A = this.cw / this.ch, imgA = S.W / S.H, hImg = 2 * Math.atan((S.W / 2) / S.f);
    var vfov = A > imgA ? 2 * Math.atan(Math.tan(hImg / 2) / A) / D2R : 40;
    var focusX = S.W / 2, lift = 0;
    if (A < 1.25) { var k = clamp((A - 0.45) / 0.8, 0, 1); focusX = lerp(this.cfg.mobileFocusX || 560, S.W / 2, k); lift = lerp(4, 0, k); }
    return { vfov: vfov, A: A, yaw: -Math.atan((focusX - S.W / 2) / S.f), lift: lift * D2R, hImg: hImg };
  };

  P.computeCamera = function (dt) {
    var fr = this.framing(), S = this.S, base = this.baseCam, t = this.time;
    this.scrollS += ((this.reduced ? Math.min(this.scrollP, 0) : this.scrollP) - this.scrollS) * (1 - Math.exp(-dt * 4.5));
    if (this.reduced || this.snapDirect) this.scrollS = this.scrollP;   // stage controller eases scroll itself
    var p = this.scrollS;
    var cam = this.cfg.director(this, p, fr);   // story-specific camera {pos,target,fov,dof,focus}
    var dir = sub(cam.target, cam.pos);
    if (cam.rest > 0.001) { // responsive yaw / lift only at the resting composition
      var y = fr.yaw * cam.rest, c = Math.cos(y), s = Math.sin(y); dir = [dir[0] * c + dir[2] * s, dir[1], -dir[0] * s + dir[2] * c];
      dir[1] += Math.tan(fr.lift * cam.rest) * Math.hypot(dir[0], dir[2]);
    }
    if (this.intro < 1) {
      var e = ease(this.intro), iy = (1 - e) * 5 * D2R, cI = Math.cos(iy), sI = Math.sin(iy);
      dir = [dir[0] * cI + dir[2] * sI, dir[1] + (1 - e) * 0.025 * Math.hypot(dir[0], dir[2]), -dir[0] * sI + dir[2] * cI];
      cam.pos = add(cam.pos, [0, (1 - e) * 1.5, (1 - e) * 2.5]); cam.fov *= 1 + (1 - e) * 0.04;
    }
    if (!this.reduced) {
      var calm = cam.rest;
      // no idle drift and no pointer parallax: at rest the camera is perfectly still, so the photographed land never re-samples (no 'floating' sand)
    }
    if (this.focusK > 0.001 && this.focusCam) {
      var fk = ease(this.focusK); dir = mixv(norm(dir), norm(sub(this.focusCam.target, this.focusCam.pos)), fk);
      cam.pos = mixv(cam.pos, this.focusCam.pos, fk); cam.fov = lerp(cam.fov, this.focusCam.fov, fk);
    }
    cam.fov *= fr.vfov / 40;
    var F = norm(dir);
    // keep the land side (right) of the photo from running out while near the resting view
    if (cam.rest > 0.01) {
      var th = Math.tan(cam.fov * D2R / 2), ta = th * fr.A;
      for (var it = 0; it < 3; it++) {
        var Rr = norm(cross(F, [0, 1, 0])), Uu = cross(Rr, F), worst = -1e9;
        for (var sy = -0.9; sy <= 0.91; sy += 0.45) {
          var d = norm(add(add(F, scl(Rr, ta)), scl(Uu, sy * th)));
          var rp = d[1] < -0.002 ? this.refPx(add(cam.pos, scl(d, -cam.pos[1] / d[1]))) : this.refPxDir(d);
          if (rp[1] >= 0 && rp[1] <= S.H) worst = Math.max(worst, rp[0]);
        }
        var ex = worst - (S.W - 2); if (ex <= 0) break;
        var ang = Math.atan(ex / S.f) * 1.05 * cam.rest, c3 = Math.cos(ang), s3 = Math.sin(ang); F = norm([F[0] * c3 + F[2] * s3, F[1], -F[0] * s3 + F[2] * c3]);
      }
    }
    // direct camera move (click-to-explore / back): ease from the captured pose to the pose the director gives for the new scroll position
    if (this.blend) {
      var bk = clamp((performance.now() - this.blend.t0) / this.blend.dur, 0, 1), be = ease(bk);
      if (bk >= 1) this.blend = null;
      else { cam.pos = mixv(this.blend.pos, cam.pos, be); F = norm(mixv(this.blend.f, F, be)); cam.fov = lerp(this.blend.fov, cam.fov, be); cam.dof = lerp(this.blend.dof, cam.dof || 0, be); cam.rest = 0; }
    }
    cam.f = F; cam.r = norm(cross(F, [0, 1, 0])); cam.u = cross(cam.r, F);
    this.cam = cam; this.fr = fr; this.p = p; return cam;
  };

  P.startBlend = function (dur) {
    if (!this.cam) return;
    this.blend = { pos: this.cam.pos.slice(), f: this.cam.f.slice(), fov: this.cam.fov, dof: this.cam.dof || 0, t0: performance.now(), dur: this.reduced ? 1 : (dur || 1200) };
  };
  P.matrices = function () {
    var c = this.cam; this.near = 0.2; this.far = 9000;
    this.V = lookAtM(c.pos, c.f, c.u, c.r); this.Pm = persp(c.fov * D2R, this.cw / this.ch, this.near, this.far); this.VP = mul(this.Pm, this.V);
  };
  P.project = function (p) {
    var M = this.VP, x = M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], y = M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15];
    return [(x / w * 0.5 + 0.5) * this.cw, (1 - (y / w * 0.5 + 0.5)) * this.ch, w];
  };

  // ------------------------------------------------------------ models --
  P.updateModels = function () {
    var t = this.time * (this.reduced ? 0.4 : 1), self = this;
    this.models.forEach(function (m, i) {
      var c = m.cfg, p = m.pos;
      if (c.world) {   // world-anchored (mooring follows the buoy's heave only; seabed frame is fixed)
        var hv = c.attach && c.follow ? self.byKey[c.attach].heave || 0 : 0;
        m.M = mul(translate([p[0], p[1] + hv * 0.8, p[2]]), rotY((c.yaw || 0) * D2R)); return;
      }
      var w = waveField(p[0], p[2], t), w2 = waveField(p[0] + 1.2, p[2] + 0.7, t - 0.35);
      var heave = w.h * (c.heave || 1) + Math.sin(t * (c.bobRate || 1.0) + i) * (c.bob || 0.03);
      var rollZ = -(w.sx * 0.6 + w2.sx * 0.4) * (c.tilt || 6) + Math.sin(t * 0.8 + i * 2) * (c.idle || 0.012);
      var rollX = (w.sz * 0.6 + w2.sz * 0.4) * (c.tilt || 6) + Math.sin(t * 0.63 + i) * (c.idle || 0.012);
      var yaw = (c.yaw || 0) * D2R + Math.sin(t * 0.05 + i) * 0.04 + (m === self.buoy ? self.drag.off : 0);
      m.M = mul(translate([p[0], heave, p[2]]), mul(rotY(yaw), mul(rotX(rollX), mul(rotZ(rollZ), trs([0, 0, 0], [0, 0, 0, 1], [c.scale || 1, c.scale || 1, c.scale || 1])))));
      m.heave = heave;
    });
  };
  P.modelPoint = function (m, local) { return apply(m.M, local); };

  P.drawGLB = function (prog, m, mirror, shadowOnly) {
    var gl = this.gl, self = this, u = prog.u;
    function walk(ni, parent) {
      var n = m.glb.nodes[ni], M = mul(parent, n.local);
      if (n.name === 'wind_vane') M = mul(M, rotY(self.time * (self.reduced ? 0.1 : 0.7) + Math.sin(self.time * 0.9) * 0.4));
      if (n.mesh != null) m.glb.meshes[n.mesh].forEach(function (pr) {
        gl.uniformMatrix4fv(u.uModel, false, M);
        if (!shadowOnly) {
          var mt = pr.mat; gl.uniform4fv(u.uBaseCol, mt.base); gl.uniform1f(u.uMetal, mt.metal); gl.uniform1f(u.uRough, Math.max(0.06, mt.rough)); gl.uniform3fv(u.uEmis, mt.emis);
          var em = 0; if (mt.name === 'lantern_lens') { var ph = (self.time % 5) / 5; em = 0.25 + (self.reduced ? 0.4 : (ph < 0.1 ? Math.sin(ph / 0.1 * Math.PI) * 3.5 : 0)); }
          gl.uniform1f(u.uEmisK, em); gl.uniform1f(u.uHasTex, mt.tex ? 1 : 0);
          if (mt.tex) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, mt.tex); gl.uniform1i(u.uTex, 3); }
        }
        gl.bindVertexArray(pr.vao); gl.drawElements(gl.TRIANGLES, pr.count, pr.type, 0);
      });
      n.children.forEach(function (c) { walk(c, M); });
    }
    m.glb.roots.forEach(function (r) { walk(r, m.M); });
  };

  // ------------------------------------------------------------ render --
  P.resize = function () {
    var r = this.root.getBoundingClientRect(), dpr = Math.min(global.devicePixelRatio || 1, this.dprCap) * this.quality;
    this.cw = Math.max(1, r.width); this.ch = Math.max(1, r.height);
    var W = Math.round(this.cw * dpr), H = Math.round(this.ch * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    var fd = Math.min(global.devicePixelRatio || 1, 2), FW = Math.round(this.cw * fd), FH = Math.round(this.ch * fd);
    if (this.fx.width !== FW || this.fx.height !== FH) { this.fx.width = FW; this.fx.height = FH; }
    this.fxScale = fd;
    (this.domAnchors || []).forEach(function (d) { d.pw = 0; });
    // expose the photo-to-screen mapping to CSS so overlay copy can sit in exact image regions
    var S = this.S, A = this.cw / this.ch, s = A > S.W / S.H ? this.cw / S.W : this.ch / S.H;
    this.root.style.setProperty('--is', s.toFixed(5)); this.root.style.setProperty('--ix0', (this.cw / 2 - S.W / 2 * s).toFixed(1) + 'px'); this.root.style.setProperty('--iy0', (this.ch / 2 - S.H / 2 * s).toFixed(1) + 'px');
  };

  P.render = function () {
    var gl = this.gl, S = this.S, cam = this.cam, self = this, t = this.time * (this.reduced ? 0.4 : 1);
    this.matrices(); this.ensureTargets();
    var refU = function (u) { gl.uniform4f(u.uRef, S.f, S.W / 2, S.H / 2, S.camH); gl.uniform2f(u.uRefSC, Math.sin(S.pitch), Math.cos(S.pitch)); gl.uniform2f(u.uImg, S.W, S.H); if (u.uWaves) gl.uniform4fv(u.uWaves, self.waveU); };
    // --- shadow map for the hero buoy
    var b = this.buoy, bc = add(b.pos, [0, 2, 0]), L = this.sun;
    var lv = lookAtM(add(bc, scl(L, 12)), scl(L, -1), norm(cross(norm(cross(scl(L, -1), [0, 1, 0])), scl(L, -1))), norm(cross(scl(L, -1), [0, 1, 0])));
    this.lightVP = mul(ortho(-3.2, 3.2, -3.2, 3.2, 1, 30), lv);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.pShadow.p); gl.uniformMatrix4fv(this.pShadow.u.uLightVP, false, this.lightVP);
    this.drawGLB(this.pShadow, b, false, true);
    // --- main scene into the offscreen target
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rtFbo); gl.viewport(0, 0, this.rtW, this.rtH);
    gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.disable(gl.BLEND);
    var pe = this.pEnv, u = pe.u; gl.useProgram(pe.p); refU(u);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texBase); gl.uniform1i(u.uBase, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texMask); gl.uniform1i(u.uMask, 1);
    var th = Math.tan(cam.fov * D2R / 2);
    gl.uniform3fv(u.uCamPos, cam.pos); gl.uniform3fv(u.uCamR, cam.r); gl.uniform3fv(u.uCamU, cam.u); gl.uniform3fv(u.uCamF, cam.f);
    gl.uniform2f(u.uTan, th * this.cw / this.ch, th); gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform1f(u.uTime, t);
    gl.uniform2fv(u.uFlow, this.flow); gl.uniform3fv(u.uSun, this.sun); gl.uniform1f(u.uSeabed, this.cfg.seabed || -14);
    var fl = new Float32Array(16), nf = 0; this.models.forEach(function (m) { if (m.cfg.ripple && nf < 4) { fl.set([m.pos[0], m.pos[2], m.cfg.ripple, 1], nf * 4); nf++; } });
    gl.uniform4fv(u.uFloat, fl); gl.uniform1i(u.uFloatN, nf);
    gl.bindVertexArray(this.vaoTri); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL);
    // reflections of the models (mirrored, blended, no depth write)
    var pp = this.pPbr; gl.useProgram(pp.p); refU(pp.u);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texBase); gl.uniform1i(pp.u.uBase, 0);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(pp.u.uShadow, 4);
    gl.uniformMatrix4fv(pp.u.uVP, false, this.VP); gl.uniformMatrix4fv(pp.u.uLightVP, false, this.lightVP);
    gl.uniform3fv(pp.u.uCamPos, cam.pos); gl.uniform3fv(pp.u.uSun, this.sun); gl.uniform3fv(pp.u.uSunCol, this.cfg.sunColor || [1.25, 1.18, 1.05]);
    gl.uniform3fv(pp.u.uWater, this.cfg.waterColor || [0.16, 0.3, 0.36]); gl.uniform1f(pp.u.uTime, t);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.texBase); gl.uniform1i(pp.u.uTex, 3);
    gl.uniform1f(pp.u.uMirror, 1); var under = cam.pos[1] < 0; if (!under) this.models.forEach(function (m) { if (!m.cfg.world) self.drawGLB(pp, m, true); });
    gl.disable(gl.BLEND); gl.depthMask(true);
    // land / infrastructure parallax mesh
    var pm = this.pMesh; gl.useProgram(pm.p); gl.uniformMatrix4fv(pm.u.uVP, false, this.VP); gl.uniform2f(pm.u.uImg, S.W, S.H); gl.uniform1f(pm.u.uTearK, cam.rest > 0.5 ? 0.0 : 9.0); gl.uniform1f(pm.u.uTime, t); gl.uniform1f(pm.u.uSwash, this.reduced ? 0.0 : 1.0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texBase); gl.uniform1i(pm.u.uBase, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texMask); gl.uniform1i(pm.u.uMask, 1);
    if (!under) { gl.bindVertexArray(this.vaoMesh); gl.drawElements(gl.TRIANGLES, this.meshCount, gl.UNSIGNED_INT, 0); this.drawPlane(); }
    // PBR models
    gl.useProgram(pp.p); gl.uniform1f(pp.u.uMirror, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texBase); gl.uniform1i(pp.u.uTex, 3);
    this.models.forEach(function (m) { self.drawGLB(pp, m, false); });
    gl.bindVertexArray(null);
    // --- composite: depth of field + grade
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.rtCol); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.disable(gl.DEPTH_TEST);
    var pc = this.pComp; gl.useProgram(pc.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.rtCol); gl.uniform1i(pc.u.uCol, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.rtDep); gl.uniform1i(pc.u.uDep, 1);
    gl.uniform2f(pc.u.uRes, this.rtW, this.rtH); gl.uniform1f(pc.u.uNear, this.near); gl.uniform1f(pc.u.uFar, this.far);
    gl.uniform1f(pc.u.uFocus, cam.focus || 30); gl.uniform1f(pc.u.uAperture, (cam.dof || 0) * (this.rtH / 900));
    gl.uniform1f(pc.u.uGrade, 1); gl.uniform1f(pc.u.uVignette, this.cfg.vignette == null ? 0.3 : this.cfg.vignette); gl.uniform1f(pc.u.uTime, t % 10);
    gl.bindVertexArray(this.vaoTri); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
  };

  P.drawPlane = function () {
    var gl = this.gl, S = this.S, pl = S.plane; if (!pl) return;
    var t = this.reduced ? 0 : this.time, bb = pl.bbox;
    // fly slowly up and to the right (climbing out), loop every 70 s with a fade
    var k = (t % 70) / 70, dx = k * 220, dy = -k * 90, depth = 1600;
    var corners = [[bb[0], bb[3]], [bb[2], bb[3]], [bb[2], bb[1]], [bb[0], bb[1]]].map(function (c) { return [c[0] + dx, c[1] + dy]; });
    var self = this, uvs = [[0, 1], [1, 1], [1, 0], [0, 0]], data = new Float32Array(30), q = 0;
    [0, 1, 2, 0, 2, 3].forEach(function (i) { var d = self.refRay(corners[i][0], corners[i][1]), s = depth / -d[2]; data.set([d[0] * s, S.camH + d[1] * s, d[2] * s, uvs[i][0], uvs[i][1]], q); q += 5; });
    gl.useProgram(this.pSpr.p); gl.uniformMatrix4fv(this.pSpr.u.uVP, false, this.VP);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texSpr); gl.uniform1i(this.pSpr.u.uTex, 0);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.depthMask(false);
    gl.bindVertexArray(this.vaoPlane); gl.bindBuffer(gl.ARRAY_BUFFER, this.planeBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disable(gl.BLEND); gl.depthMask(true);
  };

  // ------------------------------------------------------------ overlay --
  P.updateAnchors = function () {
    var self = this;
    Object.keys(this.anchors).forEach(function (k) {
      var a = self.anchors[k], w = a.def.model ? self.modelPoint(self.byKey[a.def.model], a.def.local) : a.world;
      var s = self.project(w); a.cur = w; a.screen = s; a.vis = s[2] > 0 && s[0] > -60 && s[0] < self.cw + 60 && s[1] > -60 && s[1] < self.ch + 60;
      var s2 = self.project(add(w, self.cam.r)); a.pxPerM = Math.hypot(s2[0] - s[0], s2[1] - s[1]);
    });
  };
  P.drawFx = function () {
    var c = this.ctx, s = this.fxScale, t = this.time, self = this;
    c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, this.cw, this.ch);
    var W = this.fxWeights || {};
    // telemetry links
    (this.cfg.links || []).forEach(function (L, li) {
      var A = self.anchors[L[0]], B = self.anchors[L[1]]; if (!A || !B || (!A.vis && !B.vis)) return;
      var k = (L[2] === 'net' ? (W.net || 0) : (W.links || 0)); if (k < 0.01) return;
      var a = A.screen, b = B.screen, mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - Math.abs(a[0] - b[0]) * 0.18 - 20;
      c.save(); c.lineWidth = 1.2; c.setLineDash([3, 6]); c.lineDashOffset = -t * 14; c.strokeStyle = 'rgba(140,232,224,' + 0.42 * k + ')';
      c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(mx, my, b[0], b[1]); c.stroke(); c.restore();
      if (!self.reduced) { var uu = (t * 0.22 + li * 0.31) % 1, iu = 1 - uu, x = iu * iu * a[0] + 2 * iu * uu * mx + uu * uu * b[0], y = iu * iu * a[1] + 2 * iu * uu * my + uu * uu * b[1];
        var g = c.createRadialGradient(x, y, 0, x, y, 6); g.addColorStop(0, 'rgba(210,255,250,' + 0.9 * k + ')'); g.addColorStop(1, 'rgba(60,207,192,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 6, 0, 6.283); c.fill(); }
    });
    // wireless signal arcs (as in the approved panorama), pulsing outward
    (this.cfg.signals || []).forEach(function (E, ei) {
      var A = self.anchors[E.anchor]; if (!A || !A.vis) return;
      var k = (W.signals == null ? 1 : W.signals) * (E.k || 1); if (k < 0.01) return;
      var sc = clamp(A.pxPerM * (E.m || 1.2), 7, 60), x = A.screen[0], y = A.screen[1];
      var dirUp = E.down ? 1 : -1;
      for (var r = 0; r < 3; r++) {
        var ph = self.reduced ? 0.5 : ((t / 2.4 + ei * 0.21) % 1), lit = Math.max(0, 1 - Math.abs(ph * 3 - r - 0.5) * 0.9);
        var rad = sc * (0.45 + r * 0.42), al = (0.28 + 0.62 * lit) * k;
        c.strokeStyle = 'rgba(255,255,255,' + al + ')'; c.lineWidth = Math.max(1.4, sc * 0.085); c.lineCap = 'round';
        c.beginPath(); c.arc(x, y + dirUp * -sc * 0.05, rad, dirUp < 0 ? Math.PI * 1.22 : Math.PI * 0.22, dirUp < 0 ? Math.PI * 1.78 : Math.PI * 0.78); c.stroke();
      }
    });
    // annotation leader lines
    (this.leaders || []).forEach(function (Ld) {
      if (Ld.a < 0.01) return; var A = self.anchors[Ld.anchor]; if (!A || !A.vis) return;
      c.strokeStyle = 'rgba(255,255,255,' + 0.85 * Ld.a + ')'; c.lineWidth = 1; c.beginPath(); c.moveTo(A.screen[0], A.screen[1]);
      c.lineTo(Ld.x, Ld.y); c.stroke();
      c.fillStyle = 'rgba(255,255,255,' + Ld.a + ')'; c.beginPath(); c.arc(A.screen[0], A.screen[1], 3.2, 0, 6.283); c.fill();
      c.strokeStyle = 'rgba(126,236,224,' + 0.7 * Ld.a + ')'; c.beginPath(); c.arc(A.screen[0], A.screen[1], 7 + 3 * Math.sin(t * 3), 0, 6.283); c.stroke();
    });
  };
  P.positionDom = function () {
    var self = this;
    (this.domAnchors || []).forEach(function (d) {
      var A = self.anchors[d.anchor]; if (!A) return;
      d.el.style.transform = 'translate3d(' + A.screen[0].toFixed(1) + 'px,' + A.screen[1].toFixed(1) + 'px,0)';
      d.el.classList.toggle('is-offscreen', !A.vis);
    });
  };

  // ------------------------------------------------------------ loop --
  P.frame = function (now) {
    if (!this.running) return; var self = this; this.raf = requestAnimationFrame(function (n) { self.frame(n); });
    var dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now; if (!this.visible) return;
    this.time += dt;
    if (this.intro < 1 && this.introStart) this.intro = clamp((now - this.introStart) / 3200, 0, 1);
    var mk = 1 - Math.exp(-dt * 3); this.mouse.sx += (this.mouse.x - this.mouse.sx) * mk; this.mouse.sy += (this.mouse.y - this.mouse.sy) * mk;
    this.focusK += ((this.focus ? 1 : 0) - this.focusK) * (1 - Math.exp(-dt * 2.6));
    if (!this.drag.active) { this.drag.off += this.drag.v * dt; this.drag.v *= Math.exp(-dt * 2.5); }
    this.tick(dt);
    this.frameTimes.push(dt); if (this.frameTimes.length > 90) {
      var avg = this.frameTimes.reduce(function (a, b) { return a + b; }, 0) / this.frameTimes.length; this.frameTimes.length = 0;
      if (avg > 0.024 && this.quality > 0.55) { this.quality = Math.max(0.55, this.quality - 0.15); this.resize(); }
      else if (avg < 0.0135 && this.quality < 1) { this.quality = Math.min(1, this.quality + 0.1); this.resize(); }
    }
  };
  P.tick = function (dt) { this.computeCamera(dt || 0); this.updateModels(); this.render(); this.updateAnchors(); if (this.cfg.onFrame) this.cfg.onFrame(this); this.drawFx(); this.positionDom(); };
  P.start = function () { if (this.running) return; this.running = true; this.last = 0; var self = this; this.raf = requestAnimationFrame(function (n) { self.frame(n); }); };
  P.stop = function () { this.running = false; cancelAnimationFrame(this.raf); };

  global.AmroEngine = { Hero: Hero, waveField: waveField, smooth: smooth, ease: ease, clamp: clamp, lerp: lerp, add: add, sub: sub, scl: scl, norm: norm, mixv: mixv, len: len, D2R: D2R };
})(window);

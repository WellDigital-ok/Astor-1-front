export const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float a = hash21(i), b = hash21(i+vec2(1,0)), c = hash21(i+vec2(0,1)), d = hash21(i+vec2(1,1));
  vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
float fbm3(vec2 p){
  float v = 0.0, a = 0.5;
  for(int i=0;i<3;i++){ v += a*vnoise(p); p = p*2.03 + 7.1; a *= 0.5; }
  return v;
}
`;

// Sprite de estrella: nucleo suave + halo + cuatro puntas finas.
export const SPRITE = /* glsl */ `
float starSprite(vec2 uv, float spike){
  float r2 = dot(uv, uv);
  float core = exp(-r2*14.0);
  float halo = exp(-sqrt(r2)*3.4)*0.42;
  float cross = (exp(-abs(uv.x)*26.0 - abs(uv.y)*3.2) + exp(-abs(uv.y)*26.0 - abs(uv.x)*3.2)) * spike;
  float box = 1.0 - smoothstep(0.78, 1.0, max(abs(uv.x), abs(uv.y)));
  return (core + halo + cross) * box;
}
`;

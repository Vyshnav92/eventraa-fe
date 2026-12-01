"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

// Full-screen shader: a stage light at the top casting a volumetric cone through drifting haze.
const frag = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec2 uRes;
uniform vec2 uMouse;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++){ v += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; }
  return v;
}

// dust motes: one random speck per grid cell, drifting and twinkling
float motes(vec2 p, float t, float scale, float speed){
  vec2 q = p*scale;
  q.y += t*speed;
  q.x += sin(q.y*0.6 + t*0.25)*0.35;
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  float h = hash(id);
  vec2 off = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
  float d = length(f - off*0.6);
  float tw = 0.45 + 0.55*sin(t*(0.8 + 1.6*h) + h*40.0);
  return smoothstep(0.05 + 0.06*h, 0.0, d) * step(0.68, h) * tw;
}

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;   // centred, y up
  float t = uTime;

  // base: deep navy, slightly lighter at the top
  vec3 col = mix(vec3(0.024,0.05,0.08), vec3(0.05,0.094,0.14), smoothstep(-0.6, 0.6, p.y));

  vec2 src = vec2(uMouse.x*0.04 + sin(t*0.13)*0.015, 0.36);
  vec2 d = p - src;
  float lean = uMouse.x*0.18 + sin(t*0.11)*0.05;      // lean toward pointer + slow sway
  d.x += d.y * lean;
  float depth = -d.y;
  float width = 0.06 + depth*0.62;
  float inCone = smoothstep(width, width*0.15, abs(d.x)) * smoothstep(0.0, 0.06, depth);
  float cone = inCone * exp(-depth*1.15);

  float h1 = fbm(p*2.2 + vec2(t*0.018, t*0.03));
  float h2 = fbm(p*4.8 - vec2(t*0.025, -t*0.012));
  // shafts: noise along the beam angle
  float ang = d.x / (depth + 0.08);
  float shafts = 0.55 + 0.9*noise(vec2(ang*7.0, t*0.08)) * noise(vec2(ang*3.0 + 5.0, t*0.05));
  float beam = cone * (0.3 + 0.95*h1*h2*1.6) * shafts;

  float glow  = exp(-length(d*vec2(0.9, 3.2))*5.5);
  float core  = exp(-length(d*vec2(1.3, 5.0))*16.0);
  float flare = exp(-abs(d.y)*260.0) * exp(-abs(d.x)*2.6);
  float amb   = fbm(p*1.4 + vec2(t*0.008, 0.0)) * smoothstep(0.7, -0.5, p.y);
  // pool of light where the beam meets the "stage"
  vec2 pc = p - vec2(src.x + 0.36*lean, 0.0);         // where the beam axis crosses y = 0
  float pool = exp(-length(pc*vec2(0.9, 7.0))*2.6) * (0.75 + 0.25*h1);

  float m = motes(p, t, 16.0, 0.035) + 0.7*motes(p + 13.0, t, 28.0, 0.022) + 0.35*motes(p + 29.0, t*0.8, 11.0, 0.05);

  col += vec3(0.50,0.70,0.86) * beam * 0.6;
  col += vec3(0.60,0.80,0.95) * glow * 0.35;
  col += vec3(0.90,0.97,1.00) * (core*0.9 + flare*0.55);
  col += vec3(0.12,0.20,0.30) * amb * 0.35;
  col += vec3(0.45,0.66,0.82) * pool * 0.16;
  col += vec3(0.85,0.95,1.00) * m * (inCone*exp(-depth*2.2)*2.2 + glow*0.5);  // only visible where the light is

  // vignette
  col *= 1.0 - 0.45*smoothstep(0.4, 1.3, length(p*vec2(0.8,1.0)));
  gl_FragColor = vec4(col, 1.0);
}
`;

export default function HazeBackground() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "low-power" });
    } catch {
      return; // no WebGL: CSS gradient on body stays as the fallback
    }
    // haze is soft by nature, so render at reduced resolution for cheap GPU cost
    const scale = 0.5;
    renderer.setPixelRatio(1);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";

    const uniforms = {
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2() },
      uMouse: { value: new THREE.Vector2() },
    };
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ uniforms, fragmentShader: frag, vertexShader: "void main(){gl_Position=vec4(position,1.0);}" }),
    );
    scene.add(mesh);

    const resize = () => {
      const w = Math.max(1, Math.floor(window.innerWidth * scale));
      const h = Math.max(1, Math.floor(window.innerHeight * scale));
      renderer.setSize(w, h, false);
      uniforms.uRes.value.set(w, h);
    };
    resize();
    window.addEventListener("resize", resize);

    const target = new THREE.Vector2();
    const onMove = (e: PointerEvent) => target.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener("pointermove", onMove);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let noMotion = mq.matches;
    const onMq = (e: MediaQueryListEvent) => { noMotion = e.matches; if (!noMotion) loop(); };
    mq.addEventListener("change", onMq);

    let raf = 0;
    let last = performance.now();
    const loop = () => {
      cancelAnimationFrame(raf);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      uniforms.uTime.value += dt;
      uniforms.uMouse.value.lerp(target, 0.03);
      renderer.render(scene, camera);
      if (!noMotion) raf = requestAnimationFrame(loop);
    };
    uniforms.uTime.value = 20;
    loop(); // with reduced motion this draws one static frame

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      mq.removeEventListener("change", onMq);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <>
      <div ref={ref} aria-hidden className="fixed inset-0 -z-20" />
      <div aria-hidden className="haze-grid fixed inset-x-0 bottom-0 h-[45vh] -z-10 pointer-events-none" />
    </>
  );
}

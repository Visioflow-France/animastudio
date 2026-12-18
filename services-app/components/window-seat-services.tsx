"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  motion,
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowDown, ArrowRight } from "lucide-react";

/* Une rangée de fenêtres de cabine, chacune ouvrant sur un service
   d'Anima Studio. Le défilement monte vers la fenêtre du milieu, la
   fenêtre remplit l'écran et la caméra continue à travers elle.

   Adaptation de « Window Seat Depth Hero » (21st.dev, systra-tools) :
   quatre fenêtres au lieu de cinq, textes en français, et surtout le
   choix de la fenêtre : cliquer une fenêtre la choisit et le
   défilement joue le même vol — caméra, nuages, vue — dans celle-là.
   Tout le reste — shaders, couleurs, typographie — inchangé. */

/* ---------- contenu ---------- */

/* Centre de la vue dans l'image (part du cadre au centre du vol). */
const VIEW_CENTER = { u: 0.5, v: 0.54 };

type Route = {
  label: string;
  href: string;
  /* La vue qu'on survole en volant à travers la fenêtre, avec sa carte de
     profondeur (blanc proche, noir lointain) et son format. */
  img: string;
  depth: string;
  aspect: number;
  pos: string;
};

/* Le milieu est le voyage que fait la caméra quand on ne choisit rien. */
const ROUTES: Route[] = [
  {
    label: "Création de contenu",
    href: "/services.html#creation-contenu",
    img: "/images/fenetre-creation.jpg",
    depth: "/images/fenetre-creation-depth.png",
    aspect: 720 / 1280,
    pos: "50% 50%",
  },
  {
    label: "Gestion des réseaux sociaux",
    href: "/services.html#reseaux-sociaux",
    img: "/images/fenetre-reseaux.jpg",
    depth: "/images/fenetre-reseaux-depth.png",
    aspect: 1920 / 1280,
    pos: "50% 50%",
  },
  {
    label: "Contenu événementiel",
    href: "/services.html#evenementiel",
    img: "/images/fenetre-evenementiel.jpg",
    depth: "/images/fenetre-evenementiel-depth.png",
    aspect: 736 / 1144,
    pos: "50% 50%",
  },
  {
    label: "Photoshoots & direction artistique",
    href: "/services.html#photoshoots",
    img: "/images/fenetre-photoshoots.jpg",
    depth: "/images/fenetre-photoshoots-depth.png",
    aspect: 736 / 920,
    pos: "50% 50%",
  },
];
const MIDDLE = 2;

const INK = "#1f2328";
const HEATHER = "#8c2a47";
const WALL = "#e4e7ea";
const SANS = "var(--font-manrope), ui-sans-serif, system-ui, sans-serif";
const EASE = [0.22, 1, 0.36, 1] as const;

const REVEAL_DEPTH = 0.025;
const PANE_DEPTH = 0.05;
const OUTER_PANE_DEPTH = 0.058;
const VIEW_DEPTH = 1.5;
const PANE_INSET = 0.115;

/* ---------- timing, en progression du défilement ---------- */

const HEAD_OUT = [0.04, 0.12] as const;
const AIM = [0.03, 0.3] as const;
const TRAVEL = [0.03, 0.95] as const;
const AT_WINDOW = 0.5;
const PASS = [0.42, 0.76] as const;
const DESCENT = [0.48, 0.92] as const;
const TITLE_AT = 0.8;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const between = (v: number, [a, b]: readonly [number, number]) => clamp01((v - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const depthScale = (z: number, depth: number) => (1 + depth) / (1 / z + depth);

/* ---------- shaders ---------- */

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uPhoto;
uniform sampler2D uDepth;
uniform vec2 uStage;
uniform vec4 uExt;
uniform vec4 uHole;
uniform float uHoleOn;
uniform float uSeal;
uniform vec4 uView;
uniform vec2 uShift;
uniform vec3 uPush;
uniform float uRef;
uniform vec3 uMist;
uniform float uDim;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    v += amp * noise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    amp *= 0.5;
  }
  return v;
}

float gap(vec2 base, vec2 disp, float t) {
  return texture2D(uDepth, base - disp * t).r - uRef - t;
}

// La vue, posée sur le rectangle écran uExt (gauche, haut, largeur, hauteur).
vec3 outside(vec2 q) {
  vec2 st = (q - uExt.xy) / uExt.zw;
  vec2 base = uView.xy + st * uView.zw;
  vec2 toUv = uView.zw / uExt.zw;
  vec2 disp = (uShift + (q - uPush.xy) * uPush.z) * toUv;

  // Occlusion parallaxe : du plus proche au plus loin, la première surface
  // que le rayon rencontre, raffinée une fois entre les deux derniers échantillons.
  const int STEPS = 10;
  float tA = 1.0 - uRef;
  float gA = gap(base, disp, tA);
  float tB = tA;
  float gB = gA;
  if (gA < 0.0) {
    for (int i = 1; i <= STEPS; i++) {
      float t = 1.0 - uRef - float(i) / float(STEPS);
      float g = gap(base, disp, t);
      tB = t;
      gB = g;
      if (g >= 0.0) break;
      tA = t;
      gA = g;
    }
    float den = gA - gB;
    if (abs(den) > 1e-5) tB = mix(tA, tB, gA / den);
  }
  vec2 uv = clamp(base - disp * tB, vec2(0.001), vec2(0.999));
  vec3 col = texture2D(uPhoto, uv, -0.5).rgb;
  col *= 1.0 - uDim * 0.46 * smoothstep(0.45, 1.0, q.y / uStage.y);

  // Nuages bas : trois nappes qui viennent vers la caméra, grossissent et
  // s'effacent l'une après l'autre.
  if (uMist.x > 0.002) {
    vec2 c = (q - uStage * 0.5) / max(uStage.x, uStage.y);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float life = fract(uMist.y + fi / 3.0);
      float grow = pow(9.0, life);
      float fade = sin(3.14159 * life);
      vec2 p = c / grow * 3.4 + vec2(fi * 7.3 + uMist.z, fi * 3.1);
      vec2 warp = vec2(fbm(p * 0.7 + fi), 0.0) * 0.6;
      float d = fbm(p + warp);
      float up = fbm(p + warp - vec2(0.0, 0.05));
      float lit = clamp(0.55 + (d - up) * 7.0, 0.0, 1.0);
      vec3 cloud = mix(vec3(0.83, 0.8, 0.82), vec3(0.99, 0.97, 0.965), lit);
      float alpha = smoothstep(0.42, 0.6, d) * fade * uMist.x;
      col = mix(col, cloud, alpha);
    }
  }
  return col;
}

/* Distance signée en px à l'ouverture du hublot : côtés droits, demi
   ellipses en haut et en bas hautes de 38 % de l'ouverture. */
float paneDistance(vec2 q, vec2 centre, vec2 hs) {
  vec2 d = abs(q - centre);
  float ry = 0.76 * hs.y;
  float cy = hs.y - ry;
  if (d.y <= cy) return d.x - hs.x;
  vec2 e = vec2(d.x / hs.x, (d.y - cy) / ry);
  return (length(e) - 1.0) * min(hs.x, ry);
}

void main() {
  vec2 q = vUv * uStage;
  vec3 col = outside(q);
  float alpha = 1.0;
  if (uHoleOn > 0.5) {
    float dist = paneDistance(q, uHole.xy, uHole.zw);
    alpha = 1.0 - smoothstep(-0.7, 0.7, dist);
    // Le joint du hublot extérieur, un peu plus profond donc un peu plus
    // petit : un fin bandeau clair dans l'ouverture quand la caméra est proche.
    float inner = paneDistance(q, uHole.xy, uHole.zw * uSeal);
    float seal = smoothstep(-0.7, 0.7, inner) * (1.0 - smoothstep(-0.7, 0.7, dist));
    float shade = mix(0.9, 1.0, smoothstep(-uHole.w, uHole.w, q.y - uHole.y));
    col = mix(col, vec3(0.88, 0.895, 0.905) * shade, seal * 0.92);
    // Le bord du renforcement garde un peu de lumière hors du hublot.
    col *= mix(0.9, 1.0, smoothstep(0.0, 14.0, -dist));
    // Un léger reflet sur l'acrylique, fixé à la fenêtre, pas à la vue.
    vec2 rel = (q - uHole.xy) / max(uHole.z, 1.0);
    float sheen = exp(-pow(rel.x * 0.55 + rel.y * 0.4 + 0.3, 2.0) * 9.0);
    col += vec3(0.05) * sheen;
  }
  gl_FragColor = vec4(col * alpha, alpha);
}`;

/* ---------- géométrie ---------- */

type Rect = { x: number; y: number; w: number; h: number };

function insidePane(x: number, y: number, hx: number, hy: number) {
  const ry = 0.76 * hy;
  const cy = hy - ry;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ay <= cy) return ax <= hx;
  return (ax / hx) ** 2 + ((ay - cy) / ry) ** 2 <= 1;
}

function coverScale(w: number, h: number, hx: number, hy: number) {
  let z = 1;
  while (z < 200) {
    const s = depthScale(z, PANE_DEPTH);
    if (insidePane(w / 2, h / 2, hx * s, hy * s)) break;
    z *= 1.03;
  }
  return z;
}

function photoView(rect: Rect, aspect: number) {
  const stageAspect = rect.w / rect.h;
  let du = 1;
  let dv = 1;
  if (stageAspect > aspect) dv = aspect / stageAspect;
  else du = stageAspect / aspect;
  const overscan = 1.12;
  du /= overscan;
  dv /= overscan;
  const u0 = Math.min(1 - du, Math.max(0, VIEW_CENTER.u - du / 2));
  const v0 = Math.min(1 - dv, Math.max(0, VIEW_CENTER.v - dv / 2));
  return { u0, v0, du, dv };
}

/* ---------- la caméra ---------- */

type Walk = {
  w: number;
  h: number;
  cx: number;
  cy: number;
  hx: number;
  hy: number;
  cover: number;
  zEnd: number;
  cEnd: number;
  after: number;
  base: number;
  grown: number;
};

type Shot = { c: number; z: number; px: number; py: number; pane: number; through: boolean };

const viewScale = (c: number) => (1 + VIEW_DEPTH) / (1 + VIEW_DEPTH - c);

function shotAt(p: number, k: Walk): Shot {
  const s = easeInOut(between(p, TRAVEL));
  const lnZ = Math.log(k.zEnd);
  const c =
    s <= AT_WINDOW ? 1 - Math.exp((-lnZ * s) / AT_WINDOW) : k.cEnd + (s - AT_WINDOW) * k.after;
  const z = 1 / (1 - Math.min(c, k.cEnd));
  const aim = smooth(between(p, AIM));
  return {
    c,
    z,
    px: mix(k.cx, k.w / 2, aim),
    py: mix(k.cy, k.h / 2, aim),
    pane: depthScale(z, PANE_DEPTH),
    through: z >= k.cover * 1.06,
  };
}

function viewNeed(t: Shot, k: Walk) {
  const ex = t.through ? Infinity : k.hx * t.pane * 1.04;
  const ey = t.through ? Infinity : k.hy * t.pane * 1.04;
  const left = Math.max(0, t.px - ex);
  const right = Math.min(k.w, t.px + ex);
  const top = Math.max(0, t.py - ey);
  const bottom = Math.min(k.h, t.py + ey);
  return Math.max(
    (2 * Math.max(t.px - left, right - t.px)) / k.w,
    (2 * Math.max(t.py - top, bottom - t.py)) / k.h,
  );
}

function makeWalk(w: number, h: number, cx: number, cy: number, hx: number, hy: number) {
  const cover = coverScale(w, h, hx, hy);
  const zEnd = cover * 1.1;
  const k: Walk = {
    w,
    h,
    cx,
    cy,
    hx,
    hy,
    cover,
    zEnd,
    cEnd: 1 - 1 / zEnd,
    after: Math.log(zEnd) / (AT_WINDOW * zEnd),
    base: 0,
    grown: 1,
  };
  for (let i = 0; i <= 160; i++) {
    const t = shotAt(i / 160, k);
    k.base = Math.max(k.base, viewNeed(t, k) / viewScale(t.c));
  }
  k.grown = Math.log(viewScale(shotAt(1, k).c));
  return k;
}

/* ---------- la marche ---------- */

type Spring = { x: number; y: number; vx: number; vy: number };

const stepSpring = (s: Spring, tx: number, ty: number, k: number, dt: number) => {
  const c = 2 * Math.sqrt(k);
  s.vx += (k * (tx - s.x) - c * s.vx) * dt;
  s.vy += (k * (ty - s.y) - c * s.vy) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      img.decode().then(
        () => resolve(img),
        () => resolve(img),
      );
    };
    img.onerror = () => reject(new Error(src));
    img.src = src;
  });

function useWindowWalk({
  canvasRef,
  frameRef,
  wallRef,
  overRef,
  progress,
  enabled,
  focusRef,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  frameRef: RefObject<HTMLDivElement | null>;
  wallRef: RefObject<HTMLDivElement | null>;
  overRef: RefObject<HTMLDivElement | null>;
  progress: MotionValue<number>;
  enabled: boolean;
  focusRef: RefObject<number>;
}) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const wall = wallRef.current;
    const over = overRef.current;
    if (!enabled || !canvas || !frame || !wall || !over) return;

    const attrs: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    };
    const gl2 = canvas.getContext("webgl2", attrs);
    const gl = (gl2 ?? canvas.getContext("webgl", attrs)) as WebGLRenderingContext | null;

    let disposed = false;
    let raf = 0;
    let running = false;
    let visible = false;
    let ready = false;

    const fail = () => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      setState("failed");
    };
    if (!gl) {
      fail();
      return;
    }

    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      fail();
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      fail();
      return;
    }
    gl.useProgram(program);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const u = (name: string) => gl.getUniformLocation(program, name);
    const uni = {
      stage: u("uStage"),
      ext: u("uExt"),
      hole: u("uHole"),
      holeOn: u("uHoleOn"),
      seal: u("uSeal"),
      view: u("uView"),
      shift: u("uShift"),
      push: u("uPush"),
      ref: u("uRef"),
      mist: u("uMist"),
      dim: u("uDim"),
    };
    gl.uniform1i(u("uPhoto"), 0);
    gl.uniform1i(u("uDepth"), 1);

    /* Une paire photo + profondeur par service : on les prépare toutes et
       on branche sur les unités celle de la fenêtre visée, à chaque fois
       que le choix change. */
    let photoTex: (WebGLTexture | null)[] = [];
    let depthTex: (WebGLTexture | null)[] = [];
    const textures: WebGLTexture[] = [];
    const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const makeTex = (img: HTMLImageElement, mips: boolean): WebGLTexture | null => {
      if (Math.max(img.width, img.height) > maxSize) return null;
      const tex = gl.createTexture();
      if (!tex) return null;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const mipmap = mips && gl2 !== null;
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
      );
      if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
      textures.push(tex);
      return tex;
    };
    const bindView = (index: number) => {
      if (!photoTex[index] || !depthTex[index]) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, photoTex[index]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, depthTex[index]);
    };

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const phone = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    const dprCap = phone ? 1.5 : 1.75;
    const maxPixels = phone ? 1_600_000 : 2_600_000;

    const pointer = { x: 0, y: 0 };
    const lean: Spring = { x: 0, y: 0, vx: 0, vy: 0 };
    let size = { w: 0, h: 0 };
    let last = 0;
    let drawn = "";
    let walk: Walk | null = null;
    let walkKey = "";

    /* La fenêtre visée par la caméra : celle qu'on a choisie au clic,
       sinon celle du milieu. Relu à chaque frame, sans remonter le canvas. */
    const middle = (layer: HTMLElement, index: number) => {
      const fig = layer.querySelectorAll<HTMLElement>("[data-window]")[index];
      return {
        fig,
        reveal: fig?.querySelector<HTMLElement>("[data-reveal]") ?? null,
        pane: fig?.querySelector<HTMLElement>("[data-pane]") ?? null,
      };
    };
    let focus = focusRef.current;
    let wallMid = middle(wall, focus);
    let overMid = middle(over, focus);
    const row = wall.querySelector<HTMLElement>("[data-row]");
    const grain = wall.querySelector<HTMLElement>("[data-grain]");
    let wallView = wallMid.pane?.querySelector<HTMLImageElement>("img") ?? null;
    /* La rangée défile horizontalement quand elle déborde (mobile) :
       on la centre au départ, pour montrer d'abord les fenêtres du milieu. */
    const centerRow = () => {
      if (!row) return;
      const d = row.scrollWidth - row.clientWidth;
      if (d > 1 && row.scrollLeft === 0) row.scrollLeft = d / 2;
    };
    centerRow();

    const put = (el: HTMLElement | null, prop: "transform" | "visibility", value: string) => {
      if (el && el.style[prop] !== value) el.style[prop] = value;
    };

    const draw = (dt: number) => {
      if (focusRef.current !== focus) {
        focus = focusRef.current;
        wallMid = middle(wall, focus);
        overMid = middle(over, focus);
        wallView = wallMid.pane?.querySelector<HTMLImageElement>("img") ?? null;
        bindView(focus);
        drawn = "";
      }
      const w = frame.clientWidth;
      const h = frame.clientHeight;
      const fig = wallMid.fig;
      if (w < 2 || h < 2 || !fig || !row) return false;
      const now = performance.now() / 1000;
      const swayX = Math.sin(now * 0.62) * 0.55;
      const swayY = Math.sin(now * 0.41 + 1.3) * 0.3;
      stepSpring(lean, pointer.x + swayX, pointer.y + swayY, 22, dt);

      const p = progress.get();
      const key = [w, h, p, lean.x, lean.y, row.scrollLeft, ready ? 1 : 0]
        .map((v) => v.toFixed(4))
        .join();
      if (key === drawn) return false;
      drawn = key;

      const fw = fig.offsetWidth;
      const fh = fig.offsetHeight;
      const cx = row.offsetLeft + fig.offsetLeft + fw / 2 - row.scrollLeft;
      const cy = row.offsetTop + fig.offsetTop + fh / 2;
      const hx = fw * (0.5 - PANE_INSET);
      const hy = fh * (0.5 - PANE_INSET);
      const layoutKey = [w, h, fw, fh, cx, cy].join();
      if (!walk || layoutKey !== walkKey) {
        walk = makeWalk(w, h, cx, cy, hx, hy);
        walkKey = layoutKey;
      }

      const t = shotAt(p, walk);
      const { z, px, py } = t;
      const tx = px - z * cx;
      const ty = py - z * cy;
      const wallTransform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${z.toFixed(5)})`;
      const reveal = `scale(${(depthScale(z, REVEAL_DEPTH) / z).toFixed(5)})`;
      const pane = `scale(${(t.pane / z).toFixed(5)})`;
      for (const [layer, mid] of [
        [wall, wallMid],
        [over, overMid],
      ] as const) {
        put(layer, "transform", wallTransform);
        put(layer, "visibility", t.through ? "hidden" : "visible");
        put(mid.reveal, "transform", reveal);
        put(mid.pane, "transform", pane);
      }
      put(
        grain,
        "transform",
        `translate3d(${(-tx / z).toFixed(3)}px, ${(-ty / z).toFixed(3)}px, 0) scale(${(1 / z).toFixed(6)})`,
      );

      const g = walk.base * viewScale(t.c);
      const ext: Rect = { x: px - (w * g) / 2, y: py - (h * g) / 2, w: w * g, h: h * g };
      const view = photoView(ext, ROUTES[focus].aspect);

      if (!ready) {
        if (wallView) {
          const ps = t.pane;
          const st = wallView.style;
          st.inset = "auto";
          st.left = `${((ext.x - (view.u0 / view.du) * ext.w - (px - hx * ps)) / ps).toFixed(2)}px`;
          st.top = `${((ext.y - (view.v0 / view.dv) * ext.h - (py - hy * ps)) / ps).toFixed(2)}px`;
          st.width = `${(ext.w / view.du / ps).toFixed(2)}px`;
          st.height = `${(ext.h / view.dv / ps).toFixed(2)}px`;
        }
        return true;
      }

      if (w !== size.w || h !== size.h) {
        const dpr = Math.min(window.devicePixelRatio || 1, dprCap, Math.sqrt(maxPixels / (w * h)));
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        size = { w, h };
      }

      const grow = clamp01(Math.log(viewScale(t.c)) / walk.grown);
      const dsc = smooth(between(p, DESCENT));
      const fx = ext.x + ((VIEW_CENTER.u - view.u0) / view.du) * ext.w;
      const fy = ext.y + ((VIEW_CENTER.v - view.v0) / view.dv) * ext.h;
      const pass = smooth(between(p, PASS));
      const mist =
        0.3 * (1 - smooth(between(p, [0.06, 0.24]))) + 0.5 * Math.sin(Math.PI * between(p, PASS));

      gl.uniform2f(uni.stage, w, h);
      gl.uniform4f(uni.ext, ext.x, ext.y, ext.w, ext.h);
      gl.uniform4f(uni.hole, px, py, hx * t.pane, hy * t.pane);
      gl.uniform1f(uni.holeOn, t.through ? 0 : 1);
      gl.uniform1f(uni.seal, depthScale(z, OUTER_PANE_DEPTH) / t.pane);
      gl.uniform4f(uni.view, view.u0, view.v0, view.du, view.dv);
      gl.uniform2f(
        uni.shift,
        (-lean.x * 0.028 - 0.016 * grow) * ext.h,
        (-lean.y * 0.014 - 0.01 * grow - 0.045 * dsc) * ext.h,
      );
      gl.uniform3f(uni.push, fx, fy, 0.08 * grow + 0.12 * dsc);
      gl.uniform1f(uni.ref, 0.16);
      gl.uniform3f(uni.mist, mist, pass * 1.35, p * 1.4);
      gl.uniform1f(uni.dim, smooth(between(p, [TITLE_AT - 0.06, TITLE_AT + 0.08])));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const moved = draw(dt);
      const settled = !moved && Math.abs(lean.vx) < 1e-4 && Math.abs(lean.vy) < 1e-4;
      if (disposed || !visible || settled) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (running || disposed || !visible) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = frame.getBoundingClientRect();
      pointer.x = clamp01((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = clamp01((e.clientY - r.top) / r.height) * 2 - 1;
      wake();
    };
    const onLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
      wake();
    };
    if (fine) {
      frame.addEventListener("pointermove", onPointer);
      frame.addEventListener("pointerleave", onLeave);
    }
    if (row) row.addEventListener("scroll", wake, { passive: true });
    const off = progress.on("change", wake);
    const ro = new ResizeObserver(() => {
      drawn = "";
      centerRow();
      wake();
    });
    ro.observe(frame);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    io.observe(frame);

    const onLost = (e: Event) => {
      e.preventDefault();
      fail();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    Promise.all([
      ...ROUTES.map((r) => loadImage(r.img)),
      ...ROUTES.map((r) => loadImage(r.depth)),
    ]).then((loaded) => {
      if (disposed) return;
      const photos = loaded.slice(0, ROUTES.length);
      const depths = loaded.slice(ROUTES.length);
      photoTex = photos.map((img) => makeTex(img, true));
      depthTex = depths.map((img) => makeTex(img, false));
      if (
        photoTex.some((t) => !t) ||
        depthTex.some((t) => !t) ||
        gl.getError() !== gl.NO_ERROR
      ) {
        fail();
        return;
      }
      bindView(focusRef.current);
      ready = true;
      drawn = "";
      draw(1 / 60);
      setState("ready");
      wake();
    }, fail);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      off();
      canvas.removeEventListener("webglcontextlost", onLost);
      frame.removeEventListener("pointermove", onPointer);
      frame.removeEventListener("pointerleave", onLeave);
      if (row) row.removeEventListener("scroll", wake);
      [wall, over].forEach((layer) => {
        layer.style.transform = "";
        layer.style.visibility = "";
      });
      if (grain) grain.style.transform = "";
      if (wallView) {
        const st = wallView.style;
        st.inset = st.left = st.top = st.width = st.height = "";
      }
      textures.forEach((tex) => gl.deleteTexture(tex));
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [canvasRef, frameRef, wallRef, overRef, progress, enabled]);

  return state;
}

/* ---------- fenêtres ---------- */

/* Ordre de levée des stores : la paire du milieu d'abord, puis l'extérieur. */
const OPEN_ORDER = [1, 0, 0, 1];

/* Une fenêtre de cabine. `part` décide de ce que cette copie dessine : la
   couche murale dessine le cadre, le renforcement et chaque vue sauf celle
   qu'on vise ; la couche au-dessus du canvas ne dessine que le store de la
   fenêtre visée, exactement au même endroit. Sur le mur, cliquer une
   fenêtre la choisit : la caméra partira dans celle-là. */
function CabinWindow({
  route,
  index,
  part,
  show,
  reduce,
  labelOpacity,
  focus,
  chosen,
  interactive,
  onChoose,
}: {
  route: Route;
  index: number;
  part: "wall" | "over";
  show: boolean;
  reduce: boolean;
  labelOpacity?: MotionValue<number>;
  focus: number;
  chosen: boolean;
  interactive: boolean;
  onChoose: (index: number) => void;
}) {
  const isFocus = index === focus;
  const onWall = part === "wall";
  const drawBlind = reduce || (onWall ? !isFocus : isFocus);
  const order = OPEN_ORDER[index];
  const open = reduce || show;

  const figure = (
    <figure data-window className="wsd-win">
      {onWall && <div className="wsd-frame" aria-hidden />}
      <div data-reveal className={onWall ? "wsd-reveal" : "wsd-reveal wsd-ghost"} aria-hidden />
      <div data-pane className={onWall ? "wsd-pane" : "wsd-pane wsd-ghost"}>
        {onWall && (
          <img
            src={route.img}
            alt=""
            className={isFocus ? "wsd-view wsd-view-wide" : "wsd-view"}
            style={{ objectPosition: route.pos }}
            decoding="async"
          />
        )}
        {onWall && <div className="wsd-glass" aria-hidden />}
        {drawBlind && (
          <div className="wsd-blind" aria-hidden>
            <motion.div
              className="wsd-shade"
              initial={reduce ? false : show ? { y: "-101%" } : { y: "0%" }}
              animate={{ y: open ? "-101%" : "0%" }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { duration: 1.1, ease: EASE, delay: show ? 0 : 0.25 + order * 0.12 }
              }
            />
          </div>
        )}
      </div>
      {onWall && labelOpacity && (
        <motion.span
          className={`wsd-winlabel${chosen ? " wsd-winlabel-chosen" : ""}`}
          style={{ opacity: labelOpacity }}
        >
          {route.label}
          <span className="wsd-enter" aria-hidden="true">
            Entrer
            <ArrowRight className="h-3 w-3" strokeWidth={2} />
          </span>
        </motion.span>
      )}
    </figure>
  );

  if (!onWall) return figure;
  return (
    <a
      href={route.href}
      aria-label={route.label}
      className="wsd-winlink"
      onClick={
        interactive
          ? (e) => {
              e.preventDefault();
              onChoose(index);
            }
          : undefined
      }
    >
      {figure}
    </a>
  );
}

function WindowRow({
  part,
  show,
  reduce,
  labelOpacity,
  focus,
  chosenIndex,
  interactive,
  onChoose,
}: {
  part: "wall" | "over";
  show: boolean;
  reduce: boolean;
  labelOpacity?: MotionValue<number>;
  focus: number;
  chosenIndex?: number | null;
  interactive?: boolean;
  onChoose?: (index: number) => void;
}) {
  return (
    <div data-row className="wsd-row">
      <div className="wsd-rowin">
        {ROUTES.map((route, i) => (
          <CabinWindow
            key={route.label}
            route={route}
            index={i}
            part={part}
            show={show}
            reduce={reduce}
            labelOpacity={labelOpacity}
            focus={focus}
            chosen={chosenIndex === i}
            interactive={interactive ?? false}
            onChoose={onChoose ?? (() => {})}
          />
        ))}
      </div>
    </div>
  );
}

/* ---------- texte ---------- */

function MaskLine({
  children,
  show,
  delay,
  reduce,
  className,
}: {
  children: ReactNode;
  show: boolean;
  delay: number;
  reduce: boolean;
  className?: string;
}) {
  return (
    <span className={`-mb-[0.22em] block overflow-hidden pb-[0.22em] ${className ?? ""}`}>
      <motion.span
        className="block"
        initial={reduce ? false : { y: "130%" }}
        animate={{ y: reduce || show ? "0%" : "130%" }}
        transition={reduce ? { duration: 0 } : { duration: 1, ease: EASE, delay: show ? delay : 0 }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function TrackButton({ label, href, dark }: { label: string; href: string; dark?: boolean }) {
  const item = "flex items-center justify-center gap-2.5 whitespace-nowrap px-6";
  return (
    <a
      href={href}
      aria-label={label}
      className="wsd-track relative inline-flex h-12 items-center overflow-hidden rounded-lg text-[15px] font-semibold"
      style={
        dark ? { backgroundColor: INK, color: "#fff" } : { backgroundColor: "#fff", color: INK }
      }
    >
      <span className={`${item} opacity-0`} aria-hidden>
        {label}
        <ArrowRight className="h-4 w-4" strokeWidth={2} />
      </span>
      <span className="wsd-track-run absolute inset-y-0 left-0 flex w-[200%]" aria-hidden>
        <span className={`${item} w-1/2`}>
          {label}
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </span>
        <span className={`${item} w-1/2`}>
          {label}
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </span>
      </span>
    </a>
  );
}

const EDGE_MASK =
  "linear-gradient(90deg, rgba(0,0,0,0.5) 0%, #000 16%, #000 84%, rgba(0,0,0,0.5) 100%)";
const EDGE_FADE = { maskImage: EDGE_MASK, WebkitMaskImage: EDGE_MASK };

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.92' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`;

function Arrival({ show, chosenRoute }: { show: boolean; chosenRoute: Route | null }) {
  const fade = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: show ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 },
    transition: { duration: 0.8, ease: EASE, delay: show ? delay : 0 },
  });
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between px-5 pb-8 pt-[4.5rem] md:px-[6cqw] md:pb-[max(3.5rem,7svh)] md:pt-[max(4.5rem,8svh)]">
      <h2
        className="w-fit max-w-[11em] pb-[0.22em] text-[clamp(2.4rem,6.4cqw,5.5rem)] leading-[1.02] tracking-[-0.035em]"
        style={{ color: HEATHER, ...EDGE_FADE }}
      >
        <MaskLine show={show} delay={0} reduce={false} className="font-light">
          Chaque service est
        </MaskLine>
        <MaskLine show={show} delay={0.1} reduce={false} className="font-semibold">
          une fenêtre
        </MaskLine>
      </h2>
      <div className="flex flex-col gap-6 text-white md:flex-row md:items-end md:justify-between">
        <motion.p {...fade(0.3)} className="max-w-[24rem] text-[15px] leading-[1.6] md:text-[17px]">
          Un premier échange, un brief sous 24h, une proposition sous 48h. Sans engagement, sans
          surprise.
        </motion.p>
        <motion.div
          {...fade(0.45)}
          className={`flex flex-wrap items-center gap-x-5 gap-y-3 ${show ? "pointer-events-auto" : ""}`}
        >
          <TrackButton
            label={chosenRoute ? "Découvrir ce service" : "Demander un devis"}
            href={chosenRoute?.href ?? "mailto:contact@anima.studio.ch"}
          />
          <span className="text-[14px] font-medium md:text-[15px]">Devis sous 48h</span>
        </motion.div>
      </div>
    </div>
  );
}

/* ---------- section ---------- */

const STYLES = `
.wsd-wall {
  background:
    radial-gradient(120% 80% at 50% 0%, #f3f5f6 0%, rgba(243, 245, 246, 0) 60%),
    linear-gradient(180deg, #eaedef 0%, #dde1e4 100%);
}
.wsd-layer { position: absolute; inset: 0; transform-origin: 0 0; }
.wsd-grain {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  transform-origin: 0 0;
  pointer-events: none;
  background-image: ${GRAIN};
  background-size: 140px 140px;
  mix-blend-mode: multiply;
  opacity: 0.32;
}
.wsd-row {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(11svh - 46px);
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.wsd-row::-webkit-scrollbar { display: none; }
/* La rangée tient sur une ligne ; centrée quand ça tient, pannable sinon. */
.wsd-rowin {
  display: flex;
  justify-content: center;
  gap: clamp(56px, 5.5cqw, 120px);
  width: max-content;
  margin-inline: auto;
  padding-bottom: 46px;
}
.wsd-win {
  position: relative;
  flex: 0 0 auto;
  width: clamp(220px, min(21cqw, 34svh), 380px);
  aspect-ratio: 0.7;
  margin: 0;
}
@container (max-width: 640px) {
  .wsd-row { bottom: calc(15svh - 46px); }
  .wsd-rowin { gap: 26px; }
  .wsd-win { width: min(56cqw, 34svh); }
}
/* La fenêtre-lien : sans soulignement, zoom doux de la vue au survol. */
.wsd-winlink { display: block; text-decoration: none; -webkit-tap-highlight-color: transparent; }
.wsd-winlink .wsd-view { transition: transform 700ms cubic-bezier(0.19, 1, 0.22, 1); }
.wsd-winlink:hover .wsd-view, .wsd-winlink:focus-visible .wsd-view { transform: scale(1.045); }
.wsd-winlink:focus-visible { outline: 2px solid rgba(31, 35, 40, 0.55); outline-offset: 6px; }
/* Le nom du service sous chaque fenêtre : disparaît quand la caméra part. */
.wsd-winlabel {
  position: absolute;
  top: calc(100% + 16px);
  left: 0;
  right: 0;
  text-align: center;
  font-size: 13.5px;
  line-height: 1.35;
  font-weight: 500;
  letter-spacing: 0.01em;
  color: rgba(31, 35, 40, 0.72);
  pointer-events: none;
}
/* La fenêtre choisie : son nom passe au bordeaux. */
.wsd-winlabel-chosen { color: ${HEATHER}; font-weight: 600; }
/* Au survol, « Entrer » glisse à côté du nom : cliquer ouvre le vol. */
.wsd-enter {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 9px;
  color: ${HEATHER};
  opacity: 0;
  transform: translateX(-7px);
  transition: opacity .25s ease, transform .4s cubic-bezier(.22, 1, .36, 1);
}
.wsd-winlink:hover .wsd-enter, .wsd-winlink:focus-visible .wsd-enter { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { .wsd-enter { transition: none; display: none; } }
/* Le moule du cadre : éclairé d'en haut, s'arrondissant sur son bord. */
.wsd-frame {
  position: absolute;
  inset: 0;
  border-radius: 50% / 36%;
  background: linear-gradient(160deg, #fdfdfd 0%, #eff1f3 52%, #e1e5e8 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.95),
    inset 0 0 0 1px rgba(28, 36, 44, 0.05),
    inset 0 -6px 14px rgba(28, 36, 44, 0.06);
}
.wsd-reveal {
  position: absolute;
  inset: 7%;
  border-radius: 50% / 37%;
  background: linear-gradient(180deg, #d6dbdf 0%, #e8ebee 45%, #f3f5f6 100%);
  box-shadow: inset 0 6px 14px rgba(20, 30, 40, 0.2), inset 0 -1px 0 rgba(255, 255, 255, 0.9);
}
.wsd-pane {
  position: absolute;
  inset: ${PANE_INSET * 100}%;
  overflow: hidden;
  border-radius: 50% / 38%;
  background: #b7c3cd;
  isolation: isolate;
}
.wsd-ghost { background: transparent; box-shadow: none; }
.wsd-view {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
}
.wsd-view-wide { inset: -34%; width: 168%; max-width: none; height: 168%; }
.wsd-glass {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 14px rgba(20, 30, 40, 0.16);
  background: linear-gradient(125deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0) 38%);
}
.wsd-blind { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; }
.wsd-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, #f6f7f8 0%, #e7eaed 90%, #d9dde1 100%);
}
.wsd-track-run { transition: transform 620ms cubic-bezier(0.19, 1, 0.22, 1); }
.wsd-track:hover .wsd-track-run, .wsd-track:focus-visible .wsd-track-run { transform: translateX(-50%); }
.wsd-track:focus-visible { outline: 2px solid ${INK}; outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .wsd-track-run { transition: none; } }
`;

export function WindowSeatServices() {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const inView = useInView(frameRef, { once: true, amount: 0.3 });

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const first = useRef(true);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (first.current) {
      first.current = false;
      p.jump(v);
    }
  });

  /* La fenêtre choisie au clic (sinon celle du milieu) : c'est dans celle-là
     que la caméra vole, avec exactement le même voyage. Revenir tout en haut
     rend le choix libre. */
  const [chosen, setChosen] = useState<number | null>(null);
  const focus = chosen ?? MIDDLE;
  const focusRef = useRef(focus);
  useEffect(() => {
    focusRef.current = focus;
  }, [focus]);
  const autoscroll = useRef(false);
  const chosenRef = useRef<number | null>(chosen);
  chosenRef.current = chosen;

  /* Choisir une fenêtre : le défilement s'y met en route tout seul et joue
     le vol complet jusqu'à l'arrivée. */
  const choose = (index: number) => {
    setChosen(index);
    const el = ref.current;
    if (!el) return;
    autoscroll.current = true;
    const range = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: Math.max(1, Math.round(range * 0.82)), behavior: "smooth" });
  };

  const state = useWindowWalk({
    canvasRef,
    frameRef,
    wallRef,
    overRef,
    progress: p,
    enabled: !reduce,
    focusRef,
  });
  const live = state === "ready";
  const still = reduce || state === "failed";

  const [out, setOut] = useState(false);
  useMotionValueEvent(p, "change", (v) => {
    if (v > TITLE_AT && !out) setOut(true);
    if (v < TITLE_AT - 0.06 && out) setOut(false);
    if (v > 0.12) autoscroll.current = false;
    if (!autoscroll.current && v < 0.015 && chosenRef.current !== null) setChosen(null);
  });

  const headOpacity = useTransform(p, (v) => 1 - between(v, HEAD_OUT));
  const headY = useTransform(p, (v) => -18 * between(v, HEAD_OUT));

  const show = still || inView;

  return (
    <section
      ref={ref}
      className={`relative w-full ${still ? "h-[100svh] min-h-[680px]" : "h-[460vh]"}`}
      style={{ backgroundColor: WALL, fontFamily: SANS }}
    >
      <style>{STYLES}</style>
      <div
        ref={frameRef}
        className="sticky top-0 h-[100svh] min-h-[680px] overflow-hidden [container-type:inline-size]"
        style={{ backgroundColor: WALL }}
      >
        <div ref={wallRef} className="wsd-layer wsd-wall">
          <div data-grain className="wsd-grain" aria-hidden />
          <WindowRow
            part="wall"
            show={show}
            reduce={still}
            labelOpacity={headOpacity}
            focus={focus}
            chosenIndex={chosen}
            interactive={!still}
            onChoose={choose}
          />
        </div>

        {!still && (
          <motion.canvas
            ref={canvasRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10 block h-full w-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: live ? 1 : 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        )}

        <div ref={overRef} className="wsd-layer pointer-events-none z-20" aria-hidden>
          {!still && <WindowRow part="over" show={show} reduce={still} focus={focus} />}
        </div>

        <motion.div
          className="pointer-events-none absolute inset-0 z-30"
          style={still ? { color: INK } : { opacity: headOpacity, y: headY, color: INK }}
        >
          <div className="absolute inset-x-5 top-[max(5.5rem,11svh)] flex flex-col items-center text-center md:inset-x-[6cqw]">
            <h1
              className="-mb-[0.22em] flex flex-col items-center pb-[0.22em] text-[clamp(2.3rem,5.4cqw,4.9rem)] leading-[1.02] tracking-[-0.035em] md:flex-row md:gap-[0.24em]"
              style={{ color: HEATHER, ...EDGE_FADE }}
            >
              <MaskLine show={show} delay={0.1} reduce={still} className="font-light">
                Quatre services,
              </MaskLine>
              <MaskLine show={show} delay={0.2} reduce={still} className="font-semibold">
                une vision
              </MaskLine>
            </h1>
            <motion.p
              className="mt-4 max-w-[26rem] text-[15px] leading-[1.55] opacity-75 md:text-[16px]"
              initial={still ? false : { opacity: 0, y: 10 }}
              animate={show ? { opacity: 0.75, y: 0 } : { opacity: 0, y: 10 }}
              transition={still ? { duration: 0 } : { duration: 0.8, ease: EASE, delay: 0.4 }}
            >
              Images, réseaux et événements : chaque fenêtre ouvre un de nos services.
            </motion.p>
            {still && (
              <div className="pointer-events-auto mt-5">
                <TrackButton label="Demander un devis" href="mailto:contact@anima.studio.ch" dark />
              </div>
            )}
          </div>
          {!still && (
            <div className="absolute inset-x-0 bottom-6 flex justify-center">
              <MaskLine show={show} delay={0.9} reduce={false}>
                <span className="flex items-center gap-2 text-[13px] font-medium opacity-70">
                  <ArrowDown className="h-3.5 w-3.5" strokeWidth={2} />
                  Faites défiler — ou choisissez une fenêtre
                </span>
              </MaskLine>
            </div>
          )}
        </motion.div>

        {!still && <Arrival show={out} chosenRoute={chosen !== null ? ROUTES[chosen] : null} />}
      </div>
    </section>
  );
}

export default WindowSeatServices;

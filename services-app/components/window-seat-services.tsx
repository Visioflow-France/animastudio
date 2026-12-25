"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "framer-motion";
import { ArrowLeft, ArrowRight, MousePointer2, Pointer } from "lucide-react";

/* Un mur de cabine, quatre fenêtres : chacune ouvre sur un service d'Anima
   Studio. On choisit une fenêtre en cliquant dessus ; la caméra s'y avance,
   traverse le hublot et le vol s'achève sur la vue de ce service.

   Adaptation de « Window Seat Depth Hero » (21st.dev, systra-tools) :
   quatre fenêtres au lieu de cinq, textes en français — et le vol ne suit
   plus le défilement : la page tient sur un écran, c'est le clic qui joue le
   film, à l'allure d'un défilement. Shaders, couleurs et typographie sont
   ceux d'origine. */

/* ---------- contenu ---------- */

/* Centre de la vue dans l'image (part du cadre au centre du vol). */
const VIEW_CENTER = { u: 0.5, v: 0.54 };

type View = {
  /* La vue qu'on survole en volant à travers la fenêtre, avec sa carte de
     profondeur (blanc proche, noir lointain) et son format. */
  img: string;
  depth: string;
  aspect: number;
  /* Rarement : un cadrage un peu plus bas que celui par défaut, quand un
     détail de l'image affleure le bord haut de la vue. */
  center?: { u: number; v: number };
  /* Rarement : un cadrage un peu plus serré (facteur au-dessus de 1), quand
     le bord de l'image garde un détail (un plafond clair, un cadre…) qu'on ne
     veut pas voir affleurer l'écran à l'arrivée. */
  closer?: number;
};

type Route = {
  label: string;
  href: string;
  /* Le titre de l'arrivée, propre à ce service : deux lignes, la seconde
     portée par la graisse. Et deux phrases d'accroche — ni plus, ni moins. */
  title: [string, string];
  pitch: string;
  /* Le tarif d'entrée, affiché sur l'arrivée juste au-dessus de l'appel à
     l'action : il éclaire le choix sans faire de bruit. */
  price: string;
  /* Téléphone : la photo verticale d'origine. Grand écran : la photo large
     « vraie fenêtre » du service. */
  phone: View;
  wide: View;
};

const ROUTES: Route[] = [
  {
    label: "Création de contenu",
    href: "/services.html#creation-contenu",
    title: ["Votre marque,", "en pleine lumière"],
    pitch:
      "Reels immersifs, photos de marque et formats courts pensés pour votre audience. Chaque publication devient une raison de vous choisir.",
    price: "dès 1 800 CHF",
    phone: {
      img: "/images/fenetre-creation.jpg",
      depth: "/images/fenetre-creation-depth.png",
      aspect: 720 / 1280,
    },
    wide: {
      img: "/images/fenetre-creation-wide.webp",
      depth: "/images/fenetre-creation-depth-wide.png",
      aspect: 1672 / 941,
    },
  },
  {
    label: "Gestion des réseaux sociaux",
    href: "/services.html#reseaux-sociaux",
    title: ["Votre communauté", "prend de l'ampleur"],
    pitch:
      "Stratégie, contenus, publication, analyse : nous menons votre présence au quotidien. Vous veillez sur votre métier — votre audience, elle, ne décroche plus.",
    price: "dès 2 200 CHF / mois",
    phone: {
      img: "/images/fenetre-reseaux.jpg",
      depth: "/images/fenetre-reseaux-depth.png",
      aspect: 1920 / 1280,
    },
    wide: {
      img: "/images/fenetre-reseaux-wide.webp",
      depth: "/images/fenetre-reseaux-depth-wide.png",
      aspect: 1920 / 1080,
    },
  },
  {
    label: "Contenu événementiel",
    href: "/services.html#evenementiel",
    title: ["Votre événement,", "immortalisé en direct"],
    pitch:
      "Une équipe discrète capte chaque instant fort, du premier verre à la dernière lumière. Et l'aftermovie fait durer la soirée encore longtemps.",
    price: "dès 1 500 CHF",
    phone: {
      img: "/images/fenetre-evenementiel.jpg",
      depth: "/images/fenetre-evenementiel-depth.png",
      aspect: 736 / 1144,
    },
    wide: {
      img: "/images/fenetre-evenementiel-wide.webp",
      depth: "/images/fenetre-evenementiel-depth-wide.png",
      aspect: 1672 / 941,
      /* Le plafond blanc, en haut à droite de la photo, resterait en fine
         bande sur le bord haut de l'écran : on cadre un peu plus bas et un
         peu plus serré pour le laisser hors champ. */
      center: { u: 0.5, v: 0.576 },
      closer: 1.18 / 1.12,
    },
  },
  {
    label: "Photoshoots & direction artistique",
    href: "/services.html#photoshoots",
    title: ["Des images qui", "durent plus qu'un regard"],
    pitch:
      "Moodboard, lumière, retouche : chaque shooting est une pièce de direction artistique. Des images fortes qui installent votre marque dans la durée.",
    price: "dès 1 500 CHF",
    phone: {
      img: "/images/fenetre-photoshoots.jpg",
      depth: "/images/fenetre-photoshoots-depth.png",
      aspect: 736 / 920,
    },
    wide: {
      img: "/images/fenetre-photoshoots-wide.webp",
      depth: "/images/fenetre-photoshoots-depth-wide.png",
      aspect: 1672 / 941,
    },
  },
];
/* La fenêtre du milieu : celle que la caméra vise quand on n'a rien choisi. */
const MIDDLE = 2;

/* Les photos larges sont pour les écrans d'ordinateur ; le téléphone garde
   les verticales. Même requête côté HTML (source de <picture>) et côté
   textures, pour que les deux servent toujours la même photo. */
const WIDE_MEDIA = "(min-width: 768px) and (pointer: fine)";
const PHONE_MEDIA = "(max-width: 767px), (pointer: coarse)";

const INK = "#1f2328";
/* Le texte d'accent : noir pur. */
const ACCENT = "#000000";
const WALL = "#e4e7ea";
const SANS = "var(--font-manrope), ui-sans-serif, system-ui, sans-serif";
const EASE = [0.22, 1, 0.36, 1] as const;

const REVEAL_DEPTH = 0.025;
const PANE_DEPTH = 0.05;
const OUTER_PANE_DEPTH = 0.058;
const VIEW_DEPTH = 1.5;
const PANE_INSET = 0.115;

/* ---------- timing, en progression du vol ---------- */

/* Dès le clic, la page fait place nette : le titre, les noms des services et
   l'indice s'effacent pendant que la caméra s'ébranle. */
const HEAD_OUT = [0, 0.07] as const;
/* En dessous de REST, la caméra est au mur, dans sa pose de départ exacte :
   rentrée au mur, elle s'y pose sans à-coup, et il ne reste plus rien à
   corriger sur les couches. */
const REST = 0.004;
const AIM = [REST, 0.3] as const;
const TRAVEL = [REST, 0.95] as const;
/* Le départ de la caméra. Le zoom est exponentiel : il gagne sa vitesse tout
   seul. Il s'agit seulement qu'il s'ébranle dès le clic, sans s'élancer —
   une puissance douce plutôt qu'une courbe en S, qui la laissait immobile
   pendant une bonne seconde. */
const LAUNCH = 1.3;
const AT_WINDOW = 0.5;
const PASS = [0.42, 0.76] as const;
const DESCENT = [0.48, 0.92] as const;
const TITLE_AT = 0.8;
/* Le temps que met la vue à quitter le cadrage de la fenêtre pour celui du
   vol. */
const SET_OUT = [0, 0.2] as const;

/* ---------- le vol, en secondes ---------- */

/* Où s'arrête la caméra : l'arrivée est affichée, le voyage est fini. */
const LANDING = 0.82;
/* Un clic joue le vol à l'allure d'un défilement : le mur faisait 3,6 écrans
   de haut et se parcourait en quatre secondes environ. */
const FLIGHT_SECONDS = 4.2;
const RETURN_SECONDS = 1.9;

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

function photoView(
  rect: Rect,
  aspect: number,
  center = VIEW_CENTER,
  closer = 1,
) {
  const stageAspect = rect.w / rect.h;
  let du = 1;
  let dv = 1;
  if (stageAspect > aspect) dv = aspect / stageAspect;
  else du = stageAspect / aspect;
  const overscan = 1.12 * closer;
  du /= overscan;
  dv /= overscan;
  const u0 = Math.min(1 - du, Math.max(0, center.u - du / 2));
  const v0 = Math.min(1 - dv, Math.max(0, center.v - dv / 2));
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
  /* De combien la vue doit déborder l'écran, à chaque instant du vol
     (échantillonnée de 0 à 1). */
  need: Float64Array;
  grown: number;
};

type Shot = { c: number; z: number; px: number; py: number; pane: number; through: boolean };

const viewScale = (c: number) => (1 + VIEW_DEPTH) / (1 + VIEW_DEPTH - c);

function shotAt(p: number, k: Walk): Shot {
  const s = Math.pow(between(p, TRAVEL), LAUNCH);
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

const STEPS = 160;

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
    need: new Float64Array(STEPS + 1),
    grown: 1,
  };
  const need = k.need;
  for (let i = 0; i <= STEPS; i++) {
    const t = shotAt(i / STEPS, k);
    need[i] = viewNeed(t, k) / viewScale(t.c);
  }
  /* La courbe nécessaire a des angles (bords de l'écran, bord du hublot) :
     on la lisse, on la remonte jusqu'à dominer partout la nécessité, et l'on
     garde sa plus haute valeur — la vue ne recule jamais en avançant. */
  const soft = Float64Array.from(need);
  for (let pass = 0; pass < 4; pass++) {
    const prev = Float64Array.from(soft);
    for (let i = 0; i <= STEPS; i++) {
      soft[i] =
        (prev[Math.max(0, i - 2)] +
          prev[Math.max(0, i - 1)] +
          prev[i] +
          prev[Math.min(STEPS, i + 1)] +
          prev[Math.min(STEPS, i + 2)]) /
        5;
    }
  }
  let lift = 1;
  for (let i = 0; i <= STEPS; i++) lift = Math.max(lift, need[i] / soft[i]);
  let top = 0;
  for (let i = 0; i <= STEPS; i++) {
    top = Math.max(top, soft[i] * lift);
    need[i] = top;
  }
  k.grown = Math.log(viewScale(shotAt(1, k).c));
  return k;
}

const needAt = (p: number, k: Walk) => {
  const x = clamp01(p) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(x));
  return k.need[i] + (k.need[i + 1] - k.need[i]) * (x - i);
};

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
  wide,
  focusRef,
  shownRef,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  frameRef: RefObject<HTMLDivElement | null>;
  wallRef: RefObject<HTMLDivElement | null>;
  overRef: RefObject<HTMLDivElement | null>;
  progress: MotionValue<number>;
  enabled: boolean;
  /* Grand écran (photos larges) ou téléphone (photos verticales). */
  wide: boolean;
  focusRef: RefObject<number>;
  /* Le canvas est-il affiché : en vol ou à l'arrivée. Au mur il est masqué
     et les fenêtres montrent leurs photos posées en cover. */
  shownRef: RefObject<boolean>;
}) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const wall = wallRef.current;
    const over = overRef.current;
    if (!enabled || !canvas || !frame || !wall || !over) return;
    /* Un changement d'appareil (fenêtre redimensionnée, écran retourné)
       recharge les textures : on repart du chargement. */
    setState("loading");
    const scenes = ROUTES.map((r) => (wide ? r.wide : r.phone));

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
    const phone = window.matchMedia(PHONE_MEDIA).matches;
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
    const overRow = over.querySelector<HTMLElement>("[data-row]");
    const grain = wall.querySelector<HTMLElement>("[data-grain]");
    let wallView = wallMid.pane?.querySelector<HTMLImageElement>("img") ?? null;
    /* La rangée de la couche du dessus suit celle du mur, pixel pour pixel :
       les deux défilent ensemble, et la vitre de chaque fenêtre reste posée
       sur la sienne. */
    const followRow = () => {
      if (!row || !overRow) return;
      if (Math.abs(overRow.scrollLeft - row.scrollLeft) > 0.5) overRow.scrollLeft = row.scrollLeft;
    };
    /* La rangée défile horizontalement quand elle déborde (mobile) :
       on la centre au départ, pour montrer d'abord les fenêtres du milieu. */
    const centerRow = () => {
      if (!row) return;
      const d = row.scrollWidth - row.clientWidth;
      if (d > 1 && row.scrollLeft === 0) row.scrollLeft = d / 2;
      followRow();
    };
    centerRow();

    const put = (el: HTMLElement | null, value: string) => {
      if (el && el.style.transform !== value) el.style.transform = value;
    };
    /* La photo posée dans la fenêtre visée retrouve son cadrage CSS (cover). */
    const release = (img: HTMLImageElement | null) => {
      if (!img || img.style.inset !== "auto") return;
      const st = img.style;
      st.inset = st.left = st.top = st.width = st.height = "";
    };

    const draw = (dt: number) => {
      if (focusRef.current !== focus) {
        /* La fenêtre qu'on quitte retrouve ses dimensions d'origine. */
        for (const mid of [wallMid, overMid]) {
          put(mid.reveal, "");
          put(mid.pane, "");
        }
        focus = focusRef.current;
        release(wallView);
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
      /* Au mur, le canvas est masqué : rien à dessiner. Le ressort rejoint
         le pointeur, sans balancement, et la boucle s'endort. */
      const shown = shownRef.current;
      const sway = shown ? 1 : 0;
      const now = performance.now() / 1000;
      stepSpring(
        lean,
        pointer.x + sway * Math.sin(now * 0.62) * 0.55,
        pointer.y + sway * Math.sin(now * 0.41 + 1.3) * 0.3,
        22,
        dt,
      );
      if (!shown) {
        release(wallView);
        /* De retour au mur, il ne reste plus aucune transformation sur les
           couches : la pose de départ, et rien d'autre. */
        for (const mid of [wallMid, overMid]) {
          put(mid.reveal, "");
          put(mid.pane, "");
        }
        put(wall, "");
        put(over, "");
        put(grain, "");
        drawn = "";
        return false;
      }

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
        /* Le mur reste en place, même franchie la fenêtre : le canvas le
           recouvre alors tout entier, et la vitre du dessus ne dessine plus
           rien au centre. On ne le masque pas — masqué (ou écarté), le
           navigateur en perdrait les tuiles et le redessinerait, au retour,
           à l'échelle du zoom : des centaines de tuiles, au-delà de ce
           qu'il garde en mémoire. */
        put(layer, wallTransform);
        put(mid.reveal, reveal);
        put(mid.pane, pane);
      }
      put(
        grain,
        `translate3d(${(-tx / z).toFixed(3)}px, ${(-ty / z).toFixed(3)}px, 0) scale(${(1 / z).toFixed(6)})`,
      );

      /* La vue, posée sur le rectangle écran ext. Au départ du vol, c'est la
         photo telle qu'elle est posée dans la fenêtre (cover) : le canvas
         prend la relève sans qu'on le voie. Elle rejoint le cadrage du vol
         pendant que la caméra s'avance. */
      const scene = scenes[focus];
      const g = needAt(p, walk) * viewScale(t.c);
      const ext: Rect = { x: px - (w * g) / 2, y: py - (h * g) / 2, w: w * g, h: h * g };
      const view = photoView(ext, scene.aspect, scene.center, scene.closer);
      const home = 1 - smooth(between(p, SET_OUT));
      if (home > 0) {
        const rw = Math.max(2 * hx * t.pane, 2 * hy * t.pane * scene.aspect);
        const rh = rw / scene.aspect;
        ext.x = mix(ext.x, px - rw / 2, home);
        ext.y = mix(ext.y, py - rh / 2, home);
        ext.w = mix(ext.w, rw, home);
        ext.h = mix(ext.h, rh, home);
        view.u0 *= 1 - home;
        view.v0 *= 1 - home;
        view.du = mix(view.du, 1, home);
        view.dv = mix(view.dv, 1, home);
      }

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
      const center = scene.center ?? VIEW_CENTER;
      const fx = ext.x + ((center.u - view.u0) / view.du) * ext.w;
      const fy = ext.y + ((center.v - view.v0) / view.dv) * ext.h;
      const pass = smooth(between(p, PASS));
      /* La parallaxe du pointeur et les nuages entrent avec le vol : au
         premier instant, la vue est la photo, ni plus ni moins. */
      const outset = smooth(between(p, [0.02, 0.14]));
      const mist =
        outset * 0.3 * (1 - smooth(between(p, [0.06, 0.24]))) +
        0.5 * Math.sin(Math.PI * between(p, PASS));

      gl.uniform2f(uni.stage, w, h);
      gl.uniform4f(uni.ext, ext.x, ext.y, ext.w, ext.h);
      gl.uniform4f(uni.hole, px, py, hx * t.pane, hy * t.pane);
      gl.uniform1f(uni.holeOn, t.through ? 0 : 1);
      gl.uniform1f(uni.seal, depthScale(z, OUTER_PANE_DEPTH) / t.pane);
      gl.uniform4f(uni.view, view.u0, view.v0, view.du, view.dv);
      gl.uniform2f(
        uni.shift,
        (-lean.x * 0.028 * outset - 0.016 * grow) * ext.h,
        (-lean.y * 0.014 * outset - 0.01 * grow - 0.045 * dsc) * ext.h,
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
    const onScroll = () => {
      followRow();
      wake();
    };
    if (row) row.addEventListener("scroll", onScroll, { passive: true });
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
      ...scenes.map((s) => loadImage(s.img)),
      ...scenes.map((s) => loadImage(s.depth)),
    ]).then((loaded) => {
      if (disposed) return;
      const photos = loaded.slice(0, scenes.length);
      const depths = loaded.slice(scenes.length);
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
      if (row) row.removeEventListener("scroll", onScroll);
      [wall, over].forEach((layer) => {
        layer.style.transform = "";
      });
      if (grain) grain.style.transform = "";
      release(wallView);
      textures.forEach((tex) => gl.deleteTexture(tex));
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [canvasRef, frameRef, wallRef, overRef, progress, enabled, wide, focusRef, shownRef]);

  return state;
}

/* ---------- fenêtres ---------- */

/* Ordre de levée des stores : la paire du milieu d'abord, puis l'extérieur. */
const OPEN_ORDER = [1, 0, 0, 1];

/* Une fenêtre de cabine. `part` décide de ce que cette copie dessine : la
   couche murale dessine le cadre, le renforcement et chaque vue sauf celle
   qu'on vise ; la couche au-dessus du canvas ne dessine que la vitre et le
   store de la fenêtre visée, exactement au même endroit. Sur le mur,
   cliquer une fenêtre la choisit : la caméra partira dans celle-là. */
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

  return (
    <figure data-window className="wsd-win">
      {onWall && <div className="wsd-frame" aria-hidden />}
      <div data-reveal className={onWall ? "wsd-reveal" : "wsd-reveal wsd-ghost"} aria-hidden />
      <div data-pane className={onWall ? "wsd-pane" : "wsd-pane wsd-ghost"}>
        {onWall && (
          /* Grand écran : la photo large ; téléphone : la verticale. Le
             navigateur ne charge que celle qu'il affiche. */
          <picture className="wsd-pic">
            <source media={WIDE_MEDIA} srcSet={route.wide.img} type="image/webp" />
            <img src={route.phone.img} alt="" className="wsd-view" decoding="async" />
          </picture>
        )}
        <div className="wsd-glass" aria-hidden />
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
        </motion.span>
      )}
    </figure>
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
        {ROUTES.map((route, i) => {
          const cabin = (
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
          );
          /* Sur le mur, la fenêtre est un lien : sans JavaScript — ou sans
             WebGL — il mène directement au service. */
          if (part !== "wall") return cabin;
          return (
            <a
              key={route.label}
              href={route.href}
              aria-label={route.label}
              className="wsd-winlink"
              onClick={
                interactive
                  ? (e) => {
                      e.preventDefault();
                      onChoose?.(i);
                    }
                  : undefined
              }
            >
              {cabin}
            </a>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- texte ---------- */

/* `halo` : la ligne est posée sur une photo, en noir — on garde pour elle
   une marge au-dessus du cadre pour que sa lumière ne soit pas coupée. */
function MaskLine({
  children,
  show,
  delay,
  reduce,
  className,
  halo = false,
}: {
  children: ReactNode;
  show: boolean;
  delay: number;
  reduce: boolean;
  className?: string;
  halo?: boolean;
}) {
  return (
    <span
      className={`-mb-[0.22em] block pb-[0.22em] ${halo ? "" : "overflow-hidden"} ${className ?? ""}`}
      style={halo ? { clipPath: "inset(-0.4em 0 0 0)" } : undefined}
    >
      <motion.span
        className="block"
        style={halo ? { textShadow: HALO } : undefined}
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
      className="wsd-track relative inline-flex h-12 items-center overflow-hidden rounded-full text-[15px] font-semibold"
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

/* Le titre de l'arrivée est noir, posé sur une photo : une lumière très douce
   autour des lettres, qui ne se voit que là où la photo est sombre. */
const HALO = "0 0 1px rgba(255,255,255,0.6), 0 0 0.12em rgba(255,255,255,0.48), 0 0 0.34em rgba(255,255,255,0.26)";
/* Le même halo, allégé, pour les textes courants de l'arrivée (accroche,
   retour) : la photo reste lisible, l'encre reste noire. */
const HALO_SOFT = "0 0 1px rgba(255,255,255,0.7), 0 0 10px rgba(255,255,255,0.6), 0 0 24px rgba(255,255,255,0.35)";

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.92' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`;

function Arrival({ show, route, onBack }: { show: boolean; route: Route | null; onBack: () => void }) {
  const fade = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: show ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 },
    transition: { duration: 0.8, ease: EASE, delay: show ? delay : 0 },
  });
  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 flex flex-col px-6 pb-[max(1.75rem,3.5svh)] pt-[max(4.5rem,8svh)] md:px-[6cqw]"
      inert={!show}
    >
      {/* Une clarté douce au centre : le bloc de texte noir tient sur la
          photo, sans voile qui éteigne la vue. */}
      <motion.div
        aria-hidden
        className="wsd-scrim"
        initial={false}
        animate={{ opacity: show ? 1 : 0 }}
        transition={{ duration: 1.1, ease: EASE, delay: show ? 0.2 : 0 }}
      />
      {/* Tout au centre, dans l'ordre du regard : le nom, le titre, la
          promesse, le tarif, puis un seul appel à l'action. */}
      <div className="relative flex flex-1 flex-col items-center justify-center text-center">
        {route && (
          /* Le service qu'on a choisi, en toutes petites capitales. */
          <motion.p {...fade(0)} className="wsd-kicker">
            {route.label}
          </motion.p>
        )}
        <h2
          className="w-fit max-w-[12em] pb-[0.22em] text-[clamp(2rem,5cqw,4.4rem)] leading-[1.06] tracking-[-0.035em] [text-wrap:balance]"
          style={{ color: ACCENT }}
        >
          <MaskLine show={show} delay={0.06} reduce={false} className="font-light" halo>
            {route ? route.title[0] : "Chaque service est"}
          </MaskLine>
          <MaskLine show={show} delay={0.16} reduce={false} className="font-semibold" halo>
            {route ? route.title[1] : "une fenêtre"}
          </MaskLine>
        </h2>
        <motion.p
          {...fade(0.28)}
          className="mt-6 max-w-[44ch] text-[15px] leading-[1.65] md:text-[16.5px]"
          style={{ color: "rgba(0, 0, 0, 0.78)", textShadow: HALO_SOFT }}
        >
          {route
            ? route.pitch
            : "Un premier échange, un brief sous 24h, une proposition sous 48h. Sans engagement, sans surprise."}
        </motion.p>
        <motion.p
          {...fade(0.36)}
          className="mt-5 text-[12px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: "rgba(0, 0, 0, 0.62)", textShadow: HALO_SOFT }}
        >
          {route ? route.price : "Réponse sous 24h"}
        </motion.p>
        <motion.div
          {...fade(0.44)}
          className={`mt-9 ${show ? "pointer-events-auto" : ""}`}
        >
          <TrackButton
            label={route ? "Découvrir ce service" : "Demander un devis"}
            href={route?.href ?? "mailto:contact@anima.studio.ch"}
            dark
          />
        </motion.div>
      </div>
      {/* Le retour, tout en bas, seul et discret : c'est la sortie de
          secours, pas une seconde proposition. */}
      <motion.button
        type="button"
        className={`wsd-back mx-auto ${show ? "pointer-events-auto" : ""}`}
        onClick={onBack}
        {...fade(0.55)}
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
        Choisir une autre fenêtre
      </motion.button>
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
/* Le mur déborde largement du cadre, à gauche comme à droite : quand la
   caméra file vers une fenêtre du bord, on ne voit jamais la fin du mur.
   Le halo du haut garde la taille du cadre (une tuile de 100cqw). */
.wsd-wall::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: -100cqw;
  right: -100cqw;
  background:
    radial-gradient(120% 80% at 50% 0%, #f3f5f6 0%, rgba(243, 245, 246, 0) 60%) center top / 100cqw 100% no-repeat,
    linear-gradient(180deg, #eaedef 0%, #dde1e4 100%);
}
/* Le vol anime, image par image, la position des couches et l'échelle du
   renforcement et de la vitre de la fenêtre visée. Déclarées à l'avance,
   chacune garde sa propre texture : le navigateur se contente de la placer
   et de l'agrandir, au lieu de repeindre le mur entier à chaque image. */
.wsd-layer { position: absolute; inset: 0; transform-origin: 0 0; will-change: transform; }
.wsd-win [data-reveal], .wsd-win [data-pane] { will-change: transform; }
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
  bottom: calc(11svh - 16px);
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.wsd-row::-webkit-scrollbar { display: none; }
/* La rangée tient sur une ligne ; centrée quand ça tient, pannable sinon.
   Le padding haut garde les titres posés au-dessus des fenêtres dans le
   cadre de la rangée : plus bas, l'overflow vertical les rognerait. */
.wsd-rowin {
  display: flex;
  justify-content: center;
  gap: clamp(40px, 3.4cqw, 80px);
  width: max-content;
  margin-inline: auto;
  padding-top: 44px;
  padding-bottom: 16px;
}
.wsd-win {
  position: relative;
  flex: 0 0 auto;
  width: clamp(200px, min(18.5cqw, 30svh), 330px);
  aspect-ratio: 0.7;
  margin: 0;
}
@container (max-width: 640px) {
  .wsd-row { bottom: calc(15svh - 16px); }
  .wsd-rowin { gap: 26px; }
  .wsd-win { width: min(46cqw, 30svh); }
}
/* La fenêtre-lien : sans soulignement, zoom doux de la vue au survol. */
.wsd-winlink { display: block; text-decoration: none; -webkit-tap-highlight-color: transparent; }
.wsd-winlink .wsd-view { transition: transform 700ms cubic-bezier(0.19, 1, 0.22, 1); }
.wsd-winlink:hover .wsd-view, .wsd-winlink:focus-visible .wsd-view { transform: scale(1.045); }
.wsd-winlink:focus-visible { outline: 2px solid rgba(31, 35, 40, 0.55); outline-offset: 6px; }
/* Le nom du service au-dessus de chaque fenêtre : une seule ligne (jamais
   rognée par l'overflow de la rangée), centrée sur la fenêtre même quand le
   libellé dépasse sa largeur — text-align:center déborde des deux côtés de
   façon symétrique. Il disparaît quand la caméra part. Plus petit et plus
   aéré que le titre : c'est une légende, pas un titre. */
.wsd-winlabel {
  position: absolute;
  bottom: calc(100% + 16px);
  left: 0;
  right: 0;
  white-space: nowrap;
  text-align: center;
  font-size: 13.5px;
  line-height: 1.3;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: rgba(31, 35, 40, 0.88);
  pointer-events: none;
}
/* La fenêtre choisie : son nom passe au noir pur. */
.wsd-winlabel-chosen { color: ${ACCENT}; }
/* L'invitation à choisir : un mot en capitales, une pastille où le curseur
   clique en boucle. Elle s'efface dès qu'une fenêtre est survolée. */
.wsd-hintwrap { transition: opacity 600ms ease; }
.wsd-stage:has(.wsd-winlink:hover) .wsd-hintwrap,
.wsd-stage:has(.wsd-winlink:focus-visible) .wsd-hintwrap { opacity: 0; }
.wsd-hint {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(0, 0, 0, 0.6);
}
.wsd-hint-pad {
  position: relative;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.22);
  color: #000;
}
.wsd-hint-pad::after {
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  border: 1px solid rgba(0, 0, 0, 0.4);
  opacity: 0;
  animation: wsd-click 3.8s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
}
.wsd-hint-pad svg { animation: wsd-press 3.8s cubic-bezier(0.2, 0.6, 0.3, 1) infinite; }
.wsd-hint-finger { display: none; }
@media (pointer: coarse) {
  .wsd-hint-cursor { display: none; }
  .wsd-hint-finger { display: block; }
}
@keyframes wsd-click {
  0%, 58% { transform: scale(1); opacity: 0; }
  66% { opacity: 0.75; }
  100% { transform: scale(1.8); opacity: 0; }
}
@keyframes wsd-press {
  0%, 58%, 74%, 100% { transform: translate(0, 0); }
  64% { transform: translate(-1.5px, -1.5px) scale(0.86); }
}
@media (prefers-reduced-motion: reduce) {
  .wsd-hint-pad::after, .wsd-hint-pad svg { animation: none; }
  .wsd-hintwrap { transition: none; }
}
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
.wsd-pic { display: contents; }
.wsd-view {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
}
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
/* L'arrivée : une composition centrée posée sur la vue. Le voile est une
   clarté — un halo blanc très doux, centré légèrement au-dessus du milieu,
   qui assoit le bloc de texte noir sans jamais éteindre la photo. */
.wsd-scrim {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    72% 62% at 50% 46%,
    rgba(255, 255, 255, 0.58) 0%,
    rgba(255, 255, 255, 0.3) 55%,
    rgba(255, 255, 255, 0) 78%
  );
}
.wsd-kicker {
  margin-bottom: 1.4rem;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: ${ACCENT};
  text-shadow: 0 0 1px rgba(255, 255, 255, 0.6), 0 0 9px rgba(255, 255, 255, 0.5);
}
.wsd-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 18px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.68);
  background: rgba(255, 255, 255, 0.55);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45);
  transition: color .25s ease, background-color .25s ease;
}
.wsd-back:hover, .wsd-back:focus-visible { color: rgba(0, 0, 0, 0.95); background: rgba(255, 255, 255, 0.72); }
.wsd-back svg { transition: transform .4s cubic-bezier(.22, 1, .36, 1); }
.wsd-back:hover svg { transform: translateX(-3px); }
.wsd-back:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 5px; border-radius: 4px; }

/* ── Barre de navigation supérieure : même grammaire que le hero de l'accueil
   (logo à gauche, liens centrés, police Jost, même taille et même position).
   La barre ne capte pas les clics : seuls le logo et les liens sont actifs,
   le reste du mur reste entièrement interactif dessous. ── */
.wsd-nav {
  position: absolute;
  inset: 0 0 auto 0;
  z-index: 40;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 22px;
  padding: clamp(18px, 2.45vw, 47px) clamp(24px, 4.17vw, 80px) 0;
  pointer-events: none;
}
.wsd-nav a, .wsd-nav img { pointer-events: auto; }
.wsd-nav-logo { display: inline-flex; justify-self: start; grid-column: 1; }
.wsd-nav-logo img { height: clamp(40px, 2.71vw, 52px); width: auto; display: block; }
.wsd-nav-links {
  display: flex;
  align-items: center;
  gap: clamp(30px, 4.74vw, 91px);
  grid-column: 2;
  justify-self: center;
}
.wsd-nav-links a {
  font-family: 'Jost', sans-serif;
  font-weight: 400;
  font-size: clamp(14px, 1.25vw, 24px);
  color: #000000;
  text-decoration: none;
  transition: opacity .25s ease;
}
.wsd-nav-links a:hover { opacity: .55; }
.wsd-nav-links a:focus-visible { outline: 2px solid #FF4D00; outline-offset: 3px; border-radius: 4px; }
@media (max-width: 767px) {
  .wsd-nav { padding: clamp(16px, 6.3vw, 34px) 8vw 0; }
  .wsd-nav-logo img { height: clamp(32px, 8.89vw, 48px); }
  .wsd-nav-links { gap: 26px; }
  .wsd-nav-links a { font-size: 16px; }
}
`;

export function WindowSeatServices() {
  const reduce = !!useReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const inView = useInView(frameRef, { once: true, amount: 0.3 });

  /* La progression du vol, en temps : 0 au mur, LANDING à l'arrivée. Le
     ressort qui la suit est hérité du défilement, qu'il lissait ; il reste
     pour arrondir les demi-tours (un retour en plein vol). Serré sur sa
     cible, il ne retarde pas le départ. */
  const flight = useMotionValue(0);
  const p = useSpring(flight, { stiffness: 200, damping: 18, mass: 0.4 });
  const run = useRef<AnimationPlaybackControls | null>(null);
  const fly = (to: number, seconds: number) => {
    run.current?.stop();
    run.current = animate(flight, to, { duration: seconds, ease: easeInOut });
  };

  /* Grand écran ou téléphone : inconnu jusqu'au premier rendu client. */
  const [wide, setWide] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia(PHONE_MEDIA);
    const read = () => setWide(!mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, []);

  /* La fenêtre choisie au clic (sinon celle du milieu) : c'est dans celle-là
     que la caméra vole. `air` : en vol ou arrivé — le mur n'est plus libre. */
  const [chosen, setChosen] = useState<number | null>(null);
  const [air, setAir] = useState(false);
  const focus = chosen ?? MIDDLE;
  const focusRef = useRef(focus);
  useEffect(() => {
    focusRef.current = focus;
  }, [focus]);
  const airRef = useRef(air);
  airRef.current = air;
  const shownRef = useRef(false);
  /* Le vol à rebours est en cours : la caméra rentre au mur. */
  const homing = useRef(false);
  /* Les textures de la vue ne sont pas encore chargées : le choix est retenu,
     le vol part dès qu'elles sont là — jamais vers un écran vide. */
  const waiting = useRef<{ index: number; push: boolean } | null>(null);
  const liveRef = useRef(false);

  /* Choisir une fenêtre : le vol part et joue entier jusqu'à l'arrivée. Un
     clic pendant un vol ne change rien — on ne vole pas vers deux fenêtres. */
  const depart = (index: number, push: boolean) => {
    if (push && airRef.current) return;
    if (!liveRef.current) {
      waiting.current = { index, push };
      focusRef.current = index;
      setChosen(index);
      return;
    }
    waiting.current = null;
    if (!airRef.current) {
      airRef.current = true;
      setAir(true);
    }
    homing.current = false;
    focusRef.current = index;
    setChosen(index);
    /* Une entrée d'historique pour ce vol : « retour » ramène au mur. */
    if (push) {
      try {
        window.history.pushState({ wsd: index }, "");
      } catch {
        /* historique indisponible : le retour passera par le bouton */
      }
    }
    fly(LANDING, FLIGHT_SECONDS);
  };
  /* Rentrer au mur : le vol à rebours, plus court. */
  const retreat = () => {
    if (!airRef.current) return;
    homing.current = true;
    fly(0, RETURN_SECONDS);
  };
  /* Le retour, d'une seule voix : bouton, Échap et navigateur. Si le vol a
     son entrée d'historique, on recule dedans — l'événement ramène au mur. */
  const back = () => {
    if (!airRef.current) return;
    if (typeof window.history.state?.wsd === "number") window.history.back();
    else retreat();
  };
  const api = useRef({ depart, back, retreat });
  api.current = { depart, back, retreat };

  useEffect(() => {
    /* Retour du navigateur (ou geste de retour) : on remonte le vol ;
       « avancer » le rejoue. */
    const onPop = () => {
      const index = window.history.state?.wsd;
      if (typeof index === "number") api.current.depart(index, false);
      else api.current.retreat();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") api.current.back();
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("keydown", onKey);
    /* Après un rechargement, l'entrée d'historique du vol ne mène plus à
       rien : on se remet sur celle du mur, juste dessous. */
    if (typeof window.history.state?.wsd === "number") window.history.back();
    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const state = useWindowWalk({
    canvasRef,
    frameRef,
    wallRef,
    overRef,
    progress: p,
    enabled: !reduce && wide !== null,
    wide: wide === true,
    focusRef,
    shownRef,
  });
  const live = state === "ready";
  liveRef.current = live;
  /* La vue est prête : si un choix attendait, le vol part maintenant. */
  useEffect(() => {
    if (!live || !waiting.current) return;
    const w = waiting.current;
    waiting.current = null;
    api.current.depart(w.index, w.push);
  }, [live]);
  const still = reduce || state === "failed";
  shownRef.current = live && air;

  const [out, setOut] = useState(false);
  useMotionValueEvent(p, "change", (v) => {
    if (v > TITLE_AT && !out) setOut(true);
    if (v < TITLE_AT - 0.06 && out) setOut(false);
    /* Rentré au mur : la caméra y est, exactement — le choix redevient libre. */
    if (homing.current && v < REST) {
      homing.current = false;
      setAir(false);
      setChosen(null);
    }
  });

  const headOpacity = useTransform(p, (v) => 1 - between(v, HEAD_OUT));
  const headY = useTransform(p, (v) => -18 * between(v, HEAD_OUT));

  const show = still || inView;

  return (
    <section
      className="relative h-[100svh] min-h-[680px] w-full"
      style={{ backgroundColor: WALL, fontFamily: SANS }}
    >
      <style>{STYLES}</style>
      {/* Navigation supérieure — même placement que la barre du hero de l'accueil,
          pour repartir vers l'accueil ou le portfolio depuis la page services. */}
      <header className="wsd-nav">
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost:wght@400&display=swap" />
        <a href="/" className="wsd-nav-logo" aria-label="ANIMA Studio — retour à l'accueil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo_noir_web.png" alt="ANIMA Studio" draggable={false} />
        </a>
        <nav className="wsd-nav-links" aria-label="Navigation principale">
          <a href="/">accueil</a>
          <a href="/portfolio.html">portfolio</a>
        </nav>
        <span aria-hidden="true" />
      </header>
      <div
        ref={frameRef}
        className="wsd-stage relative h-full min-h-[680px] overflow-hidden [container-type:inline-size]"
        style={{ backgroundColor: WALL }}
      >
        {/* En vol, le mur n'est plus cliquable ni atteignable au clavier. */}
        <div ref={wallRef} className="wsd-layer wsd-wall" inert={air}>
          <div data-grain className="wsd-grain" aria-hidden />
          <WindowRow
            part="wall"
            show={show}
            reduce={still}
            labelOpacity={headOpacity}
            focus={focus}
            chosenIndex={chosen}
            interactive={!still}
            onChoose={(index) => depart(index, true)}
          />
        </div>

        {/* Le canvas ne paraît qu'en vol : au mur, les fenêtres montrent
            leurs photos posées en cover. */}
        {!still && (
          <motion.canvas
            ref={canvasRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10 block h-full w-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: live && air ? 1 : 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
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
              style={{ color: ACCENT, ...EDGE_FADE }}
            >
              <MaskLine show={show} delay={0.1} reduce={still} className="font-light">
                Voyagez à travers
              </MaskLine>
              <MaskLine show={show} delay={0.2} reduce={still} className="font-semibold">
                nos services
              </MaskLine>
            </h1>
            {still && (
              <div className="pointer-events-auto mt-5">
                <TrackButton label="Demander un devis" href="mailto:contact@anima.studio.ch" dark />
              </div>
            )}
          </div>
          <div className="wsd-hintwrap absolute inset-x-0 bottom-[max(0.75rem,2svh)] flex justify-center">
            <MaskLine show={show} delay={1.1} reduce={still}>
              <span className="wsd-hint">
                <span className="wsd-hint-pad" aria-hidden="true">
                  <MousePointer2 className="wsd-hint-cursor h-3 w-3" strokeWidth={1.75} />
                  <Pointer className="wsd-hint-finger h-4 w-4" strokeWidth={1.75} />
                </span>
                Choisissez une fenêtre
              </span>
            </MaskLine>
          </div>
        </motion.div>

        {!still && (
          <Arrival
            show={out}
            route={chosen !== null ? ROUTES[chosen] : null}
            onBack={back}
          />
        )}
      </div>
    </section>
  );
}

export default WindowSeatServices;

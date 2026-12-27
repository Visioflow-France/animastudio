/*
 * Intro du portfolio — portage vanilla (zéro dépendance) du dégradé du composant
 * 21st.dev « Scroll Gradient Reveal » de cycloto (https://cycloto.com), ici piloté
 * par le TEMPS : la séquence part seule à l'arrivée sur la page.
 *
 * Partition (secondes) :
 *   0,00  noir pur — « Derrière chaque image, une marque qui prend vie. »
 *   0,85  une colline de lumière blanche monte depuis le bas et remplit l'écran
 *   1,75  « Ils nous ont fait confiance » apparaît sur le blanc, puis se dissipe
 *   2,95  le voile s'efface, la page posée derrière se dévoile (fin à 3,5 s)
 *
 * Le défilement est bloqué pendant la séquence, puis rendu en haut de page.
 * Un clic, un défilement, un toucher ou une touche accélère la fin.
 * Lien ?realisation=… et mouvement réduit : pas d'intro.
 * Dessiné en WebGL ; sans WebGL, simple fondu de secours.
 */
(function () {
  "use strict";

  var racine = document.documentElement;
  var veil = document.getElementById("intro");
  var shell = document.getElementById("page-shell");
  if (!veil || !shell) return;
  var canvas = veil.querySelector(".sgr-canvas");
  var fadeEl = veil.querySelector(".sgr-fade");
  var beforeEl = veil.querySelector(".sgr-before");
  var afterEl = veil.querySelector(".sgr-after");
  var meta = document.querySelector('meta[name="theme-color"]');

  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduit || new URLSearchParams(window.location.search).get("realisation")) { veil.remove(); return; }

  /* ── Partition ── */
  var MONTEE = [0.85, 2.2];
  var AVANT_ENTRE = [0, 0.4], AVANT_SORT = [1.1, 1.6];
  var APRES_ENTRE = [1.75, 2.2], APRES_SORT = [2.75, 3.25];
  var VOILE = [2.95, 3.5];

  var clamp01 = function (v) { return Math.min(1, Math.max(0, v)); };
  var part = function (seg, t) { return clamp01((t - seg[0]) / (seg[1] - seg[0])); };
  var doux = function (x) { return x * x * (3 - 2 * x); };

  /* ── Dégradé ── */
  var COLORS = ["#000000", "#121212", "#3B3B3B", "#919191", "#ffffff"];
  var WAVE_HEIGHT = 0.6, WAVE_WIDTH = 0.25, WAVE_POS = 0.5, SOFTNESS = 0.38, GRAIN = 4;
  var MAX_COLORS = 8;

  var VERT = "attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }";
  var FRAG = [
    "precision highp float;",
    "uniform vec2 uRes;",
    "uniform float uP;",
    "uniform vec3 uCol[" + MAX_COLORS + "];",
    "uniform float uCount;",
    "uniform float uAmp;",
    "uniform float uWidth;",
    "uniform float uCenter;",
    "uniform float uBand;",
    "uniform float uGrain;",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }",
    "vec3 ramp(float t){",
    "  float seg = t * (uCount - 1.0);",
    "  vec3 c = uCol[0];",
    "  for (int i = 1; i < " + MAX_COLORS + "; i++) {",
    "    if (float(i) < uCount) {",
    "      float k = clamp(seg - float(i - 1), 0.0, 1.0);",
    "      c = mix(c, uCol[i], k);",
    "    }",
    "  }",
    "  return c;",
    "}",
    "void main(){",
    "  vec2 uv = gl_FragCoord.xy / uRes;",
    "  float p = clamp(uP, 0.0, 1.0);",
    "  float g = clamp(p / 0.5, 0.0, 1.0);",
    "  float grow = 1.0 - (1.0 - g) * (1.0 - g);",
    "  float rise = p * p * (3.0 - 2.0 * p);",
    "  rise = pow(rise, 1.35);",
    "  float aspect = uRes.x / uRes.y;",
    "  float w = uWidth * clamp(1.6 / aspect, 1.0, 1.9);",
    "  float a = (uv.x - uCenter) / max(w, 0.01);",
    "  float bell = exp(-a * a);",
    "  float edge = rise * (1.0 + uBand + 0.02) + uAmp * grow * bell;",
    "  float t = clamp((edge - uv.y) / max(uBand, 0.001), 0.0, 1.0);",
    "  t = t * t * (3.0 - 2.0 * t);",
    "  vec3 col = ramp(t);",
    "  col += (hash(gl_FragCoord.xy + fract(uP * 97.0)) - 0.5) * (uGrain / 255.0);",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }

  function preparer() {
    var gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) return null;
    var vs = compile(gl, gl.VERTEX_SHADER, VERT), fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    var prog = vs && fs ? gl.createProgram() : null;
    if (!prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    // Un grand triangle qui couvre tout l'écran.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var u = function (nom) { return gl.getUniformLocation(prog, nom); };
    var colors = new Float32Array(MAX_COLORS * 3);
    COLORS.forEach(function (c, i) {
      var n = parseInt(c.slice(1), 16);
      colors.set([((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255], i * 3);
    });
    gl.uniform3fv(u("uCol"), colors);
    gl.uniform1f(u("uCount"), COLORS.length);
    gl.uniform1f(u("uAmp"), WAVE_HEIGHT);
    gl.uniform1f(u("uWidth"), WAVE_WIDTH);
    gl.uniform1f(u("uCenter"), WAVE_POS);
    gl.uniform1f(u("uBand"), SOFTNESS);
    gl.uniform1f(u("uGrain"), GRAIN);
    var uRes = u("uRes"), uP = u("uP");

    return function (montee) {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uRes, w, h);
      }
      gl.uniform1f(uP, montee);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  var dessiner = preparer();
  if (!dessiner) {
    canvas.style.display = "none";
    fadeEl.style.display = "block";
    dessiner = function (montee) { fadeEl.style.opacity = montee; };
  }

  // Fondu, glissement et netteté des deux phrases.
  function placer(el, entre, sort) {
    el.style.opacity = entre * (1 - sort);
    el.style.transform = "translate(-50%, -50%) translateY(" + ((1 - entre) * 24 - sort * 26) + "px)";
    var flou = (1 - entre) * 6 + sort * 8;
    el.style.filter = flou > 0.05 ? "blur(" + flou.toFixed(2) + "px)" : "none";
  }

  /* ── Horloge ── */
  var temps = 0, avant = 0, vitesse = 1, voulue = 1, devoilee = false;
  var montee = -1;

  function rendre(t) {
    var m = doux(part(MONTEE, t));
    if (m !== montee) { montee = m; dessiner(m); }
    placer(beforeEl, doux(part(AVANT_ENTRE, t)), doux(part(AVANT_SORT, t)));
    placer(afterEl, doux(part(APRES_ENTRE, t)), doux(part(APRES_SORT, t)));
    veil.style.opacity = 1 - doux(part(VOILE, t));
  }

  function battre(maintenant) {
    // Un onglet resté en arrière-plan reprend où il en était.
    var dt = avant ? Math.min(0.1, (maintenant - avant) / 1000) : 0;
    avant = maintenant;
    vitesse += (voulue - vitesse) * Math.min(1, dt * 12);
    temps += dt * vitesse;
    rendre(temps);
    // Le voile commence à se lever : la page joue son entrée dessous (anima.js
    // attend la disparition de .intro-live) et retrouve son défilement.
    if (!devoilee && temps >= VOILE[0]) {
      devoilee = true;
      shell.style.overflow = "";
      shell.scrollTop = 0;
      racine.classList.remove("intro-live");
      if (meta) meta.setAttribute("content", "#ffffff");
    }
    if (temps < VOILE[1]) requestAnimationFrame(battre);
    else finir();
  }

  /* ── Un geste accélère la fin ── */
  var TOUCHES = /^( |Enter|Tab|Escape|PageDown|PageUp|Home|End|Arrow(Up|Down|Left|Right))$/;
  function presser(e) {
    if (e.type === "keydown") {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (TOUCHES.test(e.key)) e.preventDefault();
    } else if (e.type !== "pointerdown") e.preventDefault();
    voulue = 4;
  }
  veil.addEventListener("pointerdown", presser);
  veil.addEventListener("wheel", presser, { passive: false });
  veil.addEventListener("touchmove", presser, { passive: false });
  window.addEventListener("keydown", presser, true);

  function finir() {
    window.removeEventListener("keydown", presser, true);
    veil.remove();
  }

  /* ── Départ ── */
  racine.classList.add("intro-live");
  if (meta) meta.setAttribute("content", "#000000");
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  shell.style.overflow = "hidden";
  shell.scrollTop = 0;
  rendre(0);
  // La première phrase attend sa police (une seconde au plus) : pas de saut de lettres.
  var polices = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([polices, new Promise(function (r) { setTimeout(r, 1000); })])
    .then(function () { requestAnimationFrame(battre); });
})();

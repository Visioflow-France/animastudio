/*
 * Scroll Gradient Reveal — portage vanilla JS (zéro dépendance) du composant
 * 21st.dev « Scroll Gradient Reveal » de cycloto (https://cycloto.com).
 *
 * Une colline monochrome monte depuis le bas de l'écran au défilement : son
 * bord est une bande dégradée floutée (grain de film anti-banding) et son
 * intérieur finit par remplir l'écran d'encre. Le texte d'accueil s'efface,
 * le texte final apparaît — puis la page continue vers le portfolio.
 * Dessiné en WebGL ; sans WebGL, simple foncé de secours.
 *
 * Adapté à ANIMA Studio : palette monochrome du site (blanc → #131313),
 * texte du portfolio, et écoute du CONTENEUR de défilement #page-shell
 * (le site ne défile pas sur window).
 */

(function () {
  "use strict";

  var track = document.querySelector(".sgr-track");
  var stage = document.querySelector(".sgr-stage");
  var canvas = document.querySelector(".sgr-canvas");
  var fadeEl = document.querySelector(".sgr-fade");
  var beforeEl = document.querySelector(".sgr-before");
  var afterEl = document.querySelector(".sgr-after");
  if (!track || !stage || !canvas) return;

  /* ── Réglages (équivalents des props du composant, palette du site) ── */
  var COLORS = ["#ffffff", "#EDEDED", "#C4C4C4", "#6E6E6E", "#131313"]; // avant + dégradé + après
  var WAVE_HEIGHT = 0.6;
  var WAVE_WIDTH = 0.25;
  var WAVE_POS = 0.5;
  var SOFTNESS = 0.38;
  var GRAIN = 4;
  var SMOOTHNESS = 0.12;

  var MAX_COLORS = 8;
  var clamp01 = function (v) { return Math.min(1, Math.max(0, v)); };
  function smooth(a, b, v) {
    var t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  // Le dégradé utilise les premiers 85 % du défilement ; le reste est une pose calme.
  var revealOf = function (raw) { return clamp01(raw / 0.85); };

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
    "}",
  ].join("\n");

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function hexToRGB(input) {
    var str = String(input || "#000").trim().replace("#", "");
    if (str.length === 3) str = str[0] + str[0] + str[1] + str[1] + str[2] + str[2];
    var num = parseInt(str, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  var gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
  var prog = null;
  var u = {};
  var colors = new Float32Array(MAX_COLORS * 3);
  COLORS.forEach(function (c, i) {
    var rgb = hexToRGB(c);
    colors[i * 3] = rgb[0] / 255;
    colors[i * 3 + 1] = rgb[1] / 255;
    colors[i * 3 + 2] = rgb[2] / 255;
  });

  if (gl) {
    var vs = compile(gl, gl.VERTEX_SHADER, VERT);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    prog = vs && fs ? gl.createProgram() : null;
    if (vs && fs && prog) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
    }
    if (prog) {
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      // Un grand triangle qui couvre tout l'écran.
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ["uRes", "uP", "uCol", "uCount", "uAmp", "uWidth", "uCenter", "uBand", "uGrain"].forEach(function (name) {
        u[name] = gl.getUniformLocation(prog, name);
      });
    } else {
      gl = null; // fallback fondu
    }
  }
  var noGL = !gl || !prog;
  if (noGL) {
    canvas.style.display = "none";
    if (fadeEl) fadeEl.style.display = "block";
  }

  var shown = 0;  // progression actuellement dessinée
  var target = 0; // progression demandée par le défilement
  var raf = 0;
  var visible = true;
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  var draw = function () {
    var reveal = revealOf(shown);
    if (noGL) {
      if (fadeEl) fadeEl.style.opacity = String(reveal);
      return;
    }
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uP, reveal);
    gl.uniform3fv(u.uCol, colors);
    gl.uniform1f(u.uCount, COLORS.length);
    gl.uniform1f(u.uAmp, WAVE_HEIGHT);
    gl.uniform1f(u.uWidth, WAVE_WIDTH);
    gl.uniform1f(u.uCenter, WAVE_POS);
    gl.uniform1f(u.uBand, Math.max(0.02, SOFTNESS));
    gl.uniform1f(u.uGrain, GRAIN);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // Fondu et glissement des deux blocs de texte.
  var place = function (el, opacity, shift, blur) {
    if (!el) return;
    el.style.opacity = String(opacity);
    el.style.transform = "translate(-50%, -50%) translateY(" + shift + "px)";
    el.style.filter = blur > 0.05 ? "blur(" + blur + "px)" : "none";
  };
  var moveText = function () {
    var reveal = revealOf(shown);
    var out = smooth(0.12, 0.45, reveal);
    var inn = smooth(0.78, 1.0, reveal);
    place(beforeEl, 1 - out, -out * 24, out * 6);
    place(afterEl, inn, (1 - inn) * 24, (1 - inn) * 6);
  };

  // Jusqu'où la section est défilée, d'après la position de sa piste.
  var read = function () {
    var rect = track.getBoundingClientRect();
    var total = rect.height - stage.offsetHeight;
    target = total > 0 ? clamp01(-rect.top / total) : 0;
  };
  var tick = function () {
    raf = 0;
    var k = mq && mq.matches ? 1 : 1 - clamp01(SMOOTHNESS) * 0.9;
    var diff = target - shown;
    shown = Math.abs(diff) < 0.0005 ? target : shown + diff * k;
    draw();
    moveText();
    if (shown !== target) raf = requestAnimationFrame(tick);
  };
  var kick = function () {
    if (!visible) return;
    read();
    if (!raf) raf = requestAnimationFrame(tick);
  };

  // Ne travailler que lorsque la section est à l'écran.
  if (typeof IntersectionObserver !== "undefined") {
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) kick();
    });
    io.observe(track);
  }

  // Le site défile dans #page-shell (pas sur window) : écouter le bon conteneur.
  var scroller = null;
  var el = track.parentElement;
  while (el) {
    var oy = getComputedStyle(el).overflowY;
    if (oy === "auto" || oy === "scroll" || oy === "overlay") { scroller = el; break; }
    el = el.parentElement;
  }
  (scroller || window).addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);

  read();
  shown = target;
  draw();
  moveText();
})();

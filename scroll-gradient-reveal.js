/*
 * Intro du portfolio — portage vanilla JS (zéro dépendance) du composant
 * 21st.dev « Scroll Gradient Reveal » de cycloto (https://cycloto.com).
 *
 * Un voile noir pur (#000000) couvre la page au chargement — la page est posée
 * derrière, invisible. Au défilement, une colline de lumière blanche (#ffffff)
 * monte depuis le bas de l'écran et le remplit de blanc pur. La phrase
 * « Nos réalisations prennent la lumière » apparaît — puis se dissipe
 * d'elle-même : le voile s'efface et laisse voir la page, sans demander le
 * moindre défilement de plus.
 * Dessiné en WebGL ; sans WebGL, simple fondu de secours.
 *
 * Adapté à ANIMA Studio : noir et blanc purs (inversion exacte de la palette
 * d'origine), écoute du CONTENEUR de défilement #page-shell (le site ne
 * défile pas sur window).
 */

(function () {
  "use strict";

  var veil = document.getElementById("intro");
  var track = document.getElementById("intro-track");
  var shell = document.getElementById("page-shell");
  var canvas = veil ? veil.querySelector(".sgr-canvas") : null;
  var fadeEl = veil ? veil.querySelector(".sgr-fade") : null;
  var beforeEl = veil ? veil.querySelector(".sgr-before") : null;
  var afterEl = veil ? veil.querySelector(".sgr-after") : null;
  var header = document.getElementById("site-header");
  var meta = document.querySelector('meta[name="theme-color"]');
  if (!veil || !track || !canvas || !shell) return;

  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  /* Lien profond « ?realisation=… » : l'étude de cas s'ouvre par-dessus la page,
     l'intro n'a pas de raison de jouer — on éclaircit immédiatement. */
  try {
    if (new URLSearchParams(window.location.search).get("realisation")) { clearIntro(); return; }
  } catch (e) { /* URLSearchParams indisponible : on garde l'intro */ }

  /* ── Réglages (équivalents des props du composant, palette inversée : noir → blanc) ── */
  var COLORS = ["#000000", "#121212", "#3B3B3B", "#919191", "#ffffff"]; // avant + dégradé + après
  var WAVE_HEIGHT = 0.6;
  var WAVE_WIDTH = 0.25;
  var WAVE_POS = 0.5;
  var SOFTNESS = 0.38;
  var GRAIN = 4;
  var SMOOTHNESS = 0.12;

  var MAX_COLORS = 8;

  // Le remplissage s'achève à 92 % de la piste ; la fin n'est qu'une réserve
  // pour déclencher la sortie une fois la phrase posée à l'écran.
  var TRIGGER = 0.94;
  var clamp01 = function (v) { return Math.min(1, Math.max(0, v)); };
  function smooth(a, b, v) {
    var t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  var revealOf = function (raw) { return clamp01(raw / 0.92); };

  /* ── La page vit derrière le voile tant que l'intro est en cours ── */
  document.documentElement.classList.add("intro-live");
  if (meta) meta.setAttribute("content", "#000000");

  // Retire le voile et la piste, rend le défilement — la page, déjà en haut.
  function clearIntro() {
    if (track.parentNode) track.parentNode.removeChild(track);
    if (veil.parentNode) veil.parentNode.removeChild(veil);
    shell.style.overflow = "";
    if (shell.scrollTop) shell.scrollTop = 0;
    document.documentElement.classList.remove("intro-live");
    if (meta) meta.setAttribute("content", "#ffffff");
  }

  // Mouvement réduit : pas d'intro — la page s'affiche directement.
  if (mq && mq.matches) { clearIntro(); return; }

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
  var exiting = false;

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

  /* ── La sortie : la page se dévoile, en cascade, sans un scroll de plus ── */
  function revealPage() {
    document.documentElement.classList.remove("intro-live");
    // Le header rejoue son entrée : il arrive avec le reste de la page.
    if (header) { header.style.animation = "none"; void header.offsetHeight; header.style.animation = ""; }
    var vh = window.innerHeight || document.documentElement.clientHeight || 1;
    var i = 0;
    document.querySelectorAll(".reveal").forEach(function (el) {
      if (el.classList.contains("visible")) return;
      if (el.getBoundingClientRect().top < vh * 0.96) {
        el.style.transitionDelay = (0.06 + Math.min(i, 7) * 0.085).toFixed(3) + "s";
        el.classList.add("visible");
        (function (el) { setTimeout(function () { el.style.transitionDelay = ""; }, 1600); })(el);
        i++;
      }
    });
  }

  function beginExit() {
    if (exiting) return;
    exiting = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    target = 1; shown = 1; draw(); // l'écran est blanc pur

    // La page, déjà remontée en haut et hors de vue derrière le voile opaque :
    // on retire la piste — plus rien à défiler pour l'atteindre.
    shell.style.overflow = "hidden";
    shell.scrollTop = 0;
    if (track.parentNode) track.parentNode.removeChild(track);

    // 1 — la phrase reste posée un instant, puis se dissipe vers le haut,
    //     ligne après ligne, comme une lumière qui s'éteint.
    setTimeout(function () {
      var lines = afterEl ? afterEl.querySelectorAll("p") : [];
      Array.prototype.forEach.call(lines, function (p, i) {
        p.style.transition =
          "opacity .66s cubic-bezier(.5,.08,.74,.34), transform .72s cubic-bezier(.5,.05,.75,.28), filter .66s ease";
        p.style.transitionDelay = (i * 90) + "ms";
      });
      void (afterEl && afterEl.offsetHeight);
      Array.prototype.forEach.call(lines, function (p) {
        p.style.opacity = "0";
        p.style.transform = "translateY(-30px)";
        p.style.filter = "blur(10px)";
      });
    }, 550);

    // 2 — le voile s'efface (blanc sur blanc : le fondu est invisible) ;
    //     seule compte l'arrivée de la page, en cascade, dessous.
    setTimeout(function () {
      veil.style.transition = "opacity .55s ease";
      veil.style.opacity = "0";
      revealPage();
      setTimeout(clearIntro, 620);
    }, 1420);
  }

  // Jusqu'où l'intro est défilée : la distance de la piste, moins un écran.
  var read = function () {
    var dist = track.offsetHeight - (window.innerHeight || 1);
    target = dist > 0 ? clamp01((shell.scrollTop || 0) / dist) : 0;
  };
  var tick = function () {
    raf = 0;
    var k = mq && mq.matches ? 1 : 1 - clamp01(SMOOTHNESS) * 0.9;
    var diff = target - shown;
    shown = Math.abs(diff) < 0.0005 ? target : shown + diff * k;
    draw();
    moveText();
    if (!exiting && shown >= TRIGGER) { beginExit(); return; }
    if (shown !== target) raf = requestAnimationFrame(tick);
  };
  var kick = function () {
    if (!visible || exiting) return;
    read();
    if (!raf) raf = requestAnimationFrame(tick);
  };

  // Ne travailler que lorsque la piste est à l'écran.
  if (typeof IntersectionObserver !== "undefined") {
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) kick();
    });
    io.observe(track);
  }

  /* ── Le voile, en position fixe au-dessus du conteneur, intercepte les gestes :
     on les transmet au défilement réel (#page-shell) pour que la lumière monte. ── */
  veil.addEventListener("wheel", function (e) {
    e.preventDefault();
    if (!exiting) shell.scrollTop += e.deltaY;
    kick();
  }, { passive: false });

  var touchY = null;
  veil.addEventListener("touchstart", function (e) {
    touchY = e.touches[0].clientY;
  }, { passive: true });
  veil.addEventListener("touchmove", function (e) {
    if (touchY === null || exiting) return;
    e.preventDefault();
    var y = e.touches[0].clientY;
    shell.scrollTop += touchY - y;
    touchY = y;
    kick();
  }, { passive: false });
  veil.addEventListener("touchend", function () { touchY = null; }, { passive: true });

  // Clavier : les touches de défilement font aussi monter la lumière.
  window.addEventListener("keydown", function (e) {
    if (exiting || e.altKey || e.ctrlKey || e.metaKey) return;
    var step = 0;
    if (e.code === "Space" || e.key === "PageDown" || e.key === "ArrowDown") step = window.innerHeight * 0.55;
    else if (e.key === "PageUp" || e.key === "ArrowUp") step = -window.innerHeight * 0.55;
    if (step) { e.preventDefault(); shell.scrollTop += step; kick(); }
  });

  // Le site défile dans #page-shell (pas sur window) : écouter le bon conteneur.
  (shell || window).addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);

  read();
  shown = target;
  draw();
  moveText();
})();

/*
 * Particle Camera — moteur de particules (WebGL pur, zéro dépendance).
 *
 * Adaptation pour ANIMA Studio du composant « Particle Agent » de movin
 * (21st.dev) : au lieu du buste procédural, le nuage de particules est
 * ÉCHANTILLONNÉ DEPUIS L'IMAGE de l'appareil photo (appareil_sony_a7r.png).
 * Chaque grain reprend la position et la luminosité d'un pixel de la photo :
 * les zones sombres (objectif, grip) se couvrent de poussière dense, les
 * reflets restent clairsemés — la photo se relit comme un pointillé au fusain.
 *
 * Un seul mode : « streaming » — des grains quittent en continu les bords de
 * la silhouette, dérivent et se dissipent. Au chargement, les particules
 * s'assemblent depuis la poussière (ressorts), comme l'original.
 *
 * Détourage : le PNG n'a pas de couche alpha (fond blanc opaque) ; le fond est
 * retrouvé par seuil de luminance + remplissage depuis les bords de l'image,
 * ce qui préserve les reflets blancs enfermés dans l'appareil.
 */

(function () {
  "use strict";

  /* ───────────── Constantes de forme ───────────── */

  var IMG_W = 1672;
  var IMG_H = 941;
  /** Hauteur de la forme en unités (1 unité = une « hauteur de slot », comme l'original). */
  var SLOT_UNITS = 2.25;
  var SHAPE_W = SLOT_UNITS * (IMG_W / IMG_H); // ≈ 4.0
  var SHAPE_H = SLOT_UNITS;
  /** Échantillonnage à mi-résolution : 836×470 ≈ 393k pixels, suffisant et rapide. */
  var SAMPLE_SCALE = 0.5;
  /** Seuil de luminance (0..255) au-delà duquel un pixel est candidat « fond ». */
  var BG_THRESHOLD = 240;
  /** Un grain de contour = pixel de forme avec du fond à ≤ cette distance (px échantillon). */
  var EDGE_RADIUS = 2;

  var TINT = [0.055, 0.055, 0.055]; // encre graphite sur le fond blanc du hero

  /* ───────────── Shaders ───────────── */

  var VERT = [
    "attribute vec3 aPos;",
    "attribute vec3 aNor;",    // contour : normale sortante (x, y), z = 0.45 ; intérieur : z = 1
    "attribute float aShade;", // luminance du pixel d'origine, 0 sombre .. 1 clair
    "attribute vec3 aSeed;",   // aléatoire stable par grain ; aSeed.x < 0.09 = grain de streaming
    "",
    "uniform vec2 uCenter;",
    "uniform vec2 uScale;",
    "uniform float uSize;",
    "uniform float uTime;",
    "uniform vec3 uTint;",
    "uniform vec3 uPointer;",  // xy en unités, z présence 0..1
    "uniform vec2 uLook;",    // regard paresseux : toute la forme penche vers le curseur
    "uniform vec4 uBox;",      // cadre de l'image en unités : xmin, xmax, ymin, ymax
    "uniform float uDensity;", // lumière par grain ; moindre quand la forme est petite
    "",
    "varying float vAlpha;",
    "varying vec3 vColor;",
    "",
    "void main() {",
    "  float isEdge = 1.0 - step(0.5, aNor.z);",
    "  vec3 home = aPos;",
    "",
    "  // STREAMING — les grains marqués s'éloignent le long de leur normale,",
    "  // montent un peu et se dissolvent, puis reprennent leur place.",
    "  float going = step(aSeed.x, 0.09);",
    "  float phase = fract(uTime * 0.55 + aSeed.y);",
    "  vec2 outN = normalize(aNor.xy + vec2(0.00001));",
    "  home.xy += going * phase * outN * (0.10 + 0.16 * aSeed.z);",
    "  home.y += going * phase * phase * 0.06;",
    "  float streamFade = 1.0 - going * phase;",
    "",
    "  // Dérive : chaque grain ondule autour de sa place, la forme vit.",
    "  vec3 drift = vec3(",
    "    sin(uTime * (0.5 + aSeed.x) + aSeed.y * 6.283),",
    "    cos(uTime * (0.4 + aSeed.y) + aSeed.z * 6.283),",
    "    sin(uTime * (0.45 + aSeed.z) + aSeed.x * 6.283)",
    "  );",
    "  vec3 p = home + drift * 0.005;",
    "",
    "  // LE POINTEUR écarte la poussière autour du curseur.",
    "  vec2 away = p.xy - uPointer.xy;",
    "  float near = exp(-dot(away, away) * 3.0) * uPointer.z;",
    "  p.xy += normalize(away + 0.0001) * near * 0.18;",
    "  p.xy += uLook * 0.05;",
    "",
    "  gl_Position = vec4(uCenter + p.xy * uScale, 0.0, 1.0);",
    "",
    "  // DENSITÉ — la luminosité du pixel d'origine commande la couverture :",
    "  // sombre = poussière dense et opaque, clair = quelques grains seulement.",
    "  float body = mix(0.26, 1.0, pow(1.0 - aShade, 1.2));",
    "  float alpha = mix(body, 0.95, isEdge);",
    "",
    "  // Fondu près des bords du cadre photo, pour ne jamais voir le rectangle.",
    "  vec2 halfW = (uBox.yw - uBox.xz) * 0.5;",
    "  vec2 toEdge = halfW - abs(p.xy);",
    "  float fadeX = halfW.x * 0.05;",
    "  float fadeY = (p.y < 0.0) ? halfW.y * 0.16 : halfW.y * 0.03;",
    "  float border = smoothstep(0.0, fadeX, toEdge.x) * smoothstep(0.0, fadeY, toEdge.y);",
    "",
    "  // Scintillement doux + lumière par grain (petite forme = moins par grain).",
    "  alpha *= 0.78 + 0.28 * sin(uTime * 1.3 + aSeed.x * 40.0);",
    "  alpha *= border * streamFade * uDensity * mix(1.0, 2.4, near);",
    "",
    "  gl_PointSize = max(1.0, uSize * (0.8 + 0.6 * aSeed.y));",
    "  vAlpha = clamp(alpha, 0.0, 1.0);",
    "  vColor = uTint * mix(1.0, 1.25, isEdge * (1.0 - aShade));",
    "}",
  ].join("\n");

  var FRAG = [
    "precision mediump float;",
    "varying float vAlpha;",
    "varying vec3 vColor;",
    "",
    "void main() {",
    "  float d = length(gl_PointCoord - 0.5);",
    "  float a = smoothstep(0.5, 0.25, d) * vAlpha;",
    "  gl_FragColor = vec4(vColor * a, a); // prémultiplié",
    "}",
  ].join("\n");

  /* ───────────── Échantillonnage de l'image ───────────── */

  /**
   * Construit, depuis l'image décodée, tout ce qu'il faut pour tirer les
   * grains : détourage (seuil + remplissage depuis les bords), poids par
   * luminance, normales de contour par gradient du flou de la forme.
   * Renvoie null si la forme est introuvable (image absente, cadre plein…).
   */
  function sampleImage(img) {
    var sw = Math.round(IMG_W * SAMPLE_SCALE);
    var sh = Math.round(IMG_H * SAMPLE_SCALE);
    var off = document.createElement("canvas");
    off.width = sw;
    off.height = sh;
    var ctx = off.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, sw, sh);
    var data = ctx.getImageData(0, 0, sw, sh).data;

    var n = sw * sh;
    var lum = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      lum[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
    }

    // FOND = pixels quasi blancs reliés au bord de l'image (remplissage itératif).
    // Marqueur 2 = fond visité ; 1 = forme ; 0 = pas encore classé.
    var isFg = new Uint8Array(n);
    var stack = new Int32Array(n);
    var sp = 0;
    var x, y;
    for (x = 0; x < sw; x++) {
      if (lum[x] >= BG_THRESHOLD && !isFg[x]) { isFg[x] = 2; stack[sp++] = x; }
      var b = (sh - 1) * sw + x;
      if (lum[b] >= BG_THRESHOLD && !isFg[b]) { isFg[b] = 2; stack[sp++] = b; }
    }
    for (y = 0; y < sh; y++) {
      var l = y * sw;
      if (lum[l] >= BG_THRESHOLD && !isFg[l]) { isFg[l] = 2; stack[sp++] = l; }
      var r = y * sw + sw - 1;
      if (lum[r] >= BG_THRESHOLD && !isFg[r]) { isFg[r] = 2; stack[sp++] = r; }
    }
    while (sp > 0) {
      var cur = stack[--sp];
      var cx = cur % sw;
      var cy = (cur - cx) / sw;
      if (cx > 0 && !isFg[cur - 1] && lum[cur - 1] >= BG_THRESHOLD) { isFg[cur - 1] = 2; stack[sp++] = cur - 1; }
      if (cx < sw - 1 && !isFg[cur + 1] && lum[cur + 1] >= BG_THRESHOLD) { isFg[cur + 1] = 2; stack[sp++] = cur + 1; }
      if (cy > 0 && !isFg[cur - sw] && lum[cur - sw] >= BG_THRESHOLD) { isFg[cur - sw] = 2; stack[sp++] = cur - sw; }
      if (cy < sh - 1 && !isFg[cur + sw] && lum[cur + sw] >= BG_THRESHOLD) { isFg[cur + sw] = 2; stack[sp++] = cur + sw; }
    }
    for (var j = 0; j < n; j++) isFg[j] = isFg[j] === 2 ? 0 : 1;

    // Forme floue (2 passes box 5×5) : base des normales de contour.
    var blur = new Float32Array(n);
    for (var q = 0; q < n; q++) blur[q] = isFg[q];
    var tmpA = new Float32Array(n);
    for (var pass = 0; pass < 2; pass++) {
      for (var yy = 0; yy < sh; yy++) {
        for (var xx = 0; xx < sw; xx++) {
          var acc = 0;
          var cnt = 0;
          for (var dy = -2; dy <= 2; dy++) {
            var sy = yy + dy;
            if (sy < 0 || sy >= sh) continue;
            for (var dx = -2; dx <= 2; dx++) {
              var sx = xx + dx;
              if (sx < 0 || sx >= sw) continue;
              acc += blur[sy * sw + sx];
              cnt++;
            }
          }
          tmpA[yy * sw + xx] = acc / cnt;
        }
      }
      blur.set(tmpA);
    }

    // Carte de contour : distance au fond dans un rayon court.
    var edgeDist = new Float32Array(n);
    for (var ei = 0; ei < n; ei++) edgeDist[ei] = 99;
    for (var ey = 0; ey < sh; ey++) {
      for (var ex = 0; ex < sw; ex++) {
        var idx = ey * sw + ex;
        if (!isFg[idx]) continue;
        var best = 99;
        for (var ry = -EDGE_RADIUS; ry <= EDGE_RADIUS; ry++) {
          var my = ey + ry;
          if (my < 0 || my >= sh) continue;
          for (var rx = -EDGE_RADIUS; rx <= EDGE_RADIUS; rx++) {
            var mx = ex + rx;
            if (mx < 0 || mx >= sw) continue;
            if (!isFg[my * sw + mx]) {
              var d = Math.sqrt(rx * rx + ry * ry);
              if (d < best) best = d;
            }
          }
        }
        edgeDist[idx] = best;
      }
    }

    // Poids d'échantillonnage : contour renforcé, intérieur piloté par la
    // luminance (sombre = dense, très clair = presque rien — reflets et ombres
    // très douces laissés au blanc de la page).
    var weights = new Float32Array(n);
    var totalW = 0;
    for (var wi = 0; wi < n; wi++) {
      if (!isFg[wi]) continue;
      var L = lum[wi] / 255;
      var wgt;
      if (edgeDist[wi] <= EDGE_RADIUS + 0.5) {
        wgt = 3.2; // le contour trace la silhouette
      } else {
        wgt = (1 - L) * (1 - L) * (1 - L);
        if (wgt < 0.02) continue;
      }
      weights[wi] = wgt;
      totalW += wgt;
    }
    if (totalW <= 0) return null;

    var cdf = new Float64Array(n);
    var acc = 0;
    for (var ci = 0; ci < n; ci++) {
      acc += weights[ci];
      cdf[ci] = acc;
    }

    function pick(rand) {
      var target = rand() * totalW;
      var lo = 0;
      var hi = n - 1;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (cdf[mid] < target) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }

    return {
      pick: pick,
      toShape: function (pi) {
        var px = pi % sw;
        var py = (pi - px) / sw;
        return [(px / sw - 0.5) * SHAPE_W, (0.5 - py / sh) * SHAPE_H];
      },
      lum: lum,
      blur: blur,
      edgeDist: edgeDist,
      sw: sw,
      sh: sh,
    };
  }

  /* ───────────── Moteur ───────────── */

  function compile(gl, type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  }

  var clamp = function (x, lo, hi) { return Math.min(hi, Math.max(lo, x)); };
  /** Aléatoire stable : le même appareil est dessiné à chaque visite. */
  function mulberry(seed) {
    var a = seed;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Construit les attributs du nuage. aSeed.x < 0.09 marque les streamers
   *  (grains de contour tirés) — le shader les sélectionne ainsi. */
  function buildCloud(sample, count) {
    var rand = mulberry(41);
    var pos = new Float32Array(count * 3);
    var nor = new Float32Array(count * 3);
    var shade = new Float32Array(count);
    var seed = new Float32Array(count * 3);
    var sw = sample.sw;
    var sh = sample.sh;

    for (var i = 0; i < count; i++) {
      var pi = sample.pick(rand);
      var sxy = sample.toShape(pi);
      pos[i * 3] = sxy[0];
      pos[i * 3 + 1] = sxy[1];
      pos[i * 3 + 2] = 0;
      shade[i] = sample.lum[pi] / 255;

      var px = pi % sw;
      var py = (pi - px) / sw;
      var onEdge = sample.edgeDist[pi] <= EDGE_RADIUS + 0.5;
      if (onEdge) {
        // Normale sortante = -∇(forme floue) ; l'axe y des unités est inversé.
        var gx =
          sample.blur[py * sw + Math.min(sw - 1, px + 2)] -
          sample.blur[py * sw + Math.max(0, px - 2)];
        var gy =
          sample.blur[Math.min(sh - 1, py + 2) * sw + px] -
          sample.blur[Math.max(0, py - 2) * sw + px];
        var len = Math.hypot(gx, gy) || 1;
        nor[i * 3] = -gx / len;
        nor[i * 3 + 1] = gy / len;
        nor[i * 3 + 2] = 0.45;
      } else {
        nor[i * 3 + 2] = 1;
      }

      var s0 = onEdge && rand() < 0.11 ? rand() * 0.09 : 0.2 + rand() * 0.8;
      seed[i * 3] = s0;
      seed[i * 3 + 1] = rand();
      seed[i * 3 + 2] = rand();
    }

    return { pos: pos, nor: nor, shade: shade, seed: seed };
  }

  /** Renvoie null si WebGL est indisponible ; la page retombe sur l'image. */
  function createFigure(canvas, sample, options) {
    var gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return null;

    var vert = compile(gl, gl.VERTEX_SHADER, VERT);
    var frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    var program = gl.createProgram();
    if (!vert || !frag || !program) return null;
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    // Nuage fin : beaucoup de grains d'environ un pixel, moins sur petit écran.
    var count = window.innerWidth < 640 ? 34000 : 72000;
    var cloud = buildCloud(sample, count);

    var pos = new Float32Array(cloud.pos);
    var vel = new Float32Array(count * 3);
    var stiff = new Float32Array(count);
    for (var i = 0; i < count; i++) stiff[i] = 14 + Math.random() * 26;
    if (!options.reduced) {
      // ARRIVÉE — poussière éparses qui se rassemble en appareil photo.
      for (var j = 0; j < count * 3; j++) pos[j] = (Math.random() - 0.5) * 6;
    }

    var posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    var aPosLocation = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPosLocation);
    gl.vertexAttribPointer(aPosLocation, 3, gl.FLOAT, false, 0, 0);
    function attribute(name, data, size) {
      var buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      var location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    }
    attribute("aNor", cloud.nor, 3);
    attribute("aShade", cloud.shade, 1);
    attribute("aSeed", cloud.seed, 3);

    var uCenter = gl.getUniformLocation(program, "uCenter");
    var uScale = gl.getUniformLocation(program, "uScale");
    var uSize = gl.getUniformLocation(program, "uSize");
    var uTime = gl.getUniformLocation(program, "uTime");
    var uTint = gl.getUniformLocation(program, "uTint");
    var uPointer = gl.getUniformLocation(program, "uPointer");
    var uLook = gl.getUniformLocation(program, "uLook");
    var uBox = gl.getUniformLocation(program, "uBox");
    var uDensity = gl.getUniformLocation(program, "uDensity");

    gl.uniform3f(uTint, TINT[0], TINT[1], TINT[2]);
    gl.uniform4f(uBox, -SHAPE_W / 2, SHAPE_W / 2, -SHAPE_H / 2, SHAPE_H / 2);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    var frame = { width: 0, height: 0, cx: 0, cy: 0, unit: 100 };
    var dpr = 1;
    var time = 0;
    var pointerX = 0;
    var pointerY = 0;
    var presence = 0;
    var lookX = 0;
    var lookY = 0;

    var step = function (dt) {
      var damp = Math.exp(-dt * 7);
      var tp = cloud.pos;
      for (var i = 0; i < count; i++) {
        var k = stiff[i] * dt;
        for (var jj = i * 3, end = jj + 3; jj < end; jj++) {
          var v = (vel[jj] + (tp[jj] - pos[jj]) * k) * damp;
          vel[jj] = v;
          pos[jj] += v * dt;
        }
      }
      // Le pointeur, des pixels viewport aux unités autour du centre.
      var p = options.pointer.current;
      var rect = canvas.getBoundingClientRect();
      var ux = (p.x - rect.left - frame.cx) / frame.unit;
      var uy = -(p.y - rect.top - frame.cy) / frame.unit;
      presence += ((p.on ? 1 : 0) - presence) * Math.min(1, dt * 5);
      if (p.on) {
        var quick = Math.min(1, dt * 12);
        pointerX += (ux - pointerX) * quick;
        pointerY += (uy - pointerY) * quick;
      } else {
        pointerX *= Math.exp(-dt * 3);
        pointerY *= Math.exp(-dt * 3);
      }
      // Le regard traîne derrière le curseur : c'est lui qui donne la fluidité.
      var lazy = Math.min(1, dt * 3);
      lookX += ((p.on ? clamp(ux / 2.2, -1, 1) : 0) - lookX) * lazy;
      lookY += ((p.on ? clamp(-uy / 1.8, -1, 1) : 0) - lookY) * lazy;
    };

    var place = function () {
      var width = frame.width;
      var height = frame.height;
      gl.uniform2f(uCenter, (frame.cx / width) * 2 - 1, 1 - (frame.cy / height) * 2);
      gl.uniform2f(uScale, (frame.unit * 2) / width, (frame.unit * 2) / height);
      gl.uniform1f(uSize, Math.max(1, frame.unit * 0.0052) * dpr);
      gl.uniform1f(uDensity, clamp((frame.unit / 150) ** 0.9, 0.2, 1));
      gl.uniform2f(uLook, lookX * 0.5, lookY * 0.24);
      gl.uniform3f(uPointer, pointerX, pointerY, presence);
    };

    var draw = function () {
      if (!frame.width) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
      place();
      gl.uniform1f(uTime, time);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      gl.drawArrays(gl.POINTS, 0, count);
    };

    var raf = 0;
    var last = 0;
    var tick = function (now) {
      var dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      time += dt;
      step(dt);
      draw();
      raf = requestAnimationFrame(tick);
    };
    var start = function () {
      if (raf || options.reduced) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    var stop = function () {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    var watcher = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) start();
      else stop();
    });
    watcher.observe(canvas);

    return {
      /** Inutile ici (un seul mode) — conservé pour la compatibilité du wrapper. */
      setState: function () {},
      ripple: function () {},
      pulse: function () {},
      refresh: function () {
        draw();
      },
      setFrame: function (width, height, cx, cy, unit) {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        var w = Math.max(1, Math.round(width * dpr));
        var h = Math.max(1, Math.round(height * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
        frame = { width: width, height: height, cx: cx, cy: cy, unit: unit };
        if (options.reduced) draw();
      },
      destroy: function () {
        stop();
        watcher.disconnect();
      },
    };
  }

  /* ───────────── Intégration ANIMA — hero ───────────── */

  var root = document.getElementById("hero-agent");
  if (!root) return;
  var fallback = document.getElementById("hero-camera");
  var media = window.matchMedia("(prefers-reduced-motion: reduce)");
  var pointer = { current: { x: 0, y: 0, on: false } };
  var canvas = document.createElement("canvas");
  var slot = document.createElement("div");
  canvas.className = "hero-agent-canvas";
  slot.className = "hero-agent-slot";
  root.appendChild(canvas);
  root.appendChild(slot);
  var engine = null;
  var sample = null;

  // LE POINTEUR — comme l'original : la poussière s'écarte et s'encre près du
  // curseur (souris) ou du doigt (tactile : pointerdown + pointermove).
  function pointAt(event) {
    pointer.current = { x: event.clientX, y: event.clientY, on: true };
  }
  function pointerOff() {
    pointer.current.on = false;
  }
  root.addEventListener("pointermove", pointAt);
  root.addEventListener("pointerdown", pointAt);
  root.addEventListener("pointerleave", pointerOff);
  root.addEventListener("pointerup", pointerOff);
  root.addEventListener("pointercancel", pointerOff);

  function measure() {
    if (!engine) return;
    var c = canvas.getBoundingClientRect();
    var s = slot.getBoundingClientRect();
    if (!c.width || !c.height) return;
    engine.setFrame(
      c.width,
      c.height,
      s.left - c.left + s.width / 2,
      s.top - c.top + s.height / 2,
      s.height / SLOT_UNITS,
    );
  }

  function build() {
    if (engine) {
      engine.destroy();
      engine = null;
    }
    if (!sample) return;
    var figure = createFigure(canvas, sample, { reduced: media.matches, pointer: pointer });
    var ok = !!figure;
    root.hidden = !ok;
    if (fallback) fallback.hidden = ok;
    if (!ok) return;
    engine = figure;
    engine.setState("streaming");
    measure();
  }

  // L'image pilote tout : on attend son décodage avant d'échantillonner.
  var img = new Image();
  img.onload = function () {
    try {
      sample = sampleImage(img);
    } catch (err) {
      sample = null; // contexte canvas indisponible etc. → fallback image
    }
    build();
    new ResizeObserver(measure).observe(canvas);
    new ResizeObserver(measure).observe(root);
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", build);
    }
  };
  img.onerror = function () {
    // Pas d'image → l'appareil photo (img de secours) reste affiché.
    root.hidden = true;
  };
  img.src = "appareil_sony_a7r.png";
})();

/*
 * Icônes en points — les quatre illustrations de la deuxième section, dans la
 * même encre que l'appareil photo du hero (particle-agent.js, d'après « Particle
 * Agent » de movin, 21st.dev). Passage d'une icône à l'autre d'après « Particle
 * Dissolve Image Carousel » de kedhareswer (21st.dev). WebGL pur, sans dépendance.
 *
 * Mêmes gestes que le hero : la poussière s'assemble en icône (mêmes ressorts),
 * chaque grain ondule, des grains quittent les bords, le curseur ou le doigt
 * écarte la matière et toute la forme penche vers lui. Pendant la rotation au
 * défilement, l'icône qui part se défait et celle qui arrive se recompose.
 *
 * Différence technique : ici tout le mouvement est calculé dans le shader (les
 * ressorts du hero ont une solution exacte), pour tenir deux icônes à la fois.
 *
 * Pas de boucle propre : le moteur de défilement de index.html appelle poser()
 * pour chaque icône puis rendre(). Sans WebGL, les images restent affichées.
 */
(function () {
  "use strict";

  var pin = document.querySelector(".exp-pin");
  var hote = document.getElementById("exp-visual");
  var images = hote ? Array.prototype.slice.call(hote.querySelectorAll(".exp-illu")) : [];
  if (!pin || !images.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  /** Hauteur d'une icône en unités, comme le slot du hero. */
  var H = 2.25;
  var ECH_H = 400; // hauteur d'échantillonnage, en pixels
  var BORD = 2;    // un grain de contour est à ≤ 2 px du vide
  var PETIT = window.innerWidth < 640;
  var CHAMPS = 11; // x y | nx ny nz | teinte | graine ×3 | départ x y

  var VERT = [
    "attribute vec2 aPos;",
    "attribute vec3 aNor;",    // contour : normale sortante, z = 0 ; intérieur : z = 1
    "attribute float aShade;", // 0 sombre .. 1 clair
    "attribute vec3 aSeed;",   // aSeed.x < 0.09 = grain qui s'échappe
    "attribute vec2 aFrom;",   // place dans la poussière de départ
    "uniform vec2 uCenter, uScale;",
    "uniform float uSize, uTime, uAge, uLeave, uSide, uAlpha;",
    "uniform vec3 uPointer;",
    "uniform vec2 uLook;",
    "varying float vAlpha;",
    "varying float vInk;",
    "void main() {",
    "  float isEdge = 1.0 - step(0.5, aNor.z);",
    "  vec2 home = aPos;",
    // grains qui s'échappent des bords
    "  float going = step(aSeed.x, 0.09);",
    "  float phase = fract(uTime * 0.55 + aSeed.y);",
    "  home += going * phase * normalize(aNor.xy + vec2(0.00001)) * (0.10 + 0.16 * aSeed.z);",
    "  home.y += going * phase * phase * 0.06;",
    // assemblage : ressort amorti, raideur propre à chaque grain (14 à 40, amorti 7)
    "  float w = sqrt(14.0 + 26.0 * fract(aSeed.z * 7.31 + aSeed.y) - 12.25);",
    "  float far = exp(-3.5 * uAge) * (cos(w * uAge) + 3.5 / w * sin(w * uAge));",
    "  vec2 p = mix(home, aFrom, far);",
    // rotation : les grains décollent chacun à leur tour, en spirale, et traînent derrière
    "  float lift = smoothstep(aSeed.y * 0.62, aSeed.y * 0.62 + 0.46, uLeave);",
    "  float ang = aSeed.z * 6.283 + lift * 1.6;",
    "  p += lift * lift * (vec2(cos(ang), sin(ang)) * (0.10 + 0.62 * aSeed.x) + vec2(uSide * 0.42 * aSeed.z, 0.10));",
    // ondulation
    "  p += 0.005 * vec2(sin(uTime * (0.5 + aSeed.x) + aSeed.y * 6.283), cos(uTime * (0.4 + aSeed.y) + aSeed.z * 6.283));",
    // curseur
    "  vec2 away = p - uPointer.xy;",
    "  float near = exp(-dot(away, away) * 3.0) * uPointer.z;",
    "  p += normalize(away + 0.0001) * near * 0.18 + uLook * 0.05;",
    "  gl_Position = vec4(uCenter + p * uScale, 0.0, 1.0);",
    "  float alpha = mix(mix(0.26, 1.0, pow(1.0 - aShade, 1.2)), 0.95, isEdge);",
    "  alpha *= 0.78 + 0.28 * sin(uTime * 1.3 + aSeed.x * 40.0);",
    "  alpha *= (1.0 - going * phase) * mix(1.0, 2.4, near) * uAlpha * (1.0 - 0.35 * lift);",
    "  gl_PointSize = max(1.0, uSize * (0.8 + 0.6 * aSeed.y));",
    "  vAlpha = clamp(alpha, 0.0, 1.0);",
    "  vInk = 0.055 * mix(1.0, 1.25, isEdge * (1.0 - aShade));",
    "}",
  ].join("\n");

  var FRAG = [
    "precision mediump float;",
    "varying float vAlpha;",
    "varying float vInk;",
    "void main() {",
    "  float a = smoothstep(0.5, 0.25, length(gl_PointCoord - 0.5)) * vAlpha;",
    "  gl_FragColor = vec4(vec3(vInk) * a, a);",
    "}",
  ].join("\n");

  /** Aléatoire stable : les mêmes icônes à chaque visite. */
  function hasard(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Image détourée → nuage. Le noir devient dense, le blanc reste au blanc de la page ;
   *  la silhouette et les dessins intérieurs (écran, logos, cases) sont renforcés. */
  function nuage(img, graine) {
    var h = ECH_H, w = Math.round(h * img.naturalWidth / img.naturalHeight), n = w * h;
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    var px = ctx.getImageData(0, 0, w, h).data;
    var lum = new Float32Array(n), al = new Float32Array(n);
    var i, x, y;
    for (i = 0; i < n; i++) {
      var a = px[i * 4 + 3] / 255;
      al[i] = a;
      // composée sur blanc : les bords adoucis ne deviennent pas noirs
      // et tons sombres ouverts : l'objectif se détache du boîtier noir
      lum[i] = Math.pow(1 - a + a * (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255, 0.5);
    }
    var at = function (t, xx, yy) {
      return xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : t[yy * w + xx];
    };
    var cumul = new Float64Array(n), contour = new Uint8Array(n), trait = new Float32Array(n), total = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x;
      if (al[i] > 0.5) {
        for (var ry = -BORD; ry <= BORD && !contour[i]; ry++)
          for (var rx = -BORD; rx <= BORD; rx++)
            if (at(al, x + rx, y + ry) <= 0.5) { contour[i] = 1; break; }
        var poids;
        if (contour[i]) poids = 2.6;
        else {
          var gx = lum[i + 1] - lum[i - 1], gy = lum[i + w] - lum[i - w];
          trait[i] = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 3.2);
          var s = 1 - lum[i];
          poids = Math.max(s * s * 1.15, trait[i] * 2.1);
          if (poids < 0.02) poids = 0.012; // un voile, pour que les surfaces blanches existent
        }
        total += poids;
      }
      cumul[i] = total;
    }
    if (!total) return null;

    // autant de grains que l'icône a de matière : même encre partout
    var compte = Math.round(Math.min(PETIT ? 54000 : 74000, Math.max(PETIT ? 24000 : 40000, total * (PETIT ? 1.1 : 1.5))));
    var r = hasard(graine), out = new Float32Array(compte * CHAMPS), larg = H * w / h;
    for (var g = 0, o = 0; g < compte; g++, o += CHAMPS) {
      var but = r() * total, lo = 0, hi = n - 1;
      while (lo < hi) { var mi = (lo + hi) >> 1; if (cumul[mi] < but) lo = mi + 1; else hi = mi; }
      x = lo % w; y = (lo - x) / w;
      out[o] = ((x + r()) / w - 0.5) * larg;
      out[o + 1] = (0.5 - (y + r()) / h) * H;
      if (contour[lo]) {
        // normale sortante : l'opposé de la matière alentour
        var nx = 0, ny = 0;
        for (var k = 1; k <= 4; k++) {
          nx += at(al, x - k, y) - at(al, x + k, y);
          ny += at(al, x, y + k) - at(al, x, y - k);
        }
        var len = Math.hypot(nx, ny) || 1;
        out[o + 2] = nx / len; out[o + 3] = ny / len;
      } else out[o + 4] = 1;
      out[o + 5] = lum[lo] * (1 - 0.75 * trait[lo]);
      out[o + 6] = contour[lo] && r() < 0.11 ? r() * 0.09 : 0.2 + r() * 0.8;
      out[o + 7] = r();
      out[o + 8] = r();
      out[o + 9] = (r() - 0.5) * 6;
      out[o + 10] = (r() - 0.5) * 6;
    }
    return out;
  }

  /* ───────────── Moteur ───────────── */

  var canvas = document.createElement("canvas");
  canvas.className = "exp-points";
  canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;

  var prog, U = {}, A = {}, nuages = [], tampons = [];
  function preparer() {
    prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    ["uCenter", "uScale", "uSize", "uTime", "uAge", "uLeave", "uSide", "uAlpha", "uPointer", "uLook"]
      .forEach(function (nom) { U[nom] = gl.getUniformLocation(prog, nom); });
    var pos = 0;
    A = [["aPos", 2], ["aNor", 3], ["aShade", 1], ["aSeed", 3], ["aFrom", 2]].map(function (d) {
      var l = gl.getAttribLocation(prog, d[0]), m = { l: l, n: d[1], o: pos * 4 };
      gl.enableVertexAttribArray(l);
      pos += d[1];
      return m;
    });
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    tampons = nuages.map(charger);
    return true;
  }
  function charger(donnees) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.STATIC_DRAW);
    return b;
  }

  var larg = 0, haut = 0, dpr = 1, temps = 0, avant = 0;
  var etats = images.map(function () { return { x: 0, y: 0, h: 0, o: 0, d: 0, age: 0, ne: false }; });
  var souris = { x: 0, y: 0, on: false, px: 0, py: 0, la: 0, rx: 0, ry: 0 };

  function taille() {
    larg = pin.clientWidth; haut = pin.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(larg * dpr)), h = Math.max(1, Math.round(haut * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  }

  function viser(e) { souris.x = e.clientX; souris.y = e.clientY; souris.on = true; }
  function lacher() { souris.on = false; }
  pin.addEventListener("pointermove", viser, { passive: true });
  pin.addEventListener("pointerdown", viser, { passive: true });
  ["pointerleave", "pointerup", "pointercancel"].forEach(function (t) { pin.addEventListener(t, lacher); });

  var borne = function (v) { return Math.min(1, Math.max(-1, v)); };

  var moteur = {
    actif: false,
    taille: taille,
    /** Centre et hauteur en pixels de l'épingle, opacité, écart à la position centrale (-1..1). */
    poser: function (i, x, y, h, o, d) {
      var e = etats[i];
      e.x = x; e.y = y; e.h = h; e.o = o; e.d = d;
    },
    rendre: function () {
      if (!moteur.actif || !larg) return;
      var now = performance.now(), dt = Math.min(0.033, avant ? (now - avant) / 1000 : 0);
      avant = now; temps += dt;

      var r = pin.getBoundingClientRect(), mx = souris.x - r.left, my = souris.y - r.top;
      souris.la += ((souris.on ? 1 : 0) - souris.la) * Math.min(1, dt * 5);
      if (souris.on) {
        // à l'entrée, l'écart naît sous le curseur au lieu de traverser l'écran
        var vite = souris.la < 0.12 ? 1 : Math.min(1, dt * 12);
        souris.px += (mx - souris.px) * vite; souris.py += (my - souris.py) * vite;
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(U.uTime, temps);
      for (var i = 0; i < etats.length; i++) {
        var e = etats[i];
        // la poussière se rassemble la première fois que l'icône paraît
        if (e.o > 0.08) e.ne = true;
        if (e.ne) e.age += dt;
        if (!e.ne || e.o < 0.004 || !e.h) continue;
        var u = e.h / H, lent = Math.min(1, dt * 3) / 2;
        souris.rx += ((souris.on ? borne((mx - e.x) / u / 2.2) : 0) - souris.rx) * lent;
        souris.ry += ((souris.on ? borne((my - e.y) / u / 1.8) : 0) - souris.ry) * lent;
        gl.uniform2f(U.uCenter, e.x / larg * 2 - 1, 1 - e.y / haut * 2);
        gl.uniform2f(U.uScale, u * 2 / larg, u * 2 / haut);
        gl.uniform1f(U.uSize, Math.max(1, u * 0.0052) * dpr);
        gl.uniform1f(U.uAge, e.age);
        gl.uniform1f(U.uLeave, Math.min(1, Math.abs(e.d)));
        gl.uniform1f(U.uSide, e.d < 0 ? -1 : 1);
        gl.uniform1f(U.uAlpha, e.o * Math.min(1, Math.max(0.35, Math.pow(u / 150, 0.9))));
        gl.uniform3f(U.uPointer, (souris.px - e.x) / u, -(souris.py - e.y) / u, souris.la);
        gl.uniform2f(U.uLook, souris.rx * 0.5, souris.ry * 0.24);
        gl.bindBuffer(gl.ARRAY_BUFFER, tampons[i]);
        for (var k = 0; k < A.length; k++)
          gl.vertexAttribPointer(A[k].l, A[k].n, gl.FLOAT, false, CHAMPS * 4, A[k].o);
        gl.drawArrays(gl.POINTS, 0, nuages[i].length / CHAMPS);
      }
    }
  };

  function activer(oui) {
    moteur.actif = oui;
    pin.classList.toggle("en-points", oui);
  }
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); activer(false); });
  canvas.addEventListener("webglcontextrestored", function () { if (preparer()) { taille(); activer(true); } });

  // Une image à la fois, dans les temps morts, pour ne jamais gêner le hero ni le défilement.
  var repos = window.requestIdleCallback
    ? function (f) { requestIdleCallback(f, { timeout: 1200 }); }
    : function (f) { setTimeout(f, 60); };
  (function suivante(i) {
    if (i === images.length) {
      if (!preparer()) return;
      hote.parentNode.insertBefore(canvas, hote);
      taille();
      activer(true);
      return;
    }
    images[i].decode().then(function () {
      repos(function () {
        var n = null;
        try { n = nuage(images[i], 41 + i); } catch (err) { /* image illisible : on garde les photos */ }
        if (n) { nuages.push(n); suivante(i + 1); }
      });
    }, function () { /* image absente : on garde les photos */ });
  })(0);

  window.AnimaIcones = moteur;
})();

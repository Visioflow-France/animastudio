# Retouche de l'intro « Quatre expertises » :
# 1. le titre n'est plus visible pendant la descente (masque posé dès le chargement)
# 2. sortie chorégraphiée : la phrase et le titre s'effacent en cascade (fondu + flou),
#    puis la section s'ouvre par une rampe animée (rangée, description, image, mot géant
#    montent en fondu) — plus aucun saut sec
# 3. le titre disparaît DÉFINITIVEMENT après l'intro ; les emplacements et tailles
#    des autres éléments sont réadaptés sans surtitre
import io

p = "index.html"
s = io.open(p, encoding="utf-8").read()

# ── 1. CSS : nouvelle entrée / sortie, titre retiré après l'intro ──
old_css = """        /* ═══ ENTRÉE EN SCÈNE DE « QUATRE EXPERTISES » — le titre arrive posé, la phrase
           s'écrit lettre à lettre comme sur un clavier, puis les deux s'effacent et
           laissent la section ouvrir sa chorégraphie (le morph du scrub reprend là où
           l'intro s'arrête : le titre remonte en surtitre, la rangée et l'image montent). ═══ */
        .exp-section.exp-intro .exp-sub,
        .exp-section.exp-intro .exp-chips,
        .exp-section.exp-intro .exp-desc,
        .exp-section.exp-intro .exp-visual,
        .exp-section.exp-intro .exp-bigword { opacity: 0 !important; }
        .exp-section.exp-intro .exp-title { opacity: 0; }
        .exp-section.exp-intro .exp-title.intro-in,
        .exp-mobile.exp-intro .exp-title.intro-in {
            animation: exp-title-in .85s cubic-bezier(.16, 1, .3, 1) both;
        }
        @keyframes exp-title-in {
            from { opacity: 0; transform: translate(-50%, -50%) translateY(30px); filter: blur(10px); }
            to   { opacity: 1; transform: translate(-50%, -50%); filter: blur(0); }
        }
        .exp-mobile.exp-intro .exp-sub,
        .exp-mobile.exp-intro .exp-strip,
        .exp-mobile.exp-intro .exp-cta-btn { opacity: 0 !important; transition: none !important; }
        .exp-mobile .exp-typed { margin: 12px auto 0; }

        .exp-typed {
            font-family: 'Montserrat', sans-serif; font-weight: 500;
            font-size: clamp(13px, 1.05vw, 17px);
            letter-spacing: -0.01em; color: #131313;
            white-space: nowrap; opacity: 0; pointer-events: none;
            transition: opacity .5s ease, transform .65s cubic-bezier(.32,.72,0,1), filter .5s ease;
        }
        .exp-pin .exp-typed {
            position: absolute; left: 50%; transform: translate(-50%, -50%);
        }
        .exp-typed.intro-in { opacity: 1; }
        .exp-typed.out { opacity: 0; transform: translate(-50%, calc(-50% - 22px)); filter: blur(7px); }
        .exp-mobile .exp-typed.out { transform: translateY(-16px); }
        .exp-typed em { font-style: italic; font-weight: 600; }
        .exp-caret {
            display: inline-block; width: 2px; height: 1.02em;
            margin-left: 4px; vertical-align: -0.14em;
            background: #131313;
            animation: exp-caret .85s steps(1) infinite;
        }
        @keyframes exp-caret { 50% { opacity: 0; } }"""

new_css = """        /* ═══ ENTRÉE EN SCÈNE DE « QUATRE EXPERTISES » — rien n'est visible pendant la
           descente ; à l'engagement de l'épingle : le titre arrive posé, la phrase
           s'écrit lettre à lettre, puis les deux s'effacent en cascade et la section
           s'ouvre par une rampe (rangée, description, image, mot géant montent en
           fondu). Le titre disparaît alors définitivement : la composition se
           recentre sans surtitre. ═══ */
        .exp-section.exp-intro .exp-sub,
        .exp-section.exp-intro .exp-chips,
        .exp-section.exp-intro .exp-desc,
        .exp-section.exp-intro .exp-visual,
        .exp-section.exp-intro .exp-bigword,
        .exp-mobile.exp-intro .exp-sub,
        .exp-mobile.exp-intro .exp-strip,
        .exp-mobile.exp-intro .exp-cta-btn { opacity: 0 !important; }
        .exp-section.exp-intro .exp-title { opacity: 0; }
        .exp-mobile.exp-intro .exp-title { opacity: 0; }
        /* Après l'intro : le titre n'existe plus */
        .exp-section.exp-intro-done .exp-title,
        .exp-mobile.exp-intro-done .exp-title { display: none; }

        .exp-section .exp-title.intro-in {
            animation: exp-title-in 1s cubic-bezier(.16, 1, .3, 1) both;
        }
        @keyframes exp-title-in {
            from { opacity: 0; transform: translate(-50%, -50%) translateY(36px) scale(1.05); filter: blur(12px); }
            60%  { filter: blur(0); }
            to   { opacity: 1; transform: translate(-50%, -50%) scale(1); filter: blur(0); }
        }
        .exp-section .exp-title.intro-out {
            animation: exp-title-out .7s cubic-bezier(.5, .06, .68, .19) both;
        }
        @keyframes exp-title-out {
            from { opacity: 1; transform: translate(-50%, -50%); filter: blur(0); }
            to   { opacity: 0; transform: translate(-50%, -50%) translateY(-38px) scale(.94); filter: blur(14px); }
        }
        .exp-mobile .exp-title.intro-in {
            animation: exp-title-in-m .9s cubic-bezier(.16, 1, .3, 1) both;
        }
        @keyframes exp-title-in-m {
            from { opacity: 0; transform: translateY(28px); filter: blur(10px); }
            to   { opacity: 1; transform: translateY(0); filter: blur(0); }
        }
        .exp-mobile .exp-title.intro-out {
            animation: exp-title-out-m .6s cubic-bezier(.5, .06, .68, .19) both;
        }
        @keyframes exp-title-out-m {
            to { opacity: 0; transform: translateY(-26px); filter: blur(12px); }
        }

        .exp-mobile .exp-typed { margin: 12px auto 0; }
        .exp-typed {
            font-family: 'Montserrat', sans-serif; font-weight: 500;
            font-size: clamp(13px, 1.05vw, 17px);
            letter-spacing: -0.01em; color: #131313;
            white-space: nowrap; opacity: 0; pointer-events: none;
            transition: opacity .55s ease, transform .7s cubic-bezier(.32,.72,0,1), filter .55s ease;
        }
        .exp-pin .exp-typed {
            position: absolute; left: 50%; transform: translate(-50%, -50%);
        }
        .exp-typed.intro-in { opacity: 1; }
        .exp-typed.out { opacity: 0; transform: translate(-50%, calc(-50% - 26px)); filter: blur(8px); }
        .exp-mobile .exp-typed.out { transform: translateY(-18px); }
        .exp-typed em { font-style: italic; font-weight: 600; }
        .exp-caret {
            display: inline-block; width: 2px; height: 1.02em;
            margin-left: 4px; vertical-align: -0.14em;
            background: #131313;
            animation: exp-caret .85s steps(1) infinite;
        }
        @keyframes exp-caret { 50% { opacity: 0; } }"""
assert old_css in s, "intro css"
s = s.replace(old_css, new_css, 1)

# ── 2. Scrub : lire l'état de l'intro une fois par frame + rampe de révélation
#       + composition réadaptée sans surtitre + Tailles revues ──
old_hook = """                    // L'intro joue : la chorégraphie reste à son état posé ; elle est jouée :
                    // le morph est considéré acquis — le scrub ouvre sur le carrousel.
                    const intro = window.__expIntro || null;
                    const introOn = !!(intro && intro.active);
                    const introDone = !!(intro && intro.done);

                    const now = performance.now();"""
new_hook = """                    // L'intro joue : la chorégraphie reste à son état posé ; elle est jouée :
                    // le morph est acquis et la section s'ouvre par une rampe animée
                    // (rv : 0 -> 1 pilotée par l'intro), sans le titre — composition recentrée.
                    const intro = window.__expIntro || null;
                    const introOn = !!(intro && intro.active);
                    const introDone = !!(intro && intro.done);
                    const rvRaw = intro ? (typeof intro.rv === "number" ? intro.rv : 1) : 1;
                    const rvs = smooth(clamp01(rvRaw));
                    const Lc = introDone ? 0.365 : 0.307;
                    const Ld = introDone ? 0.435 : 0.375;
                    const Lv = introDone ? 0.665 : 0.62;
                    const Lb = introDone ? 0.78 : 0.75;

                    const now = performance.now();"""
assert old_hook in s, "hook"
s = s.replace(old_hook, new_hook, 1)

old_desc = """                    // description de l'expertise : invisible en A, monte à son slot en B
                    expDescEl.style.top = lerp(vh * 0.72, vh * 0.375, m).toFixed(1) + 'px';
                    expDescEl.style.opacity = smooth(m).toFixed(2);

                    // rangée des expertises : apparaît en B, la pilule glisse vers le nom actif
                    chipsEl.style.top = lerp(vh * 0.64, vh * 0.307, m).toFixed(1) + 'px';
                    chipsEl.style.opacity = smooth(m).toFixed(2);"""
new_desc = """                    // description de l'expertise : invisible en A, monte à son slot en B
                    expDescEl.style.top = (lerp(vh * 0.72, vh * Ld, m) + (1 - rvs) * vh * 0.045).toFixed(1) + 'px';
                    expDescEl.style.opacity = (smooth(m) * rvs).toFixed(2);
                    if (introDone) expDescEl.style.fontSize = 'clamp(15px, 1.2vw, 19px)';

                    // rangée des expertises : apparaît en B, la pilule glisse vers le nom actif
                    chipsEl.style.top = (lerp(vh * 0.64, vh * Lc, m) + (1 - rvs) * vh * 0.05).toFixed(1) + 'px';
                    chipsEl.style.opacity = (smooth(m) * rvs).toFixed(2);
                    if (introDone) chipsEl.style.fontSize = 'clamp(12px, 1.35vw, 17px)';"""
assert old_desc in s, "desc/chips"
s = s.replace(old_desc, new_desc, 1)

old_big = """                    bigwordEl.style.top = (vh * 0.75).toFixed(1) + 'px';
                    wordEls.forEach((w, i) => {
                        const d = p - i;
                        const o = clamp01(1 - (Math.abs(d) - 0.22) / 0.28);
                        w.style.opacity = (o * smooth(m)).toFixed(2);"""
new_big = """                    bigwordEl.style.top = (vh * Lb + (1 - rvs) * vh * 0.05).toFixed(1) + 'px';
                    wordEls.forEach((w, i) => {
                        const d = p - i;
                        const o = clamp01(1 - (Math.abs(d) - 0.22) / 0.28);
                        w.style.opacity = (o * smooth(m) * rvs).toFixed(2);"""
assert old_big in s, "bigword"
s = s.replace(old_big, new_big, 1)

old_vis = """                    visualEl.style.top = lerp(vh * 1.28, vh * 0.62, m).toFixed(1) + 'px';
                    visualEl.style.opacity = smooth(m).toFixed(2);"""
new_vis = """                    visualEl.style.top = (lerp(vh * 1.28, vh * Lv, m) + (1 - rvs) * vh * 0.09).toFixed(1) + 'px';
                    visualEl.style.opacity = (smooth(m) * rvs).toFixed(2);"""
assert old_vis in s, "visual"
s = s.replace(old_vis, new_vis, 1)

old_ih = """                    const ih = Math.round(clampNum(330 * scale, 200, 460));"""
new_ih = """                    const ih = Math.round(clampNum((introDone ? 385 : 330) * scale, 200, 470));"""
assert old_ih in s, "ih"
s = s.replace(old_ih, new_ih, 1)

# exposer la re-mesure (l'intro la rappelle une fois le morph acquis : Tailles revues)
old_mh = "                measureHook = measure;"
new_mh = "                measureHook = measure;\n                window.__expMeasure = measure;"
assert old_mh in s, "measure hook"
s = s.replace(old_mh, new_mh, 1)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("CSS + scrub OK")

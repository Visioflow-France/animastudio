# « Des services pensés pour votre image » : titre de section révélé à la fin de
# l'intro (même typographie que le titre de la 3e section), éléments de la scène
# remontés avec un rythme vertical réglé (proximité : liés serrés, groupes espacés),
# bulle Contact retirée de la nav verticale, air entre sections 2 et 3.
import io

p = "index.html"
s = io.open(p, encoding="utf-8").read()
n = 0

def rep(old, new, tag):
    global s, n
    assert old in s, "INTROUVABLE: " + tag
    s = s.replace(old, new, 1)
    n += 1

# ── 1. Nav verticale : la bulle Contact part (la caméra garde l'action rendez-vous) ──
rep("""        <button type="button" class="dock-pill" onclick="openDrawer(event)">
            <span class="dock-pill-label">Contact</span>
        </button>
""", "", "dock pill")

# ── 2. Titre de section dans la scène épinglée (desktop) ──
rep("""            <div class="exp-pin">
                <h2 class="exp-title">Quatre expertises</h2>
                <p class="exp-sub">Une seule exigence, <em>la perfection</em></p>""",
"""            <div class="exp-pin">
                <h2 class="exp-title">Quatre expertises</h2>
                <p class="exp-sub">Une seule exigence, <em>la perfection</em></p>
                <h2 class="exp-sectitle" id="exp-sectitle"><span class="st-light">Des services pensés</span> <span class="st-strong">pour votre image</span></h2>""",
"sectitle desktop")

# ── 3. Titre de section dans la grille mobile ──
rep("""            <div class="exp-mobile">
                <h2 class="exp-title reveal">Quatre expertises</h2>
                <p class="exp-sub reveal" style="transition-delay:.08s">Une seule exigence, <em>la perfection</em></p>""",
"""            <div class="exp-mobile">
                <h2 class="exp-title reveal">Quatre expertises</h2>
                <h2 class="exp-sectitle reveal">Des services pensés <strong>pour votre image</strong></h2>
                <p class="exp-sub reveal" style="transition-delay:.08s">Une seule exigence, <em>la perfection</em></p>""",
"sectitle mobile")

# ── 4. CSS du titre de section (voix du titre de la 3e section) ──
rep("""        .exp-mobile.exp-intro .exp-sub,
        .exp-mobile.exp-intro .exp-strip,
        .exp-mobile.exp-intro .exp-cta-btn { opacity: 0 !important; }""",
"""        .exp-mobile.exp-intro .exp-sub,
        .exp-mobile.exp-intro .exp-strip,
        .exp-mobile.exp-intro .exp-cta-btn,
        .exp-section.exp-intro .exp-sectitle,
        .exp-mobile.exp-intro .exp-sectitle { opacity: 0 !important; }

        /* Titre de section « Des services pensés pour votre image » — même voix
           (Inter, light + strong, même chasse et même échelle) que « Ils ont
           choisi Anima Studio ». Il entre quand l'intro est finie. */
        .exp-sectitle {
            position: absolute; left: 50%; top: 15.5vh;
            transform: translate(-50%, calc(-50% + 22px));
            margin: 0; width: max-content; max-width: 90vw;
            font-family: 'Inter', sans-serif;
            font-size: clamp(34px, 4.7vw, 72px);
            line-height: 1.12; letter-spacing: -.03em;
            text-align: center; text-wrap: balance;
            color: #131313; white-space: normal;
            opacity: 0; pointer-events: none;
            transition: opacity 1s ease .05s, transform 1.15s cubic-bezier(.16, 1, .3, 1) .05s;
        }
        .exp-sectitle .st-light { font-weight: 300; }
        .exp-sectitle .st-strong { font-weight: 600; }
        .exp-intro-done .exp-sectitle {
            opacity: 1;
            transform: translate(-50%, -50%);
        }
        .exp-mobile .exp-sectitle {
            position: static; transform: none;
            margin: 8px auto 0;
            font-size: clamp(28px, 7.6vw, 40px);
        }
        .exp-mobile.exp-intro-done .exp-sectitle { opacity: 1; transform: none; }""",
"sectitle css")

# ── 5. Rythme vertical de la scène (état ouvert, sans surtitre) :
#       titre 0.155 · rangée 0.335 · description 0.398 · image 0.635 · mot 0.745
#       (proximité : la description suit sa rangée de près ; les groupes
#        indépendants s'espacent davantage — règle de Gestalt + grille 8pt) ──
rep("""                    const Lc = introDone ? 0.365 : 0.307;
                    const Ld = introDone ? 0.435 : 0.375;
                    const Lv = introDone ? 0.665 : 0.62;
                    const Lb = introDone ? 0.78 : 0.75;""",
"""                    const Lc = introDone ? 0.335 : 0.307;
                    const Ld = introDone ? 0.398 : 0.375;
                    const Lv = introDone ? 0.635 : 0.62;
                    const Lb = introDone ? 0.745 : 0.75;""",
"layout constants")

# ── 6. Intro JS : le titre de section entre après la sortie en cascade ──
rep("""                timers.push(setTimeout(() => {
                    seal();                 // masque levé : le scrub passe à la composition sans surtitre
                    startRevealRamp();      // rangée, description, image, mot géant montent en fondu
                    timers.push(setTimeout(() => { typed.remove(); }, 650));
                }, 640));""",
"""                timers.push(setTimeout(() => {
                    seal();                 // masque levé : le titre de section entre, puis la rampe
                    timers.push(setTimeout(startRevealRamp, 300));
                    timers.push(setTimeout(() => { typed.remove(); }, 650));
                }, 640));""",
"desktop exit")

rep("""                                timers.push(setTimeout(() => typed.classList.add('out'), 120));
                                timers.push(setTimeout(() => titleM.classList.add('intro-out'), 300));
                                timers.push(setTimeout(() => {
                                    seal();
                                    startRevealRamp();
                                    timers.push(setTimeout(() => { typed.remove(); }, 650));
                                }, 640));""",
"""                                timers.push(setTimeout(() => typed.classList.add('out'), 120));
                                timers.push(setTimeout(() => titleM.classList.add('intro-out'), 300));
                                timers.push(setTimeout(() => {
                                    seal();
                                    timers.push(setTimeout(startRevealRamp, 300));
                                    timers.push(setTimeout(() => { typed.remove(); }, 650));
                                }, 640));""",
"mobile exit")

# ── 7. Recentrage du titre de section au redimensionnement ──
rep("""            shell.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', onScroll);
            checkDesktop();""",
"""            const placeSectitle = () => {
                const st = document.getElementById('exp-sectitle');
                if (st) st.style.top = (window.innerHeight * 0.155).toFixed(1) + 'px';
            };
            shell.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', () => { onScroll(); placeSectitle(); });
            placeSectitle();
            checkDesktop();""",
"place sectitle")

# ── 8. Plus d'air entre la fin de la section 2 et le titre de la section 3 ──
rep("""        .real-section {
            position: relative; z-index: 0; overflow: hidden;
            background: #ffffff; color: #131313;
            padding: clamp(60px, 5.5vw, 88px) clamp(24px, 5vw, 64px) clamp(60px, 5.5vw, 80px);
        }""",
"""        .real-section {
            position: relative; z-index: 0; overflow: hidden;
            background: #ffffff; color: #131313;
            padding: clamp(130px, 11vw, 200px) clamp(24px, 5vw, 64px) clamp(60px, 5.5vw, 80px);
        }""",
"real-section padding")

rep("""            .real-section { padding: 52px 20px 60px; }""",
"""            .real-section { padding: 120px 20px 60px; }""",
"real-section mobile padding")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("OK —", n, "remplacements")

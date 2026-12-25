# Ajoute le script d'intro « machine à écrire » de la section Quatre expertises.
import io

p = "index.html"
s = io.open(p, encoding="utf-8").read()

anchor = "</body>"
intro_js = """    <script>
        // ── « Quatre expertises » : entrée en scène ──────────────────────────
        // À l'arrivée sur la section : le titre arrive posé, la phrase s'écrit
        // lettre à lettre (comme quelqu'un qui tape), les deux s'effacent —
        // et la chorégraphie du scrub ouvre sur les quatre expertises, son
        // morph considéré comme acquis. Une seule fois par chargement.
        (function () {
            'use strict';
            const shell = document.getElementById('page-shell');
            const section = document.getElementById('expertises');
            const pin = section ? section.querySelector('.exp-pin') : null;
            const title = pin ? pin.querySelector('.exp-title') : null;
            const mobile = section ? section.querySelector('.exp-mobile') : null;
            const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!shell || !section) return;

            window.__expIntro = { active: false, done: false };
            if (reduce) { section.classList.add('exp-intro-done'); window.__expIntro.done = true; return; }

            const NORM = 'Une seule exigence, ';
            const ITAL = 'la perfection';
            const TYPE_MS = 36;

            let played = false, active = false, timers = [];

            function clearTimers() { timers.forEach(clearTimeout); timers = []; }

            function buildTyped() {
                const el = document.createElement('p');
                el.className = 'exp-typed';
                el.setAttribute('aria-hidden', 'true');
                el.innerHTML = '<span class="t-n"></span><em class="t-i"></em><span class="exp-caret" aria-hidden="true"></span>';
                return el;
            }

            function typeInto(el, done) {
                const nEl = el.querySelector('.t-n');
                const iEl = el.querySelector('.t-i');
                let i = 0, j = 0;
                (function step() {
                    if (!active) return;
                    if (i < NORM.length) { nEl.textContent += NORM[i++]; timers.push(setTimeout(step, TYPE_MS)); }
                    else if (j < ITAL.length) { iEl.textContent += ITAL[j++]; timers.push(setTimeout(step, TYPE_MS)); }
                    else if (done) done();
                })();
            }

            function seal() {
                section.classList.add('exp-intro-done');
                window.__expIntro.active = false;
                window.__expIntro.done = true;
                shell.classList.remove('exp-lock');
                shell.style.overflow = '';
                active = false;
            }

            // ── Desktop : la section épinglée ──
            function startDesktop() {
                active = true; played = true;
                window.__expIntro.active = true;
                section.classList.add('exp-intro');
                shell.classList.add('exp-lock');   // le défilement guidé s'arrête
                shell.style.overflow = 'hidden';   // et le défilement natif aussi

                const typed = buildTyped();
                typed.style.top = (window.innerHeight * 0.505).toFixed(1) + 'px';
                pin.appendChild(typed);

                requestAnimationFrame(() => requestAnimationFrame(() => {
                    title.classList.add('intro-in');
                    timers.push(setTimeout(() => {
                        typed.classList.add('intro-in');
                        typeInto(typed, () => {
                            timers.push(setTimeout(() => {
                                typed.classList.add('hold');
                                timers.push(setTimeout(() => {
                                    // les deux lignes s'effacent, puis le scrub ouvre la section
                                    typed.classList.add('out');
                                    timers.push(setTimeout(() => {
                                        title.classList.remove('intro-in');
                                        seal();
                                        typed.remove();
                                    }, 620));
                                }, 950));
                            }, 120));
                        });
                    }, 800));
                }));
            }

            // ── Mobile : la grille en flux, même séquence ──
            function startMobile() {
                active = true; played = true;
                window.__expIntro.active = true;
                mobile.classList.add('exp-intro');
                shell.classList.add('exp-lock');
                shell.style.overflow = 'hidden';

                const typed = buildTyped();
                const titleM = mobile.querySelector('.exp-title');
                const subM = mobile.querySelector('.exp-sub');
                mobile.insertBefore(typed, subM);

                requestAnimationFrame(() => requestAnimationFrame(() => {
                    titleM.classList.add('intro-in');
                    timers.push(setTimeout(() => {
                        typed.classList.add('intro-in');
                        typeInto(typed, () => {
                            timers.push(setTimeout(() => {
                                typed.classList.add('hold');
                                timers.push(setTimeout(() => {
                                    typed.classList.add('out');
                                    timers.push(setTimeout(() => {
                                        titleM.classList.remove('intro-in');
                                        seal();
                                        typed.remove();
                                    }, 620));
                                }, 950));
                            }, 120));
                        });
                    }, 800));
                }));
            }

            function cancel() {
                if (!active) return;
                clearTimers();
                active = false; played = true;
                window.__expIntro.active = false;
                window.__expIntro.done = true; // l'intro est sautée : morph acquis
                const t = section.querySelector('.exp-typed');
                if (t) t.remove();
                const m = mobile ? mobile.querySelector('.exp-typed') : null;
                if (m) m.remove();
                if (title) title.classList.remove('intro-in');
                section.classList.add('exp-intro-done');
                section.classList.remove('exp-intro');
                if (mobile) mobile.classList.add('exp-intro-done');
                if (mobile) mobile.classList.remove('exp-intro');
                shell.classList.remove('exp-lock');
                shell.style.overflow = '';
            }

            // Déclencheurs : l'épingle desktop s'engage (arrivée posée) ;
            // la grille mobile entre dans le viewport.
            function checkDesktop() {
                if (played) return;
                const rect = section.getBoundingClientRect();
                const vh = window.innerHeight;
                if (rect.top <= 2 && rect.top > -vh * 0.30) startDesktop();
                else if (rect.top <= -vh * 0.30) cancel();
            }
            let tick = false;
            function onScroll() {
                if (tick || played) return;
                tick = true;
                requestAnimationFrame(() => { tick = false; checkDesktop(); });
            }
            shell.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', onScroll);
            checkDesktop();

            if (mobile && 'IntersectionObserver' in window) {
                const io = new IntersectionObserver((entries) => {
                    entries.forEach((en) => {
                        if (en.isIntersecting && !played) { io.disconnect(); startMobile(); }
                    });
                }, { threshold: 0.45 });
                io.observe(mobile);
            } else if (mobile) {
                played = true;
            }
        })();
    </script>
</body>"""
assert anchor in s
s = s.replace(anchor, intro_js, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("intro js OK")

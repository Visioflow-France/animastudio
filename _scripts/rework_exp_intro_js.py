# Remplace le script d'intro « Quatre expertises » par la version chorégraphiée :
# masque posé dès le chargement (rien ne se voit pendant la descente), titre posé,
# phrase tapée à la machine, sortie en cascade (phrase puis titre s'effacent),
# rampe de révélation de la section, titre retiré définitivement.
import io

p = "index.html"
s = io.open(p, encoding="utf-8").read()

start = s.index("        // ── « Quatre expertises » : entrée en scène ──")
end = s.index("    </script>\n</body>")
new_js = """        // ── « Quatre expertises » : entrée en scène ──────────────────────────
        // Dès le chargement, la section est masquée : en descendant depuis le hero,
        // on ne voit rien. À l'engagement de l'épingle : le titre arrive posé, la
        // phrase s'écrit lettre à lettre, puis les deux s'effacent en cascade —
        // et une rampe ouvre la section (rangée, description, image, mot géant
        // montent en fondu). Le titre disparaît définitivement : la composition
        // se recentre sans surtitre. Une seule fois par chargement.
        (function () {
            'use strict';
            const shell = document.getElementById('page-shell');
            const section = document.getElementById('expertises');
            const pin = section ? section.querySelector('.exp-pin') : null;
            const title = pin ? pin.querySelector('.exp-title') : null;
            const mobile = section ? section.querySelector('.exp-mobile') : null;
            const titleM = mobile ? mobile.querySelector('.exp-title') : null;
            const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!shell || !section) return;

            // Masque posé immédiatement : rien ne se voit pendant la descente.
            if (section.classList) section.classList.add('exp-intro');
            if (mobile) mobile.classList.add('exp-intro');
            window.__expIntro = { active: false, done: false, rv: 1 };
            if (reduce) { seal(); return; }

            const NORM = 'Une seule exigence, ';
            const ITAL = 'la perfection';
            const TYPE_MS = 36;

            let played = false, active = false, timers = [], rampRaf = 0;

            function clearTimers() { timers.forEach(clearTimeout); timers = []; }

            function seal() {
                section.classList.add('exp-intro-done');
                section.classList.remove('exp-intro');
                if (mobile) { mobile.classList.add('exp-intro-done'); mobile.classList.remove('exp-intro'); }
                window.__expIntro.active = false;
                window.__expIntro.done = true;
                window.__expIntro.rv = 0;               // la rampe de révélation part de 0
                shell.classList.remove('exp-lock');
                shell.style.overflow = '';
                if (window.__expMeasure) window.__expMeasure(); // Tailles revues sans surtitre
                active = false;
            }

            function startRevealRamp() {
                const t0 = performance.now();
                const DUR = 950;
                const ramp = () => {
                    const k = Math.min(1, (performance.now() - t0) / DUR);
                    window.__expIntro.rv = k;
                    if (k < 1) rampRaf = requestAnimationFrame(ramp);
                };
                rampRaf = requestAnimationFrame(ramp);
            }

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

            // ── Sortie en cascade : la phrase part, le titre la suit, puis la rampe
            //    ouvre la section. Le défilement est rendu à l'ouverture. ──
            function exitAndOpen(typed) {
                timers.push(setTimeout(() => typed.classList.add('out'), 120));
                timers.push(setTimeout(() => title.classList.add('intro-out'), 300));
                timers.push(setTimeout(() => {
                    seal();                 // masque levé : le scrub passe à la composition sans surtitre
                    startRevealRamp();      // rangée, description, image, mot géant montent en fondu
                    timers.push(setTimeout(() => { typed.remove(); }, 650));
                }, 640));
            }

            // ── Desktop : la section épinglée ──
            function startDesktop() {
                active = true; played = true;
                window.__expIntro.active = true;
                window.__expIntro.rv = 0;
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
                                exitAndOpen(typed);
                            }, 950));
                        });
                    }, 850));
                }));
            }

            // ── Mobile : la grille en flux, même séquence ──
            function startMobile() {
                active = true; played = true;
                window.__expIntro.active = true;
                window.__expIntro.rv = 0;
                shell.classList.add('exp-lock');
                shell.style.overflow = 'hidden';

                const typed = buildTyped();
                mobile.insertBefore(typed, mobile.querySelector('.exp-sub'));

                requestAnimationFrame(() => requestAnimationFrame(() => {
                    titleM.classList.add('intro-in');
                    timers.push(setTimeout(() => {
                        typed.classList.add('intro-in');
                        typeInto(typed, () => {
                            timers.push(setTimeout(() => {
                                typed.classList.add('hold');
                                // sortie : phrase puis titre, puis la grille se révèle
                                timers.push(setTimeout(() => typed.classList.add('out'), 120));
                                timers.push(setTimeout(() => titleM.classList.add('intro-out'), 300));
                                timers.push(setTimeout(() => {
                                    seal();
                                    startRevealRamp();
                                    timers.push(setTimeout(() => { typed.remove(); }, 650));
                                }, 640));
                            }, 950));
                        });
                    }, 850));
                }));
            }

            function cancel() {
                if (!active) return;
                clearTimers();
                if (rampRaf) cancelAnimationFrame(rampRaf);
                active = false; played = true;
                window.__expIntro.active = false;
                window.__expIntro.done = true;
                window.__expIntro.rv = 1;
                const t = section.querySelector('.exp-typed');
                if (t) t.remove();
                const m = mobile ? mobile.querySelector('.exp-typed') : null;
                if (m) m.remove();
                if (title) title.classList.remove('intro-in', 'intro-out');
                if (titleM) titleM.classList.remove('intro-in', 'intro-out');
                section.classList.add('exp-intro-done');
                section.classList.remove('exp-intro');
                if (mobile) mobile.classList.add('exp-intro-done');
                if (mobile) mobile.classList.remove('exp-intro');
                shell.classList.remove('exp-lock');
                shell.style.overflow = '';
            }

            // Déclencheurs : l'épingle desktop s'engage (arrivée posée) ;
            // le titre de la grille mobile entre dans le viewport.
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

            if (titleM && 'IntersectionObserver' in window) {
                const io = new IntersectionObserver((entries) => {
                    entries.forEach((en) => {
                        if (en.isIntersecting && !played) { io.disconnect(); startMobile(); }
                    });
                }, { threshold: 0.4 });
                io.observe(titleM);
            } else if (mobile) {
                played = true;
            }
        })();
    </script>
</body>"""
s = s[:start] + new_js + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("intro js remplacé")

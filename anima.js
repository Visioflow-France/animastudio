/* ═══════════════════════════════════════════════════════════════════════════
   ANIMA STUDIO — comportements partagés par les trois pages
   1 · Barre de navigation (formation au défilement, pastille, menu des services)
   2 · Animations de texte (data-anim), voir anima.css § 5
   Le site défile dans #page-shell, jamais dans window.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    const shell = document.getElementById('page-shell');
    const racine = document.documentElement;
    if (!shell) return;

    /* ── 1 · BARRE DE NAVIGATION ─────────────────────────────────────────── */
    (function () {
        const nav = document.getElementById('site-nav');
        if (!nav) return;
        const barre = nav.querySelector('.nav-bar');
        const pastille = nav.querySelector('.nav-pill');
        const liens = [...nav.querySelectorAll('.nav-link')];
        const bouton = document.getElementById('nav-services');
        const menu = document.getElementById('nav-menu');

        // La barre de défilement de #page-shell mange quelques pixels à droite :
        // la barre s'aligne sur la largeur réellement visible.
        const mesurer = () => nav.style.setProperty('--ascenseur', (shell.offsetWidth - shell.clientWidth) + 'px');
        mesurer();
        window.addEventListener('resize', mesurer);
        if (window.ResizeObserver) new ResizeObserver(mesurer).observe(shell);

        /* Formation : dès 10px. On ne la défait qu'une fois revenu tout en haut. */
        const DUREE = 560;
        let formee = false, enVol = 0, survol = null;

        function lire() {
            const y = shell.scrollTop;
            const veut = formee ? y > 3 : y > 10;
            if (veut === formee) return;
            formee = veut;
            nav.classList.toggle('est-formee', formee);
            ouvrir(false);
            // Pendant le voyage, la pastille se retire ; elle revient sous le lien
            // survolé une fois les éléments posés.
            pastille.classList.remove('est-la');
            clearTimeout(enVol);
            enVol = setTimeout(() => { enVol = 0; if (survol) poser(survol); }, DUREE);
        }
        let image = 0;
        shell.addEventListener('scroll', () => {
            if (!image) image = requestAnimationFrame(() => { image = 0; lire(); });
        }, { passive: true });

        /* La pastille partagée : elle prend la place et la largeur du lien visé */
        function poser(lien) {
            survol = lien;
            if (enVol) return;
            const decalage = new DOMMatrixReadOnly(getComputedStyle(lien).transform).m41;
            const cachee = !pastille.classList.contains('est-la');
            if (cachee) pastille.classList.add('sans-elan');
            pastille.style.left = (lien.offsetLeft + decalage) + 'px';
            pastille.style.width = lien.offsetWidth + 'px';
            if (cachee) { void pastille.offsetWidth; pastille.classList.remove('sans-elan'); }
            pastille.classList.add('est-la');
        }
        function retirer() {
            survol = null;
            pastille.classList.remove('est-la');
        }
        liens.forEach((lien) => {
            lien.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') poser(lien); });
            lien.addEventListener('focus', () => { if (lien.matches(':focus-visible')) poser(lien); });
        });
        barre.addEventListener('pointerleave', () => { if (!ouvert) retirer(); });
        barre.addEventListener('focusout', (e) => { if (!barre.contains(e.relatedTarget)) { retirer(); ouvrir(false); } });

        /* Le menu des services : survol, clic, clavier */
        let ouvert = false, epingle = false, minuteur = 0;

        function ouvrir(x) {
            clearTimeout(minuteur);
            if (!menu || x === ouvert) return;
            ouvert = x;
            if (!x) epingle = false;
            menu.classList.toggle('est-ouvert', x);
            bouton.setAttribute('aria-expanded', String(x));
            if (x) poser(bouton);
        }
        const plusTard = (x, ms) => { clearTimeout(minuteur); minuteur = setTimeout(() => { ouvrir(x); if (!x && !barre.matches(':hover')) retirer(); }, ms); };

        if (menu && bouton) {
            const zone = [bouton, menu];
            zone.forEach((el) => {
                el.addEventListener('pointerenter', (e) => {
                    if (e.pointerType !== 'mouse') return;
                    if (ouvert) clearTimeout(minuteur); else if (el === bouton) plusTard(true, 60);
                });
                el.addEventListener('pointerleave', (e) => {
                    if (e.pointerType === 'mouse' && !epingle) plusTard(false, 170);
                });
            });
            // Un clic épingle le menu ouvert par le survol ; un second clic le referme.
            bouton.addEventListener('click', () => {
                clearTimeout(minuteur);
                if (ouvert && epingle) { ouvrir(false); return; }
                ouvrir(true); epingle = true;
            });
            menu.addEventListener('pointerenter', () => poser(bouton));
            document.addEventListener('pointerdown', (e) => {
                if (ouvert && !menu.contains(e.target) && !bouton.contains(e.target)) { ouvrir(false); retirer(); }
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && ouvert) { e.stopImmediatePropagation(); ouvrir(false); retirer(); bouton.focus(); }
            }, true);
            nav.addEventListener('keydown', (e) => {
                if (!ouvert || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
                const entrees = [...menu.querySelectorAll('a')];
                const i = entrees.indexOf(document.activeElement);
                e.preventDefault();
                entrees[(i + (e.key === 'ArrowDown' ? 1 : -1) + entrees.length) % entrees.length].focus();
            });
            menu.addEventListener('click', (e) => { if (e.target.closest('a')) { ouvrir(false); retirer(); } });
        }

        lire();
    })();

    /* ── 3 · FOOTER — révélation couplée au défilement ──────────────────────
       Le pied de page monte de 20 % de sa hauteur en fondu, au rythme du
       scroll : la progression suit la fenêtre [bord haut du footer à 90 % de
       l'écran → bas de page] avec un rattrapage exponentiel doux qui éteint
       toute raideur de molette (sortie de courbe power2.out, sans dépassement).
       Une fois posé en bas, il ne rejoue jamais en remontant. Sans mouvement
       permis ou sans JavaScript, il est posé d'emblée (anima.css § 4). */
    (function () {
        const footer = document.querySelector('.site-footer');
        if (!footer) return;

        // L'année du copyright suit l'horloge du visiteur.
        const annee = footer.querySelector('.footer-annee');
        if (annee) annee.textContent = new Date().getFullYear();

        if (!racine.classList.contains('anim')) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            footer.classList.add('est-pose');
            return;
        }

        const ECRAN = .9;   // départ : bord haut du footer à 90 % de l'écran
        const MONTEE = 20;  // % de sa hauteur parcourus pendant la révélation
        const DOUX = 150;   // constante de temps du rattrapage (ms)

        let cible = 0, pose = -1, image = 0, avant = 0, dernier = 0;

        function lire(t) {
            image = 0;
            const h = shell.clientHeight, r = footer.getBoundingClientRect();
            // Le translate en cours décale le rect : on le retire pour mesurer la vraie position.
            const haut = footer.offsetHeight;
            const decal = haut * (MONTEE / 100) * (1 - dernier);
            const portee = haut - h * (1 - ECRAN);
            if (portee >= 20) {
                // Pied assez haut : la progression suit le défilement (fenêtre GSAP
                // « top 90 % → bottom top »), sortie de courbe power2.out.
                cible = Math.min(1, Math.max(0, (h * ECRAN - r.top + decal) / portee));
                if (cible > .995) cible = 1;   // l'arrondi du scroll laisse toujours quelques centièmes
            } else {
                // Pied plus fin que la fenêtre : bascule douce — il se révèle quand
                // son bord haut s'approche du bas de page, ou d'office si on y arrive
                // d'un jet (ancre, touche Fin).
                const seuil = h - haut - 90;
                cible = (r.top + decal <= seuil || r.bottom >= h - 2) ? 1 : 0;
            }
            if (pose < 0) pose = cible;                        // arrivée directe par une ancre
            const dt = avant ? Math.min(100, t - avant) : 16; avant = t;
            pose += (cible - pose) * (1 - Math.exp(-dt / DOUX));
            const stable = Math.abs(cible - pose) < .002;
            if (stable) pose = cible;
            dernier = 1 - (1 - pose) * (1 - pose);             // sortie de courbe : power2.out
            footer.style.opacity = dernier.toFixed(4);
            footer.style.transform = 'translate3d(0, ' + ((1 - dernier) * MONTEE).toFixed(3) + '%, 0)';
            if (pose >= .999) {                                // posé pour de bon : on se retire
                footer.classList.add('est-pose');
                footer.style.opacity = '';
                footer.style.transform = '';
                return;
            }
            if (!stable) image = requestAnimationFrame(lire);
        }
        const demander = () => { if (!image) image = requestAnimationFrame(lire); };
        shell.addEventListener('scroll', demander, { passive: true });
        window.addEventListener('resize', demander, { passive: true });
        demander();
    })();

    /* ── 4 · FAQ — révélation en cascade (grammaire stade-ve.com) ───────────
       Au chargement, chaque bloc de la FAQ hors écran reçoit .faq-rv et un
       délai --rd (0,08 s par item). Au défilement, dès que son bord haut
       franchit 92 % de l'écran, .in le fait monter de 28 px en fondu (1 s,
       cubic-bezier(.2,.9,.22,1) — cf. le CSS inline de l'accueil). Une fois
       tout révélé, les écouteurs se retirent. Sans mouvement permis, rien
       n'est masqué : la FAQ est visible d'emblée. */
    (function () {
        const zone = document.querySelector('.faq-apple');
        if (!zone || !racine.classList.contains('anim')) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const L = [];
        let minuteur = 0;

        [...zone.querySelectorAll('.faq-apple-h, .faq-apple-qa details')].forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.top < innerHeight && r.bottom > 0) return;      // déjà à l'écran : pas d'animation
            el.classList.add('faq-rv');
            el.style.setProperty('--rd', Math.min(L.length, 6) * 0.08 + 's');
            L.push(el);
        });

        function chk() {
            minuteur = 0;
            for (let i = L.length - 1; i >= 0; i--) {
                if (L[i].getBoundingClientRect().top < innerHeight * .92) {
                    L[i].classList.add('in');
                    L.splice(i, 1);
                }
            }
            if (!L.length) {
                shell.removeEventListener('scroll', demander);
                window.removeEventListener('resize', demander);
            }
        }
        const demander = () => { if (!minuteur) minuteur = setTimeout(chk, 40); };
        shell.addEventListener('scroll', demander, { passive: true });
        window.addEventListener('resize', demander);
        demander();
    })();

    /* ── 2 · ANIMATIONS DE TEXTE ─────────────────────────────────────────── */
    const anime = racine.classList.contains('anim');

    // Enveloppe chaque mot des nœuds de texte, sans toucher aux balises internes.
    function motParMot(el, envelopper) {
        const marcheur = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const textes = [];
        while (marcheur.nextNode()) textes.push(marcheur.currentNode);
        let i = 0;
        textes.forEach((noeud) => {
            const morceaux = noeud.textContent.split(/([ \n\t\r]+)/);
            const frag = document.createDocumentFragment();
            morceaux.forEach((m) => {
                if (!m) return;
                if (/^[ \n\t\r]+$/.test(m)) frag.append(' ');
                else frag.append(envelopper(m, i++));
            });
            noeud.replaceWith(frag);
        });
        return i;
    }

    function enTitre(el) {
        return motParMot(el, (mot, i) => {
            const cache = document.createElement('span'), monte = document.createElement('span');
            cache.className = 'mot-cache'; monte.className = 'mot-monte';
            monte.style.setProperty('--i', i); monte.textContent = mot;
            cache.append(monte);
            return cache;
        });
    }

    // Découpe un paragraphe en lignes telles qu'elles sont affichées à cet instant.
    // Un paragraphe qui contient un lien ou un bouton apparaît d'un bloc.
    function enLignes(el) {
        if ([...el.children].some((c) => c.tagName !== 'BR')) { el.classList.add('en-bloc'); return 1; }
        const mots = [];
        motParMot(el, (mot) => {
            const s = document.createElement('span');
            s.textContent = mot; mots.push(s);
            return s;
        });
        const lignes = [];
        let haut = null;
        mots.forEach((s) => {
            const y = s.offsetTop;
            if (haut === null || Math.abs(y - haut) > 4) { lignes.push([]); haut = y; }
            lignes[lignes.length - 1].push(s.textContent);
        });
        el.replaceChildren(...lignes.map((l, i) => {
            const s = document.createElement('span');
            s.className = 'ligne'; s.style.setProperty('--i', i);
            s.textContent = l.join(' ') + ' ';
            return s;
        }));
        return lignes.length;
    }

    // Joue l'effet une seule fois, puis rend l'élément à son HTML d'origine :
    // les transitions de survol et les retours à la ligne redeviennent natifs.
    function jouer(el) {
        const role = el.dataset.anim;
        const origine = el.innerHTML;
        let duree = 1000;
        if (role === 'titre') duree += enTitre(el) * 60;
        else if (role === 'lignes') duree += enLignes(el) * 80;
        void el.offsetWidth;
        el.classList.add('est-pret', 'est-vu');
        duree += (parseFloat(el.style.getPropertyValue('--i')) || 0) * 90 + 200;
        setTimeout(() => {
            if (role === 'titre' || role === 'lignes') el.innerHTML = origine;
            el.classList.remove('est-pret', 'est-vu', 'en-bloc');
            el.removeAttribute('data-anim');
        }, duree);
    }

    // Accroche : la lecture suit le défilement et ne revient jamais en arrière.
    function suivre(el, conteneur) {
        const mots = [];
        const origine = el.innerHTML;
        motParMot(el, (mot) => {
            const s = document.createElement('span');
            s.className = 'mot-encre'; s.textContent = mot; s.style.setProperty('--e', 0);
            mots.push(s);
            return s;
        });
        const ETALE = 4;
        let max = 0, image = 0;
        function lire() {
            image = 0;
            if (!el.isConnected) { conteneur.removeEventListener('scroll', demander); return; }
            const h = conteneur.clientHeight, r = el.getBoundingClientRect();
            const p = Math.min(1, Math.max(0, (h * .9 - r.top) / (h * .42)));
            if (p <= max) return;
            max = p;
            mots.forEach((m, i) => {
                m.style.setProperty('--e', Math.min(1, Math.max(0, (p * (mots.length + ETALE) - i) / ETALE)).toFixed(3));
            });
            if (max >= 1) {
                conteneur.removeEventListener('scroll', demander);
                el.innerHTML = origine; el.removeAttribute('data-anim');
            }
        }
        const demander = () => { if (!image) image = requestAnimationFrame(lire); };
        conteneur.addEventListener('scroll', demander, { passive: true });
        demander();
    }

    /* Observe les [data-anim] d'une zone, dans le conteneur qui la fait défiler. */
    function animer(zone, conteneur) {
        if (!anime) return;
        // La marge haute immense compte comme « vus » les éléments déjà dépassés
        // (arrivée par une ancre) : rien ne reste jamais caché.
        const io = new IntersectionObserver((entrees) => {
            entrees.forEach((e) => {
                if (!e.isIntersecting) return;
                io.unobserve(e.target);
                jouer(e.target);
            });
        }, { root: conteneur, rootMargin: '100000px 0px -7% 0px', threshold: 0 });
        zone.querySelectorAll('[data-anim]').forEach((el) => {
            if (el.dataset.anim === 'accroche') suivre(el, conteneur);
            else io.observe(el);
        });
    }
    window.Anima = { animer };

    function demarrer() { animer(shell, shell); }
    function quandPret() {
        // Les lignes se mesurent avec la vraie police ; on ne l'attend pas plus d'une seconde.
        const polices = document.fonts ? document.fonts.ready : Promise.resolve();
        Promise.race([polices, new Promise((r) => setTimeout(r, 1000))]).then(demarrer);
    }
    // Portfolio : le voile d'intro couvre la page, on attend qu'il se lève.
    if (racine.classList.contains('intro-live')) {
        const obs = new MutationObserver(() => {
            if (!racine.classList.contains('intro-live')) { obs.disconnect(); quandPret(); }
        });
        obs.observe(racine, { attributes: true, attributeFilter: ['class'] });
    } else quandPret();
})();

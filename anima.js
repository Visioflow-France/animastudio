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

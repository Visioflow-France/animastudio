/* ═══════════════════════════════════════════════════════════════════════════
   ANIMA STUDIO — panneaux partagés par les trois pages
   1 · Connexion au calendrier     2 · Menu     3 · Réservation d'une visio
   Styles : panneaux.css. Icônes : assets/icones.svg (UIcons by Flaticon).
   Chargé juste avant le script de chaque page, qui fournit syncPanelOpen() et
   aimPanelAt() (recul de la page, origine de l'ouverture).
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── 1 · CONNEXION AU CALENDRIER ────────────────────────────────────────────
   Le calendrier passe par Cal.com, relié à l'agenda de la personne (Google,
   Outlook ou Apple). Une fois son compte créé, son lien public ressemble à
   cal.com/prenom-nom/30min : reporter les deux morceaux ci-dessous, c'est tout.
   Aucune clé secrète n'est nécessaire.
   Tant que « utilisateur » est vide, le visiteur choisit un créneau SOUHAITÉ dans
   les plages « horaires » et l'envoie par e-mail : rien n'est annoncé comme réservé. */
const CALENDRIER = {
    utilisateur: '',            // ex. 'prenom-nom'
    evenement: '30min',         // ex. '30min'
    duree: 30,                  // minutes
    fuseau: 'Europe/Zurich',
    horaires: { jours: [1, 2, 3, 4, 5], plages: [['09:00', '12:00'], ['14:00', '17:30']] },
    delai: 24,                  // heures de préavis minimum
    email: 'contact@anima.studio.ch'
};

const icone = (id, cl) => '<svg class="ic' + (cl ? ' ' + cl : '') + '" aria-hidden="true"><use href="/assets/icones.svg#' + id + '"/></svg>';

/* ── Mécanique commune : ouverture, focus gardé dans la carte puis rendu ── */
const Panneau = (function () {
    const visibles = (c) => [...c.querySelectorAll('a[href], button, input, textarea, [tabindex="0"]')]
        .filter((el) => !el.disabled && el.tabIndex >= 0 && el.offsetParent !== null);
    return function (couche) {
        let origine = null;
        const carte = couche.querySelector('.panel-card');
        carte.tabIndex = -1;
        couche.addEventListener('keydown', (e) => {
            if (e.key !== 'Tab') return;
            const l = visibles(carte);
            if (!l.length) return;
            const a = document.activeElement;
            if (e.shiftKey && (a === l[0] || a === carte)) { e.preventDefault(); l[l.length - 1].focus(); }
            else if (!e.shiftKey && a === l[l.length - 1]) { e.preventDefault(); l[0].focus(); }
        });
        return {
            ouvert: () => couche.classList.contains('open'),
            ouvrir(e) {
                if (!this.ouvert()) origine = document.activeElement;
                aimPanelAt(couche, e && typeof e === 'object' ? e : null);
                couche.classList.add('open');
                couche.setAttribute('aria-hidden', 'false');
                syncPanelOpen();
                carte.focus({ preventScroll: true });
            },
            fermer(rendre) {
                if (!this.ouvert()) return;
                couche.classList.remove('open');
                couche.setAttribute('aria-hidden', 'true');
                syncPanelOpen();
                if (rendre !== false && origine && origine.isConnected) origine.focus({ preventScroll: true });
            }
        };
    };
})();

/* ── 2 · MENU ───────────────────────────────────────────────────────────── */
const PAGE = /^\/services/.test(location.pathname) ? 'services' : /portfolio/.test(location.pathname) ? 'portfolio' : 'accueil';
const PAGES = [
    { id: 'accueil', nom: 'Accueil', url: '/' },
    { id: 'services', nom: 'Services', url: '/services/' },
    { id: 'portfolio', nom: 'Portfolio', url: '/portfolio.html' }
];
const lienPage = (p, i, cl) =>
    '<a class="' + cl + ' page-lien" href="' + p.url + '"' + (p.id === PAGE ? ' aria-current="page"' : '') + ' style="--pd:' + (.18 + i * .05).toFixed(2) + 's">' +
    '<span class="page-ic">' + icone(p.id) + '</span><span class="page-nom">' + p.nom + '</span>' + icone('fleche', 'page-fl') + '</a>';

(function () {
    const services = [
        ['creation', 'Création de contenu'], ['reseaux', 'Réseaux sociaux'],
        ['evenementiel', 'Contenu événementiel'], ['photoshoots', 'Photoshoots & DA']
    ];
    document.querySelector('#menu-overlay .panel-card').innerHTML =
        '<div class="panneau-tete p-anim" style="--pd:.12s">' +
            '<img src="/logo_noir_web.png" width="436" height="380" alt="ANIMA Studio" draggable="false">' +
            '<button type="button" class="panneau-x" onclick="toggleMenu(false)" aria-label="Fermer le menu">' + icone('croix') + '</button>' +
        '</div>' +
        '<div class="panneau-corps">' +
            '<nav aria-label="Pages">' + PAGES.map((p, i) => lienPage(p, i, 'p-anim')).join('') + '</nav>' +
            '<p class="menu-titre p-anim" style="--pd:.34s">Nos services</p>' +
            '<div class="menu-services">' + services.map(([id, nom], i) =>
                '<a class="p-anim" style="--pd:' + (.38 + i * .04).toFixed(2) + 's" href="/services/?service=' + id + '" data-service="' + id + '">' +
                '<img src="/assets/services/fenetre-' + id + '.jpg" alt="" loading="lazy" draggable="false">' +
                '<span>' + nom.replace('&', '&amp;') + '</span>' + icone('fleche-hd') + '</a>').join('') + '</div>' +
        '</div>' +
        '<div class="menu-pied p-anim" style="--pd:.54s">' +
            '<button type="button" class="pilule" data-reserver>' + icone('camera') + 'Planifier un échange</button>' +
            '<a class="rond" href="https://instagram.com/anima.studio.ch" target="_blank" rel="noopener noreferrer" aria-label="Instagram">' + icone('instagram') + '</a>' +
            '<a class="rond" href="mailto:' + CALENDRIER.email + '" aria-label="Écrire à ' + CALENDRIER.email + '">' + icone('email') + '</a>' +
        '</div>';
    const dock = document.getElementById('dock-menu');
    if (dock) dock.innerHTML = PAGES.map((p, i) => lienPage(p, i, 'dock-lien')).join('');
})();

const menuOverlay = document.getElementById('menu-overlay');
const panneauMenu = Panneau(menuOverlay);
function menuIsOpen() { return panneauMenu.ouvert(); }
function toggleMenu(x) {
    const ouvrir = typeof x === 'boolean' ? x : !menuIsOpen();
    if (ouvrir) panneauMenu.ouvrir(x); else panneauMenu.fermer();
}
menuOverlay.querySelector('[data-reserver]').addEventListener('click', (e) => { panneauMenu.fermer(); openDrawer(e); });

/* ── 3 · RÉSERVATION ────────────────────────────────────────────────────────
   Trois temps dans la même carte : le projet et le créneau, les coordonnées,
   la confirmation. */
const Reservation = (function () {
    const relie = !!CALENDRIER.utilisateur;
    const API = 'https://api.cal.com/v2/';
    const SERVICES = {
        creation: 'Création de contenu', reseaux: 'Gestion des réseaux sociaux',
        evenementiel: 'Contenu événementiel', photoshoots: 'Photoshoots & direction artistique', global: 'Pack global sur mesure'
    };
    const fuseau = Intl.DateTimeFormat().resolvedOptions().timeZone || CALENDRIER.fuseau;
    const couche = document.getElementById('booking-drawer');
    const carte = couche.querySelector('.panel-card');

    carte.innerHTML =
        '<div class="panneau-tete p-anim" style="--pd:.12s">' +
            '<button type="button" class="panneau-x resa-retour" aria-label="Revenir au choix du créneau" hidden>' + icone('retour') + '</button>' +
            '<img src="/logo_noir_web.png" width="436" height="380" alt="ANIMA Studio" draggable="false">' +
            '<button type="button" class="panneau-x" onclick="toggleDrawer(false)" aria-label="Fermer">' + icone('croix') + '</button>' +
        '</div>' +
        '<form class="resa" novalidate>' +
        '<div class="panneau-corps">' +
            '<section class="resa-etape" data-etape="1">' +
                '<div class="resa-intro p-anim" style="--pd:.18s">' +
                    '<h2 id="resa-titre">Réservez <strong>votre visio</strong></h2>' +
                    '<p class="resa-expl">Un appel vidéo pour parler de votre projet. Le lien vous est envoyé par e-mail.</p>' +
                    '<ul><li>' + icone('horloge') + CALENDRIER.duree + ' minutes</li><li>' + icone('camera') + 'En visio</li><li>' + icone('valide') + 'Sans engagement</li></ul>' +
                '</div>' +
                '<div class="resa-projet p-anim" style="--pd:.24s">' +
                    '<label for="f-msg">Décrivez brièvement votre projet</label>' +
                    '<textarea id="f-msg" name="projet" rows="2" maxlength="1200" placeholder="Votre marque, votre besoin, vos délais, en quelques lignes"></textarea>' +
                    '<p class="resa-service" hidden><span></span><button type="button" aria-label="Retirer ce service">' + icone('croix') + '</button></p>' +
                '</div>' +
                '<div class="resa-agenda p-anim" style="--pd:.3s">' +
                    '<div class="resa-mois">' +
                        '<div class="resa-nav"><h3 aria-live="polite"></h3>' +
                            '<button type="button" data-mois="-1" aria-label="Mois précédent">' + icone('precedent') + '</button>' +
                            '<button type="button" data-mois="1" aria-label="Mois suivant">' + icone('suivant') + '</button></div>' +
                        '<div class="resa-sem" aria-hidden="true">' + ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((j) => '<span>' + j + '</span>').join('') + '</div>' +
                        '<div class="resa-jours" role="group" aria-label="Choisir un jour"></div>' +
                    '</div>' +
                    '<div class="resa-heures"><h3 aria-live="polite"></h3><div class="resa-creneaux" role="group" aria-label="Choisir une heure"></div>' +
                        '<p class="resa-fuseau">' + icone('globe') + (fuseau.includes('/') ? 'Heure de ' + fuseau.split('/').pop().replace(/_/g, ' ') : 'Heure ' + fuseau) + '</p></div>' +
                '</div>' +
            '</section>' +
            '<section class="resa-etape" data-etape="2" hidden>' +
                '<div class="resa-intro"><h2 tabindex="-1">Où vous envoyer <strong>' + (relie ? 'le lien ?' : 'la réponse ?') + '</strong></h2></div>' +
                '<div class="resa-recap">' + icone('calendrier') + '<p></p></div>' +
                '<div class="resa-champ"><label for="f-name">Nom ou enseigne</label><input id="f-name" name="nom" type="text" autocomplete="name" required aria-describedby="e-name"><p class="resa-err" id="e-name"></p></div>' +
                '<div class="resa-champ"><label for="f-email">E-mail</label><input id="f-email" name="email" type="email" inputmode="email" autocomplete="email" required aria-describedby="e-email"><p class="resa-err" id="e-email"></p></div>' +
                '<p class="resa-note">' + (relie
                    ? 'Le lien de la visio et l\'invitation d\'agenda arrivent à cette adresse.'
                    : 'Votre demande s\'ouvre dans votre messagerie, prête à envoyer. Nous confirmons le créneau et le lien de la visio par e-mail.') + '</p>' +
                '<p class="resa-alerte" role="alert" hidden></p>' +
            '</section>' +
            '<section class="resa-etape resa-fin" data-etape="3" hidden></section>' +
        '</div>' +
        '<div class="resa-pied p-anim" style="--pd:.36s">' +
            '<p class="resa-choix" aria-live="polite"></p>' +
            '<button type="submit" class="pilule"></button>' +
        '</div>' +
        '</form>';

    const $ = (s) => carte.querySelector(s);
    const form = $('form'), jours = $('.resa-jours'), creneauxEl = $('.resa-creneaux'), bouton = $('.pilule'), choix = $('.resa-choix'), retour = $('.resa-retour');
    const panneau = Panneau(couche);
    couche.setAttribute('aria-labelledby', 'resa-titre');
    couche.removeAttribute('aria-label');

    // ── Dates ──
    const deux = (n) => String(n).padStart(2, '0');
    const cle = (a, m, j) => a + '-' + deux(m + 1) + '-' + deux(j);
    const cleDe = (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    const jourLong = (k) => { const [a, m, j] = k.split('-').map(Number); return new Intl.DateTimeFormat('fr-CH', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(a, m - 1, j)); };
    const heure = (iso) => new Intl.DateTimeFormat('fr-CH', { timeZone: fuseau, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
    const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);

    // « 9 h à Zurich » → instant exact, heure d'été comprise
    function instant(k, hhmm, tz) {
        const vise = Date.parse(k + 'T' + hhmm + ':00Z');
        const lu = (t) => { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).forEach((x) => { p[x.type] = x.value; }); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
        return vise - (lu(vise) - vise);
    }

    // ── Disponibilités d'un mois : { '2027-01-05': [iso, iso…] } ──
    const cache = {};
    function creneauxDuMois(a, m) {
        const id = a + '-' + m;
        if (!cache[id]) { cache[id] = (relie ? lireAgenda : proposer)(a, m); cache[id].catch(() => { delete cache[id]; }); }
        return cache[id];
    }
    async function lireAgenda(a, m) {
        const debut = [cleDe(new Date(), fuseau), cle(a, m, 1)].sort()[1];
        const q = new URLSearchParams({ username: CALENDRIER.utilisateur, eventTypeSlug: CALENDRIER.evenement, start: debut, end: cle(a, m, new Date(a, m + 1, 0).getDate()), timeZone: fuseau });
        const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
        try {
            const r = await fetch(API + 'slots?' + q, { headers: { 'cal-api-version': '2024-09-04' }, signal: stop.signal });
            if (!r.ok) throw new Error('agenda ' + r.status);
            const data = (await r.json()).data || {}, out = {};
            Object.keys(data).forEach((k) => { if (data[k].length) out[k] = data[k].map((s) => s.start); });
            return out;
        } finally { clearTimeout(t); }
    }
    async function proposer(a, m) {
        const out = {}, min = Date.now() + CALENDRIER.delai * 36e5, pas = CALENDRIER.duree * 6e4;
        for (let j = 1, n = new Date(a, m + 1, 0).getDate(); j <= n; j++) {
            if (!CALENDRIER.horaires.jours.includes(new Date(a, m, j).getDay())) continue;
            const k = cle(a, m, j);
            CALENDRIER.horaires.plages.forEach(([de, fin]) => {
                for (let t = instant(k, de, CALENDRIER.fuseau), f = instant(k, fin, CALENDRIER.fuseau); t + pas <= f; t += pas)
                    if (t > min) { const c = cleDe(new Date(t), fuseau); (out[c] = out[c] || []).push(new Date(t).toISOString()); }
            });
        }
        return out;
    }

    // ── État ──
    const auj = cleDe(new Date(), fuseau).split('-').map(Number);
    let vue = { a: auj[0], m: auj[1] - 1 }, dispo = {}, jour = null, slot = null, etape = 1, service = null, envoi = false, lecture = 0, charge = false;
    const ecart = () => (vue.a - auj[0]) * 12 + vue.m - (auj[1] - 1);

    async function montrerMois(pas, focus) {
        const d = new Date(vue.a, vue.m + pas, 1);
        vue = { a: d.getFullYear(), m: d.getMonth() };
        const n = ++lecture;
        dispo = {}; jour = null; slot = null; charge = true;
        jours.dataset.sens = pas < 0 ? 'avant' : 'apres';
        dessiner();
        try {
            const lu = await creneauxDuMois(vue.a, vue.m);
            if (n !== lecture) return;
            dispo = lu; charge = false;
            const libres = Object.keys(dispo).sort();
            // Fin de mois sans place : on avance tout seul au mois suivant.
            if (!libres.length && pas === 0 && ecart() < 2) { const s = new Date(vue.a, vue.m + 1, 1); vue = { a: s.getFullYear(), m: s.getMonth() }; return montrerMois(0); }
            jour = libres[0] || null;
            dessiner();
            if (focus) (jours.querySelector('[tabindex="0"]') || jours).focus();
        } catch (err) {
            if (n !== lecture) return;
            charge = false; dessiner(true);
        }
    }

    function dessiner(panne) {
        $('.resa-nav h3').textContent = maj(new Intl.DateTimeFormat('fr-CH', { month: 'long', year: 'numeric' }).format(new Date(vue.a, vue.m, 1)));
        $('[data-mois="-1"]').disabled = ecart() <= 0;
        $('[data-mois="1"]').disabled = ecart() >= 6;
        const vide = (new Date(vue.a, vue.m, 1).getDay() + 6) % 7, n = new Date(vue.a, vue.m + 1, 0).getDate();
        const ceJour = cle(auj[0], auj[1] - 1, auj[2]);
        // Sur téléphone, les semaines déjà passées sont repliées : les créneaux arrivent plus vite.
        const passees = ecart() === 0 ? Math.floor((vide + auj[2] - 1) / 7) * 7 : 0;
        const plie = (c) => (c < passees ? ' class="passe"' : '');
        let h = '';
        for (let i = 0; i < vide; i++) h += '<span' + plie(i) + '></span>';
        for (let j = 1; j <= n; j++) {
            const k = cle(vue.a, vue.m, j), libre = !!dispo[k];
            h += '<button type="button"' + plie(vide + j - 1) + ' data-jour="' + k + '"' + (libre ? '' : ' disabled') + ' tabindex="' + (k === jour ? 0 : -1) + '" aria-pressed="' + (k === jour) + '"' +
                (k === ceJour ? ' aria-current="date"' : '') + ' aria-label="' + jourLong(k) + (libre ? '' : ', indisponible') + '">' + j + '</button>';
        }
        jours.innerHTML = h;
        jours.classList.toggle('charge', charge);
        jours.classList.remove('entre'); void jours.offsetWidth; jours.classList.add('entre');
        dessinerHeures(panne);
    }
    function dessinerHeures(panne) {
        $('.resa-heures h3').textContent = jour ? maj(jourLong(jour)) : charge ? 'Lecture de l\'agenda' : 'Horaires';
        if (panne) {
            creneauxEl.innerHTML = '<div class="resa-vide"><p>L\'agenda ne répond pas pour le moment.</p><button type="button" class="lien" data-relire>Réessayer</button><a class="lien" href="mailto:' + CALENDRIER.email + '">Nous écrire</a></div>';
        } else if (charge) {
            creneauxEl.innerHTML = '<i></i>'.repeat(8);
        } else if (!jour) {
            creneauxEl.innerHTML = '<div class="resa-vide"><p>Aucun créneau ce mois-ci.</p><button type="button" class="lien" data-mois="1">Voir le mois suivant</button></div>';
        } else {
            creneauxEl.innerHTML = dispo[jour].map((iso, i) => '<button type="button" data-slot="' + iso + '" aria-pressed="' + (iso === slot) + '" style="--i:' + Math.min(i, 12) + '">' + heure(iso) + '</button>').join('');
        }
        creneauxEl.scrollTop = 0;
        pied();
    }
    const resume = () => maj(jourLong(cleDe(new Date(slot), fuseau))) + ' à\u00a0' + heure(slot);

    function pied() {
        $('.resa-pied').hidden = etape === 3;
        choix.innerHTML = slot && etape === 1 ? '<strong>' + resume() + '</strong><span>Visio de ' + CALENDRIER.duree + ' minutes</span>'
            : etape === 1 ? '<span>Choisissez un jour, puis une heure</span>' : '';
        bouton.innerHTML = etape === 1 ? 'Continuer' + icone('fleche') : envoi ? 'Un instant' : relie ? 'Confirmer la visio' : 'Demander ce créneau';
        bouton.disabled = envoi || !slot;
    }
    function aller(n) {
        etape = n;
        carte.querySelectorAll('.resa-etape').forEach((s) => { s.hidden = Number(s.dataset.etape) !== n; });
        carte.dataset.etape = n;
        retour.hidden = n !== 2;
        $('.panneau-corps').scrollTop = 0;
        if (n === 2) $('.resa-recap p').innerHTML = '<strong>' + resume() + '</strong><span>' + CALENDRIER.duree + ' minutes, en visio</span>';
        pied();
        const t = carte.querySelector('[data-etape="' + n + '"] h2');
        if (t && n > 1) t.focus({ preventScroll: true });
    }

    // ── Gestes ──
    carte.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.mois) montrerMois(Number(b.dataset.mois));
        else if (b.dataset.jour) { choisirJour(b.dataset.jour); }
        else if (b.dataset.slot) {
            slot = b.dataset.slot;
            creneauxEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            pied();
        } else if ('relire' in b.dataset) montrerMois(0);
        else if (b === retour) { aller(1); }
        else if (b.closest('.resa-service')) { definirService(null); $('#f-msg').focus(); }
    });
    function choisirJour(k) {
        if (k === jour) return;
        jour = k; slot = null;
        jours.querySelectorAll('button').forEach((x) => { const oui = x.dataset.jour === k; x.setAttribute('aria-pressed', String(oui)); x.tabIndex = oui ? 0 : -1; });
        dessinerHeures();
    }
    jours.addEventListener('keydown', (e) => {
        const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (e.key === 'PageUp' || e.key === 'PageDown') {
            e.preventDefault();
            const s = e.key === 'PageUp' ? -1 : 1;
            if (!$('[data-mois="' + s + '"]').disabled) montrerMois(s, true);
        } else if (pas) {
            e.preventDefault();
            const l = [...jours.querySelectorAll('button')];
            for (let i = l.indexOf(document.activeElement) + pas; l[i]; i += pas) if (!l[i].disabled) { l[i].focus(); choisirJour(l[i].dataset.jour); break; }
        }
    });

    // ── Envoi ──
    const verifier = () => {
        let premier = null;
        [['#f-name', (v) => v.trim() ? '' : 'Indiquez votre nom ou votre enseigne.'],
         ['#f-email', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Indiquez une adresse e-mail valide, par exemple nom@marque.ch.']].forEach(([s, f]) => {
            const el = $(s), m = f(el.value);
            el.setAttribute('aria-invalid', String(!!m));
            el.parentNode.querySelector('.resa-err').textContent = m;
            if (m && !premier) premier = el;
        });
        if (premier) premier.focus();
        return !premier;
    };
    const alerte = (t) => { const a = $('.resa-alerte'); a.hidden = !t; a.textContent = t || ''; };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!slot || envoi) return;
        if (etape === 1) return aller(2);
        if (!verifier()) return;
        const nom = $('#f-name').value.trim(), email = $('#f-email').value.trim(), projet = $('#f-msg').value.trim();
        const notes = [projet, service ? 'Service : ' + SERVICES[service] : ''].filter(Boolean).join('\n\n');
        alerte('');
        if (!relie) {
            const lien = 'mailto:' + CALENDRIER.email + '?subject=' + encodeURIComponent('Demande de visio : ' + resume()) +
                '&body=' + encodeURIComponent('Bonjour,\n\nJe souhaite une visio de ' + CALENDRIER.duree + ' minutes.\nCréneau : ' + resume() + ' (' + fuseau + ')\n\n' + (notes ? 'Mon projet : ' + notes + '\n\n' : '') + nom + '\n' + email);
            fin('Votre demande est prête', 'Envoyez l\'e-mail qui vient de s\'ouvrir. Nous confirmons ensuite le créneau et le lien de la visio.', lien);
            location.href = lien;
            return;
        }
        envoi = true; pied();
        try {
            const r = await fetch(API + 'bookings', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'cal-api-version': '2026-02-25' },
                body: JSON.stringify({
                    start: new Date(slot).toISOString().replace('.000Z', 'Z'), username: CALENDRIER.utilisateur, eventTypeSlug: CALENDRIER.evenement,
                    attendee: { name: nom, email: email, timeZone: fuseau, language: 'fr' },
                    bookingFieldsResponses: notes ? { notes: notes } : {},
                    metadata: { origine: 'site', service: service || 'non précisé' }
                })
            });
            const rep = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error((rep.error && rep.error.message) || 'erreur ' + r.status);
            Object.keys(cache).forEach((k) => delete cache[k]);
            const attente = rep.data && rep.data.status === 'pending';
            fin(attente ? 'Demande envoyée' : 'Votre visio est réservée',
                (attente ? 'Vous recevrez la confirmation et le lien à ' : 'L\'invitation et le lien de la visio partent à ') + email + '.');
        } catch (err) {
            Object.keys(cache).forEach((k) => delete cache[k]);
            if (/available|slot|booked/i.test(err.message)) {
                aller(1); await montrerMois(0);
                choix.innerHTML = '<strong>Ce créneau vient d\'être pris</strong><span>Choisissez-en un autre</span>';
            } else alerte('La réservation n\'a pas abouti. Réessayez, ou écrivez-nous à ' + CALENDRIER.email + '.');
        } finally { envoi = false; if (etape === 2) pied(); }
    });

    function fin(titre, texte, lien) {
        const s = $('[data-etape="3"]');
        s.innerHTML = '<span class="resa-ok">' + icone(lien ? 'email' : 'valide') + '</span><h2 tabindex="-1"></h2><p class="resa-fin-t"></p>' +
            '<div class="resa-recap">' + icone('calendrier') + '<p><strong>' + resume() + '</strong><span>' + CALENDRIER.duree + ' minutes, en visio</span></p></div>' +
            (lien ? '<a class="pilule"></a><p class="resa-note">Rien ne s\'ouvre ? Écrivez-nous à <a class="lien" href="mailto:' + CALENDRIER.email + '">' + CALENDRIER.email + '</a></p>'
                  : '<button type="button" class="pilule" onclick="toggleDrawer(false)">Terminer</button>');
        s.querySelector('h2').textContent = titre;
        s.querySelector('.resa-fin-t').textContent = texte;
        if (lien) { const a = s.querySelector('a.pilule'); a.href = lien; a.textContent = 'Ouvrir l\'e-mail'; }
        aller(3);
    }
    function reinit() { slot = null; form.reset(); alerte(''); aller(1); montrerMois(0); }

    // ── Service présélectionné (?service=… et fiches) : une étiquette sous le texte ──
    function definirService(id) {
        service = SERVICES[id] ? id : null;
        const p = $('.resa-service');
        p.hidden = !service;
        p.querySelector('span').textContent = service ? SERVICES[service] : '';
    }

    return {
        panneau, service: definirService,
        ouvrir(e) {
            if (etape === 3) reinit(); else if (!lecture) montrerMois(0);
            panneau.ouvrir(e);
        }
    };
})();

function drawerIsOpen() { return Reservation.panneau.ouvert(); }
function openDrawer(e) { Reservation.ouvrir(e); }
function closeDrawer() { Reservation.panneau.fermer(); }
function toggleDrawer(x) {
    const ouvrir = typeof x === 'boolean' ? x : !drawerIsOpen();
    if (ouvrir) openDrawer(typeof x === 'object' ? x : undefined); else closeDrawer();
}

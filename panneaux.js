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
/* ── Carte « Parlez-nous de votre projet » — grammaire stade-ve.com ─────────
   Le visiteur laisse téléphone, e-mail et message ; l'envoi passe en coulisses
   par WhatsApp (pont CallMeBot) — rien sur la carte ne l'indique. Réponse
   promise sous 24 h.

   CONFIGURATION (une fois) : depuis votre WhatsApp, envoyez
   « I allow callmebot to send me messages » au +34 644 51 95 23 (numéro
   officiel de CallMeBot). Vous recevez une clé d'API : reportez-la ci-dessous,
   avec votre numéro au format international. */
const CONTACT_WA = { telephone: '+33600000000', apikey: 'REMPLACEZ_PAR_VOTRE_CLE' };

const Reservation = (function () {
    const SERVICES = {
        creation: 'Création de contenu', reseaux: 'Gestion des réseaux sociaux',
        evenementiel: 'Contenu événementiel', photoshoots: 'Photoshoots & direction artistique', global: 'Pack global sur mesure'
    };
    const couche = document.getElementById('booking-drawer');
    const carte = couche.querySelector('.panel-card');

    carte.innerHTML =
        '<div class="contact-tete p-anim" style="--pd:.12s">' +
            '<button type="button" class="contact-x" onclick="toggleDrawer(false)" aria-label="Fermer">' + icone('croix') + '</button>' +
        '</div>' +
        '<h2 class="contact-titre p-anim" id="resa-titre" style="--pd:.16s">Parlez-nous<br>de votre projet.</h2>' +
        '<p class="contact-expl p-anim" style="--pd:.2s">Décrivez-le en quelques lignes — nous revenons vers vous <strong>sous 24&nbsp;heures</strong>.</p>' +
        '<form class="contact-form p-anim" style="--pd:.26s" novalidate>' +
            '<div class="contact-champ"><label for="c-tel">Téléphone</label>' +
                '<input id="c-tel" name="telephone" type="tel" inputmode="tel" autocomplete="tel" placeholder="06 12 34 56 78" required aria-describedby="e-tel">' +
                '<p class="contact-err" id="e-tel">Indiquez un numéro valide — c\'est là que nous vous répondons.</p></div>' +
            '<div class="contact-champ"><label for="c-mail">E-mail</label>' +
                '<input id="c-mail" name="email" type="email" inputmode="email" autocomplete="email" placeholder="vous@exemple.com" required aria-describedby="e-mail">' +
                '<p class="contact-err" id="e-mail">Indiquez un e-mail valide.</p></div>' +
            '<div class="contact-champ"><label for="c-msg">Votre projet</label>' +
                '<textarea id="c-msg" name="message" rows="4" maxlength="1200" placeholder="Votre marque, votre besoin, vos délais…" required aria-describedby="e-msg"></textarea>' +
                '<p class="contact-err" id="e-msg">Quelques mots sur votre projet suffisent.</p></div>' +
            '<div class="contact-pied">' +
                '<p class="contact-note"><strong>Réponse sous 24&nbsp;h</strong> — laissez votre numéro et votre e-mail, c\'est là que nous revenons vers vous.</p>' +
                '<button type="submit" class="contact-envoi" aria-label="Envoyer le message">' +
                    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"></path></svg>' +
                '</button>' +
            '</div>' +
        '</form>';

    const $ = (s) => carte.querySelector(s);
    const form = $('.contact-form');
    const panneau = Panneau(couche);
    couche.setAttribute('aria-labelledby', 'resa-titre');
    couche.removeAttribute('aria-label');

    // ── Envoi discret : les coordonnées arrivent sur le WhatsApp du studio.
    // CallMeBot fait le pont ; le visiteur, lui, ne voit que la confirmation. ──
    function envoyerWhatsApp(texte) {
        const url = 'https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(CONTACT_WA.telephone) +
            '&text=' + encodeURIComponent(texte) + '&apikey=' + encodeURIComponent(CONTACT_WA.apikey);
        return fetch(url, { mode: 'no-cors' }).catch(function () {});
    }

    function marquer(champ, oui) {
        const bloc = champ.closest('.contact-champ');
        if (bloc) bloc.classList.toggle('erreur', !!oui);
    }

    // ── Service présélectionné (?service=… et fiches) ──
    let service = null;
    function definirService(id) {
        service = SERVICES[id] ? id : null;
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        const tel = $('#c-tel'), mail = $('#c-mail'), msg = $('#c-msg');
        const telOk = /^[+0-9][0-9 ().-]{7,19}$/.test(tel.value.trim());
        const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim());
        const msgOk = msg.value.trim().length >= 3;
        marquer(tel, !telOk); marquer(mail, !mailOk); marquer(msg, !msgOk);
        if (!telOk) { tel.focus(); return; }
        if (!mailOk) { mail.focus(); return; }
        if (!msgOk) { msg.focus(); return; }

        const configure = CONTACT_WA.apikey && CONTACT_WA.apikey.indexOf('REMPLACEZ') !== 0 && CONTACT_WA.telephone.indexOf('33600000000') === -1;
        if (configure) {
            const texte = 'Nouveau message — ANIMA Studio\n\nTéléphone : ' + tel.value.trim() +
                '\nE-mail : ' + mail.value.trim() +
                (service ? '\nService : ' + SERVICES[service] : '') +
                '\n\n' + msg.value.trim();
            envoyerWhatsApp(texte); // départ en coulisses ; on confirme sans attendre
        }
        carte.innerHTML =
            '<div class="contact-fin">' +
                '<span class="contact-ok">' + icone('valide') + '</span>' +
                '<h2 tabindex="-1">Message envoyé</h2>' +
                '<p>Merci ! Nous revenons vers vous <strong>sous 24&nbsp;heures</strong>, au numéro et à l\'adresse indiqués.</p>' +
                '<button type="button" class="contact-terminer" onclick="toggleDrawer(false)">Terminer</button>' +
            '</div>';
        const h = carte.querySelector('h2');
        if (h) h.focus();
    });

    return { panneau, service: definirService, ouvrir(e) { panneau.ouvrir(e); } };
})();

function drawerIsOpen() { return Reservation.panneau.ouvert(); }
function openDrawer(e) { Reservation.ouvrir(e); }
function closeDrawer() { Reservation.panneau.fermer(); }
function toggleDrawer(x) {
    const ouvrir = typeof x === 'boolean' ? x : !drawerIsOpen();
    if (ouvrir) openDrawer(typeof x === 'object' ? x : undefined); else closeDrawer();
}

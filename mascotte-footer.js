/* ═══ Footer 3D — wordmark ANIMA STUDIO extrudé + mascotte Yeti ══════════════════
   Une seule scène 3D (construite dans Blender) : les lettres Inter extrudées
   ET le yeti assis sur la barre du « A » du milieu, les pieds dans le vide.
   Caméra orthographique face caméra, cadré exactement sur la boîte du texte
   (ligne de base à 86.4 % de la hauteur — cf. build_footer_3d.py).

   Animations du yeti (sans rig — procédural) :
   · respiration + micro-balancement permanents
   · de temps en temps (ou si le curseur s'approche) il se tourne vers nous
     avec un petit tilt curieux, puis se rendort.
   Lazily : three.js et le GLB ne se chargent que quand le footer approche.
   Sans WebGL ou si le chargement échoue : le texte HTML reste affiché. ═══ */

(() => {
    "use strict";

    const CANVAS_ID = "footer-yeti";
    const MODEL_URL = "assets/mascotte/anima_footer_3d.glb";

    // Repère Blender (unités) : boîte 1 em = 2.749 de haut, ligne de base à y=0.
    const FRUSTUM_H = 2.749;
    const BASELINE_DROP = 0.3749;     // cadre de -drop à H-drop

    // Pose « endormi » : le yeti regarde un peu sur le côté ; pose « regard » : vers nous.
    const YAW_AWAY = 0.42;
    const YAW_LOOK = 0.03;
    const TILT_LOOK = 0.12;

    const canvas = document.getElementById(CANVAS_ID);
    if (!canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let booted = false;

    /* ── Démarrage différé : quand le footer approche (500 px de marge) ── */
    const gate = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
            gate.disconnect();
            boot();
        }
    }, { rootMargin: "500px" });
    gate.observe(document.querySelector(".site-footer") || canvas);

    function boot() {
        if (booted) return;
        booted = true;
        Promise.all([
            import("three"),
            import("three/addons/loaders/GLTFLoader.js"),
        ])
            .then(([THREE, { GLTFLoader }]) => setup(THREE, GLTFLoader))
            .catch((err) => {
                console.warn("[footer3d] indisponible :", err);
                canvas.style.display = "none";   // fallback : le texte HTML reste
            });
    }

    function setup(THREE, GLTFLoader) {
        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        } catch (err) {
            canvas.style.display = "none";
            return;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
        camera.position.set(0, FRUSTUM_H / 2 - BASELINE_DROP, 10);
        camera.lookAt(0, FRUSTUM_H / 2 - BASELINE_DROP, 0);

        /* ── Lumières calibrées : les faces avant des lettres doivent tomber sur
           #e7e4de (leur couleur design), à peine plus sombres que le fond #f5f2ed
           du footer — sinon le wordmark fait tache ou disparaît. ── */
        scene.add(new THREE.HemisphereLight(0xfff8f0, 0xd9d3c9, 1.3));
        const key = new THREE.DirectionalLight(0xffffff, 1.63);
        key.position.set(-4, 7, 9);
        key.target.position.set(0, 0.8, 0);
        scene.add(key.target);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        Object.assign(key.shadow.camera, { left: -6, right: 6, top: 5, bottom: -3, near: 1, far: 30 });
        key.shadow.radius = 5;
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xffffff, 0.58);
        fill.position.set(6, 5, 7);
        scene.add(fill);

        new GLTFLoader().load(MODEL_URL, (gltf) => {
            const root = gltf.scene;
            let yeti = null;
            root.traverse((o) => {
                if (o.isMesh) {
                    if (o.name === "Yeti") {
                        yeti = o;
                        o.castShadow = true;
                    } else {
                        o.receiveShadow = true;   // les lettres reçoivent l'ombre du yeti
                    }
                }
            });
            scene.add(root);
            if (yeti) {
                document.querySelector(".footer-mark")?.classList.add("has3d");
                startLoop(THREE, yeti);
            } else {
                console.warn("[footer3d] nœud « Yeti » introuvable");
            }
        }, undefined, (err) => {
            console.warn("[footer3d] modèle introuvable :", err);
            canvas.style.display = "none";
        });

        /* ── Taille : le canvas couvre sa boîte CSS (hauteur = boîte 1 em du texte) ── */
        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;
            renderer.setSize(rect.width, rect.height, false);
            const aspect = rect.width / rect.height;
            const fw = aspect * FRUSTUM_H;
            camera.left = -fw / 2;
            camera.right = fw / 2;
            camera.top = FRUSTUM_H - BASELINE_DROP;
            camera.bottom = -BASELINE_DROP;
            camera.updateProjectionMatrix();
        };
        new ResizeObserver(resize).observe(canvas);
        resize();

        /* ── Boucle : uniquement quand le footer est à l'écran ── */
        function startLoop(THREE, yeti) {
            let visible = true;
            new IntersectionObserver((entries) => {
                visible = entries.some((e) => e.isIntersecting);
            }).observe(canvas);

            yeti.rotation.y = YAW_AWAY;

            let state = "away";
            let stateT = 0;
            let holdDur = rand(4.5, 8.0);
            let lookDur = rand(2.2, 3.2);
            let cooldown = 0;
            const clock = new THREE.Clock();

            function frame() {
                requestAnimationFrame(frame);
                if (!visible || document.hidden) return;
                const dt = Math.min(clock.getDelta(), 0.05);
                const t = clock.elapsedTime;
                stateT += dt;
                if (cooldown > 0) cooldown -= dt;

                if (state === "away") {
                    yeti.rotation.y = YAW_AWAY + Math.sin(t * 0.5) * 0.05;
                    yeti.rotation.z = Math.sin(t * 0.35) * 0.015;
                    if (stateT > holdDur) { state = "turning"; stateT = 0; }
                } else if (state === "turning") {
                    const k = ease(Math.min(stateT / 0.55, 1));
                    yeti.rotation.y = YAW_AWAY + (YAW_LOOK - YAW_AWAY) * k;
                    yeti.rotation.z = TILT_LOOK * k;
                    if (stateT >= 0.55) { state = "looking"; stateT = 0; }
                } else if (state === "looking") {
                    yeti.rotation.z = TILT_LOOK * (1 + 0.25 * Math.sin(t * 1.3));
                    yeti.rotation.y = YAW_LOOK + Math.sin(t * 0.8) * 0.02;
                    if (stateT > lookDur) { state = "back"; stateT = 0; }
                } else if (state === "back") {
                    const k = ease(Math.min(stateT / 0.7, 1));
                    yeti.rotation.y = YAW_LOOK + (YAW_AWAY - YAW_LOOK) * k;
                    yeti.rotation.z = TILT_LOOK * (1 - k);
                    if (stateT >= 0.7) {
                        state = "away"; stateT = 0;
                        holdDur = rand(4.5, 8.0);
                        lookDur = rand(2.2, 3.2);
                    }
                }

                // Respiration (pivot aux pieds) + micro bob
                const breathe = 1 + 0.009 * Math.sin(t * 1.7);
                yeti.scale.set(1, breathe, 1);
                yeti.position.y = yeti.userData.baseY + 0.006 * Math.sin(t * 1.7 + 0.4);

                renderer.render(scene, camera);
            }

            yeti.userData.baseY = yeti.position.y;
            if (reduced) {
                renderer.render(scene, camera);   // pose figée, pas de boucle
            } else {
                frame();
            }

            /* ── Le curseur s'approche du yeti → il lève les yeux tout de suite ── */
            const mark = canvas.closest(".footer-mark");
            if (mark) {
                mark.addEventListener("pointermove", (e) => {
                    if (cooldown > 0 || state !== "away") return;
                    const rect = canvas.getBoundingClientRect();
                    // position écran du yeti : x = -1.87 dans un cadre centré
                    const yetiFracX = 0.5 + (-1.87) / ((rect.width / rect.height) * FRUSTUM_H);
                    const cx = rect.left + yetiFracX * rect.width;
                    const cy = rect.top + rect.height * 0.45;
                    const d = Math.hypot(e.clientX - cx, e.clientY - cy);
                    if (d < rect.height * 1.1) {
                        state = "turning"; stateT = 0;
                        cooldown = 9;
                    }
                });
            }
        }
    }

    const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    const rand = (a, b) => a + Math.random() * (b - a);
})();

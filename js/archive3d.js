/**
 * archive3d.js
 * Módulo de visualização 3D interativa do Sistema de Arquivo Móvel utilizando Three.js.
 * Renderiza os módulos compactadores deslizantes, trilhos, manivelas e pastas com iluminação e animações suaves.
 */

window.Archive3D = (() => {
    let scene, camera, renderer, controls;
    let container, canvas;
    let modules = [];
    let rails = [];
    let isInitialized = false;
    let autoRotate = true;
    let selectedModuleIndex = null;
    let animationFrameId = null;
    let targetPositions = [];

    const MODULE_COUNT = 6;
    const MODULE_WIDTH = 1.4;
    const MODULE_HEIGHT = 4.2;
    const MODULE_DEPTH = 6.0;
    const DEFAULT_SPACING = 1.6;

    // Cores temáticas
    const THEME = {
        metalDark: 0x1e293b,
        metalLight: 0x334155,
        metalAccent: 0x0ea5e9,
        shelfColor: 0x0f172a,
        floorColor: 0x090d16,
        railColor: 0x64748b,
        glowCyan: 0x06b6d4,
        glowActive: 0x3b82f6,
        boxColors: [0x38bdf8, 0x818cf8, 0x34d399, 0xf472b6, 0xfbbf24, 0x94a3b8]
    };

    /**
     * Inicializa o canvas 3D no container especificado
     */
    function init(containerId = 'archive3d-canvas-container') {
        container = document.getElementById(containerId);
        if (!container) return;

        if (isInitialized) {
            onWindowResize();
            return;
        }

        const width = container.clientWidth || 800;
        const height = container.clientHeight || 450;

        // Cena
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0a0f1d);
        scene.fog = new THREE.FogExp2(0x0a0f1d, 0.025);

        // Câmera
        camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
        camera.position.set(11, 7.5, 12);

        // Renderer
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;

        canvas = renderer.domElement;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.borderRadius = '12px';
        container.innerHTML = '';
        container.appendChild(canvas);

        // Controles de Órbita
        if (typeof THREE.OrbitControls !== 'undefined') {
            controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.05;
            controls.maxPolarAngle = Math.PI / 2.05; // Não passar do chão
            controls.minDistance = 6;
            controls.maxDistance = 25;
            controls.target.set(0, 1.8, 0);
        }

        // Iluminação
        setupLighting();

        // Cenário (Piso e Trilhos)
        setupEnvironment();

        // Módulos do Arquivo Móvel
        createArchiveModules();

        // Eventos
        window.addEventListener('resize', onWindowResize);
        setupInteraction();

        isInitialized = true;
        animate();
    }

    /**
     * Configura iluminação profissional para destacar materiais e reflexos
     */
    function setupLighting() {
        // Luz Ambiente
        const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.6);
        scene.add(ambientLight);

        // Luz Direcional Principal
        const mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
        mainLight.position.set(10, 15, 8);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 1024;
        mainLight.shadow.mapSize.height = 1024;
        mainLight.shadow.bias = -0.001;
        scene.add(mainLight);

        // Luz Ciano de Realce Frontal
        const cyanLight = new THREE.PointLight(THEME.glowCyan, 2, 18);
        cyanLight.position.set(-6, 4, 6);
        scene.add(cyanLight);

        // Luz Azul de Realce Traseira
        const blueLight = new THREE.PointLight(0x3b82f6, 2, 18);
        blueLight.position.set(6, 4, -6);
        scene.add(blueLight);
    }

    /**
     * Cria piso metálico e os trilhos de aço onde as estantes deslizam
     */
    function setupEnvironment() {
        // Piso
        const floorGeo = new THREE.PlaneGeometry(24, 18);
        const floorMat = new THREE.MeshStandardMaterial({
            color: THEME.floorColor,
            roughness: 0.8,
            metalness: 0.3
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = 0;
        floor.receiveShadow = true;
        scene.add(floor);

        // Grid futurista de chão sutil
        const grid = new THREE.GridHelper(24, 24, 0x1e293b, 0x0f172a);
        grid.position.y = 0.01;
        scene.add(grid);

        // Trilhos de aço transversais
        const railZPositions = [-2.2, 0, 2.2];
        railZPositions.forEach(z => {
            const railGeo = new THREE.BoxGeometry(16, 0.08, 0.12);
            const railMat = new THREE.MeshStandardMaterial({
                color: THEME.railColor,
                metalness: 0.9,
                roughness: 0.2
            });
            const rail = new THREE.Mesh(railGeo, railMat);
            rail.position.set(0, 0.04, z);
            rail.receiveShadow = true;
            rail.castShadow = true;
            scene.add(rail);
            rails.push(rail);
        });
    }

    /**
     * Cria os módulos compactadores deslizantes com prateleiras, caixas e manivelas
     */
    function createArchiveModules() {
        modules = [];
        targetPositions = [];

        const startX = -((MODULE_COUNT - 1) * DEFAULT_SPACING) / 2;
        const alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];

        for (let i = 0; i < MODULE_COUNT; i++) {
            const posX = startX + i * DEFAULT_SPACING;
            targetPositions.push(posX);

            const moduleGroup = new THREE.Group();
            moduleGroup.position.set(posX, 0, 0);

            // Carcaça externa metálica do módulo
            const bodyGeo = new THREE.BoxGeometry(MODULE_WIDTH, MODULE_HEIGHT, MODULE_DEPTH);
            const bodyMat = new THREE.MeshStandardMaterial({
                color: i === 0 || i === MODULE_COUNT - 1 ? 0x1e293b : 0x182234,
                metalness: 0.6,
                roughness: 0.4
            });
            const body = new THREE.Mesh(bodyGeo, bodyMat);
            body.position.y = MODULE_HEIGHT / 2 + 0.1;
            body.castShadow = true;
            body.receiveShadow = true;
            moduleGroup.add(body);

            // Prateleiras internas e caixas organizadoras
            createShelvesAndBoxes(moduleGroup, i);

            // Manivela / Volante frontal rotativo (típico de arquivo móvel)
            createSteeringWheel(moduleGroup);

            // Faixa de LED superior decorativa
            const ledGeo = new THREE.BoxGeometry(MODULE_WIDTH * 0.95, 0.06, MODULE_DEPTH * 0.95);
            const ledMat = new THREE.MeshStandardMaterial({
                color: THEME.glowCyan,
                emissive: THEME.glowCyan,
                emissiveIntensity: 0.6
            });
            const led = new THREE.Mesh(ledGeo, ledMat);
            led.position.y = MODULE_HEIGHT + 0.12;
            moduleGroup.add(led);

            // Dados anexados ao grupo para interatividade
            moduleGroup.userData = {
                index: i,
                code: `MÓDULO ${alphabet[i]}`,
                totalPAs: Math.floor(Math.random() * 40 + 80),
                capacidade: '85%',
                status: 'Disponível'
            };

            scene.add(moduleGroup);
            modules.push(moduleGroup);
        }
    }

    /**
     * Constrói prateleiras e pastas de arquivos dentro de cada estante
     */
    function createShelvesAndBoxes(parentGroup, moduleIndex) {
        const numShelves = 4;
        const shelfSpacing = MODULE_HEIGHT / (numShelves + 1);

        for (let s = 1; s <= numShelves; s++) {
            const shelfY = s * shelfSpacing;

            // Prateleira horizontal metálica
            const shelfGeo = new THREE.BoxGeometry(MODULE_WIDTH * 0.92, 0.05, MODULE_DEPTH * 0.92);
            const shelfMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.3 });
            const shelf = new THREE.Mesh(shelfGeo, shelfMat);
            shelf.position.y = shelfY;
            parentGroup.add(shelf);

            // Caixas / Pastas box em ambos os lados
            const boxCount = 7;
            for (let b = 0; b < boxCount; b++) {
                const boxZ = -MODULE_DEPTH / 2 + 0.6 + b * 0.8;
                const boxHeight = shelfSpacing * 0.75;
                const boxGeo = new THREE.BoxGeometry(MODULE_WIDTH * 0.42, boxHeight, 0.35);
                
                const boxColor = THEME.boxColors[(moduleIndex + s + b) % THEME.boxColors.length];
                const boxMat = new THREE.MeshStandardMaterial({
                    color: boxColor,
                    roughness: 0.6,
                    metalness: 0.1
                });
                
                const box = new THREE.Mesh(boxGeo, boxMat);
                box.position.set(MODULE_WIDTH * 0.22, shelfY + boxHeight / 2 + 0.03, boxZ);
                box.castShadow = true;
                parentGroup.add(box);

                // Lado oposto da estante
                const boxLeft = box.clone();
                boxLeft.position.x = -MODULE_WIDTH * 0.22;
                parentGroup.add(boxLeft);
            }
        }
    }

    /**
     * Constrói a manivela mecânica na face frontal de cada módulo
     */
    function createSteeringWheel(parentGroup) {
        const wheelGroup = new THREE.Group();
        wheelGroup.position.set(0, 1.6, MODULE_DEPTH / 2 + 0.08);

        // Base central
        const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 16);
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.1 });
        const hub = new THREE.Mesh(hubGeo, chromeMat);
        hub.rotation.x = Math.PI / 2;
        wheelGroup.add(hub);

        // Aro externo da manivela
        const torusGeo = new THREE.TorusGeometry(0.45, 0.04, 12, 24);
        const torus = new THREE.Mesh(torusGeo, chromeMat);
        wheelGroup.add(torus);

        // 3 Braços da manivela
        for (let a = 0; a < 3; a++) {
            const spokeGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8);
            const spoke = new THREE.Mesh(spokeGeo, chromeMat);
            spoke.rotation.z = (a * Math.PI * 2) / 3;
            spoke.position.set(Math.cos(spoke.rotation.z) * 0.22, Math.sin(spoke.rotation.z) * 0.22, 0);
            wheelGroup.add(spoke);
        }

        // Manopola externa
        const handleGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.18, 8);
        const handle = new THREE.Mesh(handleGeo, new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.2 }));
        handle.rotation.x = Math.PI / 2;
        handle.position.set(0.42, 0, 0.1);
        wheelGroup.add(handle);

        parentGroup.add(wheelGroup);
        parentGroup.userData.wheel = wheelGroup;
    }

    /**
     * Interação com o mouse (Raycasting para cliques e foco nos módulos)
     */
    function setupInteraction() {
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();

        canvas.addEventListener('click', (event) => {
            const rect = canvas.getBoundingClientRect();
            mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(modules, true);

            if (intersects.length > 0) {
                let obj = intersects[0].object;
                while (obj.parent && !modules.includes(obj)) {
                    obj = obj.parent;
                }
                if (modules.includes(obj)) {
                    const idx = obj.userData.index;
                    selectModule(idx);
                }
            }
        });
    }

    /**
     * Seleciona um módulo, abre o corredor deslizante e atualiza a interface
     */
    function selectModule(index) {
        selectedModuleIndex = index;
        autoRotate = false;

        const openGap = 2.4;
        const startX = -((MODULE_COUNT - 1) * DEFAULT_SPACING + openGap) / 2;

        // Desliza os módulos à esquerda para a esquerda e os à direita para a direita
        for (let i = 0; i < MODULE_COUNT; i++) {
            if (i <= index) {
                targetPositions[i] = startX + i * (DEFAULT_SPACING * 0.9);
            } else {
                targetPositions[i] = startX + i * (DEFAULT_SPACING * 0.9) + openGap;
            }
        }

        // Atualiza painel informativo na tela
        const data = modules[index].userData;
        const infoBadge = document.getElementById('selectedModuleCode');
        const infoStatus = document.getElementById('selectedModuleStatus');
        if (infoBadge) infoBadge.textContent = data.code;
        if (infoStatus) infoStatus.textContent = `Corredor aberto • ${data.totalPAs} PAs armazenados (${data.capacidade} de ocupação)`;

        // Destaque nos botões de módulo
        document.querySelectorAll('.btn-module-select').forEach((b, idx) => {
            if (idx === index) {
                b.classList.add('active');
            } else {
                b.classList.remove('active');
            }
        });
    }

    /**
     * Reseta as posições dos módulos com espaçamento uniforme
     */
    function resetPositions() {
        selectedModuleIndex = null;
        const startX = -((MODULE_COUNT - 1) * DEFAULT_SPACING) / 2;
        for (let i = 0; i < MODULE_COUNT; i++) {
            targetPositions[i] = startX + i * DEFAULT_SPACING;
        }
        const infoBadge = document.getElementById('selectedModuleCode');
        const infoStatus = document.getElementById('selectedModuleStatus');
        if (infoBadge) infoBadge.textContent = 'Visão Geral';
        if (infoStatus) infoStatus.textContent = 'Clique em um módulo ou botão para abrir o corredor deslizante.';

        document.querySelectorAll('.btn-module-select').forEach(b => b.classList.remove('active'));
    }

    /**
     * Redefine a câmera para a visão isométrica padrão
     */
    function resetCamera() {
        if (!camera || !controls) return;
        camera.position.set(11, 7.5, 12);
        controls.target.set(0, 1.8, 0);
        controls.update();
    }

    /**
     * Alterna o giro automático da cena
     */
    function toggleAutoRotate() {
        autoRotate = !autoRotate;
        return autoRotate;
    }

    /**
     * Loop de Animação e Renderização
     */
    function animate() {
        animationFrameId = requestAnimationFrame(animate);

        // Suave interpolação (lerp) das posições deslizantes dos módulos
        modules.forEach((mod, idx) => {
            if (targetPositions[idx] !== undefined) {
                const diff = targetPositions[idx] - mod.position.x;
                mod.position.x += diff * 0.08;

                // Gira sutilmente a manivela enquanto o módulo se desloca
                if (mod.userData.wheel && Math.abs(diff) > 0.005) {
                    mod.userData.wheel.rotation.z -= diff * 0.3;
                }
            }
        });

        // Giro automático suave
        if (autoRotate && controls) {
            controls.autoRotate = true;
            controls.autoRotateSpeed = 0.8;
        } else if (controls) {
            controls.autoRotate = false;
        }

        if (controls) controls.update();
        renderer.render(scene, camera);
    }

    /**
     * Ajusta viewport quando a janela ou container é redimensionado
     */
    function onWindowResize() {
        if (!container || !renderer || !camera) return;
        const width = container.clientWidth || 800;
        const height = container.clientHeight || 450;

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    }

    return {
        init,
        selectModule,
        resetPositions,
        resetCamera,
        toggleAutoRotate
    };
})();

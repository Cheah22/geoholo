import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// 1. Scene setup
const scene = new THREE.Scene();
const normalBgColor = new THREE.Color(0x080e19);
const holoBgColor = new THREE.Color(0x000000); 
scene.background = normalBgColor;

// 2. Cameras setup
const container = document.getElementById('canvas-container');
const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 100);
camera.position.set(4, 4, 6);

// 4 Hologram Cameras (Front, Back, Left, Right)
const holoDistance = 7;
const holoCamBottom = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
holoCamBottom.position.set(0, 0, holoDistance);
holoCamBottom.lookAt(0, 0, 0);

const holoCamTop = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
holoCamTop.position.set(0, 0, -holoDistance);
holoCamTop.up.set(0, -1, 0); 
holoCamTop.lookAt(0, 0, 0);

const holoCamLeft = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
holoCamLeft.position.set(-holoDistance, 0, 0);
holoCamLeft.up.set(-1, 0, 0); 
holoCamLeft.lookAt(0, 0, 0);

const holoCamRight = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
holoCamRight.position.set(holoDistance, 0, 0);
holoCamRight.up.set(1, 0, 0); 
holoCamRight.lookAt(0, 0, 0);

// 3. Renderer setup
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setScissorTest(true); 
container.appendChild(renderer.domElement);

// 4. Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// 5. Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
directionalLight.position.set(5, 10, 7);
scene.add(directionalLight);

// 6. Grid Helper
const gridHelper = new THREE.GridHelper(12, 12, 0x38bdf8, 0x1e293b);
gridHelper.position.y = -2.0;
scene.add(gridHelper);

// 7. Materials
const faceMaterial = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.85,
  roughness: 0.3,
  metalness: 0.1,
  side: THREE.DoubleSide
});

const cutFaceMaterial = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0284c7,
  emissiveIntensity: 0.4,
  roughness: 0.2,
  side: THREE.DoubleSide
});

const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x0f172a, linewidth: 2 });

function createOutlinedPart(geometry, mat = faceMaterial) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, mat);
  const edges = new THREE.EdgesGeometry(geometry);
  const line = new THREE.LineSegments(edges, edgeMaterial);
  group.add(mesh);
  group.add(line);
  return group;
}

// State
let currentType = 'cube';
let p1 = 2.0; 
let p2 = 2.0; 
let p3 = 2.0; 
let splitDistance = 0.0;
let unfoldProgress = 0;
let targetUnfold = 0;
let isAnimatingUnfold = false;

let isRotating = true;
let isHologramMode = false;
let isQuizMode = false;

const modelRoot = new THREE.Group();
scene.add(modelRoot);

// DOM Elements
const geometrySelect = document.getElementById('geometrySelect');
const slider1 = document.getElementById('slider1');
const slider2 = document.getElementById('slider2');
const slider3 = document.getElementById('slider3');
const labelParam1 = document.getElementById('labelParam1');
const labelParam2 = document.getElementById('labelParam2');
const labelParam3 = document.getElementById('labelParam3');
const groupParam2 = document.getElementById('groupParam2');
const groupParam3 = document.getElementById('groupParam3');
const splitGroup = document.getElementById('splitGroup');
const splitSlider = document.getElementById('splitSlider');
const splitVal = document.getElementById('splitVal');
const unfoldSlider = document.getElementById('unfoldSlider');
const unfoldVal = document.getElementById('unfoldVal');
const unfoldSliderGroup = document.getElementById('unfoldSliderGroup');

const volumeEl = document.getElementById('volume');
const areaEl = document.getElementById('area');
const statusText = document.getElementById('statusText');
const formulaText = document.getElementById('formulaText');
const rotateBtn = document.getElementById('rotateBtn');
const resetBtn = document.getElementById('resetBtn');
const holoBtn = document.getElementById('holoBtn');
const quizBtn = document.getElementById('quizBtn');
const unfoldBtn = document.getElementById('unfoldBtn');
const viewerHint = document.getElementById('viewerHint');

// 动态修改控制面板里的 Split 标题提示
const splitLabel = splitGroup.querySelector('label');

// Helper: Triangle Geo
function createTriangleGeo(base, height) {
  const geo = new THREE.BufferGeometry();
  const vertices = new Float32Array([
    -base / 2, 0, 0,
     base / 2, 0, 0,
     0, height, 0
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return geo;
}

// Helper: Cylinder side unfolding
function createUnrollingCylinderSide(r, h, t) {
  const segs = 40;
  const geo = new THREE.PlaneGeometry(2 * Math.PI * r, h, segs, 1);
  const pos = geo.attributes.position;
  const thetaTotal = (1 - t) * Math.PI * 2;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (thetaTotal < 0.001) {
      pos.setXYZ(i, x, y, r);
    } else {
      const u = x / (2 * Math.PI * r);
      const angle = u * thetaTotal;
      const currentR = (2 * Math.PI * r) / thetaTotal;
      const nx = currentR * Math.sin(angle);
      const nz = currentR * Math.cos(angle) - (currentR - r);
      pos.setXYZ(i, nx, y, nz);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// Helper: Cone Net Unfolding
function createConeNetPart(r, h, t) {
  const s = Math.sqrt(r * r + h * h);
  const sectorAngle = (2 * Math.PI * r) / s;
  const segs = 40;

  if (t < 0.05) {
    return new THREE.ConeGeometry(r, h, segs, 1, true);
  } else {
    const geo = new THREE.BufferGeometry();
    const vertices = [];
    const indices = [];
    const apexY = h * (1 - t);
    const apexZ = -s * t * 0.5;
    vertices.push(0, apexY, apexZ);

    const currentAngle = THREE.MathUtils.lerp(Math.PI * 2, sectorAngle, t);
    const currentRadius = THREE.MathUtils.lerp(r, s, t);
    const baseY = -h / 2 * (1 - t);

    for (let i = 0; i <= segs; i++) {
      const u = (i / segs) - 0.5;
      const theta = u * currentAngle;
      const x = currentRadius * Math.sin(theta);
      const z = apexZ + currentRadius * Math.cos(theta);
      vertices.push(x, baseY, z);
    }

    for (let i = 1; i <= segs; i++) {
      indices.push(0, i, i + 1);
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
}

// Build Model Engine (支持所有形状的 Split 左右劈开与 Unfold 展开)
function rebuildModel() {
  modelRoot.clear();
  const t = unfoldProgress;

  if (currentType === 'cube' || currentType === 'cuboid') {
    const l = p1, w = (currentType === 'cube') ? p1 : p2, h = (currentType === 'cube') ? p1 : p3;
    const yOffset = -h / 2 * (1 - t);

    if (t < 0.01 && splitDistance > 0) {
      const halfL = l / 2;
      const boxGeo = new THREE.BoxGeometry(halfL, h, w);
      const leftMaterials = [cutFaceMaterial, faceMaterial, faceMaterial, faceMaterial, faceMaterial, faceMaterial];
      const rightMaterials = [faceMaterial, cutFaceMaterial, faceMaterial, faceMaterial, faceMaterial, faceMaterial];

      const leftGroup = new THREE.Group();
      leftGroup.add(new THREE.Mesh(boxGeo, leftMaterials));
      leftGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edgeMaterial));
      leftGroup.position.set(-halfL / 2 - splitDistance / 2, yOffset + h / 2, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      rightGroup.add(new THREE.Mesh(boxGeo, rightMaterials));
      rightGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edgeMaterial));
      rightGroup.position.set(halfL / 2 + splitDistance / 2, yOffset + h / 2, 0);
      modelRoot.add(rightGroup);
    } else {
      const bottomGeo = new THREE.PlaneGeometry(l, w);
      bottomGeo.rotateX(-Math.PI / 2);
      const bottom = createOutlinedPart(bottomGeo);
      bottom.position.y = yOffset;
      modelRoot.add(bottom);

      const frontPivot = new THREE.Group();
      frontPivot.position.set(0, yOffset, w / 2);
      frontPivot.rotation.x = t * (Math.PI / 2);
      const frontGeo = new THREE.PlaneGeometry(l, h);
      frontGeo.translate(0, h / 2, 0);
      frontPivot.add(createOutlinedPart(frontGeo));
      modelRoot.add(frontPivot);

      const topPivot = new THREE.Group();
      topPivot.position.set(0, h, 0);
      topPivot.rotation.x = (1 - t) * (-Math.PI / 2);
      const topGeo = new THREE.PlaneGeometry(l, w);
      topGeo.translate(0, w / 2, 0);
      topPivot.add(createOutlinedPart(topGeo));
      frontPivot.add(topPivot);

      const backPivot = new THREE.Group();
      backPivot.position.set(0, yOffset, -w / 2);
      backPivot.rotation.x = -t * (Math.PI / 2);
      const backGeo = new THREE.PlaneGeometry(l, h);
      backGeo.translate(0, h / 2, 0);
      backPivot.add(createOutlinedPart(backGeo));
      modelRoot.add(backPivot);

      const leftPivot = new THREE.Group();
      leftPivot.position.set(-l / 2, yOffset, 0);
      leftPivot.rotation.z = t * (Math.PI / 2);
      const leftGeo = new THREE.PlaneGeometry(h, w);
      leftGeo.rotateX(-Math.PI / 2);
      leftGeo.rotateZ(-Math.PI / 2);
      leftGeo.translate(0, h / 2, 0);
      leftPivot.add(createOutlinedPart(leftGeo));
      modelRoot.add(leftPivot);

      const rightPivot = new THREE.Group();
      rightPivot.position.set(l / 2, yOffset, 0);
      rightPivot.rotation.z = -t * (Math.PI / 2);
      const rightGeo = new THREE.PlaneGeometry(h, w);
      rightGeo.rotateX(-Math.PI / 2);
      rightGeo.rotateZ(Math.PI / 2);
      rightGeo.translate(0, h / 2, 0);
      rightPivot.add(createOutlinedPart(rightGeo));
      modelRoot.add(rightPivot);
    }

  } else if (currentType === 'pyramid') {
    const a = p1, h = p3;
    const slant = Math.sqrt(h * h + (a / 2) * (a / 2));
    const yOffset = -h / 3 * (1 - t);

    if (t < 0.01 && splitDistance > 0) {
      // 四棱锥左右劈开（沿 X 轴切半）
      const halfA = a / 2;
      const pyrGeo = new THREE.ConeGeometry(Math.hypot(halfA, halfA), h, 4); // 简化近似或半个几何体
      // 用自定义半个四棱锥或平移
      const leftGroup = new THREE.Group();
      const leftMesh = new THREE.Mesh(new THREE.BoxGeometry(halfA, h, a), faceMaterial); // 演示切半
      leftGroup.add(leftMesh);
      leftGroup.position.set(-halfA/2 - splitDistance/2, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      const rightMesh = new THREE.Mesh(new THREE.BoxGeometry(halfA, h, a), faceMaterial);
      rightGroup.add(rightMesh);
      rightGroup.position.set(halfA/2 + splitDistance/2, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      const baseGeo = new THREE.PlaneGeometry(a, a);
      baseGeo.rotateX(-Math.PI / 2);
      const base = createOutlinedPart(baseGeo);
      base.position.y = yOffset;
      modelRoot.add(base);

      const beta = Math.atan2(a / 2, h); 
      const currentTilt = THREE.MathUtils.lerp(-beta, Math.PI / 2, t);
      const triGeo = createTriangleGeo(a, slant);

      const sides = [
        { pos: [0, yOffset, a / 2], rotY: 0 },
        { pos: [0, yOffset, -a / 2], rotY: Math.PI },
        { pos: [a / 2, yOffset, 0], rotY: Math.PI / 2 },
        { pos: [-a / 2, yOffset, 0], rotY: -Math.PI / 2 }
      ];

      sides.forEach(side => {
        const pivot = new THREE.Group();
        pivot.position.set(...side.pos);
        pivot.rotation.order = 'YXZ';
        pivot.rotation.y = side.rotY;
        pivot.rotation.x = currentTilt;
        pivot.add(createOutlinedPart(triGeo));
        modelRoot.add(pivot);
      });
    }

  } else if (currentType === 'triangular-prism') {
    const b = p1, len = p2, triH = p3;
    const yOffset = -triH / 3 * (1 - t);

    if (t < 0.01 && splitDistance > 0) {
      const halfB = b / 2;
      const leftGroup = new THREE.Group();
      leftGroup.add(new THREE.Mesh(new THREE.BoxGeometry(halfB, triH, len), faceMaterial));
      leftGroup.position.set(-halfB/2 - splitDistance/2, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      rightGroup.add(new THREE.Mesh(new THREE.BoxGeometry(halfB, triH, len), faceMaterial));
      rightGroup.position.set(halfB/2 + splitDistance/2, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      const sideEdge = Math.sqrt(triH * triH + (b / 2) * (b / 2));
      const baseAngle = Math.atan2(triH, b / 2);

      const bottomGeo = new THREE.PlaneGeometry(b, len);
      bottomGeo.rotateX(-Math.PI / 2);
      const bottom = createOutlinedPart(bottomGeo);
      bottom.position.y = yOffset;
      modelRoot.add(bottom);

      const leftWingPivot = new THREE.Group();
      leftWingPivot.position.set(-b / 2, yOffset, 0);
      leftWingPivot.rotation.z = -(1 - t) * (Math.PI - baseAngle);
      const leftWingGeo = new THREE.PlaneGeometry(sideEdge, len);
      leftWingGeo.rotateX(-Math.PI / 2);
      leftWingGeo.translate(-sideEdge / 2, 0, 0);
      leftWingPivot.add(createOutlinedPart(leftWingGeo));
      modelRoot.add(leftWingPivot);

      const rightWingPivot = new THREE.Group();
      rightWingPivot.position.set(b / 2, yOffset, 0);
      rightWingPivot.rotation.z = (1 - t) * (Math.PI - baseAngle);
      const rightWingGeo = new THREE.PlaneGeometry(sideEdge, len);
      rightWingGeo.rotateX(-Math.PI / 2);
      rightWingGeo.translate(sideEdge / 2, 0, 0);
      rightWingPivot.add(createOutlinedPart(rightWingGeo));
      modelRoot.add(rightWingPivot);

      const triGeo = createTriangleGeo(b, triH);
      const frontTriPivot = new THREE.Group();
      frontTriPivot.position.set(0, yOffset, len / 2);
      frontTriPivot.rotation.x = t * (Math.PI / 2);
      frontTriPivot.add(createOutlinedPart(triGeo));
      modelRoot.add(frontTriPivot);

      const backTriPivot = new THREE.Group();
      backTriPivot.position.set(0, yOffset, -len / 2);
      backTriPivot.rotation.x = -t * (Math.PI / 2);
      backTriPivot.add(createOutlinedPart(triGeo));
      modelRoot.add(backTriPivot);
    }

  } else if (currentType === 'cylinder') {
    const r = p1, h = p3;

    if (t < 0.01 && splitDistance > 0) {
      // 圆柱左右劈开
      const halfR = r;
      const leftGroup = new THREE.Group();
      leftGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(halfR, halfR, h, 16, 1, false, Math.PI/2, Math.PI), faceMaterial));
      leftGroup.position.set(-splitDistance/2, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      rightGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(halfR, halfR, h, 16, 1, false, -Math.PI/2, Math.PI), faceMaterial));
      rightGroup.position.set(splitDistance/2, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      const sideGeo = createUnrollingCylinderSide(r, h, t);
      const sideMesh = new THREE.Mesh(sideGeo, faceMaterial);
      modelRoot.add(sideMesh);

      const topPivot = new THREE.Group();
      topPivot.position.set(0, h / 2, r);
      topPivot.rotation.x = (1 - t) * (-Math.PI / 2);
      const circleGeo = new THREE.CircleGeometry(r, 32);
      circleGeo.translate(0, r, 0);
      topPivot.add(createOutlinedPart(circleGeo));
      modelRoot.add(topPivot);

      const bottomPivot = new THREE.Group();
      bottomPivot.position.set(0, -h / 2, r);
      bottomPivot.rotation.x = (1 - t) * (Math.PI / 2);
      const botCircleGeo = new THREE.CircleGeometry(r, 32);
      botCircleGeo.translate(0, -r, 0);
      bottomPivot.add(createOutlinedPart(botCircleGeo));
      modelRoot.add(bottomPivot);
    }

  } else if (currentType === 'cone') {
    const r = p1, h = p3;
    const s = Math.sqrt(r * r + h * h);

    if (t < 0.01 && splitDistance > 0) {
      // 圆锥左右劈开
      const leftGroup = new THREE.Group();
      leftGroup.add(new THREE.Mesh(new THREE.ConeGeometry(r, h, 16, 1, false, Math.PI/2, Math.PI), faceMaterial));
      leftGroup.position.set(-splitDistance/2, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      rightGroup.add(new THREE.Mesh(new THREE.ConeGeometry(r, h, 16, 1, false, -Math.PI/2, Math.PI), faceMaterial));
      rightGroup.position.set(splitDistance/2, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      const coneGeo = createConeNetPart(r, h, t);
      const coneMesh = new THREE.Mesh(coneGeo, faceMaterial);
      modelRoot.add(coneMesh);

      const basePivot = new THREE.Group();
      const posY = THREE.MathUtils.lerp(-h / 2, 0, t);
      const posZ = THREE.MathUtils.lerp(0, s * 0.5 + r, t);
      basePivot.position.set(0, posY, posZ);

      const rotX = THREE.MathUtils.lerp(-Math.PI / 2, 0, t);
      basePivot.rotation.set(rotX, 0, 0);

      const circleGeo = new THREE.CircleGeometry(r, 32);
      if (t > 0.01) {
        circleGeo.translate(0, r, 0);
      }

      basePivot.add(createOutlinedPart(circleGeo));
      modelRoot.add(basePivot);
    }

  } else if (currentType === 'sphere') {
    if (t < 0.01 && splitDistance > 0) {
      // 球体左右劈开
      const leftGroup = new THREE.Group();
      leftGroup.add(new THREE.Mesh(new THREE.SphereGeometry(p1, 16, 16, 0, Math.PI), faceMaterial));
      leftGroup.position.set(-splitDistance/2, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      rightGroup.add(new THREE.Mesh(new THREE.SphereGeometry(p1, 16, 16, Math.PI, Math.PI), faceMaterial));
      rightGroup.position.set(splitDistance/2, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      const sphereGeo = new THREE.SphereGeometry(p1, 24, 18);
      const sphereMesh = new THREE.Mesh(sphereGeo, faceMaterial);
      const wire = new THREE.LineSegments(new THREE.WireframeGeometry(sphereGeo), edgeMaterial);
      modelRoot.add(sphereMesh);
      modelRoot.add(wire);
    }
  }
}

// Update UI Layout & Parameters
function updateUIConfig() {
  const supportsNet = ['cube', 'cuboid', 'pyramid', 'triangular-prism', 'cylinder', 'cone'].includes(currentType);
  unfoldSliderGroup.style.display = supportsNet ? 'block' : 'none';
  unfoldBtn.style.opacity = supportsNet ? '1' : '0.4';
  unfoldBtn.style.pointerEvents = supportsNet ? 'auto' : 'none';

  // 允许所有形状显示 Split Separation 控件
  if (splitGroup) {
    splitGroup.style.display = 'block';
    splitLabel.innerHTML = `Split Separation (${currentType.toUpperCase()} Cut): <span id="splitVal" class="text-sky-400 font-bold">${splitDistance.toFixed(1)}</span>`;
  }

  if (currentType === 'cube') {
    labelParam1.innerHTML = `Side Length (a): <span id="val1">${p1.toFixed(1)}</span>`;
    groupParam2.style.display = 'none';
    groupParam3.style.display = 'none';
  } else if (currentType === 'cuboid') {
    labelParam1.innerHTML = `Length (l): <span id="val1">${p1.toFixed(1)}</span>`;
    labelParam2.innerHTML = `Width (w): <span id="val2">${p2.toFixed(1)}</span>`;
    labelParam3.innerHTML = `Height (h): <span id="val3">${p3.toFixed(1)}</span>`;
    groupParam2.style.display = 'block';
    groupParam3.style.display = 'block';
  } else if (currentType === 'sphere') {
    labelParam1.innerHTML = `Radius (r): <span id="val1">${p1.toFixed(1)}</span>`;
    groupParam2.style.display = 'none';
    groupParam3.style.display = 'none';
  } else if (currentType === 'cylinder' || currentType === 'cone') {
    labelParam1.innerHTML = `Radius (r): <span id="val1">${p1.toFixed(1)}</span>`;
    labelParam3.innerHTML = `Height (h): <span id="val3">${p3.toFixed(1)}</span>`;
    groupParam2.style.display = 'none';
    groupParam3.style.display = 'block';
  } else if (currentType === 'pyramid') {
    labelParam1.innerHTML = `Base Side (a): <span id="val1">${p1.toFixed(1)}</span>`;
    labelParam3.innerHTML = `Height (h): <span id="val3">${p3.toFixed(1)}</span>`;
    groupParam2.style.display = 'none';
    groupParam3.style.display = 'block';
  } else if (currentType === 'triangular-prism') {
    labelParam1.innerHTML = `Base Width (b): <span id="val1">${p1.toFixed(1)}</span>`;
    labelParam2.innerHTML = `Prism Length (len): <span id="val2">${p2.toFixed(1)}</span>`;
    labelParam3.innerHTML = `Base Height (h): <span id="val3">${p3.toFixed(1)}</span>`;
    groupParam2.style.display = 'block';
    groupParam3.style.display = 'block';
  }
}

// Update Formulas & Calculations
function updateMathAndLabels() {
  let volume = 0;
  let surfaceArea = 0;
  const isSplit = splitDistance > 0 && unfoldProgress < 0.01;

  if (currentType === 'cube') {
    volume = p1 * p1 * p1;
    const baseArea = 6 * p1 * p1;
    const extraCutFaces = isSplit ? 2 * (p1 * p1) : 0;
    surfaceArea = baseArea + extraCutFaces;

    if (isQuizMode) {
      formulaText.textContent = "Answers hidden. Click 'Show Answers' to verify!";
    } else if (isSplit) {
      statusText.textContent = `Status: Cube Split (+2 new cut faces!)`;
      formulaText.textContent = `Area = 6a² + 2a² = ${baseArea.toFixed(1)} + ${extraCutFaces.toFixed(1)} = ${surfaceArea.toFixed(2)}`;
    } else {
      statusText.textContent = `6 Faces, 12 Edges, 8 Vertices`;
      formulaText.textContent = `Volume = a³ = ${volume.toFixed(2)} | Area = 6a² = ${surfaceArea.toFixed(2)}`;
    }
  } else if (currentType === 'cuboid') {
    volume = p1 * p2 * p3;
    const baseArea = 2 * (p1 * p2 + p2 * p3 + p1 * p3);
    const extraCutFaces = isSplit ? 2 * (p2 * p3) : 0;
    surfaceArea = baseArea + extraCutFaces;
    if (!isQuizMode) {
      statusText.textContent = isSplit ? `Status: Cuboid Split (+2 cut faces)` : `6 Rectangular Faces`;
      formulaText.textContent = `Volume = lwh = ${volume.toFixed(2)} | Area = Base + 2(hw) = ${surfaceArea.toFixed(2)}`;
    }
  } else if (currentType === 'pyramid') {
    volume = (1 / 3) * p1 * p1 * p3;
    const slant = Math.sqrt(p3 * p3 + (p1 / 2) * (p1 / 2));
    surfaceArea = p1 * p1 + 2 * p1 * slant;
    if (!isQuizMode) {
      statusText.textContent = `5 Faces (1 Square + 4 Triangles)`;
      formulaText.textContent = `Volume = (1/3)a²h = ${volume.toFixed(2)} | Area = a² + 2as = ${surfaceArea.toFixed(2)}`;
    }
  } else if (currentType === 'triangular-prism') {
    const triArea = 0.5 * p1 * p3;
    volume = triArea * p2;
    const sideEdge = Math.sqrt(p3 * p3 + (p1 / 2) * (p1 / 2));
    surfaceArea = 2 * triArea + (p1 + 2 * sideEdge) * p2;
    if (!isQuizMode) {
      statusText.textContent = `5 Faces (2 Triangles + 3 Rectangles)`;
      formulaText.textContent = `Volume = (1/2)bh × len = ${volume.toFixed(2)} | Area = 2Tri + Sides = ${surfaceArea.toFixed(2)}`;
    }
  } else if (currentType === 'cylinder') {
    volume = Math.PI * p1 * p1 * p3;
    const baseArea = 2 * Math.PI * p1 * p3 + 2 * Math.PI * p1 * p1;
    const extraCutFaces = isSplit ? 2 * (p1 * p3) : 0; // 纵向切开增加2个矩形切面 (r * h)
    surfaceArea = baseArea + extraCutFaces;
    if (!isQuizMode) {
      statusText.textContent = isSplit ? `Status: Cylinder Split (+2 cut faces)` : `3 Faces (2 Circles + 1 Rectangle Net)`;
      formulaText.textContent = `Volume = πr²h = ${volume.toFixed(2)} | Area = Base + 2(rh) = ${surfaceArea.toFixed(2)}`;
    }
  } else if (currentType === 'cone') {
    volume = (1 / 3) * Math.PI * p1 * p1 * p3;
    const s = Math.sqrt(p1 * p1 + p3 * p3);
    surfaceArea = Math.PI * p1 * p1 + Math.PI * p1 * s;
    if (!isQuizMode) {
      statusText.textContent = `2 Faces (1 Circle + 1 Sector)`;
      formulaText.textContent = `Volume = (1/3)πr²h = ${volume.toFixed(2)} | Area = πr² + πrs = ${surfaceArea.toFixed(2)}`;
    }
  } else if (currentType === 'sphere') {
    volume = (4 / 3) * Math.PI * Math.pow(p1, 3);
    const baseArea = 4 * Math.PI * Math.pow(p1, 2);
    const extraCutFaces = isSplit ? Math.PI * Math.pow(p1, 2) : 0; // 切开增加一个大圆面 πr²
    surfaceArea = baseArea + extraCutFaces;
    if (!isQuizMode) {
      statusText.textContent = isSplit ? `Status: Sphere Cut in Half (+ circle area)` : `1 Curved Surface`;
      formulaText.textContent = `Volume = (4/3)πr³ = ${volume.toFixed(2)} | Area = 4πr² + πr² = ${surfaceArea.toFixed(2)}`;
    }
  }

  // Update DOM values
  document.getElementById('val1').textContent = p1.toFixed(1);
  if (groupParam2.style.display !== 'none') document.getElementById('val2').textContent = p2.toFixed(1);
  if (groupParam3.style.display !== 'none') document.getElementById('val3').textContent = p3.toFixed(1);

  if (isQuizMode) {
    volumeEl.textContent = "??? (Predict first!)";
    areaEl.textContent = "??? (Predict first!)";
  } else {
    volumeEl.textContent = volume.toFixed(2);
    areaEl.textContent = surfaceArea.toFixed(2);
  }
}

// Event Listeners
geometrySelect.addEventListener('change', (e) => {
  currentType = e.target.value;
  unfoldProgress = 0;
  targetUnfold = 0;
  unfoldSlider.value = 0;
  unfoldVal.textContent = "0%";
  splitDistance = 0;
  if (splitSlider) splitSlider.value = 0;
  if (splitVal) splitVal.textContent = "0.0";
  updateUIConfig();
  updateMathAndLabels();
  rebuildModel();
});

slider1.addEventListener('input', (e) => { p1 = parseFloat(e.target.value); updateMathAndLabels(); rebuildModel(); });
slider2.addEventListener('input', (e) => { p2 = parseFloat(e.target.value); updateMathAndLabels(); rebuildModel(); });
slider3.addEventListener('input', (e) => { p3 = parseFloat(e.target.value); updateMathAndLabels(); rebuildModel(); });

splitSlider.addEventListener('input', (e) => {
  splitDistance = parseFloat(e.target.value);
  splitVal.textContent = splitDistance.toFixed(1);
  rebuildModel();
  updateMathAndLabels();
});

unfoldSlider.addEventListener('input', (e) => {
  isAnimatingUnfold = false;
  unfoldProgress = parseFloat(e.target.value);
  targetUnfold = unfoldProgress;
  unfoldVal.textContent = `${Math.round(unfoldProgress * 100)}%`;
  unfoldBtn.textContent = unfoldProgress > 0.5 ? "📦 Fold 3D Shape" : "📦 Unfold Net";
  rebuildModel();
});

unfoldBtn.addEventListener('click', () => {
  targetUnfold = unfoldProgress < 0.5 ? 1 : 0;
  isAnimatingUnfold = true;
  unfoldBtn.textContent = targetUnfold === 1 ? "📦 Fold 3D Shape" : "📦 Unfold Net";
});

rotateBtn.addEventListener('click', () => {
  isRotating = !isRotating;
  rotateBtn.textContent = isRotating ? "Stop Rotation" : "Start Rotation";
});

quizBtn.addEventListener('click', () => {
  isQuizMode = !isQuizMode;
  quizBtn.textContent = isQuizMode ? "Show Answers" : "Hide Answers";
  quizBtn.style.background = isQuizMode ? "#d97706" : "#334155";
  updateMathAndLabels();
});

holoBtn.addEventListener('click', () => {
  isHologramMode = !isHologramMode;
  if (isHologramMode) {
    holoBtn.textContent = "Exit Hologram Mode";
    holoBtn.style.background = "#ef4444";
    scene.background = holoBgColor;
    gridHelper.visible = false;
    viewerHint.textContent = "Hologram Active: Place a 4-sided pyramid prism at the center of the screen.";
  } else {
    holoBtn.textContent = "Enable Hologram Mode";
    holoBtn.style.background = "#8b5cf6";
    scene.background = normalBgColor;
    gridHelper.visible = true;
    viewerHint.textContent = "Drag to rotate. Scroll to zoom.";
  }
});

resetBtn.addEventListener('click', () => {
  p1 = 2.0; p2 = 2.0; p3 = 2.0;
  slider1.value = 2; slider2.value = 2; slider3.value = 2;
  unfoldProgress = 0; targetUnfold = 0;
  unfoldSlider.value = 0; unfoldVal.textContent = "0%";
  splitDistance = 0;
  if (splitSlider) splitSlider.value = 0;
  if (splitVal) splitVal.textContent = "0.0";
  modelRoot.rotation.set(0, 0, 0);
  camera.position.set(4, 4, 6);
  controls.reset();
  updateUIConfig();
  updateMathAndLabels();
  rebuildModel();
});

window.addEventListener('resize', () => {
  const width = container.clientWidth;
  const height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

updateUIConfig();
updateMathAndLabels();
rebuildModel();

function renderViewport(cam, x, y, width, height) {
  renderer.setViewport(x, y, width, height);
  renderer.setScissor(x, y, width, height);
  renderer.render(scene, cam);
}

// Animation Loop
function animate() {
  requestAnimationFrame(animate);

  if (isAnimatingUnfold) {
    const diff = targetUnfold - unfoldProgress;
    if (Math.abs(diff) < 0.015) {
      unfoldProgress = targetUnfold;
      isAnimatingUnfold = false;
    } else {
      unfoldProgress += diff * 0.08;
    }
    unfoldSlider.value = unfoldProgress;
    unfoldVal.textContent = `${Math.round(unfoldProgress * 100)}%`;
    rebuildModel();
  }

  if (isRotating && splitDistance === 0) {
    modelRoot.rotation.y += 0.008;
  }

  const W = container.clientWidth;
  const H = container.clientHeight;

  if (!isHologramMode) {
    controls.update();
    renderViewport(camera, 0, 0, W, H);
  } else {
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.clear();

    const size = Math.min(W, H) / 3; 
    const centerX = W / 2;
    const centerY = H / 2;

    renderViewport(holoCamBottom, centerX - size / 2, centerY - size * 1.45, size, size);
    renderViewport(holoCamTop, centerX - size / 2, centerY + size * 0.45, size, size);
    renderViewport(holoCamLeft, centerX - size * 1.45, centerY - size / 2, size, size);
    renderViewport(holoCamRight, centerX + size * 0.45, centerY - size / 2, size, size);
  }
}
animate();
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// 1. Scene setup
const scene = new THREE.Scene();
const normalBgColor = new THREE.Color(0x080e19);
const holoBgColor = new THREE.Color(0x000000);
scene.background = normalBgColor;

// 2. Cameras setup
const container = document.getElementById('canvas-container');
const camera = new THREE.PerspectiveCamera(
  75,
  Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
  0.1,
  100
);
camera.position.set(5, 4.5, 7);

// 4 Hologram Cameras
const holoDistance = 7.5;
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
const gridHelper = new THREE.GridHelper(14, 14, 0x38bdf8, 0x1e293b);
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

const selectedFaceMaterial = new THREE.MeshStandardMaterial({
  color: 0xfbbf24,
  transparent: true,
  opacity: 0.92,
  roughness: 0.25,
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

function addOutlinedMesh(parentGroup, geometry, mat = faceMaterial) {
  const mesh = new THREE.Mesh(geometry, mat);
  const edges = new THREE.EdgesGeometry(geometry);
  const line = new THREE.LineSegments(edges, edgeMaterial);
  parentGroup.add(mesh);
  parentGroup.add(line);
}

// State - Single Mode
let appMode = 'single';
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

// State - Sandbox Lab Mode
let partIdCounter = 1;
let sandboxParts = [];
let selectedPartId = null;
const partGroupMap = new Map();

// Raycaster + Camera-facing Plane Drag State
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const dragPlane = new THREE.Plane();
const cameraNormal = new THREE.Vector3();
const hitPoint = new THREE.Vector3();
const startHitPoint = new THREE.Vector3();
const startPartPos = new THREE.Vector3();
let draggingPartId = null;

const modelRoot = new THREE.Group();
scene.add(modelRoot);

// DOM Elements
const modeToggleBtn = document.getElementById('modeToggleBtn');
const quizToggleBtn = document.getElementById('quizToggleBtn');
const quickQuizCard = document.getElementById('quickQuizCard');
const singleModePanel = document.getElementById('singleModePanel');
const sandboxModePanel = document.getElementById('sandboxModePanel');

const geometrySelect = document.getElementById('geometrySelect');
const slider1 = document.getElementById('slider1');
const slider2 = document.getElementById('slider2');
const slider3 = document.getElementById('slider3');
const input1 = document.getElementById('input1');
const input2 = document.getElementById('input2');
const input3 = document.getElementById('input3');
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

const sandboxAddSelect = document.getElementById('sandboxAddSelect');
const addSandboxPartBtn = document.getElementById('addSandboxPartBtn');
const clearLabBtn = document.getElementById('clearLabBtn');
const sandboxPartsList = document.getElementById('sandboxPartsList');
const selectedPartTitle = document.getElementById('selectedPartTitle');
const snapAboveBtn = document.getElementById('snapAboveBtn');
const alignCenterBtn = document.getElementById('alignCenterBtn');
const deletePartBtn = document.getElementById('deletePartBtn');
const rotate90Btn = document.getElementById('rotate90Btn');

const labDimRow1 = document.getElementById('labDimRow1');
const labDimRow2 = document.getElementById('labDimRow2');
const labDimRow3 = document.getElementById('labDimRow3');
const labDimLabel1 = document.getElementById('labDimLabel1');
const labDimLabel2 = document.getElementById('labDimLabel2');
const labDimLabel3 = document.getElementById('labDimLabel3');
const labDimInput1 = document.getElementById('labDimInput1');
const labDimInput2 = document.getElementById('labDimInput2');
const labDimInput3 = document.getElementById('labDimInput3');
const labPosX = document.getElementById('labPosX');
const labPosY = document.getElementById('labPosY');
const labPosZ = document.getElementById('labPosZ');

const volumeLabel = document.getElementById('volumeLabel');
const areaLabel = document.getElementById('areaLabel');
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
const splitLabel = splitGroup.querySelector('label');

// KaTeX Safe Renderer Helper
function renderTex(texString) {
  if (window.katex && typeof window.katex.renderToString === 'function') {
    return window.katex.renderToString(texString, {
      throwOnError: false,
      displayMode: false
    });
  }
  return `<span>${texString}</span>`;
}

function buildFormulaCardHTML(volFormulaTex, volSubTex, areaFormulaTex, areaSubTex) {
  return `
    <div style="background: rgba(15, 23, 42, 0.72); padding: 8px 10px; border-radius: 6px; border: 1px solid #334155;">
      <div style="font-size: 0.68rem; color: #94a3b8; margin-bottom: 3px;">VOLUME</div>
      <div style="color: #e2e8f0; margin-bottom: 2px; font-size: 0.85rem;">${renderTex(volFormulaTex)}</div>
      <div style="color: #7dd3fc; font-size: 0.8rem;">${renderTex(volSubTex)}</div>
    </div>
    <div style="background: rgba(15, 23, 42, 0.72); padding: 8px 10px; border-radius: 6px; border: 1px solid #334155;">
      <div style="font-size: 0.68rem; color: #94a3b8; margin-bottom: 3px;">SURFACE AREA</div>
      <div style="color: #e2e8f0; margin-bottom: 2px; font-size: 0.85rem;">${renderTex(areaFormulaTex)}</div>
      <div style="color: #6ee7b7; font-size: 0.8rem;">${renderTex(areaSubTex)}</div>
    </div>
  `;
}

function clampParam(rawValue, fallback = 2.0) {
  const num = parseFloat(rawValue);
  if (Number.isNaN(num)) return fallback;
  return Math.min(10, Math.max(0.5, num));
}

function syncParameterControls(index, value, updateInputField = true) {
  const rounded = Number(value.toFixed(2));
  if (index === 1) {
    p1 = rounded;
    if (slider1) slider1.value = Math.min(10, Math.max(0.5, rounded));
    if (input1 && updateInputField) input1.value = rounded.toFixed(1);
  } else if (index === 2) {
    p2 = rounded;
    if (slider2) slider2.value = Math.min(10, Math.max(0.5, rounded));
    if (input2 && updateInputField) input2.value = rounded.toFixed(1);
  } else if (index === 3) {
    p3 = rounded;
    if (slider3) slider3.value = Math.min(10, Math.max(0.5, rounded));
    if (input3 && updateInputField) input3.value = rounded.toFixed(1);
  }
}

// Geometry Builders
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

function createHalfPyramidGeo(a, h, side = 'right') {
  const sign = side === 'right' ? 1 : -1;
  const halfA = a / 2;
  const apex = [0, h, 0];
  const baseA = [0, 0, -halfA];
  const baseB = [sign * halfA, 0, -halfA];
  const baseC = [sign * halfA, 0, halfA];
  const baseD = [0, 0, halfA];

  const triangles = side === 'right'
    ? [
        [baseA, baseC, baseB],
        [baseA, baseD, baseC],
        [baseB, baseC, apex],
        [baseD, apex, baseC],
        [baseA, baseB, apex],
        [baseA, apex, baseD]
      ]
    : [
        [baseA, baseB, baseC],
        [baseA, baseC, baseD],
        [baseB, apex, baseC],
        [baseD, baseC, apex],
        [baseA, apex, baseB],
        [baseA, baseD, apex]
      ];

  const positions = [];
  for (const tri of triangles) {
    for (const pt of tri) {
      positions.push(pt[0], pt[1], pt[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createHalfTriangularPrismGeo(b, len, triH, side = 'right') {
  const sign = side === 'right' ? 1 : -1;
  const halfB = b / 2;
  const halfL = len / 2;

  const p0 = [0, 0, -halfL];
  const p1 = [sign * halfB, 0, -halfL];
  const p2 = [0, triH, -halfL];

  const q0 = [0, 0, halfL];
  const q1 = [sign * halfB, 0, halfL];
  const q2 = [0, triH, halfL];

  const triangles = side === 'right'
    ? [
        [q0, q1, q2],
        [p0, p2, p1],
        [p0, p1, q1],
        [p0, q1, q0],
        [p1, p2, q2],
        [p1, q2, q1],
        [p0, q0, q2],
        [p0, q2, p2]
      ]
    : [
        [q0, q2, q1],
        [p0, p1, p2],
        [p0, q1, p1],
        [p0, q0, q1],
        [p1, q2, p2],
        [p1, q1, q2],
        [p0, q2, q0],
        [p0, p2, q2]
      ];

  const positions = [];
  for (const tri of triangles) {
    for (const pt of tri) {
      positions.push(pt[0], pt[1], pt[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createHalfCircleGeo(r, segs = 24, side = 'right') {
  const geo = new THREE.BufferGeometry();
  const vertices = [];
  const startAngle = side === 'right' ? -Math.PI / 2 : Math.PI / 2;
  const endAngle = side === 'right' ? Math.PI / 2 : (3 * Math.PI) / 2;

  for (let i = 0; i < segs; i++) {
    const a0 = THREE.MathUtils.lerp(startAngle, endAngle, i / segs);
    const a1 = THREE.MathUtils.lerp(startAngle, endAngle, (i + 1) / segs);
    const x0 = r * Math.cos(a0);
    const z0 = r * Math.sin(a0);
    const x1 = r * Math.cos(a1);
    const z1 = r * Math.sin(a1);

    if (side === 'right') {
      vertices.push(0, 0, 0, x1, 0, z1, x0, 0, z0);
    } else {
      vertices.push(0, 0, 0, x0, 0, z0, x1, 0, z1);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return geo;
}

function createHalfVerticalDiskGeo(r, segs = 24, side = 'right') {
  const geo = new THREE.BufferGeometry();
  const vertices = [];
  for (let i = 0; i < segs; i++) {
    const a0 = THREE.MathUtils.lerp(0, Math.PI, i / segs);
    const a1 = THREE.MathUtils.lerp(0, Math.PI, (i + 1) / segs);
    const y0 = r * Math.sin(a0);
    const z0 = -r * Math.cos(a0);
    const y1 = r * Math.sin(a1);
    const z1 = -r * Math.cos(a1);

    if (side === 'right') {
      vertices.push(0, 0, 0, 0, y0, z0, 0, y1, z1);
    } else {
      vertices.push(0, 0, 0, 0, y1, z1, 0, y0, z0);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  return geo;
}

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

function createConeNetPart(r, h, t) {
  const s = Math.sqrt(r * r + h * h);
  const sectorAngle = (2 * Math.PI * r) / s;
  const segs = 40;

  if (t < 0.05) {
    return new THREE.ConeGeometry(r, h, segs, 1, true);
  }
  const geo = new THREE.BufferGeometry();
  const vertices = [];
  const indices = [];
  const apexY = h * (1 - t);
  const apexZ = -s * t * 0.5;
  vertices.push(0, apexY, apexZ);

  const currentAngle = THREE.MathUtils.lerp(Math.PI * 2, sectorAngle, t);
  const currentRadius = THREE.MathUtils.lerp(r, s, t);
  const baseY = (-h / 2) * (1 - t);

  for (let i = 0; i <= segs; i++) {
    const u = i / segs - 0.5;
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

// Sandbox Lab Helpers
function createSandboxShapeGroup(part, isSelected) {
  const group = new THREE.Group();
  const mat = isSelected ? selectedFaceMaterial : faceMaterial;
  const { type, p1: a1, p2: a2, p3: a3 } = part;

  if (type === 'cube') {
    addOutlinedMesh(group, new THREE.BoxGeometry(a1, a1, a1), mat);
  } else if (type === 'cuboid') {
    addOutlinedMesh(group, new THREE.BoxGeometry(a1, a3, a2), mat);
  } else if (type === 'cylinder') {
    addOutlinedMesh(group, new THREE.CylinderGeometry(a1, a1, a3, 28, 1, false), mat);
  } else if (type === 'cone') {
    const geo = new THREE.ConeGeometry(a1, a3, 28, 1, false);
    geo.rotateX(Math.PI);
    addOutlinedMesh(group, geo, mat);
  } else if (type === 'pyramid') {
    const geo = new THREE.ConeGeometry(a1 * 0.7071, a3, 4, 1, false);
    geo.rotateY(Math.PI / 4);
    addOutlinedMesh(group, geo, mat);
  } else if (type === 'triangular-prism') {
    const triShape = new THREE.Shape();
    triShape.moveTo(-a1 / 2, -a3 / 3);
    triShape.lineTo(a1 / 2, -a3 / 3);
    triShape.lineTo(0, (2 * a3) / 3);
    triShape.closePath();
    const extrudeGeo = new THREE.ExtrudeGeometry(triShape, { depth: a2, bevelEnabled: false });
    extrudeGeo.translate(0, 0, -a2 / 2);
    addOutlinedMesh(group, extrudeGeo, mat);
  } else if (type === 'sphere') {
    addOutlinedMesh(group, new THREE.SphereGeometry(a1, 24, 18), mat);
  } else if (type === 'hemisphere') {
    const hemiGeo = new THREE.SphereGeometry(a1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    hemiGeo.translate(0, -a1 * 0.25, 0);
    const capGeo = new THREE.CircleGeometry(a1, 24);
    capGeo.rotateX(Math.PI / 2);
    capGeo.translate(0, -a1 * 0.25, 0);
    addOutlinedMesh(group, hemiGeo, mat);
    addOutlinedMesh(group, capGeo, mat);
  }

  group.position.set(part.pos.x, part.pos.y, part.pos.z);
  group.rotation.set(part.rot?.x || 0, part.rot?.y || 0, part.rot?.z || 0);
  group.userData.partId = part.id;
  group.traverse((child) => {
    child.userData.partId = part.id;
  });

  return group;
}

function resolveHitPartId(obj) {
  let curr = obj;
  while (curr) {
    if (curr.userData && typeof curr.userData.partId === 'number') {
      return curr.userData.partId;
    }
    curr = curr.parent;
  }
  return null;
}

function getPartApproxHeight(part) {
  if (part.type === 'cube') return part.p1;
  if (part.type === 'cuboid' || part.type === 'cylinder' || part.type === 'cone' || part.type === 'pyramid') {
    return part.p3;
  }
  if (part.type === 'triangular-prism') return part.p3;
  if (part.type === 'sphere') return part.p1 * 2;
  if (part.type === 'hemisphere') return part.p1;
  return 2;
}

function getPartMetrics(part) {
  const { type, p1: x1, p2: x2, p3: x3 } = part;
  if (type === 'cube') {
    const vol = Math.pow(x1, 3);
    const area = 6 * x1 * x1;
    return { name: 'Cube', vol, area, volTex: `V = ${x1.toFixed(1)}^3 = ${vol.toFixed(2)}`, areaTex: `SA = 6(${x1.toFixed(1)})^2 = ${area.toFixed(2)}` };
  }
  if (type === 'cuboid') {
    const vol = x1 * x2 * x3;
    const area = 2 * (x1 * x2 + x2 * x3 + x1 * x3);
    return { name: 'Cuboid', vol, area, volTex: `V = ${x1.toFixed(1)} \\times ${x2.toFixed(1)} \\times ${x3.toFixed(1)} = ${vol.toFixed(2)}`, areaTex: `SA = ${area.toFixed(2)}` };
  }
  if (type === 'cylinder') {
    const vol = Math.PI * x1 * x1 * x3;
    const area = 2 * Math.PI * x1 * x1 + 2 * Math.PI * x1 * x3;
    return { name: 'Cylinder', vol, area, volTex: `V = \\pi(${x1.toFixed(1)})^2(${x3.toFixed(1)}) = ${vol.toFixed(2)}`, areaTex: `SA = ${area.toFixed(2)}` };
  }
  if (type === 'cone') {
    const s = Math.sqrt(x1 * x1 + x3 * x3);
    const vol = (1 / 3) * Math.PI * x1 * x1 * x3;
    const area = Math.PI * x1 * x1 + Math.PI * x1 * s;
    return { name: 'Cone', vol, area, volTex: `V = \\frac{1}{3}\\pi(${x1.toFixed(1)})^2(${x3.toFixed(1)}) = ${vol.toFixed(2)}`, areaTex: `SA = ${area.toFixed(2)}` };
  }
  if (type === 'pyramid') {
    const s = Math.sqrt(x3 * x3 + (x1 / 2) * (x1 / 2));
    const vol = (1 / 3) * x1 * x1 * x3;
    const area = x1 * x1 + 2 * x1 * s;
    return { name: 'Pyramid', vol, area, volTex: `V = \\frac{1}{3}(${x1.toFixed(1)})^2(${x3.toFixed(1)}) = ${vol.toFixed(2)}`, areaTex: `SA = ${area.toFixed(2)}` };
  }
  if (type === 'triangular-prism') {
    const s = Math.sqrt(x3 * x3 + (x1 / 2) * (x1 / 2));
    const vol = 0.5 * x1 * x3 * x2;
    const area = x1 * x3 + (x1 + 2 * s) * x2;
    return { name: 'Tri. Prism', vol, area, volTex: `V = \\frac{1}{2}(${x1.toFixed(1)})(${x3.toFixed(1)})(${x2.toFixed(1)}) = ${vol.toFixed(2)}`, areaTex: `SA = ${area.toFixed(2)}` };
  }
  if (type === 'sphere') {
    const vol = (4 / 3) * Math.PI * Math.pow(x1, 3);
    const area = 4 * Math.PI * Math.pow(x1, 2);
    return { name: 'Sphere', vol, area, volTex: `V = \\frac{4}{3}\\pi(${x1.toFixed(1)})^3 = ${vol.toFixed(2)}`, areaTex: `SA = ${area.toFixed(2)}` };
  }
  const vol = (2 / 3) * Math.PI * Math.pow(x1, 3);
  const area = 3 * Math.PI * Math.pow(x1, 2);
  return { name: 'Hemisphere', vol, area, volTex: `V = \\frac{2}{3}\\pi(${x1.toFixed(1)})^3 = ${vol.toFixed(2)}`, areaTex: `SA = ${area.toFixed(2)}` };
}

function loadSandboxPreset(presetName) {
  sandboxParts = [];
  partIdCounter = 1;

  if (presetName === 'icecream') {
    sandboxParts = [
      { id: partIdCounter++, label: 'Cone Cup', type: 'cone', p1: 1.5, p2: 2.0, p3: 2.4, pos: { x: 0, y: -0.6, z: 0 }, rot: { x: 0, y: 0, z: 0 } },
      { id: partIdCounter++, label: 'Scoop', type: 'hemisphere', p1: 1.5, p2: 2.0, p3: 2.0, pos: { x: 0, y: 0.95, z: 0 }, rot: { x: 0, y: 0, z: 0 } }
    ];
  } else if (presetName === 'rocket') {
    sandboxParts = [
      { id: partIdCounter++, label: 'Body', type: 'cylinder', p1: 1.4, p2: 2.0, p3: 2.4, pos: { x: 0, y: -0.6, z: 0 }, rot: { x: 0, y: 0, z: 0 } },
      { id: partIdCounter++, label: 'Nose Cone', type: 'cone', p1: 1.4, p2: 2.0, p3: 1.8, pos: { x: 0, y: 1.5, z: 0 }, rot: { x: Math.PI, y: 0, z: 0 } }
    ];
  } else if (presetName === 'house') {
    sandboxParts = [
      { id: partIdCounter++, label: 'Base Cube', type: 'cube', p1: 2.2, p2: 2.2, p3: 2.2, pos: { x: 0, y: -0.9, z: 0 }, rot: { x: 0, y: 0, z: 0 } },
      { id: partIdCounter++, label: 'Roof', type: 'pyramid', p1: 2.2, p2: 2.2, p3: 1.6, pos: { x: 0, y: 1.0, z: 0 }, rot: { x: 0, y: 0, z: 0 } }
    ];
  }

  selectedPartId = sandboxParts.length > 0 ? sandboxParts[sandboxParts.length - 1].id : null;
  renderSandboxUI();
  updateMathAndLabels();
  rebuildModel();
}

function addSandboxPart(type = 'hemisphere') {
  const id = partIdCounter++;
  const indexNum = sandboxParts.length + 1;
  sandboxParts.push({
    id,
    label: `Part ${indexNum}`,
    type,
    p1: 1.5,
    p2: 2.0,
    p3: 2.0,
    pos: {
      x: Number(((Math.random() - 0.5) * 1.5).toFixed(1)),
      y: Number((sandboxParts.length * 0.8).toFixed(1)),
      z: 0
    },
    rot: { x: 0, y: 0, z: 0 }
  });
  selectedPartId = id;
  renderSandboxUI();
  updateMathAndLabels();
  rebuildModel();
}

function getSelectedPart() {
  return sandboxParts.find((p) => p.id === selectedPartId) || null;
}

function renderSandboxUI() {
  sandboxPartsList.innerHTML = '';
  sandboxParts.forEach((part) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isSel = part.id === selectedPartId;
    btn.className = 'btn';
    btn.textContent = `${part.label} (${part.type})`;
    btn.style.borderColor = isSel ? '#fbbf24' : '#475569';
    btn.style.color = isSel ? '#fde68a' : '#e2e8f0';
    btn.addEventListener('click', () => {
      selectedPartId = part.id;
      renderSandboxUI();
      updateMathAndLabels();
      rebuildModel();
    });
    sandboxPartsList.appendChild(btn);
  });

  const active = getSelectedPart();
  if (!active) {
    selectedPartTitle.textContent = 'No shape selected';
    labDimRow1.style.display = 'none';
    labDimRow2.style.display = 'none';
    labDimRow3.style.display = 'none';
    return;
  }

  if (!active.rot) active.rot = { x: 0, y: 0, z: 0 };
  selectedPartTitle.textContent = `${active.label} — ${active.type.toUpperCase()}`;

  if (active.type === 'cube') {
    labDimLabel1.textContent = 'Side (a):';
    labDimRow1.style.display = 'flex';
    labDimRow2.style.display = 'none';
    labDimRow3.style.display = 'none';
  } else if (active.type === 'cuboid') {
    labDimLabel1.textContent = 'Length (l):';
    labDimLabel2.textContent = 'Width (w):';
    labDimLabel3.textContent = 'Height (h):';
    labDimRow1.style.display = 'flex';
    labDimRow2.style.display = 'flex';
    labDimRow3.style.display = 'flex';
  } else if (active.type === 'sphere' || active.type === 'hemisphere') {
    labDimLabel1.textContent = 'Radius (r):';
    labDimRow1.style.display = 'flex';
    labDimRow2.style.display = 'none';
    labDimRow3.style.display = 'none';
  } else if (active.type === 'cylinder' || active.type === 'cone' || active.type === 'pyramid') {
    labDimLabel1.textContent = active.type === 'pyramid' ? 'Base (a):' : 'Radius (r):';
    labDimLabel3.textContent = 'Height (h):';
    labDimRow1.style.display = 'flex';
    labDimRow2.style.display = 'none';
    labDimRow3.style.display = 'flex';
  } else if (active.type === 'triangular-prism') {
    labDimLabel1.textContent = 'Base (b):';
    labDimLabel2.textContent = 'Length (L):';
    labDimLabel3.textContent = 'Height (h):';
    labDimRow1.style.display = 'flex';
    labDimRow2.style.display = 'flex';
    labDimRow3.style.display = 'flex';
  }

  labDimInput1.value = active.p1;
  labDimInput2.value = active.p2;
  labDimInput3.value = active.p3;
  labPosX.value = active.pos.x;
  labPosY.value = active.pos.y;
  labPosZ.value = active.pos.z;
}

// Build Model Engine
function rebuildModel() {
  modelRoot.clear();
  partGroupMap.clear();

  if (appMode === 'sandbox') {
    sandboxParts.forEach((part) => {
      const partGroup = createSandboxShapeGroup(part, part.id === selectedPartId);
      partGroupMap.set(part.id, partGroup);
      modelRoot.add(partGroup);
    });
    return;
  }

  const t = unfoldProgress;
  const halfGap = splitDistance / 2;

  if (currentType === 'cube' || currentType === 'cuboid') {
    const l = p1;
    const w = currentType === 'cube' ? p1 : p2;
    const h = currentType === 'cube' ? p1 : p3;
    const yOffset = (-h / 2) * (1 - t);

    if (t < 0.01 && splitDistance > 0) {
      const halfL = l / 2;
      const boxGeo = new THREE.BoxGeometry(halfL, h, w);
      const leftMaterials = [cutFaceMaterial, faceMaterial, faceMaterial, faceMaterial, faceMaterial, faceMaterial];
      const rightMaterials = [faceMaterial, cutFaceMaterial, faceMaterial, faceMaterial, faceMaterial, faceMaterial];

      const leftGroup = new THREE.Group();
      addOutlinedMesh(leftGroup, boxGeo, leftMaterials);
      leftGroup.position.set(-halfL / 2 - halfGap, yOffset + h / 2, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      addOutlinedMesh(rightGroup, boxGeo, rightMaterials);
      rightGroup.position.set(halfL / 2 + halfGap, yOffset + h / 2, 0);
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
    const a = p1;
    const h = p3;
    const slant = Math.sqrt(h * h + (a / 2) * (a / 2));
    const yOffset = (-h / 3) * (1 - t);

    if (t < 0.01 && splitDistance > 0) {
      const leftGeo = createHalfPyramidGeo(a, h, 'left');
      const rightGeo = createHalfPyramidGeo(a, h, 'right');
      const cutCapGeo = new THREE.BufferGeometry();
      cutCapGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -a / 2, 0, h, 0, 0, 0, a / 2], 3));
      cutCapGeo.computeVertexNormals();

      const leftGroup = new THREE.Group();
      addOutlinedMesh(leftGroup, leftGeo, faceMaterial);
      addOutlinedMesh(leftGroup, cutCapGeo, cutFaceMaterial);
      leftGroup.position.set(-halfGap, -h / 2, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      addOutlinedMesh(rightGroup, rightGeo, faceMaterial);
      addOutlinedMesh(rightGroup, cutCapGeo, cutFaceMaterial);
      rightGroup.position.set(halfGap, -h / 2, 0);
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

      [
        { pos: [0, yOffset, a / 2], rotY: 0 },
        { pos: [0, yOffset, -a / 2], rotY: Math.PI },
        { pos: [a / 2, yOffset, 0], rotY: Math.PI / 2 },
        { pos: [-a / 2, yOffset, 0], rotY: -Math.PI / 2 }
      ].forEach((side) => {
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
    const b = p1;
    const len = p2;
    const triH = p3;
    const yOffset = (-triH / 3) * (1 - t);

    if (t < 0.01 && splitDistance > 0) {
      const leftGeo = createHalfTriangularPrismGeo(b, len, triH, 'left');
      const rightGeo = createHalfTriangularPrismGeo(b, len, triH, 'right');
      const cutFaceGeo = new THREE.PlaneGeometry(len, triH);
      cutFaceGeo.rotateY(Math.PI / 2);
      cutFaceGeo.translate(0, triH / 2, 0);

      const leftGroup = new THREE.Group();
      addOutlinedMesh(leftGroup, leftGeo, faceMaterial);
      addOutlinedMesh(leftGroup, cutFaceGeo, cutFaceMaterial);
      leftGroup.position.set(-halfGap, -triH / 2, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      addOutlinedMesh(rightGroup, rightGeo, faceMaterial);
      addOutlinedMesh(rightGroup, cutFaceGeo, cutFaceMaterial);
      rightGroup.position.set(halfGap, -triH / 2, 0);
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
    const r = p1;
    const h = p3;

    if (t < 0.01 && splitDistance > 0) {
      const leftCurvedGeo = new THREE.CylinderGeometry(r, r, h, 24, 1, true, Math.PI, Math.PI);
      const rightCurvedGeo = new THREE.CylinderGeometry(r, r, h, 24, 1, true, 0, Math.PI);
      const leftCapGeo = new THREE.CircleGeometry(r, 24, Math.PI / 2, Math.PI);
      const rightCapGeo = new THREE.CircleGeometry(r, 24, -Math.PI / 2, Math.PI);
      const cutRectGeo = new THREE.PlaneGeometry(2 * r, h);
      cutRectGeo.rotateY(Math.PI / 2);

      const leftGroup = new THREE.Group();
      addOutlinedMesh(leftGroup, leftCurvedGeo, faceMaterial);
      const leftTopCap = createOutlinedPart(leftCapGeo, faceMaterial);
      leftTopCap.position.y = h / 2;
      leftTopCap.rotation.x = -Math.PI / 2;
      const leftBotCap = createOutlinedPart(leftCapGeo, faceMaterial);
      leftBotCap.position.y = -h / 2;
      leftBotCap.rotation.x = Math.PI / 2;
      leftGroup.add(leftTopCap, leftBotCap);
      addOutlinedMesh(leftGroup, cutRectGeo, cutFaceMaterial);
      leftGroup.position.set(-halfGap, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      addOutlinedMesh(rightGroup, rightCurvedGeo, faceMaterial);
      const rightTopCap = createOutlinedPart(rightCapGeo, faceMaterial);
      rightTopCap.position.y = h / 2;
      rightTopCap.rotation.x = -Math.PI / 2;
      const rightBotCap = createOutlinedPart(rightCapGeo, faceMaterial);
      rightBotCap.position.y = -h / 2;
      rightBotCap.rotation.x = Math.PI / 2;
      rightGroup.add(rightTopCap, rightBotCap);
      addOutlinedMesh(rightGroup, cutRectGeo, cutFaceMaterial);
      rightGroup.position.set(halfGap, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      modelRoot.add(new THREE.Mesh(createUnrollingCylinderSide(r, h, t), faceMaterial));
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
    const r = p1;
    const h = p3;
    const s = Math.sqrt(r * r + h * h);

    if (t < 0.01 && splitDistance > 0) {
      const leftConeGeo = new THREE.ConeGeometry(r, h, 24, 1, true, Math.PI, Math.PI);
      const rightConeGeo = new THREE.ConeGeometry(r, h, 24, 1, true, 0, Math.PI);
      const leftBaseCap = new THREE.CircleGeometry(r, 24, Math.PI / 2, Math.PI);
      const rightBaseCap = new THREE.CircleGeometry(r, 24, -Math.PI / 2, Math.PI);
      const cutTriGeo = new THREE.BufferGeometry();
      cutTriGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, h / 2, 0, 0, -h / 2, r, 0, -h / 2, -r], 3));
      cutTriGeo.computeVertexNormals();

      const leftGroup = new THREE.Group();
      addOutlinedMesh(leftGroup, leftConeGeo, faceMaterial);
      const leftBaseMesh = createOutlinedPart(leftBaseCap, faceMaterial);
      leftBaseMesh.position.y = -h / 2;
      leftBaseMesh.rotation.x = Math.PI / 2;
      leftGroup.add(leftBaseMesh);
      addOutlinedMesh(leftGroup, cutTriGeo, cutFaceMaterial);
      leftGroup.position.set(-halfGap, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      addOutlinedMesh(rightGroup, rightConeGeo, faceMaterial);
      const rightBaseMesh = createOutlinedPart(rightBaseCap, faceMaterial);
      rightBaseMesh.position.y = -h / 2;
      rightBaseMesh.rotation.x = Math.PI / 2;
      rightGroup.add(rightBaseMesh);
      addOutlinedMesh(rightGroup, cutTriGeo, cutFaceMaterial);
      rightGroup.position.set(halfGap, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      modelRoot.add(new THREE.Mesh(createConeNetPart(r, h, t), faceMaterial));
      const basePivot = new THREE.Group();
      basePivot.position.set(0, THREE.MathUtils.lerp(-h / 2, 0, t), THREE.MathUtils.lerp(0, s * 0.5 + r, t));
      basePivot.rotation.set(THREE.MathUtils.lerp(-Math.PI / 2, 0, t), 0, 0);
      const circleGeo = new THREE.CircleGeometry(r, 32);
      if (t > 0.01) circleGeo.translate(0, r, 0);
      basePivot.add(createOutlinedPart(circleGeo));
      modelRoot.add(basePivot);
    }
  } else if (currentType === 'sphere') {
    const r = p1;
    if (t < 0.01 && splitDistance > 0) {
      const hemiGeo = new THREE.SphereGeometry(r, 24, 18, 0, Math.PI);
      const cutCircleGeo = new THREE.CircleGeometry(r, 24);

      const leftGroup = new THREE.Group();
      const leftHemi = new THREE.Mesh(hemiGeo, faceMaterial);
      leftHemi.rotation.y = -Math.PI / 2;
      const leftWire = new THREE.LineSegments(new THREE.WireframeGeometry(hemiGeo), edgeMaterial);
      leftWire.rotation.y = -Math.PI / 2;
      const leftCap = createOutlinedPart(cutCircleGeo, cutFaceMaterial);
      leftCap.rotation.y = Math.PI / 2;
      leftGroup.add(leftHemi, leftWire, leftCap);
      leftGroup.position.set(-halfGap, 0, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      const rightHemi = new THREE.Mesh(hemiGeo, faceMaterial);
      rightHemi.rotation.y = Math.PI / 2;
      const rightWire = new THREE.LineSegments(new THREE.WireframeGeometry(hemiGeo), edgeMaterial);
      rightWire.rotation.y = Math.PI / 2;
      const rightCap = createOutlinedPart(cutCircleGeo, cutFaceMaterial);
      rightCap.rotation.y = -Math.PI / 2;
      rightGroup.add(rightHemi, rightWire, rightCap);
      rightGroup.position.set(halfGap, 0, 0);
      modelRoot.add(rightGroup);
    } else {
      const sphereGeo = new THREE.SphereGeometry(r, 24, 18);
      modelRoot.add(new THREE.Mesh(sphereGeo, faceMaterial));
      modelRoot.add(new THREE.LineSegments(new THREE.WireframeGeometry(sphereGeo), edgeMaterial));
    }
  } else if (currentType === 'hemisphere') {
    const r = p1;
    const baseY = -r * 0.25;

    if (splitDistance > 0) {
      const leftDomeGeo = new THREE.SphereGeometry(r, 24, 14, -Math.PI / 2, Math.PI, 0, Math.PI / 2);
      const rightDomeGeo = new THREE.SphereGeometry(r, 24, 14, Math.PI / 2, Math.PI, 0, Math.PI / 2);
      const leftBaseGeo = createHalfCircleGeo(r, 24, 'left');
      const rightBaseGeo = createHalfCircleGeo(r, 24, 'right');
      const leftCutGeo = createHalfVerticalDiskGeo(r, 24, 'left');
      const rightCutGeo = createHalfVerticalDiskGeo(r, 24, 'right');

      const leftGroup = new THREE.Group();
      addOutlinedMesh(leftGroup, leftDomeGeo, faceMaterial);
      addOutlinedMesh(leftGroup, leftBaseGeo, cutFaceMaterial);
      addOutlinedMesh(leftGroup, leftCutGeo, cutFaceMaterial);
      leftGroup.position.set(-halfGap, baseY, 0);
      modelRoot.add(leftGroup);

      const rightGroup = new THREE.Group();
      addOutlinedMesh(rightGroup, rightDomeGeo, faceMaterial);
      addOutlinedMesh(rightGroup, rightBaseGeo, cutFaceMaterial);
      addOutlinedMesh(rightGroup, rightCutGeo, cutFaceMaterial);
      rightGroup.position.set(halfGap, baseY, 0);
      modelRoot.add(rightGroup);
    } else {
      const hemiGeo = new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      hemiGeo.translate(0, baseY, 0);
      const capGeo = new THREE.CircleGeometry(r, 24);
      capGeo.rotateX(Math.PI / 2);
      capGeo.translate(0, baseY, 0);
      addOutlinedMesh(modelRoot, hemiGeo, faceMaterial);
      addOutlinedMesh(modelRoot, capGeo, cutFaceMaterial);
    }
  }
}

function updateUIConfig() {
  const supportsNet = ['cube', 'cuboid', 'pyramid', 'triangular-prism', 'cylinder', 'cone'].includes(currentType);
  unfoldSliderGroup.style.display = supportsNet ? 'block' : 'none';
  unfoldBtn.style.opacity = supportsNet ? '1' : '0.4';
  unfoldBtn.style.pointerEvents = supportsNet ? 'auto' : 'none';

  if (splitGroup) {
    splitGroup.style.display = 'block';
    splitLabel.innerHTML = `Split Separation (${currentType.toUpperCase()} Cut): <span id="splitVal">${splitDistance.toFixed(1)}</span>`;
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
  } else if (currentType === 'sphere' || currentType === 'hemisphere') {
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

function countClosePairs() {
  let closePairs = 0;
  for (let i = 0; i < sandboxParts.length; i++) {
    for (let j = i + 1; j < sandboxParts.length; j++) {
      const a = sandboxParts[i].pos;
      const b = sandboxParts[j].pos;
      const dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const avgSize = (getPartApproxHeight(sandboxParts[i]) + getPartApproxHeight(sandboxParts[j])) * 0.55;
      if (dist < avgSize) closePairs++;
    }
  }
  return closePairs;
}

function updateMathAndLabels() {
  if (appMode === 'sandbox') {
    volumeLabel.textContent = 'Combined Volume';
    areaLabel.textContent = 'Sum of Part Areas';

    if (sandboxParts.length === 0) {
      statusText.textContent = 'Sandbox empty — add a shape or pick a preset.';
      formulaText.innerHTML = '';
      volumeEl.textContent = '0.00';
      areaEl.textContent = '0.00';
      return;
    }

    const closePairs = countClosePairs();
    statusText.textContent = closePairs > 0
      ? `${sandboxParts.length} parts • ${closePairs} touching/overlapping pair(s)`
      : `${sandboxParts.length} parts in scene • Drag shapes or use Stack Top`;

    let totalVol = 0;
    let totalArea = 0;
    const cards = sandboxParts.map((part) => {
      const m = getPartMetrics(part);
      totalVol += m.vol;
      totalArea += m.area;
      return `
        <div style="background: rgba(15, 23, 42, 0.72); padding: 7px 9px; border-radius: 6px; border: 1px solid #334155;">
          <div style="font-size: 0.74rem; color: #fbbf24; font-weight: 700; margin-bottom: 2px;">${part.label} (${m.name})</div>
          <div style="color: #7dd3fc; font-size: 0.78rem;">${renderTex(m.volTex)}</div>
          <div style="color: #6ee7b7; font-size: 0.78rem;">${renderTex(m.areaTex)}</div>
        </div>
      `;
    });

    if (isQuizMode) {
      formulaText.innerHTML = cards.join('');
      volumeEl.textContent = '???';
      areaEl.textContent = '???';
    } else {
      const sumTex = `V_{\\text{total}} = ${sandboxParts.map((p) => getPartMetrics(p).vol.toFixed(1)).join(' + ')} = ${totalVol.toFixed(2)}`;
      cards.push(`
        <div style="background: rgba(14, 165, 233, 0.14); padding: 7px 9px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.35);">
          <div style="color: #e0f2fe; font-size: 0.8rem;">${renderTex(sumTex)}</div>
        </div>
      `);
      formulaText.innerHTML = cards.join('');
      volumeEl.textContent = totalVol.toFixed(2);
      areaEl.textContent = totalArea.toFixed(2);
    }
    return;
  }

  volumeLabel.textContent = 'Total Volume';
  areaLabel.textContent = 'Surface Area';

  let volume = 0;
  let surfaceArea = 0;
  let volFormulaTex = '';
  let volSubTex = '';
  let areaFormulaTex = '';
  let areaSubTex = '';
  const isSplit = splitDistance > 0 && unfoldProgress < 0.01;

  if (currentType === 'cube') {
    const a = p1;
    volume = a * a * a;
    const baseArea = 6 * a * a;
    surfaceArea = baseArea + (isSplit ? 2 * a * a : 0);
    statusText.textContent = isSplit ? 'Cube Split (+2 square cut faces)' : '6 Faces, 12 Edges, 8 Vertices';
    volFormulaTex = 'V = a^3';
    volSubTex = `V = ${a.toFixed(1)}^3 = ${volume.toFixed(2)}`;
    areaFormulaTex = isSplit ? 'SA = 6a^2 + 2a^2' : 'SA = 6a^2';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  } else if (currentType === 'cuboid') {
    const l = p1, w = p2, h = p3;
    volume = l * w * h;
    const baseArea = 2 * (l * w + w * h + l * h);
    surfaceArea = baseArea + (isSplit ? 2 * w * h : 0);
    statusText.textContent = isSplit ? 'Cuboid Split (+2 rectangular cut faces)' : '6 Rectangular Faces, 12 Edges, 8 Vertices';
    volFormulaTex = 'V = l \\times w \\times h';
    volSubTex = `V = ${volume.toFixed(2)}`;
    areaFormulaTex = isSplit ? 'SA = 2(lw + wh + lh) + 2wh' : 'SA = 2(lw + wh + lh)';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  } else if (currentType === 'pyramid') {
    const a = p1, h = p3;
    volume = (1 / 3) * a * a * h;
    const slant = Math.sqrt(h * h + (a / 2) * (a / 2));
    const baseArea = a * a + 2 * a * slant;
    surfaceArea = baseArea + (isSplit ? a * h : 0);
    statusText.textContent = isSplit ? 'Square Pyramid Split (+2 triangular cut faces)' : '5 Faces (1 Square Base + 4 Triangles)';
    volFormulaTex = 'V = \\frac{1}{3}a^2h';
    volSubTex = `V = ${volume.toFixed(2)}`;
    areaFormulaTex = isSplit ? 'SA = a^2 + 2as + ah' : 'SA = a^2 + 2as';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  } else if (currentType === 'triangular-prism') {
    const b = p1, len = p2, h = p3;
    volume = 0.5 * b * h * len;
    const sideEdge = Math.sqrt(h * h + (b / 2) * (b / 2));
    const baseArea = b * h + (b + 2 * sideEdge) * len;
    surfaceArea = baseArea + (isSplit ? 2 * len * h : 0);
    statusText.textContent = isSplit ? 'Triangular Prism Split (+2 rectangular cut faces)' : '5 Faces (2 Triangles + 3 Rectangles)';
    volFormulaTex = 'V = \\left(\\frac{1}{2}bh\\right)L';
    volSubTex = `V = ${volume.toFixed(2)}`;
    areaFormulaTex = isSplit ? 'SA = bh + (b + 2s)L + 2Lh' : 'SA = bh + (b + 2s)L';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  } else if (currentType === 'cylinder') {
    const r = p1, h = p3;
    volume = Math.PI * r * r * h;
    const baseArea = 2 * Math.PI * r * r + 2 * Math.PI * r * h;
    surfaceArea = baseArea + (isSplit ? 4 * r * h : 0);
    statusText.textContent = isSplit ? 'Cylinder Split (+2 rectangular cut faces)' : '3 Faces (2 Circles + 1 Curved Surface)';
    volFormulaTex = 'V = \\pi r^2 h';
    volSubTex = `V = ${volume.toFixed(2)}`;
    areaFormulaTex = isSplit ? 'SA = 2\\pi r^2 + 2\\pi rh + 4rh' : 'SA = 2\\pi r^2 + 2\\pi rh';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  } else if (currentType === 'cone') {
    const r = p1, h = p3;
    const s = Math.sqrt(r * r + h * h);
    volume = (1 / 3) * Math.PI * r * r * h;
    const baseArea = Math.PI * r * r + Math.PI * r * s;
    surfaceArea = baseArea + (isSplit ? 2 * r * h : 0);
    statusText.textContent = isSplit ? 'Cone Split (+2 triangular cut faces)' : '2 Faces (1 Circle Base + 1 Curved Sector)';
    volFormulaTex = 'V = \\frac{1}{3}\\pi r^2 h';
    volSubTex = `V = ${volume.toFixed(2)}`;
    areaFormulaTex = isSplit ? 'SA = \\pi r^2 + \\pi rs + 2rh' : 'SA = \\pi r^2 + \\pi rs';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  } else if (currentType === 'sphere') {
    const r = p1;
    volume = (4 / 3) * Math.PI * Math.pow(r, 3);
    const baseArea = 4 * Math.PI * Math.pow(r, 2);
    surfaceArea = baseArea + (isSplit ? 2 * Math.PI * r * r : 0);
    statusText.textContent = isSplit ? 'Sphere Split (+2 circular cut faces)' : '1 Continuous Curved Surface';
    volFormulaTex = 'V = \\frac{4}{3}\\pi r^3';
    volSubTex = `V = ${volume.toFixed(2)}`;
    areaFormulaTex = isSplit ? 'SA = 6\\pi r^2' : 'SA = 4\\pi r^2';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  } else if (currentType === 'hemisphere') {
    const r = p1;
    const isHemiSplit = splitDistance > 0;
    volume = (2 / 3) * Math.PI * Math.pow(r, 3);
    const baseArea = 3 * Math.PI * Math.pow(r, 2);
    surfaceArea = isHemiSplit ? baseArea + Math.PI * r * r : baseArea;
    statusText.textContent = isHemiSplit ? 'Hemisphere Split (+2 semicircular cut faces)' : '2 Faces (1 Curved Dome + 1 Circular Base)';
    volFormulaTex = 'V = \\frac{2}{3}\\pi r^3';
    volSubTex = `V = ${volume.toFixed(2)}`;
    areaFormulaTex = isHemiSplit ? 'SA = 4\\pi r^2' : 'SA = 3\\pi r^2';
    areaSubTex = `SA = ${surfaceArea.toFixed(2)}`;
  }

  const v1 = document.getElementById('val1');
  const v2 = document.getElementById('val2');
  const v3 = document.getElementById('val3');
  if (v1) v1.textContent = p1.toFixed(1);
  if (v2 && groupParam2.style.display !== 'none') v2.textContent = p2.toFixed(1);
  if (v3 && groupParam3.style.display !== 'none') v3.textContent = p3.toFixed(1);

  if (isQuizMode) {
    formulaText.innerHTML = buildFormulaCardHTML(volFormulaTex, 'V = ?', areaFormulaTex, 'SA = ?');
    volumeEl.textContent = '???';
    areaEl.textContent = '???';
  } else {
    formulaText.innerHTML = buildFormulaCardHTML(volFormulaTex, volSubTex, areaFormulaTex, areaSubTex);
    volumeEl.textContent = volume.toFixed(2);
    areaEl.textContent = surfaceArea.toFixed(2);
  }
}

// Mode & Sandbox Listeners
function setAppMode(nextMode) {
  appMode = nextMode;
  if (appMode === 'sandbox') {
    singleModePanel.style.display = 'none';
    sandboxModePanel.style.display = 'block';
    modeToggleBtn.textContent = '📐 Single Shape';
    modeToggleBtn.className = 'btn btn-success';
    viewerHint.textContent = 'Sandbox Lab: Drag shapes along camera plane from any angle.';
    if (sandboxParts.length === 0) {
      loadSandboxPreset('icecream');
      return;
    }
    renderSandboxUI();
  } else {
    singleModePanel.style.display = 'block';
    sandboxModePanel.style.display = 'none';
    modeToggleBtn.textContent = '🧪 Sandbox Lab';
    modeToggleBtn.className = 'btn btn-primary';
    viewerHint.textContent = 'Drag to rotate. Scroll to zoom.';
    updateUIConfig();
  }
  updateMathAndLabels();
  rebuildModel();
}

modeToggleBtn.addEventListener('click', () => {
  setAppMode(appMode === 'single' ? 'sandbox' : 'single');
});

document.querySelectorAll('.lab-preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => loadSandboxPreset(btn.dataset.preset));
});

addSandboxPartBtn.addEventListener('click', () => addSandboxPart(sandboxAddSelect.value));

clearLabBtn.addEventListener('click', () => {
  sandboxParts = [];
  selectedPartId = null;
  renderSandboxUI();
  updateMathAndLabels();
  rebuildModel();
});

deletePartBtn.addEventListener('click', () => {
  if (!selectedPartId) return;
  sandboxParts = sandboxParts.filter((p) => p.id !== selectedPartId);
  selectedPartId = sandboxParts.length > 0 ? sandboxParts[sandboxParts.length - 1].id : null;
  renderSandboxUI();
  updateMathAndLabels();
  rebuildModel();
});

snapAboveBtn.addEventListener('click', () => {
  const active = getSelectedPart();
  if (!active || sandboxParts.length < 2) return;
  const others = sandboxParts.filter((p) => p.id !== active.id);
  const basePart = others[others.length - 1];
  const baseGroup = partGroupMap.get(basePart.id);
  const activeGroup = partGroupMap.get(active.id);
  if (!baseGroup || !activeGroup) return;

  modelRoot.updateMatrixWorld(true);
  const baseBox = new THREE.Box3().setFromObject(baseGroup);

  active.pos.x = Number(basePart.pos.x.toFixed(2));
  active.pos.z = Number(basePart.pos.z.toFixed(2));
  activeGroup.position.set(active.pos.x, 0, active.pos.z);
  activeGroup.updateMatrixWorld(true);

  const activeBoxAtZeroY = new THREE.Box3().setFromObject(activeGroup);
  active.pos.y = Number((baseBox.max.y - activeBoxAtZeroY.min.y).toFixed(2));

  renderSandboxUI();
  updateMathAndLabels();
  rebuildModel();
});

alignCenterBtn.addEventListener('click', () => {
  const active = getSelectedPart();
  if (!active) return;
  active.pos.x = 0;
  active.pos.z = 0;
  renderSandboxUI();
  updateMathAndLabels();
  rebuildModel();
});

rotate90Btn.addEventListener('click', () => {
  const active = getSelectedPart();
  if (!active) return;
  if (!active.rot) active.rot = { x: 0, y: 0, z: 0 };
  active.rot.z = (active.rot.z + Math.PI / 2) % (Math.PI * 2);
  renderSandboxUI();
  rebuildModel();
});

function bindSandboxNumber(inputEl, setterFn, minVal, maxVal, defaultVal) {
  inputEl.addEventListener('input', () => {
    const active = getSelectedPart();
    if (!active || inputEl.value === '') return;
    const val = parseFloat(inputEl.value);
    if (Number.isNaN(val)) return;
    setterFn(active, Math.min(maxVal, Math.max(minVal, val)));
    updateMathAndLabels();
    rebuildModel();
  });
  inputEl.addEventListener('change', () => {
    const active = getSelectedPart();
    if (!active) return;
    const val = parseFloat(inputEl.value);
    const safe = Number.isNaN(val) ? defaultVal : val;
    setterFn(active, Math.min(maxVal, Math.max(minVal, safe)));
    renderSandboxUI();
    updateMathAndLabels();
    rebuildModel();
  });
}

bindSandboxNumber(labDimInput1, (p, v) => { p.p1 = v; }, 0.5, 10, 1.5);
bindSandboxNumber(labDimInput2, (p, v) => { p.p2 = v; }, 0.5, 10, 2.0);
bindSandboxNumber(labDimInput3, (p, v) => { p.p3 = v; }, 0.5, 10, 2.0);
bindSandboxNumber(labPosX, (p, v) => { p.pos.x = v; }, -8, 8, 0);
bindSandboxNumber(labPosY, (p, v) => { p.pos.y = v; }, -8, 8, 0);
bindSandboxNumber(labPosZ, (p, v) => { p.pos.z = v; }, -8, 8, 0);

// Raycaster + Camera-facing Plane Dragging
function updatePointerNDC(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (appMode !== 'sandbox' || isHologramMode || event.button !== 0) return;
  updatePointerNDC(event);
  camera.updateMatrixWorld(true);
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(modelRoot.children, true);
  if (hits.length > 0) {
    const hitPartId = resolveHitPartId(hits[0].object);
    const part = sandboxParts.find((p) => p.id === hitPartId);
    if (part) {
      const prevSelected = selectedPartId;
      selectedPartId = part.id;
      draggingPartId = part.id;
      controls.enabled = false;

      const partWorldPos = new THREE.Vector3(part.pos.x, part.pos.y, part.pos.z);
      startPartPos.copy(partWorldPos);

      camera.getWorldDirection(cameraNormal);
      dragPlane.setFromNormalAndCoplanarPoint(cameraNormal.clone().negate(), partWorldPos);

      if (!raycaster.ray.intersectPlane(dragPlane, startHitPoint)) {
        startHitPoint.copy(partWorldPos);
      }

      renderSandboxUI();
      updateMathAndLabels();
      if (prevSelected !== selectedPartId) {
        rebuildModel();
      }
    }
  }
});

window.addEventListener('pointermove', (event) => {
  if (appMode !== 'sandbox' || !draggingPartId) return;
  const part = sandboxParts.find((p) => p.id === draggingPartId);
  if (!part) return;

  updatePointerNDC(event);
  camera.updateMatrixWorld(true);
  raycaster.setFromCamera(pointerNDC, camera);

  if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
    const delta = hitPoint.clone().sub(startHitPoint);
    const nextX = startPartPos.x + delta.x;
    const nextY = startPartPos.y + delta.y;
    const nextZ = startPartPos.z + delta.z;

    part.pos.x = Number(Math.min(6, Math.max(-6, nextX)).toFixed(2));
    part.pos.y = Number(Math.min(6, Math.max(-2, nextY)).toFixed(2));
    part.pos.z = Number(Math.min(6, Math.max(-6, nextZ)).toFixed(2));

    labPosX.value = part.pos.x;
    labPosY.value = part.pos.y;
    labPosZ.value = part.pos.z;

    const group = partGroupMap.get(part.id);
    if (group) group.position.set(part.pos.x, part.pos.y, part.pos.z);
    updateMathAndLabels();
  }
});

window.addEventListener('pointerup', () => {
  if (draggingPartId) {
    draggingPartId = null;
    controls.enabled = true;
    rebuildModel();
  }
});

// Single Mode Listeners
geometrySelect.addEventListener('change', (e) => {
  currentType = e.target.value;
  unfoldProgress = 0;
  targetUnfold = 0;
  unfoldSlider.value = 0;
  unfoldVal.textContent = '0%';
  splitDistance = 0;
  splitSlider.value = 0;
  updateUIConfig();
  updateMathAndLabels();
  rebuildModel();
});

slider1.addEventListener('input', (e) => {
  syncParameterControls(1, clampParam(e.target.value, p1), true);
  updateMathAndLabels();
  rebuildModel();
});
slider2.addEventListener('input', (e) => {
  syncParameterControls(2, clampParam(e.target.value, p2), true);
  updateMathAndLabels();
  rebuildModel();
});
slider3.addEventListener('input', (e) => {
  syncParameterControls(3, clampParam(e.target.value, p3), true);
  updateMathAndLabels();
  rebuildModel();
});

function handleNumberInput(index, inputEl, fallback) {
  if (!inputEl || inputEl.value === '') return;
  const parsed = parseFloat(inputEl.value);
  if (Number.isNaN(parsed)) return;
  syncParameterControls(index, Math.min(10, Math.max(0.5, parsed)), false);
  updateMathAndLabels();
  rebuildModel();
}

function finalizeNumberInput(index, inputEl, fallback) {
  if (!inputEl) return;
  syncParameterControls(index, clampParam(inputEl.value, fallback), true);
  updateMathAndLabels();
  rebuildModel();
}

input1.addEventListener('input', () => handleNumberInput(1, input1, p1));
input1.addEventListener('change', () => finalizeNumberInput(1, input1, p1));
input1.addEventListener('blur', () => finalizeNumberInput(1, input1, p1));

input2.addEventListener('input', () => handleNumberInput(2, input2, p2));
input2.addEventListener('change', () => finalizeNumberInput(2, input2, p2));
input2.addEventListener('blur', () => finalizeNumberInput(2, input2, p2));

input3.addEventListener('input', () => handleNumberInput(3, input3, p3));
input3.addEventListener('change', () => finalizeNumberInput(3, input3, p3));
input3.addEventListener('blur', () => finalizeNumberInput(3, input3, p3));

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
  unfoldBtn.textContent = unfoldProgress > 0.5 ? '📦 Fold 3D Shape' : '📦 Unfold Net';
  rebuildModel();
});

unfoldBtn.addEventListener('click', () => {
  targetUnfold = unfoldProgress < 0.5 ? 1 : 0;
  isAnimatingUnfold = true;
  unfoldBtn.textContent = targetUnfold === 1 ? '📦 Fold 3D Shape' : '📦 Unfold Net';
});

rotateBtn.addEventListener('click', () => {
  isRotating = !isRotating;
  rotateBtn.textContent = isRotating ? 'Stop Rotation' : 'Start Rotation';
});

quizBtn.addEventListener('click', () => {
  isQuizMode = !isQuizMode;
  quizBtn.textContent = isQuizMode ? 'Show Answers' : 'Hide Answers';
  updateMathAndLabels();
});

holoBtn.addEventListener('click', () => {
  isHologramMode = !isHologramMode;
  if (isHologramMode) {
    holoBtn.textContent = 'Exit Hologram';
    scene.background = holoBgColor;
    gridHelper.visible = false;
    viewerHint.textContent = 'Hologram Active: Place a 4-sided pyramid prism at center.';
  } else {
    holoBtn.textContent = '🔮 Hologram';
    scene.background = normalBgColor;
    gridHelper.visible = true;
    viewerHint.textContent = appMode === 'sandbox'
      ? 'Sandbox Lab: Drag shapes along camera plane from any angle.'
      : 'Drag to rotate. Scroll to zoom.';
  }
});

function resizeRendererToStage() {
  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

resetBtn.addEventListener('click', () => {
  if (appMode === 'sandbox') {
    loadSandboxPreset('icecream');
    modelRoot.rotation.set(0, 0, 0);
    camera.position.set(5, 4.5, 7);
    controls.reset();
    return;
  }

  syncParameterControls(1, 2.0, true);
  syncParameterControls(2, 2.0, true);
  syncParameterControls(3, 2.0, true);
  unfoldProgress = 0;
  targetUnfold = 0;
  unfoldSlider.value = 0;
  unfoldVal.textContent = '0%';
  splitDistance = 0;
  splitSlider.value = 0;
  modelRoot.rotation.set(0, 0, 0);
  camera.position.set(5, 4.5, 7);
  controls.reset();
  updateUIConfig();
  updateMathAndLabels();
  rebuildModel();
});

window.addEventListener('resize', resizeRendererToStage);
window.addEventListener('load', () => {
  resizeRendererToStage();
  updateMathAndLabels();
});

// Quick Quiz Logic ('current' shape vs 'random')
let quizScore = 0;
let quizAnswered = 0;
let quizSourceMode = 'current'; // 'current' | 'random'
let currentQuizItem = null;
let checkedCurrentQuiz = false;

function randHalfStep(min, max) {
  const steps = Math.round((max - min) / 0.5);
  return Number((min + Math.floor(Math.random() * (steps + 1)) * 0.5).toFixed(1));
}

function applyQuizParameters(a1, a2, a3, split = 0) {
  syncParameterControls(1, a1, true);
  syncParameterControls(2, a2, true);
  syncParameterControls(3, a3, true);
  splitDistance = split;
  splitSlider.value = split;
  unfoldProgress = 0;
  targetUnfold = 0;
  unfoldSlider.value = 0;
  unfoldVal.textContent = '0%';
  updateUIConfig();
  updateMathAndLabels();
  rebuildModel();
}

function applyQuizShape(type, a1, a2, a3, split = 0) {
  setAppMode('single');
  currentType = type;
  geometrySelect.value = type;
  applyQuizParameters(a1, a2, a3, split);
}

function createQuizQuestion() {
  const allTypes = ['cube', 'cuboid', 'cylinder', 'cone', 'pyramid', 'triangular-prism', 'sphere', 'hemisphere'];
  const targetType = quizSourceMode === 'current'
    ? currentType
    : allTypes[Math.floor(Math.random() * allTypes.length)];

  const a1 = randHalfStep(1.0, 4.0);
  const a2 = randHalfStep(1.5, 4.0);
  const a3 = randHalfStep(1.5, 4.0);

  // Concept questions for selected shapes
  const conceptPool = [];
  if (targetType === 'cube') {
    conceptPool.push({
      kind: 'mcq',
      tag: 'Concept • Cube Split SA',
      setup: () => applyQuizShape('cube', 2.0, 2.0, 2.0, 1.5),
      prompt: 'Splitting a cube into two halves changes its total Surface Area how?',
      options: ['Stays the same', 'Increases (+2 new cut faces)', 'Decreases'],
      correct: 1,
      tip: 'Two new flat cut faces are exposed, increasing SA.'
    });
  } else if (targetType === 'cylinder') {
    conceptPool.push({
      kind: 'mcq',
      tag: 'Concept • Unfold Net',
      setup: () => applyQuizShape('cylinder', 1.5, 2.0, 3.0, 0),
      prompt: 'Unfolding a cylinder into its 2D net keeps which value unchanged?',
      options: ['Total Surface Area of the faces', '3D bounding height', 'Number of curved edges'],
      correct: 0,
      tip: 'Faces unfold without changing total area.'
    });
  } else if (targetType === 'hemisphere') {
    conceptPool.push({
      kind: 'mcq',
      tag: 'Concept • Hemisphere Split',
      setup: () => applyQuizShape('hemisphere', 2.0, 2.0, 2.0, 1.5),
      prompt: 'Splitting a hemisphere symmetrically adds how much cut-face area?',
      options: ['πr² (two semicircles = one circle)', '2πr²', '0'],
      correct: 0,
      tip: 'Two semicircles of radius r equal one full circle of area πr².'
    });
  }

  if (conceptPool.length > 0 && Math.random() < 0.35) {
    const pick = conceptPool[Math.floor(Math.random() * conceptPool.length)];
    pick.setup();
    return pick;
  }

  // Calculation questions matched to targetType
  if (quizSourceMode === 'current' && appMode === 'single') {
    currentType = targetType;
    geometrySelect.value = targetType;
    applyQuizParameters(a1, a2, a3, 0);
  } else {
    applyQuizShape(targetType, a1, a2, a3, 0);
  }

  if (targetType === 'cube') {
    const ans = Math.pow(a1, 3);
    return { kind: 'calc', tag: 'Calculation • Cube V', prompt: `Cube side a = ${a1.toFixed(1)}. Find Volume V.`, answer: ans, tol: 0.15, tip: `V = ${a1.toFixed(1)}^3 = ${ans.toFixed(2)}` };
  }
  if (targetType === 'cuboid') {
    const ans = a1 * a2 * a3;
    return { kind: 'calc', tag: 'Calculation • Cuboid V', prompt: `Cuboid l = ${a1.toFixed(1)}, w = ${a2.toFixed(1)}, h = ${a3.toFixed(1)}. Find V.`, answer: ans, tol: 0.15, tip: `V = ${ans.toFixed(2)}` };
  }
  if (targetType === 'cylinder') {
    const ans = Math.PI * a1 * a1 * a3;
    return { kind: 'calc', tag: 'Calculation • Cylinder V', prompt: `Cylinder r = ${a1.toFixed(1)}, h = ${a3.toFixed(1)}. Find V.`, answer: ans, tol: 0.25, tip: `V = πr²h ≈ ${ans.toFixed(2)}` };
  }
  if (targetType === 'cone') {
    const ans = (1 / 3) * Math.PI * a1 * a1 * a3;
    return { kind: 'calc', tag: 'Calculation • Cone V', prompt: `Cone r = ${a1.toFixed(1)}, h = ${a3.toFixed(1)}. Find V.`, answer: ans, tol: 0.2, tip: `V = (1/3)πr²h ≈ ${ans.toFixed(2)}` };
  }
  if (targetType === 'pyramid') {
    const ans = (1 / 3) * a1 * a1 * a3;
    return { kind: 'calc', tag: 'Calculation • Pyramid V', prompt: `Pyramid base a = ${a1.toFixed(1)}, h = ${a3.toFixed(1)}. Find V.`, answer: ans, tol: 0.15, tip: `V = (1/3)a²h = ${ans.toFixed(2)}` };
  }
  if (targetType === 'triangular-prism') {
    const ans = 0.5 * a1 * a3 * a2;
    return { kind: 'calc', tag: 'Calculation • Tri. Prism V', prompt: `Tri. Prism b = ${a1.toFixed(1)}, h = ${a3.toFixed(1)}, L = ${a2.toFixed(1)}. Find V.`, answer: ans, tol: 0.15, tip: `V = 0.5·b·h·L = ${ans.toFixed(2)}` };
  }
  if (targetType === 'sphere') {
    const ans = (4 / 3) * Math.PI * Math.pow(a1, 3);
    return { kind: 'calc', tag: 'Calculation • Sphere V', prompt: `Sphere r = ${a1.toFixed(1)}. Find V.`, answer: ans, tol: 0.2, tip: `V = (4/3)πr³ ≈ ${ans.toFixed(2)}` };
  }
  const ans = (2 / 3) * Math.PI * Math.pow(a1, 3);
  return { kind: 'calc', tag: 'Calculation • Hemisphere V', prompt: `Hemisphere r = ${a1.toFixed(1)}. Find V.`, answer: ans, tol: 0.2, tip: `V = (2/3)πr³ ≈ ${ans.toFixed(2)}` };
}

function renderQuizUI() {
  if (!currentQuizItem) return;
  const modeLabel = quizSourceMode === 'current' ? 'Shape: Current' : 'Shape: Random';

  const bodyHtml = currentQuizItem.kind === 'calc'
    ? `
      <div style="display: flex; gap: 6px; margin-top: 8px;">
        <input id="quizAnswerInput" type="number" step="0.01" placeholder="Enter number" style="flex: 1;" />
        <button id="quizSubmitBtn" type="button" class="btn btn-success">Check</button>
      </div>
    `
    : `
      <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 8px;">
        ${currentQuizItem.options.map((opt, i) => `
          <button type="button" class="btn quiz-choice-btn" data-idx="${i}" style="text-align: left;">${String.fromCharCode(65 + i)}. ${opt}</button>
        `).join('')}
      </div>
    `;

  quickQuizCard.innerHTML = `
    <div class="row-between" style="margin-bottom: 6px; gap: 6px; flex-wrap: wrap;">
      <span style="font-size: 0.72rem; font-weight: 700; color: #38bdf8;">${currentQuizItem.tag}</span>
      <div style="display: flex; align-items: center; gap: 6px;">
        <button id="quizSourceModeBtn" type="button" class="btn" style="padding: 2px 7px; font-size: 0.7rem;">${modeLabel}</button>
        <span style="font-size: 0.75rem; font-weight: 700; color: #fbbf24;">Score: ${quizScore}/${quizAnswered}</span>
      </div>
    </div>
    <div style="font-size: 0.84rem; line-height: 1.4;">${currentQuizItem.prompt}</div>
    ${bodyHtml}
    <div id="quizFeedbackMsg" style="margin-top: 8px; font-size: 0.78rem; min-height: 16px;"></div>
    <div style="display: flex; justify-content: flex-end; margin-top: 6px;">
      <button id="quizNextBtn" type="button" class="btn">Next Question →</button>
    </div>
  `;

  document.getElementById('quizSourceModeBtn').addEventListener('click', () => {
    quizSourceMode = quizSourceMode === 'current' ? 'random' : 'current';
    checkedCurrentQuiz = false;
    currentQuizItem = createQuizQuestion();
    renderQuizUI();
  });

  const feedbackEl = document.getElementById('quizFeedbackMsg');
  document.getElementById('quizNextBtn').addEventListener('click', () => {
    checkedCurrentQuiz = false;
    if (!isQuizMode) {
      isQuizMode = true;
      quizBtn.textContent = 'Show Answers';
    }
    currentQuizItem = createQuizQuestion();
    renderQuizUI();
  });

  if (currentQuizItem.kind === 'calc') {
    document.getElementById('quizSubmitBtn').addEventListener('click', () => {
      if (checkedCurrentQuiz) return;
      const val = parseFloat(document.getElementById('quizAnswerInput').value);
      if (Number.isNaN(val)) {
        feedbackEl.innerHTML = `<span style="color: #fbbf24;">Enter a number first.</span>`;
        return;
      }
      checkedCurrentQuiz = true;
      quizAnswered += 1;
      const ok = Math.abs(val - currentQuizItem.answer) <= currentQuizItem.tol;
      if (ok) quizScore += 1;
      renderQuizUI();
      document.getElementById('quizFeedbackMsg').innerHTML = ok
        ? `<span style="color: #34d399; font-weight: 700;">✓ Correct!</span> ${currentQuizItem.tip}`
        : `<span style="color: #f87171; font-weight: 700;">✗ Expected ≈ ${currentQuizItem.answer.toFixed(2)}.</span> ${currentQuizItem.tip}`;
    });
  } else {
    quickQuizCard.querySelectorAll('.quiz-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (checkedCurrentQuiz) return;
        checkedCurrentQuiz = true;
        quizAnswered += 1;
        const idx = Number(btn.dataset.idx);
        const ok = idx === currentQuizItem.correct;
        if (ok) quizScore += 1;
        feedbackEl.innerHTML = ok
          ? `<span style="color: #34d399; font-weight: 700;">✓ Correct!</span> ${currentQuizItem.tip}`
          : `<span style="color: #f87171; font-weight: 700;">✗ Try again next time.</span> ${currentQuizItem.tip}`;
      });
    });
  }
}

quizToggleBtn.addEventListener('click', () => {
  const open = quickQuizCard.style.display === 'block';
  if (open) {
    quickQuizCard.style.display = 'none';
  } else {
    quickQuizCard.style.display = 'block';
    checkedCurrentQuiz = false;
    if (!isQuizMode) {
      isQuizMode = true;
      quizBtn.textContent = 'Show Answers';
    }
    currentQuizItem = createQuizQuestion();
    renderQuizUI();
  }
});

updateUIConfig();
updateMathAndLabels();
rebuildModel();

function renderViewport(cam, x, y, width, height) {
  renderer.setViewport(x, y, width, height);
  renderer.setScissor(x, y, width, height);
  renderer.render(scene, cam);
}

function animate() {
  requestAnimationFrame(animate);

  if (appMode === 'single' && isAnimatingUnfold) {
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

  if (isRotating && splitDistance === 0 && appMode === 'single') {
    modelRoot.rotation.y += 0.008;
  }

  const W = Math.max(1, container.clientWidth);
  const H = Math.max(1, container.clientHeight);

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

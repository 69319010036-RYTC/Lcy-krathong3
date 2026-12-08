import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ------------------------------------------------------------
// 1. Scene, Camera, Renderer & Controls
// ------------------------------------------------------------
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x060c20, 0.0068);

const camera = new THREE.PerspectiveCamera(
  46,
  window.innerWidth / window.innerHeight,
  0.5,
  450
);

const DEFAULT_CAM_POS = new THREE.Vector3(-24, 24, 34);
const DEFAULT_TARGET = new THREE.Vector3(4, 1.5, -6);
camera.position.copy(DEFAULT_CAM_POS);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(DEFAULT_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.maxPolarAngle = Math.PI * 0.455;
controls.minPolarAngle = 0.22;
controls.minDistance = 14;
controls.maxDistance = 88;
controls.panSpeed = 0.65;
controls.update();

// ------------------------------------------------------------
// 2. Lighting (Moonlit Blue + Warm Temple Orange-Gold)
// ------------------------------------------------------------
const hemiLight = new THREE.HemisphereLight(0x3a5599, 0x161224, 0.72);
scene.add(hemiLight);

const moonDirLight = new THREE.DirectionalLight(0x9cb8ff, 0.78);
moonDirLight.position.set(-45, 58, -65);
moonDirLight.castShadow = true;
moonDirLight.shadow.mapSize.set(1024, 1024);
moonDirLight.shadow.camera.near = 10;
moonDirLight.shadow.camera.far = 170;
moonDirLight.shadow.camera.left = -45;
moonDirLight.shadow.camera.right = 45;
moonDirLight.shadow.camera.top = 45;
moonDirLight.shadow.camera.bottom = -45;
scene.add(moonDirLight);

// ------------------------------------------------------------
// 3. Procedural Glow Sprite Texture Helper
// ------------------------------------------------------------
function createGlowTexture(innerColor, midColor, outerColor = 'rgba(0,0,0,0)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const warmGlowTex = createGlowTexture(
  'rgba(255, 244, 200, 0.95)',
  'rgba(255, 165, 50, 0.45)',
  'rgba(255, 120, 10, 0)'
);
const moonGlowTex = createGlowTexture(
  'rgba(240, 246, 255, 0.95)',
  'rgba(140, 180, 255, 0.35)',
  'rgba(60, 100, 200, 0)'
);

// ------------------------------------------------------------
// 4. Night Sky Dome, Moon & Twinkling Stars
// ------------------------------------------------------------
const skyGeo = new THREE.SphereGeometry(220, 32, 24);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTopColor: { value: new THREE.Color(0x030716) },
    uMidColor: { value: new THREE.Color(0x091330) },
    uHorizonColor: { value: new THREE.Color(0x182142) }
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    varying vec3 vWorldPos;
    void main() {
      float h = normalize(vWorldPos).y;
      float t1 = smoothstep(-0.05, 0.28, h);
      float t2 = smoothstep(0.22, 0.85, h);
      vec3 col = mix(uHorizonColor, uMidColor, t1);
      col = mix(col, uTopColor, t2);
      gl_FragColor = vec4(col, 1.0);
    }
  `
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Full Moon (คืนวันเพ็ญ)
const moonPos = new THREE.Vector3(-16, 26, -125);
const moonMesh = new THREE.Mesh(
  new THREE.SphereGeometry(4.5, 24, 24),
  new THREE.MeshBasicMaterial({ color: 0xfff8de, fog: false })
);
moonMesh.position.copy(moonPos);
scene.add(moonMesh);

const moonHalo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: moonGlowTex,
    color: 0xcbe0ff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  })
);
moonHalo.position.copy(moonPos);
moonHalo.scale.set(34, 34, 1);
scene.add(moonHalo);

// Twinkling Stars
const starCount = 950;
const starPositions = new Float32Array(starCount * 3);
const starSeeds = new Float32Array(starCount);
const starSizes = new Float32Array(starCount);
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(Math.random() * 0.88 + 0.08);
  const r = 180 + Math.random() * 25;
  starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPositions[i * 3 + 1] = r * Math.cos(phi);
  starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  starSeeds[i] = Math.random() * 100.0;
  starSizes[i] = 1.2 + Math.random() * 2.4;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeeds, 1));
starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));

const starMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() }
  },
  vertexShader: `
    attribute float aSeed;
    attribute float aSize;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vAlpha;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      float twinkle = 0.55 + 0.45 * sin(uTime * 1.8 + aSeed);
      vAlpha = twinkle;
      gl_PointSize = aSize * uPixelRatio * (0.8 + 0.4 * twinkle);
    }
  `,
  fragmentShader: `
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float alpha = smoothstep(0.5, 0.05, d) * vAlpha;
      gl_FragColor = vec4(0.88, 0.93, 1.0, alpha);
    }
  `
});
scene.add(new THREE.Points(starGeo, starMat));

// ------------------------------------------------------------
// 5. Shimmering Wide River Shader (คลื่นเบาๆ & แสงไฟสะท้อนระยิบระยับ)
// ------------------------------------------------------------
// Light anchors for water reflections (updated dynamically for krathongs too)
const MAX_WATER_LIGHTS = 18;
const staticReflectors = [
  // Temple Island Pagoda & Sala (warm orange-gold)
  { pos: new THREE.Vector3(14, 5.0, -34), color: new THREE.Color(0xff9b28), power: 1.55 },
  { pos: new THREE.Vector3(24, 3.6, -29), color: new THREE.Color(0xffb444), power: 1.35 },
  { pos: new THREE.Vector3(5, 3.2, -30), color: new THREE.Color(0xff9830), power: 1.0 },
  // Near-bank Wooden Pier & Stalls
  { pos: new THREE.Vector3(-12, 3.0, 21), color: new THREE.Color(0xffb54d), power: 0.95 },
  { pos: new THREE.Vector3(-2, 3.0, 21), color: new THREE.Color(0xff8c3a), power: 0.95 },
  { pos: new THREE.Vector3(9, 2.8, 21), color: new THREE.Color(0xffc966), power: 0.85 },
  { pos: new THREE.Vector3(-22, 2.8, 21), color: new THREE.Color(0xff7d3b), power: 0.85 },
  // Moon reflection
  { pos: new THREE.Vector3(-12, 16, -95), color: new THREE.Color(0x9bc0ff), power: 0.9 }
];

const waterLightPosArr = new Array(MAX_WATER_LIGHTS).fill(0).map(() => new THREE.Vector3(0, -100, 0));
const waterLightColArr = new Array(MAX_WATER_LIGHTS).fill(0).map(() => new THREE.Color(0, 0, 0));
const waterLightPowArr = new Float32Array(MAX_WATER_LIGHTS);

const waterGeo = new THREE.PlaneGeometry(240, 140, 128, 72);
waterGeo.rotateX(-Math.PI / 2);

const waterMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uCameraPos: { value: camera.position },
    uDeepColor: { value: new THREE.Color(0x050e24) },
    uShallowColor: { value: new THREE.Color(0x0c1e42) },
    uSkyReflectColor: { value: new THREE.Color(0x13264f) },
    uFogColor: { value: new THREE.Color(0x060c20) },
    uFogDensity: { value: 0.0068 },
    uLightPos: { value: waterLightPosArr },
    uLightColor: { value: waterLightColArr },
    uLightPower: { value: waterLightPowArr }
  },
  vertexShader: `
    uniform float uTime;
    varying vec3 vWorldPos;
    varying float vWaveHeight;

    void main() {
      vec3 pos = position;
      float w1 = sin(pos.x * 0.22 + uTime * 1.15) * cos(pos.z * 0.18 + uTime * 0.85) * 0.08;
      float w2 = sin(pos.x * 0.55 - uTime * 1.65 + pos.z * 0.38) * 0.035;
      pos.y += w1 + w2;
      vWaveHeight = pos.y;
      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uCameraPos;
    uniform vec3 uDeepColor;
    uniform vec3 uShallowColor;
    uniform vec3 uSkyReflectColor;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform vec3 uLightPos[${MAX_WATER_LIGHTS}];
    uniform vec3 uLightColor[${MAX_WATER_LIGHTS}];
    uniform float uLightPower[${MAX_WATER_LIGHTS}];

    varying vec3 vWorldPos;
    varying float vWaveHeight;

    // Multi-directional normal perturbation for shimmering ripples
    vec3 getWaterNormal(vec2 p, float t) {
      float dx = 0.0;
      float dz = 0.0;

      // Flowing gentle ripples (current moves along +x)
      float a1 = p.x * 0.85 - t * 1.35 + p.y * 0.45;
      dx += cos(a1) * 0.045;
      dz += cos(a1) * 0.025;

      float a2 = p.x * 1.9 - t * 2.1 - p.y * 1.4;
      dx += cos(a2) * 0.035;
      dz -= cos(a2) * 0.028;

      float a3 = p.x * 3.7 + p.y * 3.1 - t * 2.9;
      dx += cos(a3) * 0.022;
      dz += cos(a3) * 0.022;

      float a4 = p.x * 6.4 - p.y * 5.2 + t * 3.6;
      dx += cos(a4) * 0.014;
      dz -= cos(a4) * 0.012;

      return normalize(vec3(-dx, 1.0, -dz));
    }

    void main() {
      vec3 N = getWaterNormal(vWorldPos.xz, uTime);
      vec3 V = normalize(uCameraPos - vWorldPos);

      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
      vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(vWaveHeight * 3.5 + 0.5, 0.0, 1.0));
      vec3 color = mix(baseWater, uSkyReflectColor, fresnel * 0.72);

      // Shimmering reflections from temple, stalls, moon & floating krathongs
      for (int i = 0; i < ${MAX_WATER_LIGHTS}; i++) {
        float pwr = uLightPower[i];
        if (pwr <= 0.001) continue;

        vec3 toLight = uLightPos[i] - vWorldPos;
        float dist = length(toLight);
        vec3 L = toLight / max(dist, 0.001);

        // Specular sparkle streak across ripples
        vec3 H = normalize(L + V);
        float specTight = pow(max(dot(N, H), 0.0), 110.0);
        float specSoft = pow(max(dot(N, H), 0.0), 18.0);

        // Vertical reflection column stretched along Z for shimmering river lights
        float xDist = abs(vWorldPos.x - (uLightPos[i].x + N.x * 5.5));
        float zBehind = smoothstep(-2.0, 24.0, vWorldPos.z - uLightPos[i].z);
        float column = exp(-xDist * 0.38) * (0.28 + 0.72 * zBehind) * (0.45 + 0.55 * max(N.z * 3.0 + 0.5, 0.0));

        float atten = 1.0 / (1.0 + dist * dist * 0.0016);
        float localGlow = 1.0 / (1.0 + dist * dist * 0.045);

        vec3 lCol = uLightColor[i];
        color += lCol * specTight * pwr * 1.45 * atten;
        color += lCol * specSoft * pwr * 0.28 * atten;
        color += lCol * column * pwr * 0.22 * (0.35 + 0.65 * fresnel);
        color += lCol * localGlow * pwr * 0.55;
      }

      // Fog matching scene.fog
      float viewDist = length(uCameraPos - vWorldPos);
      float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist);
      color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

      gl_FragColor = vec4(color, 1.0);
    }
  `
});

const waterMesh = new THREE.Mesh(waterGeo, waterMat);
waterMesh.position.set(0, 0, -6);
scene.add(waterMesh);

// ------------------------------------------------------------
// 6. Near Riverbank: Wooden Pier, Temple Fair Stalls, Palms, Bunting
// ------------------------------------------------------------
const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3121, roughness: 0.88 });
const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x2f1d13, roughness: 0.92 });
const groundMat = new THREE.MeshStandardMaterial({ color: 0x162218, roughness: 0.95 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3d4a, roughness: 0.85 });

// Near shoreline earth bank
const bankMesh = new THREE.Mesh(new THREE.BoxGeometry(170, 3.2, 40), groundMat);
bankMesh.position.set(0, -0.7, 36);
bankMesh.receiveShadow = true;
scene.add(bankMesh);

// Wooden Boardwalk / Pier along z ~ 16..20
const boardwalkGroup = new THREE.Group();
scene.add(boardwalkGroup);

const deckWidth = 76;
const plankCount = 68;
const plankGeo = new THREE.BoxGeometry(0.95, 0.16, 4.4);
for (let i = 0; i < plankCount; i++) {
  const plank = new THREE.Mesh(plankGeo, i % 3 === 0 ? darkWoodMat : woodMat);
  plank.position.set(-deckWidth / 2 + i * 1.12, 0.95, 17.5);
  plank.receiveShadow = true;
  plank.castShadow = true;
  boardwalkGroup.add(plank);
}

// Pier support pilings in water
const postGeo = new THREE.CylinderGeometry(0.16, 0.18, 3.2, 8);
for (let x = -36; x <= 36; x += 6) {
  for (const z of [15.6, 19.4]) {
    const post = new THREE.Mesh(postGeo, darkWoodMat);
    post.position.set(x, 0.0, z);
    post.castShadow = true;
    boardwalkGroup.add(post);
  }
}

// Launch Pier jutting into river at x = -4, z = 11..16 (wooden steps to water)
for (let s = 0; s < 4; s++) {
  const step = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.35), woodMat);
  step.position.set(-4, 0.85 - s * 0.22, 14.8 - s * 1.25);
  step.receiveShadow = true;
  boardwalkGroup.add(step);
}
for (const sx of [-6.5, -1.5]) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 2.8, 8), darkWoodMat);
  p.position.set(sx, 0.2, 11.2);
  boardwalkGroup.add(p);
}

// Festive Temple Fair String Lights & Poles along the boardwalk
const stringLightPositions = [];
const bulbColors = [0xffc95c, 0xff7b47, 0xffea8a, 0xff6b8b, 0x6ce5ff];
const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8);

for (let x = -30; x <= 30; x += 10) {
  const pole = new THREE.Mesh(poleGeo, darkWoodMat);
  pole.position.set(x, 2.9, 15.7);
  boardwalkGroup.add(pole);
  stringLightPositions.push(new THREE.Vector3(x, 4.9, 15.7));
}

// Draping light bulbs + catenary cables
const bulbGeo = new THREE.SphereGeometry(0.13, 8, 8);
for (let i = 0; i < stringLightPositions.length - 1; i++) {
  const p1 = stringLightPositions[i];
  const p2 = stringLightPositions[i + 1];
  const segs = 10;
  const pts = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const pt = new THREE.Vector3().lerpVectors(p1, p2, t);
    pt.y -= Math.sin(t * Math.PI) * 0.65;
    pts.push(pt);
    if (s > 0 && s < segs) {
      const col = bulbColors[(i * 7 + s) % bulbColors.length];
      const bulb = new THREE.Mesh(
        bulbGeo,
        new THREE.MeshBasicMaterial({ color: col })
      );
      bulb.position.copy(pt);
      boardwalkGroup.add(bulb);
    }
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
  boardwalkGroup.add(
    new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x221b18 }))
  );
}

// Warm bank lights to illuminate boardwalk and stalls
for (const lx of [-18, -4, 10]) {
  const bl = new THREE.PointLight(0xffa742, 16, 22, 1.8);
  bl.position.set(lx, 4.2, 18.5);
  scene.add(bl);
}

// Market Stalls (ซุ้มร้านค้างานวัด)
function createMarketStall(x, z, awningColor1, awningColor2, labelSeed) {
  const stall = new THREE.Group();
  stall.position.set(x, 0.9, z);

  // Wooden counter
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.1, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.85 })
  );
  counter.position.y = 0.55;
  counter.castShadow = true;
  counter.receiveShadow = true;
  stall.add(counter);

  // Corner posts
  const stPostGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8);
  for (const px of [-2.4, 2.4]) {
    for (const pz of [-1.2, 1.2]) {
      const post = new THREE.Mesh(stPostGeo, darkWoodMat);
      post.position.set(px, 1.6, pz);
      stall.add(post);
    }
  }

  // Striped Roof / Awning
  const stripeCount = 6;
  const stripeW = 5.6 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(stripeW, 0.1, 3.6),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? awningColor1 : awningColor2,
        roughness: 0.75
      })
    );
    stripe.position.set(-2.8 + stripeW * (i + 0.5), 3.3, -0.1);
    stripe.rotation.x = 0.22;
    stripe.castShadow = true;
    stall.add(stripe);
  }

  // Glowing hanging paper lanterns under awning
  for (const lx of [-1.4, 1.4]) {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffcf6b })
    );
    lantern.scale.set(1, 1.25, 1);
    lantern.position.set(lx, 2.65, -1.3);
    stall.add(lantern);

    const lSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        color: 0xffaa44,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    lSprite.position.set(lx, 2.65, -1.3);
    lSprite.scale.set(2.2, 2.2, 1);
    stall.add(lSprite);
  }

  // Colorful props on counter (jars / treats / flower baskets)
  const propColors = [0xff7043, 0xffca28, 0x66bb6a, 0xec407a];
  for (let p = 0; p < 4; p++) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.42, 10),
      new THREE.MeshStandardMaterial({
        color: propColors[(p + labelSeed) % propColors.length],
        roughness: 0.4
      })
    );
    jar.position.set(-1.6 + p * 1.05, 1.32, -0.8);
    stall.add(jar);
  }

  // Warm interior glow light
  const sLight = new THREE.PointLight(0xffa03a, 9, 10, 1.8);
  sLight.position.set(0, 2.4, -0.4);
  stall.add(sLight);

  scene.add(stall);
}

createMarketStall(-21, 21.8, 0xd84315, 0xfff3e0, 0);
createMarketStall(-11.5, 21.8, 0x1565c0, 0xfff8e1, 1);
createMarketStall(3.5, 21.8, 0xc2185b, 0xfff3e0, 2);
createMarketStall(13.5, 21.8, 0x2e7d32, 0xffe082, 3);
createMarketStall(23.5, 21.8, 0xef6c00, 0xfff8e1, 4);

// Coconut Palm Trees (ต้นมะพร้าว) swaying gently
const palmCrowns = [];
function createPalmTree(x, y, z, scale = 1, leanAngle = 0.18, leanDir = 0) {
  const tree = new THREE.Group();
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);

  const segments = 9;
  const segH = 0.95;
  let curX = 0;
  let curY = 0;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x543c2c, roughness: 0.92 });

  for (let i = 0; i < segments; i++) {
    const rBot = 0.28 - i * 0.018;
    const rTop = 0.26 - i * 0.018;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, segH, 8),
      trunkMat
    );
    const curve = (i / segments) * leanAngle;
    seg.position.set(curX, curY + segH * 0.5, 0);
    seg.rotation.z = -curve;
    seg.castShadow = true;
    tree.add(seg);
    curX += Math.sin(curve) * segH * 0.85;
    curY += Math.cos(curve) * segH * 0.92;
  }

  const crown = new THREE.Group();
  crown.position.set(curX, curY, 0);
  tree.add(crown);
  palmCrowns.push({ crown, phase: Math.random() * Math.PI * 2 });

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x1e4d2b,
    roughness: 0.78,
    side: THREE.DoubleSide
  });

  const frondCount = 8;
  for (let f = 0; f < frondCount; f++) {
    const frondPivot = new THREE.Group();
    frondPivot.rotation.y = (f / frondCount) * Math.PI * 2;
    frondPivot.rotation.x = 0.35 + (f % 2) * 0.22;

    // Arching frond blade built from 3 angled segments
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.46 - b * 0.09, 1.75, 4),
        frondMat
      );
      blade.scale.set(1.0, 1.0, 0.16);
      blade.rotation.x = Math.PI / 2 + b * 0.28;
      blade.position.set(0, -b * 0.36, 0.95 + b * 1.25);
      frondPivot.add(blade);
    }
    crown.add(frondPivot);
  }

  // Coconuts cluster
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x3b2615, roughness: 0.8 });
  for (let c = 0; c < 3; c++) {
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), cocoMat);
    const ang = (c / 3) * Math.PI * 2;
    coco.position.set(Math.cos(ang) * 0.24, -0.25, Math.sin(ang) * 0.24);
    crown.add(coco);
  }

  tree.rotation.y = leanDir;
  scene.add(tree);
}

createPalmTree(-28, 0.7, 19.5, 1.15, 0.32, 0.5);
createPalmTree(-16.5, 0.7, 20.5, 0.95, 0.25, -0.3);
createPalmTree(18.5, 0.7, 19.2, 1.1, 0.3, 2.2);
createPalmTree(29, 0.7, 18.8, 1.22, 0.36, 2.6);

// ------------------------------------------------------------
// 7. Far Bank / Temple Island: Golden Chedi & Thai Sala
// ------------------------------------------------------------
const templeGroup = new THREE.Group();
templeGroup.position.set(14, 0, -34);
scene.add(templeGroup);

// Island ground & stone embankment
const islandMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(23, 26, 2.6, 24),
  new THREE.MeshStandardMaterial({ color: 0x19231b, roughness: 0.95 })
);
islandMesh.scale.set(1.35, 1, 0.75);
islandMesh.position.y = 0.2;
islandMesh.receiveShadow = true;
templeGroup.add(islandMesh);

const wallTrim = new THREE.Mesh(
  new THREE.CylinderGeometry(22.2, 22.8, 0.6, 24),
  stoneMat
);
wallTrim.scale.set(1.35, 1, 0.75);
wallTrim.position.y = 1.4;
templeGroup.add(wallTrim);

// --- Golden Thai Chedi (เจดีย์สีทองอร่าม) ---
const goldMat = new THREE.MeshStandardMaterial({
  color: 0xf4b942,
  emissive: 0x7c4005,
  emissiveIntensity: 0.55,
  roughness: 0.28,
  metalness: 0.72
});
const brightGoldMat = new THREE.MeshStandardMaterial({
  color: 0xffd97d,
  emissive: 0xff9d2e,
  emissiveIntensity: 0.8,
  roughness: 0.22,
  metalness: 0.8
});

const chedi = new THREE.Group();
chedi.position.set(-1.5, 1.6, -1.5);
templeGroup.add(chedi);

// Multi-tiered square base (ฐานเขียง + ฐานบัว)
for (let t = 0; t < 3; t++) {
  const size = 7.4 - t * 1.15;
  const tier = new THREE.Mesh(
    new THREE.BoxGeometry(size, 0.75, size),
    t === 0 ? stoneMat : goldMat
  );
  tier.position.y = 0.35 + t * 0.75;
  tier.castShadow = true;
  tier.receiveShadow = true;
  chedi.add(tier);
}

// Octagonal lotus pedestal
const lotusPedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(2.15, 2.55, 1.1, 8),
  goldMat
);
lotusPedestal.position.y = 2.85;
chedi.add(lotusPedestal);

// Bell dome (องค์ระฆัง)
const bellDome = new THREE.Mesh(
  new THREE.SphereGeometry(1.95, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.65),
  goldMat
);
bellDome.scale.set(1, 1.28, 1);
bellDome.position.y = 3.55;
chedi.add(bellDome);

// Harmika (บัลลังก์)
const harmika = new THREE.Mesh(
  new THREE.BoxGeometry(1.45, 0.7, 1.45),
  brightGoldMat
);
harmika.position.y = 6.0;
chedi.add(harmika);

// Spire rings (ปล้องไฉน) & finial (ปลียอด)
const spire = new THREE.Mesh(
  new THREE.ConeGeometry(0.75, 4.4, 16),
  brightGoldMat
);
spire.position.y = 8.45;
chedi.add(spire);

for (let r = 0; r < 5; r++) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62 - r * 0.09, 0.06, 8, 16),
    brightGoldMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 6.7 + r * 0.45;
  chedi.add(ring);
}

// Warm orange-gold temple uplights on Chedi
const chediLight1 = new THREE.PointLight(0xff9829, 55, 34, 1.5);
chediLight1.position.set(-1.5, 6.0, 4.2);
templeGroup.add(chediLight1);

const chediLight2 = new THREE.PointLight(0xffb84d, 40, 28, 1.5);
chediLight2.position.set(-1.5, 10.5, 0.5);
templeGroup.add(chediLight2);

const chediHalo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: warmGlowTex,
    color: 0xffa63b,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
);
chediHalo.position.set(-1.5, 6.2, -1.5);
chediHalo.scale.set(22, 22, 1);
templeGroup.add(chediHalo);

// --- Thai Sala / Pavilion (ศาลาไทยริมน้ำ) ---
const sala = new THREE.Group();
sala.position.set(10.5, 1.6, 3.2);
sala.rotation.y = -0.24;
templeGroup.add(sala);

const salaFloor = new THREE.Mesh(
  new THREE.BoxGeometry(6.4, 0.45, 5.2),
  stoneMat
);
salaFloor.position.y = 0.22;
sala.add(salaFloor);

// Slender Thai pillars (red-lacquer & gold)
const pillarMat = new THREE.MeshStandardMaterial({
  color: 0x8d2219,
  roughness: 0.5
});
for (const px of [-2.6, 0, 2.6]) {
  for (const pz of [-2.0, 2.0]) {
    const pil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 3.2, 10),
      pillarMat
    );
    pil.position.set(px, 2.0, pz);
    sala.add(pil);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.15, 0.22, 10),
      brightGoldMat
    );
    cap.position.set(px, 3.55, pz);
    sala.add(cap);
  }
}

// Two-tiered Thai pitched roof (หลังคาทรงไทยซ้อนชั้น)
const roofTileMat = new THREE.MeshStandardMaterial({
  color: 0xb8381d,
  emissive: 0x3b1205,
  emissiveIntensity: 0.4,
  roughness: 0.55
});

function addGableRoof(y, w, h, d) {
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(w * 0.72, h, 4),
    roofTileMat
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, d / w);
  roof.position.y = y;
  sala.add(roof);

  // Golden gable trim / Cho Fah (ช่อฟ้า)
  const chofah = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.9, 6),
    brightGoldMat
  );
  chofah.position.set(0, y + h * 0.55, 0);
  sala.add(chofah);
}

addGableRoof(4.35, 7.2, 1.7, 5.8);
addGableRoof(5.45, 5.0, 1.5, 4.0);

// Glowing lantern inside Sala
const salaLantern = new THREE.Mesh(
  new THREE.SphereGeometry(0.32, 10, 10),
  new THREE.MeshBasicMaterial({ color: 0xffe49e })
);
salaLantern.position.set(0, 2.9, 0);
sala.add(salaLantern);

const salaLight = new THREE.PointLight(0xffa438, 36, 26, 1.6);
salaLight.position.set(0, 2.8, 0.6);
sala.add(salaLight);

// Temple shore stone lanterns & trees on island
for (let i = -3; i <= 3; i++) {
  const lx = i * 5.2;
  const lz = 9.2 - Math.abs(i) * 0.9;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.1, 8), stoneMat);
  post.position.set(lx, 2.0, lz);
  templeGroup.add(post);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffcf6b })
  );
  orb.position.set(lx, 2.65, lz);
  templeGroup.add(orb);
}

createPalmTree(2.5, 1.3, -39, 1.2, 0.24, 1.2);
createPalmTree(27.5, 1.3, -36, 1.05, 0.28, -0.8);
createPalmTree(32, 1.3, -31, 0.9, 0.22, -1.3);

// ------------------------------------------------------------
// 8. Rising Sky Lanterns (โคมลอยค่อยๆ ลอยขึ้นบนท้องฟ้า)
// ------------------------------------------------------------
const skyLanterns = [];
const lanternBodyGeo = new THREE.CylinderGeometry(0.55, 0.34, 1.05, 10, 1, true);
const lanternPaperMat = new THREE.MeshBasicMaterial({
  color: 0xffa642,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.88,
  fog: false
});
const lanternCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0, fog: false });

function spawnSkyLantern(initialProgress = Math.random()) {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(lanternBodyGeo, lanternPaperMat);
  grp.add(body);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), lanternCoreMat);
  core.position.y = -0.32;
  grp.add(core);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: warmGlowTex,
      color: 0xffa844,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    })
  );
  glow.scale.set(3.2, 3.2, 1);
  grp.add(glow);

  const originX = -32 + Math.random() * 76;
  const originZ = -65 + Math.random() * 52;
  const maxH = 58 + Math.random() * 26;
  const y = 3.5 + initialProgress * maxH;

  grp.position.set(originX, y, originZ);
  const scale = 0.65 + Math.random() * 0.55;
  grp.scale.setScalar(scale);

  scene.add(grp);
  skyLanterns.push({
    mesh: grp,
    baseX: originX,
    baseZ: originZ,
    speed: 0.75 + Math.random() * 0.65,
    swayPhase: Math.random() * Math.PI * 2,
    maxH
  });
}

for (let i = 0; i < 34; i++) {
  spawnSkyLantern(Math.random());
}

// ------------------------------------------------------------
// 9. Krathong 3D Builders & Floating Wish Sprite
// ------------------------------------------------------------
function addCandleAndIncense(parent, yOffset) {
  // Candle body
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.06, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe082, roughness: 0.4 })
  );
  candle.position.set(0, yOffset + 0.21, 0);
  parent.add(candle);

  // Flame
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.17, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff3a8 })
  );
  flame.position.set(0, yOffset + 0.49, 0);
  parent.add(flame);

  // Flame glow sprite
  const flameGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: warmGlowTex,
      color: 0xffb347,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  flameGlow.position.set(0, yOffset + 0.49, 0);
  flameGlow.scale.set(1.45, 1.45, 1);
  parent.add(flameGlow);

  // 3 Incense sticks with glowing red ember tips
  const stickMat = new THREE.MeshBasicMaterial({ color: 0xb88b58 });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff451a });
  for (let i = -1; i <= 1; i++) {
    const stickGrp = new THREE.Group();
    stickGrp.position.set(i * 0.08, yOffset + 0.05, -0.09);
    stickGrp.rotation.z = i * 0.11;
    stickGrp.rotation.x = -0.09;

    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5),
      stickMat
    );
    stick.position.y = 0.31;
    stickGrp.add(stick);

    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 6, 6),
      emberMat
    );
    ember.position.y = 0.63;
    stickGrp.add(ember);
    parent.add(stickGrp);
  }

  return { flame, flameGlow };
}

function createKrathongMesh(type) {
  const grp = new THREE.Group();

  if (type === 'banana') {
    // Classic banana trunk base
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.7, 0.24, 18),
      new THREE.MeshStandardMaterial({ color: 0x355e28, roughness: 0.75 })
    );
    base.position.y = 0.1;
    grp.add(base);

    // Folded banana leaf petals around rim (2 tiers)
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x458b32, roughness: 0.6 });
    const leafTipMat = new THREE.MeshStandardMaterial({ color: 0x6ab04c, roughness: 0.55 });
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), leafMat);
      petal.position.set(Math.cos(ang) * 0.73, 0.27, Math.sin(ang) * 0.73);
      petal.rotation.y = -ang;
      petal.rotation.z = -0.25;
      grp.add(petal);
    }
    for (let i = 0; i < 10; i++) {
      const ang = ((i + 0.5) / 10) * Math.PI * 2;
      const innerPetal = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 4), leafTipMat);
      innerPetal.position.set(Math.cos(ang) * 0.52, 0.3, Math.sin(ang) * 0.52);
      innerPetal.rotation.y = -ang;
      grp.add(innerPetal);
    }

    // Marigold flowers & white jasmine crown
    const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.5 });
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), marigoldMat);
      fl.position.set(Math.cos(ang) * 0.28, 0.27, Math.sin(ang) * 0.28);
      grp.add(fl);
    }
  } else if (type === 'lotus') {
    // Green lily pad underneath
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.84, 0.06, 20),
      new THREE.MeshStandardMaterial({ color: 0x2e6f40, roughness: 0.7 })
    );
    pad.position.y = 0.03;
    grp.add(pad);

    // 3 tiers of pink lotus petals
    const outerPink = new THREE.MeshStandardMaterial({ color: 0xec6f9b, roughness: 0.45 });
    const innerPink = new THREE.MeshStandardMaterial({ color: 0xf8b4cc, roughness: 0.4 });
    for (let tier = 0; tier < 3; tier++) {
      const count = 12 - tier * 2;
      const radius = 0.62 - tier * 0.16;
      const tilt = 1.05 - tier * 0.28;
      const mat = tier === 0 ? outerPink : innerPink;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + tier * 0.25;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mat);
        p.scale.set(0.75, 1.45, 0.35);
        p.position.set(Math.cos(ang) * radius, 0.22 + tier * 0.07, Math.sin(ang) * radius);
        p.rotation.order = 'YXZ';
        p.rotation.y = -ang + Math.PI / 2;
        p.rotation.x = tilt;
        grp.add(p);
      }
    }
    const center = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.18, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.5 })
    );
    center.position.y = 0.24;
    grp.add(center);
  } else if (type === 'bread') {
    // Eco bread base
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xd49653, roughness: 0.75 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.64, 0.22, 16), breadMat);
    base.position.y = 0.11;
    grp.add(base);

    // Pastel bread petals around rim
    const pastelCols = [0xffab91, 0xfff59d, 0xa5d6a7, 0xf48fb1];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshStandardMaterial({ color: pastelCols[i % pastelCols.length], roughness: 0.65 })
      );
      puff.scale.set(1, 0.72, 1.15);
      puff.position.set(Math.cos(ang) * 0.62, 0.22, Math.sin(ang) * 0.62);
      grp.add(puff);
    }
  } else {
    // Golden Coconut Shell (กะลาทองคำ)
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.45 });
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 18, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      shellMat
    );
    shell.position.y = 0.36;
    grp.add(shell);

    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.71, 0.055, 8, 24),
      brightGoldMat
    );
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.36;
    grp.add(goldRim);

    // White jasmine dots around rim
    const jasMat = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.5 });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const j = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), jasMat);
      j.position.set(Math.cos(ang) * 0.56, 0.36, Math.sin(ang) * 0.56);
      grp.add(j);
    }
  }

  const { flame, flameGlow } = addCandleAndIncense(grp, type === 'coconut' ? 0.32 : 0.24);
  grp.userData.flame = flame;
  grp.userData.flameGlow = flameGlow;

  return grp;
}

// Floating Text Sprite above Krathong (with generous vertical padding for Thai tone marks)
function wrapThaiText(ctx, text, maxWidth) {
  if (!text) return [];
  const chars = Array.from(text);
  const lines = [];
  let current = '';
  for (const ch of chars) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

function drawWishCanvas(canvas, name, wish) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const displayName = (name || 'ผู้มาลอยกระทง').trim();
  const displayWish = (wish || 'ขอให้พบเจอแต่ความสุขความเจริญ').trim();

  ctx.font = '500 26px "Noto Sans Thai", sans-serif';
  const wishLines = wrapThaiText(ctx, `"${displayWish}"`, 540);

  const boxW = 580;
  const boxH = wishLines.length > 1 ? 156 : 122;
  const boxX = (canvas.width - boxW) / 2;
  const boxY = (canvas.height - boxH) / 2 - 6;

  // Glassmorphic pill background
  ctx.save();
  ctx.fillStyle = 'rgba(8, 14, 34, 0.76)';
  ctx.strokeStyle = 'rgba(255, 214, 120, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 24);
  ctx.fill();
  ctx.stroke();

  // Subtle pointer tail
  ctx.fillStyle = 'rgba(255, 214, 120, 0.75)';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, boxY + boxH + 14, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Name in warm gold
  ctx.font = '600 28px "Noto Sans Thai", sans-serif';
  ctx.fillStyle = '#ffe18c';
  ctx.fillText(`🪷 ${displayName}`, canvas.width / 2, boxY + 38);

  // Wish in soft white
  ctx.font = '400 24px "Noto Sans Thai", sans-serif';
  ctx.fillStyle = '#f7f4ec';
  wishLines.forEach((line, idx) => {
    ctx.fillText(line, canvas.width / 2, boxY + 84 + idx * 34);
  });
}

function createWishSprite(name, wish) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 240;
  drawWishCanvas(canvas, name, wish);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, 2.35, 0);
  sprite.scale.set(6.2, 2.32, 1);
  sprite.userData = { canvas, tex, name, wish };
  return sprite;
}

// ------------------------------------------------------------
// 10. Active Krathongs, Ripple Rings & Sparkles
// ------------------------------------------------------------
const activeKrathongs = [];
const waterRipples = [];
const launchSparkles = [];
const krathongCountEl = document.getElementById('krathong-count');
let latestUserKrathong = null;
let isFollowingUserKrathong = false;

function spawnWaterRipple(x, z) {
  const geo = new THREE.RingGeometry(0.55, 0.72, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffd578,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0.08, z);
  scene.add(mesh);
  waterRipples.push({ mesh, age: 0, maxAge: 2.2 });
}

function spawnLaunchSparkles(x, z) {
  const count = 22;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel = [];
  for (let i = 0; i < count; i++) {
    pos[i * 3] = x + (Math.random() - 0.5) * 1.1;
    pos[i * 3 + 1] = 0.4 + Math.random() * 0.5;
    pos[i * 3 + 2] = z + (Math.random() - 0.5) * 1.1;
    vel.push(new THREE.Vector3(
      (Math.random() - 0.5) * 0.7,
      0.9 + Math.random() * 1.3,
      (Math.random() - 0.5) * 0.7
    ));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe28a,
    size: 0.24,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  launchSparkles.push({ pts, vel, age: 0, maxAge: 2.4 });
}

function launchKrathong({ type, name, wish, startX, startZ, isUser = false }) {
  const mesh = createKrathongMesh(type);
  mesh.position.set(startX, isUser ? 0.65 : 0.05, startZ);
  mesh.scale.setScalar(isUser ? 1.12 : 1.0);
  scene.add(mesh);

  const label = createWishSprite(name, wish);
  mesh.add(label);

  // Subtle local point light for user krathong or close ones
  let kLight = null;
  if (isUser || activeKrathongs.length < 6) {
    kLight = new THREE.PointLight(0xffa73b, 4.2, 8.5, 1.8);
    kLight.position.set(0, 0.75, 0);
    mesh.add(kLight);
  }

  const item = {
    mesh,
    label,
    isUser,
    age: 0,
    dropTime: isUser ? 1.0 : 0.0,
    baseZ: startZ,
    // River current drifts toward +X and slightly out into center (-Z)
    vx: 0.52 + Math.random() * 0.22,
    vz: isUser ? -0.35 : (Math.random() - 0.5) * 0.08,
    bobPhase: Math.random() * Math.PI * 2,
    spinSpeed: (Math.random() - 0.5) * 0.14
  };

  activeKrathongs.push(item);
  krathongCountEl.textContent = activeKrathongs.length;

  if (isUser) {
    latestUserKrathong = item;
    spawnWaterRipple(startX, startZ);
    spawnLaunchSparkles(startX, startZ);
    document.getElementById('btn-follow').style.display = 'inline-flex';
  }
  return item;
}

// Pre-populate ambient krathongs drifting across the river
const ambientSamples = [
  { type: 'lotus', name: 'พลอยใส', wish: 'ขอให้ครอบครัวมีความสุขตลอดปี', x: -24, z: 3.5 },
  { type: 'banana', name: 'ต้นกล้า', wish: 'ลอยความทุกข์ไปกับสายน้ำ', x: -11, z: -2.5 },
  { type: 'coconut', name: 'มินตรา', wish: 'สมหวังในหน้าที่การงานและความรัก', x: 3, z: 1.5 },
  { type: 'bread', name: 'กิตติ', wish: 'สุขภาพแข็งแรง ปลอดภัยทุกเส้นทาง', x: 17, z: -5.5 },
  { type: 'lotus', name: 'ดาวเหนือ', wish: 'สุขสันต์วันลอยกระทง คืนวันเพ็ญ', x: -34, z: -6.0 }
];
ambientSamples.forEach((s) => {
  launchKrathong({
    type: s.type,
    name: s.name,
    wish: s.wish,
    startX: s.x,
    startZ: s.z,
    isUser: false
  });
});

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    for (const k of activeKrathongs) {
      const ud = k.label?.userData;
      if (ud?.canvas && ud?.tex) {
        drawWishCanvas(ud.canvas, ud.name, ud.wish);
        ud.tex.needsUpdate = true;
      }
    }
  });
}

// ------------------------------------------------------------
// 11. Gentle Web Audio Night Ambience & Launch Chime (Optional)
// ------------------------------------------------------------
let audioCtx = null;
let soundEnabled = false;
let ambientGain = null;

function initAudio() {
  if (audioCtx) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioCtx();

  // Soft filtered noise simulating gentle river waves
  const bufferSize = audioCtx.sampleRate * 2;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  let lastOut = 0.0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    output[i] = (lastOut + 0.02 * white) / 1.02;
    lastOut = output[i];
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 340;

  ambientGain = audioCtx.createGain();
  ambientGain.gain.value = 0.0;

  noise.connect(filter);
  filter.connect(ambientGain);
  ambientGain.connect(audioCtx.destination);
  noise.start();
}

function playLaunchChime() {
  if (!soundEnabled || !audioCtx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // Calm pentatonic-like chime
  const now = audioCtx.currentTime;
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.05, now + i * 0.11 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 1.4);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + i * 0.11);
    osc.stop(now + i * 0.11 + 1.5);
  });
}

const soundBtn = document.getElementById('btn-sound');
soundBtn.addEventListener('click', () => {
  initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  soundEnabled = !soundEnabled;
  ambientGain.gain.setTargetAtTime(soundEnabled ? 0.16 : 0.0, audioCtx.currentTime, 0.4);
  soundBtn.textContent = soundEnabled ? '🔊 เสียงบรรยากาศ' : '🔇 เสียงบรรยากาศ';
  soundBtn.classList.toggle('active', soundEnabled);
});

// ------------------------------------------------------------
// 12. UI Interactions (Minimalist Form & Camera Controls)
// ------------------------------------------------------------
let selectedType = 'banana';
const krathongOptions = document.querySelectorAll('.krathong-option');
krathongOptions.forEach((btn) => {
  btn.addEventListener('click', () => {
    krathongOptions.forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedType = btn.dataset.type;
  });
});

const panelWrapper = document.getElementById('panel-wrapper');
document.getElementById('panel-header').addEventListener('click', () => {
  panelWrapper.classList.toggle('collapsed');
});

const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

const followBtn = document.getElementById('btn-follow');
followBtn.addEventListener('click', () => {
  isFollowingUserKrathong = !isFollowingUserKrathong;
  followBtn.classList.toggle('active', isFollowingUserKrathong);
  followBtn.textContent = isFollowingUserKrathong ? '🎯 กำลังตามกระทง' : '🎯 ตามกระทงของฉัน';
});

let cameraTransition = null;
document.getElementById('btn-camera-reset').addEventListener('click', () => {
  isFollowingUserKrathong = false;
  followBtn.classList.remove('active');
  followBtn.textContent = '🎯 ตามกระทงของฉัน';
  cameraTransition = {
    startPos: camera.position.clone(),
    endPos: DEFAULT_CAM_POS.clone(),
    startTarget: controls.target.clone(),
    endTarget: DEFAULT_TARGET.clone(),
    t: 0
  };
});

document.getElementById('krathong-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const nameInput = document.getElementById('input-name');
  const wishInput = document.getElementById('input-wish');

  const name = nameInput.value.trim() || 'ผู้มีจิตศรัทธา';
  const wish = wishInput.value.trim() || 'ขอให้พบเจอแต่ความสุขความเจริญตลอดไป';

  // Launch right in front of the wooden pier steps
  const launchX = -4.0 + (Math.random() - 0.5) * 2.2;
  const launchZ = 8.4 + (Math.random() - 0.5) * 0.8;

  launchKrathong({
    type: selectedType,
    name,
    wish,
    startX: launchX,
    startZ: launchZ,
    isUser: true
  });

  playLaunchChime();
  showToast(`🪷 ปล่อยกระทงของ "${name}" ลงสู่สายน้ำแล้ว`);

  // Gently pan toward the launched krathong at the pier
  isFollowingUserKrathong = false;
  followBtn.classList.remove('active');
  followBtn.textContent = '🎯 ตามกระทงของฉัน';
  cameraTransition = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(launchX - 10, 14, launchZ + 18),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(launchX + 3, 1.2, launchZ - 5),
    t: 0
  };

  // Collapse panel gently on small screens so user sees the river clearly
  if (window.innerWidth < 768) {
    panelWrapper.classList.add('collapsed');
  }
});

// ------------------------------------------------------------
// 13. Animation Loop
// ------------------------------------------------------------
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // Update sky stars & water shader time
  starMat.uniforms.uTime.value = elapsed;
  waterMat.uniforms.uTime.value = elapsed;

  // Sway coconut palm crowns gently
  for (const p of palmCrowns) {
    p.crown.rotation.z = Math.sin(elapsed * 1.1 + p.phase) * 0.045;
    p.crown.rotation.x = Math.cos(elapsed * 0.85 + p.phase) * 0.035;
  }

  // Rise sky lanterns smoothly
  for (const l of skyLanterns) {
    l.mesh.position.y += l.speed * dt;
    l.mesh.position.x = l.baseX + Math.sin(elapsed * 0.55 + l.swayPhase) * 1.6 + (l.mesh.position.y * 0.08);
    l.mesh.position.z = l.baseZ + Math.cos(elapsed * 0.45 + l.swayPhase) * 1.2;
    l.mesh.rotation.y += 0.25 * dt;

    if (l.mesh.position.y > l.maxH) {
      l.mesh.position.y = 3.5;
      l.baseX = -32 + Math.random() * 76;
      l.baseZ = -65 + Math.random() * 52;
    }
  }

  // Move floating krathongs along the river current
  for (let i = activeKrathongs.length - 1; i >= 0; i--) {
    const k = activeKrathongs[i];
    k.age += dt;

    // Smooth drop onto water surface when freshly launched
    let dropY = 0;
    if (k.age < k.dropTime) {
      const p = k.age / k.dropTime;
      dropY = (1 - p) * (1 - p) * 0.6;
    }

    // Gentle river current + natural wave bobbing
    k.mesh.position.x += k.vx * dt;
    // Gradually settle toward main river channel (z ~ -8 to +4)
    if (k.mesh.position.z > 2.5) {
      k.mesh.position.z += k.vz * dt;
    } else {
      k.mesh.position.z += Math.sin(elapsed * 0.4 + k.bobPhase) * 0.06 * dt;
    }

    const waveY = Math.sin(k.mesh.position.x * 0.22 + elapsed * 1.15) *
                  Math.cos(k.mesh.position.z * 0.18 + elapsed * 0.85) * 0.08;
    k.mesh.position.y = 0.03 + waveY + dropY;
    k.mesh.rotation.x = Math.sin(elapsed * 1.4 + k.bobPhase) * 0.04;
    k.mesh.rotation.z = Math.cos(elapsed * 1.2 + k.bobPhase) * 0.04;
    k.mesh.rotation.y += k.spinSpeed * dt;

    // Flicker candle flame
    const flicker = 0.9 + Math.sin(elapsed * 14 + k.bobPhase) * 0.12 + Math.cos(elapsed * 23) * 0.06;
    if (k.mesh.userData.flame) {
      k.mesh.userData.flame.scale.set(1, flicker, 1);
      k.mesh.userData.flameGlow.scale.setScalar(1.35 + flicker * 0.22);
    }

    // Wrap ambient krathongs around when they drift far downstream (+X)
    if (k.mesh.position.x > 62) {
      if (k.isUser) {
        // Keep user's krathong looping gently back upstream so it isn't lost
        k.mesh.position.x = -52;
        k.mesh.position.z = -4 + (Math.random() - 0.5) * 10;
      } else {
        k.mesh.position.x = -56;
      }
    }
  }

  // Expand & fade launch ripples
  for (let i = waterRipples.length - 1; i >= 0; i--) {
    const r = waterRipples[i];
    r.age += dt;
    const p = r.age / r.maxAge;
    const s = 1 + p * 5.8;
    r.mesh.scale.set(s, 1, s);
    r.mesh.material.opacity = (1 - p) * 0.72;
    if (p >= 1) {
      scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      waterRipples.splice(i, 1);
    }
  }

  // Rise & fade launch sparkles
  for (let i = launchSparkles.length - 1; i >= 0; i--) {
    const sp = launchSparkles[i];
    sp.age += dt;
    const p = sp.age / sp.maxAge;
    const posAttr = sp.pts.geometry.getAttribute('position');
    for (let j = 0; j < sp.vel.length; j++) {
      posAttr.setXYZ(
        j,
        posAttr.getX(j) + sp.vel[j].x * dt,
        posAttr.getY(j) + sp.vel[j].y * dt,
        posAttr.getZ(j) + sp.vel[j].z * dt
      );
    }
    posAttr.needsUpdate = true;
    sp.pts.material.opacity = 1 - p;
    if (p >= 1) {
      scene.remove(sp.pts);
      sp.pts.geometry.dispose();
      sp.pts.material.dispose();
      launchSparkles.splice(i, 1);
    }
  }

  // Feed static + dynamic krathong lights into water reflection shader
  let lightIdx = 0;
  for (const sr of staticReflectors) {
    if (lightIdx >= MAX_WATER_LIGHTS) break;
    waterLightPosArr[lightIdx].copy(sr.pos);
    waterLightColArr[lightIdx].copy(sr.color);
    waterLightPowArr[lightIdx] = sr.power;
    lightIdx++;
  }
  // Prioritize user's krathongs first for water reflections
  const sortedKrathongs = [...activeKrathongs].sort((a, b) => (b.isUser ? 1 : 0) - (a.isUser ? 1 : 0));
  for (const k of sortedKrathongs) {
    if (lightIdx >= MAX_WATER_LIGHTS) break;
    waterLightPosArr[lightIdx].set(k.mesh.position.x, k.mesh.position.y + 0.65, k.mesh.position.z);
    waterLightColArr[lightIdx].setHex(0xffab40);
    waterLightPowArr[lightIdx] = k.isUser ? 0.65 : 0.42;
    lightIdx++;
  }
  for (; lightIdx < MAX_WATER_LIGHTS; lightIdx++) {
    waterLightPowArr[lightIdx] = 0;
  }

  // Smooth camera transition or follow mode
  if (cameraTransition) {
    cameraTransition.t = Math.min(1, cameraTransition.t + dt * 1.1);
    const ease = 1 - Math.pow(1 - cameraTransition.t, 3);
    camera.position.lerpVectors(cameraTransition.startPos, cameraTransition.endPos, ease);
    controls.target.lerpVectors(cameraTransition.startTarget, cameraTransition.endTarget, ease);
    if (cameraTransition.t >= 1) cameraTransition = null;
  } else if (isFollowingUserKrathong && latestUserKrathong) {
    const kp = latestUserKrathong.mesh.position;
    const desiredTarget = new THREE.Vector3(kp.x, kp.y + 1.0, kp.z);
    const desiredCam = new THREE.Vector3(kp.x - 8, 9.5, kp.z + 13);
    controls.target.lerp(desiredTarget, 0.04);
    camera.position.lerp(desiredCam, 0.03);
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();

// Responsive Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  starMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
});

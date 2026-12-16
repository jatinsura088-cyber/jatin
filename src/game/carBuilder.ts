import * as THREE from 'three';
import { CarBodyStyle } from './types';

export interface CarModelHandles {
  group: THREE.Group;
  wheels: THREE.Group[];
  bodyMeshes: THREE.Mesh[];
  brakeLights: THREE.MeshStandardMaterial;
  headlightBeam?: THREE.SpotLight;
  paintMaterial: THREE.MeshPhysicalMaterial;
}

function createWheel(
  radius: number,
  width: number,
  rimColor: number,
  isSlick = false
): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Tire rubber (matte dark)
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: isSlick ? 0.65 : 0.85,
    metalness: 0.05,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Inner alloy rim barrel
  const rimGeo = new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.02, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: 0.9,
    roughness: 0.22,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rim);

  // Brake caliper / center hub cap
  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.05, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.5,
    roughness: 0.35,
  });
  const hub = new THREE.Mesh(hubGeo, hubMat);
  wheelGroup.add(hub);

  // 5 spoke bars on outside face for visible rotation feedback
  const spokeGeo = new THREE.BoxGeometry(width + 0.03, radius * 1.15, 0.045);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wheelGroup.add(spoke);
  }

  return wheelGroup;
}

function buildSculptedBodyShape(style: CarBodyStyle): THREE.Shape {
  // Side profile along Z (mapped to X in 2D Shape, then extruded along X and rotated)
  // Front is +X in 2D shape (which maps to -Z forward in car local space after rotation)
  const s = new THREE.Shape();
  if (style === 'supercar') {
    s.moveTo(-2.15, 0.24);
    s.lineTo(2.1, 0.22);
    s.lineTo(2.22, 0.36);
    s.lineTo(1.55, 0.58);
    s.lineTo(0.65, 0.66);
    s.lineTo(0.05, 1.04);
    s.lineTo(-0.95, 1.03);
    s.lineTo(-1.85, 0.72);
    s.lineTo(-2.18, 0.66);
    s.lineTo(-2.15, 0.24);
  } else if (style === 'racing') {
    s.moveTo(-2.25, 0.20);
    s.lineTo(2.25, 0.18);
    s.lineTo(2.35, 0.30);
    s.lineTo(1.25, 0.48);
    s.lineTo(0.45, 0.56);
    s.lineTo(-0.1, 0.94);
    s.lineTo(-0.95, 0.92);
    s.lineTo(-1.75, 0.62);
    s.lineTo(-2.22, 0.58);
    s.lineTo(-2.25, 0.20);
  } else if (style === 'muscle') {
    s.moveTo(-2.18, 0.28);
    s.lineTo(2.15, 0.26);
    s.lineTo(2.2, 0.64);
    s.lineTo(1.85, 0.74);
    s.lineTo(0.65, 0.78);
    s.lineTo(0.15, 1.18);
    s.lineTo(-1.05, 1.18);
    s.lineTo(-1.85, 0.84);
    s.lineTo(-2.2, 0.78);
    s.lineTo(-2.18, 0.28);
  } else if (style === 'luxury') {
    s.moveTo(-2.25, 0.25);
    s.lineTo(2.22, 0.25);
    s.lineTo(2.28, 0.52);
    s.lineTo(1.75, 0.72);
    s.lineTo(0.65, 0.78);
    s.lineTo(0.05, 1.19);
    s.lineTo(-1.15, 1.18);
    s.lineTo(-1.98, 0.84);
    s.lineTo(-2.26, 0.72);
    s.lineTo(-2.25, 0.25);
  } else {
    // 'sports'
    s.moveTo(-2.12, 0.24);
    s.lineTo(2.1, 0.24);
    s.lineTo(2.18, 0.48);
    s.lineTo(1.58, 0.66);
    s.lineTo(0.62, 0.74);
    s.lineTo(0.02, 1.12);
    s.lineTo(-1.02, 1.10);
    s.lineTo(-1.85, 0.78);
    s.lineTo(-2.14, 0.68);
    s.lineTo(-2.12, 0.24);
  }
  return s;
}

export function buildPlayerCar(
  style: CarBodyStyle,
  colorHex: string,
  stripeColorHex?: string,
  contactShadowTex?: THREE.Texture
): CarModelHandles {
  const group = new THREE.Group();
  const bodyMeshes: THREE.Mesh[] = [];
  const wheels: THREE.Group[] = [];

  // Primary metallic car paint with physical clearcoat
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x11141a,
    metalness: 0.25,
    roughness: 0.58,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.15,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.15,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });

  const brakeLights = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e1e,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // 1. Primary sculpted silhouette via ExtrudeGeometry
  const bodyWidth = style === 'supercar' || style === 'racing' ? 1.88 : 1.78;
  const shape = buildSculptedBodyShape(style);
  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  // Center extrusion along X, rotate so +X shape becomes -Z (forward)
  extrudeGeo.translate(0, 0, -bodyWidth / 2);
  extrudeGeo.rotateY(Math.PI / 2);
  const mainBody = new THREE.Mesh(extrudeGeo, paintMaterial);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);
  bodyMeshes.push(mainBody);

  // 2. Carbon lower chassis / front splitter / rear diffuser
  const skirtGeo = new THREE.BoxGeometry(bodyWidth + 0.12, 0.11, 4.46);
  const skirt = new THREE.Mesh(skirtGeo, carbonMat);
  skirt.position.set(0, 0.23, 0);
  skirt.castShadow = true;
  group.add(skirt);

  // Front splitter lip
  const splitterGeo = new THREE.BoxGeometry(bodyWidth + 0.16, 0.06, 0.35);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.20, -2.18);
  group.add(splitter);

  // 3. Tinted cabin windshield + side windows canopy
  const canopyWidth = bodyWidth * 0.82;
  const canopyLen = style === 'racing' ? 1.35 : 1.72;
  const canopyGeo = new THREE.BoxGeometry(canopyWidth, 0.34, canopyLen);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, style === 'supercar' || style === 'racing' ? 0.84 : 0.94, 0.18);
  canopy.rotation.x = 0.08;
  group.add(canopy);

  // 4. Racing stripes or roof detail
  if (stripeColorHex || style === 'muscle' || style === 'racing') {
    const stripeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(stripeColorHex || '#f8fafc'),
      roughness: 0.35,
      metalness: 0.2,
    });
    for (const sx of [-0.22, 0.22]) {
      const stripeGeo = new THREE.BoxGeometry(0.14, 0.02, 3.6);
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.set(sx, style === 'muscle' ? 0.79 : 0.72, -0.25);
      group.add(stripe);
    }
  }

  // 5. Style-specific signature accents (Spoiler, Supercharger, or Roof Scoop)
  if (style === 'sports' || style === 'supercar' || style === 'racing') {
    const wingW = style === 'racing' ? bodyWidth + 0.22 : bodyWidth + 0.04;
    const wingY = style === 'racing' ? 1.12 : 0.96;
    const wingGeo = new THREE.BoxGeometry(wingW, 0.06, 0.34);
    const wing = new THREE.Mesh(wingGeo, carbonMat);
    wing.position.set(0, wingY, 2.04);
    wing.rotation.x = -0.1;
    wing.castShadow = true;
    group.add(wing);

    const strutGeo = new THREE.BoxGeometry(0.06, 0.28, 0.16);
    for (const px of [-0.52, 0.52]) {
      const strut = new THREE.Mesh(strutGeo, carbonMat);
      strut.position.set(px, wingY - 0.14, 2.02);
      group.add(strut);
    }
  }

  if (style === 'muscle') {
    // Raised chrome supercharger blower on hood
    const blowerGeo = new THREE.BoxGeometry(0.56, 0.2, 0.72);
    const blower = new THREE.Mesh(blowerGeo, chromeMat);
    blower.position.set(0, 0.84, -1.12);
    blower.castShadow = true;
    group.add(blower);

    const intakeGeo = new THREE.BoxGeometry(0.46, 0.12, 0.18);
    const intake = new THREE.Mesh(intakeGeo, new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }));
    intake.position.set(0, 0.94, -1.35);
    group.add(intake);
  }

  if (style === 'luxury') {
    // Chrome front grille slats
    const grilleGeo = new THREE.BoxGeometry(1.1, 0.22, 0.08);
    const grille = new THREE.Mesh(grilleGeo, chromeMat);
    grille.position.set(0, 0.44, -2.24);
    group.add(grille);
  }

  // 6. Side mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.09, 0.14);
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorGeo, paintMaterial);
    mirror.position.set(side * (bodyWidth / 2 + 0.12), 0.78, -0.45);
    group.add(mirror);
    bodyMeshes.push(mirror);
  }

  // 7. LED Headlights & Taillights
  const headGeo = new THREE.BoxGeometry(0.36, 0.09, 0.08);
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(side * 0.64, 0.46, -2.18);
    group.add(hl);
  }

  const tailGeo = new THREE.BoxGeometry(0.46, 0.1, 0.08);
  for (const side of [-1, 1]) {
    const tl = new THREE.Mesh(tailGeo, brakeLights);
    tl.position.set(side * 0.62, 0.56, 2.18);
    group.add(tl);
  }

  // Center LED light bar for supercar/luxury
  if (style === 'supercar' || style === 'luxury') {
    const barGeo = new THREE.BoxGeometry(1.3, 0.045, 0.07);
    const bar = new THREE.Mesh(barGeo, brakeLights);
    bar.position.set(0, 0.56, 2.18);
    group.add(bar);
  }

  // 8. Exhaust tips
  const exhaustGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.18, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustOffsets = style === 'muscle' ? [-0.62, -0.46, 0.46, 0.62] : [-0.48, 0.48];
  for (const ex of exhaustOffsets) {
    const tip = new THREE.Mesh(exhaustGeo, chromeMat);
    tip.position.set(ex, 0.25, 2.22);
    group.add(tip);
  }

  // 9. Four Rotating Wheels (grounded so wheel bottom sits at y = 0)
  const wheelRadius = 0.35;
  const wheelWidth = style === 'racing' || style === 'supercar' ? 0.32 : 0.27;
  const wheelX = bodyWidth / 2 + 0.03;
  const wheelPositions: [number, number, number][] = [
    [-wheelX, wheelRadius, -1.36],
    [wheelX, wheelRadius, -1.36],
    [-wheelX, wheelRadius, 1.34],
    [wheelX, wheelRadius, 1.34],
  ];
  const rimTint = style === 'luxury' ? 0xf1f5f9 : style === 'muscle' ? 0x94a3b8 : 0xd1d5db;
  for (const [wx, wy, wz] of wheelPositions) {
    const w = createWheel(wheelRadius, wheelWidth, rimTint, style === 'racing');
    w.position.set(wx, wy, wz);
    group.add(w);
    wheels.push(w);
  }

  // 10. Grounded Contact Shadow Plane
  if (contactShadowTex) {
    const shadowGeo = new THREE.PlaneGeometry(3.1, 5.4);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.015;
    group.add(shadowMesh);
  }

  return { group, wheels, bodyMeshes, brakeLights, paintMaterial };
}

export type TrafficKind = 'sedan' | 'suv' | 'truck' | 'van';

export function buildTrafficVehicle(
  kind: TrafficKind,
  colorHex: number,
  contactShadowTex: THREE.Texture
): { group: THREE.Group; width: number; length: number } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.45,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.4,
  });
  const darkTrim = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
    metalness: 0.1,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 1.1,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.2,
  });

  let width = 1.85;
  let length = 4.3;

  if (kind === 'truck') {
    width = 2.2;
    length = 7.2;

    // Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.9, 2.0), bodyMat);
    cab.position.set(0, 1.32, -2.4);
    cab.castShadow = true;
    group.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 0.1), glassMat);
    windshield.position.set(0, 1.75, -3.41);
    group.add(windshield);

    // Cargo trailer
    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.65,
      metalness: 0.15,
    });
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.18, 2.35, 4.9), cargoMat);
    trailer.position.set(0, 1.65, 1.05);
    trailer.castShadow = true;
    group.add(trailer);

    // Rear bumper + taillights
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.25, 0.2), darkTrim);
    bumper.position.set(0, 0.42, 3.52);
    group.add(bumper);

    for (const sx of [-0.82, 0.82]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), tailMat);
      tl.position.set(sx, 0.62, 3.53);
      group.add(tl);
    }

    const wheelCoords: [number, number][] = [
      [-1.02, -2.5],
      [1.02, -2.5],
      [-1.02, 0.6],
      [1.02, 0.6],
      [-1.02, 2.4],
      [1.02, 2.4],
    ];
    for (const [wx, wz] of wheelCoords) {
      const w = createWheel(0.42, 0.28, 0x94a3b8);
      w.position.set(wx, 0.42, wz);
      group.add(w);
    }
  } else if (kind === 'suv' || kind === 'van') {
    width = 1.94;
    length = kind === 'van' ? 4.9 : 4.55;
    const h = kind === 'van' ? 1.55 : 1.15;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 0.62, length), bodyMat);
    lower.position.set(0, 0.62, 0);
    lower.castShadow = true;
    group.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, h * 0.65, length * 0.72), bodyMat);
    upper.position.set(0, 0.92 + h * 0.25, 0.22);
    upper.castShadow = true;
    group.add(upper);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, h * 0.48, length * 0.66), glassMat);
    glass.position.set(0, 0.95 + h * 0.22, 0.2);
    group.add(glass);

    for (const sx of [-0.66, 0.66]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), tailMat);
      tl.position.set(sx, 0.68, length / 2 + 0.02);
      group.add(tl);

      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), headMat);
      hl.position.set(sx, 0.62, -length / 2 - 0.02);
      group.add(hl);
    }

    for (const [wx, wz] of [
      [-width / 2, -1.4],
      [width / 2, -1.4],
      [-width / 2, 1.4],
      [width / 2, 1.4],
    ]) {
      const w = createWheel(0.36, 0.24, 0x94a3b8);
      w.position.set(wx, 0.36, wz);
      group.add(w);
    }
  } else {
    // Sedan
    width = 1.8;
    length = 4.25;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 0.54, length), bodyMat);
    lower.position.set(0, 0.54, 0);
    lower.castShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width - 0.22, 0.54, 2.05), glassMat);
    cabin.position.set(0, 1.02, 0.12);
    cabin.castShadow = true;
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width - 0.26, 0.08, 1.55), bodyMat);
    roof.position.set(0, 1.30, 0.18);
    group.add(roof);

    for (const sx of [-0.62, 0.62]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.08), tailMat);
      tl.position.set(sx, 0.6, length / 2 + 0.02);
      group.add(tl);

      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.08), headMat);
      hl.position.set(sx, 0.55, -length / 2 - 0.02);
      group.add(hl);
    }

    for (const [wx, wz] of [
      [-width / 2, -1.3],
      [width / 2, -1.3],
      [-width / 2, 1.3],
      [width / 2, 1.3],
    ]) {
      const w = createWheel(0.33, 0.22, 0xcbd5e1);
      w.position.set(wx, 0.33, wz);
      group.add(w);
    }
  }

  // Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(width + 1.0, length + 1.0);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadowMesh.position.y = 0.015;
  group.add(shadowMesh);

  return { group, width, length };
}

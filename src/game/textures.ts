import * as THREE from 'three';

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture(
  env: 'night_city' | 'desert_sunset' | 'alpine_day',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base asphalt tone per environment
  const baseAsphalt =
    env === 'night_city' ? '#141923' : env === 'desert_sunset' ? '#252224' : '#262b33';
  ctx.fillStyle = baseAsphalt;
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v}, ${v}, ${v}, ${0.02 + Math.random() * 0.03})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear tracks in the 4 lanes
  const laneCenters = [w * 0.17, w * 0.39, w * 0.61, w * 0.83];
  for (const cx of laneCenters) {
    const grad = ctx.createLinearGradient(cx - 50, 0, cx + 50, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.3, 'rgba(0,0,0,0.14)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.14)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 50, 0, 100, h);
  }

  // Outer shoulder curb / rumble strips
  const curbWidth = 28;
  const stripeCount = 8;
  const stripeH = h / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const color =
      i % 2 === 0
        ? env === 'night_city'
          ? '#06b6d4'
          : env === 'desert_sunset'
            ? '#f97316'
            : '#ef4444'
        : '#e2e8f0';
    ctx.fillStyle = color;
    ctx.fillRect(0, i * stripeH, curbWidth, stripeH);
    ctx.fillRect(w - curbWidth, i * stripeH, curbWidth, stripeH);
  }

  // Solid edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(curbWidth + 10, 0, 10, h);
  ctx.fillRect(w - curbWidth - 20, 0, 10, h);

  // Center double amber divider (separating 2+2 lanes or 4-lane expressway center)
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(w / 2 - 12, 0, 8, h);
  ctx.fillRect(w / 2 + 4, 0, 8, h);

  // Dashed lane lines at 28% and 72%
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  const dashCount = 4;
  const dashStep = h / dashCount;
  for (let i = 0; i < dashCount; i++) {
    ctx.fillRect(w * 0.28 - 4, i * dashStep + 24, 8, dashStep * 0.48);
    ctx.fillRect(w * 0.72 - 4, i * dashStep + 24, 8, dashStep * 0.48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

export function createShowroomFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c111b';
  ctx.fillRect(0, 0, size, size);

  // Concentric studio rings
  const cx = size / 2;
  const cy = size / 2;
  const radii = [160, 260, 360, 460];
  for (const r of radii) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Radial accent ticks
  for (let a = 0; a < 36; a++) {
    const rad = (a / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * 248, cy + Math.sin(rad) * 248);
    ctx.lineTo(cx + Math.cos(rad) * 260, cy + Math.sin(rad) * 260);
    ctx.strokeStyle = a % 3 === 0 ? 'rgba(6, 182, 212, 0.5)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = a % 3 === 0 ? 3 : 1.5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

export function createBarrierTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#f8fafc';
  for (let x = -h; x < w + h; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 32 - h, h);
    ctx.lineTo(x - h, h);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

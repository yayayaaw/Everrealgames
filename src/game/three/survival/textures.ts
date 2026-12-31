import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repX = 1,
  repY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich organic meadow & earth tile texture (neutral grayscale-tinted green base
 * designed to blend smoothly with per-vertex biome colors).
 */
export function createGrassMeadowTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#c8d6bf';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic soil & grass blotches
  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 71.3) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 43.9) * 0.5 + 0.5) * 256;
    const r = 4 + (i % 9);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(170, 192, 152, 0.22)' : 'rgba(218, 232, 204, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine directional grass strokes
  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 19.7 + 1.2) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 31.1 + 0.4) * 0.5 + 0.5) * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(128, 152, 112, 0.28)' : 'rgba(235, 244, 224, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (i % 3) - 1, y - 5 - (i % 4));
    ctx.stroke();
  }

  return finalizeTex(c, anisotropy, 42, 42, true);
}

export function createTreeBarkTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = '#5a4332';
  ctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 180; i++) {
    const x = (i * 13) % 128;
    const y = (i * 29) % 128;
    const h = 14 + (i % 24);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(38, 25, 16, 0.45)' : 'rgba(116, 92, 70, 0.28)';
    ctx.fillRect(x, y, 2 + (i % 3), h);
  }
  return finalizeTex(c, anisotropy, 2, 3, true);
}

export function createWoodPlankTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#8b6343';
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 32;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const shade = (row % 3) * 8 - 8;
    ctx.fillStyle = `rgb(${140 + shade}, ${100 + shade}, ${67 + shade})`;
    ctx.fillRect(0, y, 256, plankH - 2);

    // Wood grain lines
    ctx.strokeStyle = 'rgba(72, 45, 24, 0.25)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 6; g++) {
      const gy = y + 4 + g * 4.5;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (g % 2 ? 2 : -2), 170, gy + (g % 2 ? -2 : 2), 256, gy);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(42, 26, 14, 0.65)';
    ctx.fillRect(0, y + plankH - 2, 256, 2);
    const jointX = ((row * 97) % 180) + 32;
    ctx.fillRect(jointX, y, 2, plankH);
  }

  return finalizeTex(c, anisotropy, 2, 2, true);
}

export function createRoofShingleTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#5c4637';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 10; row++) {
    const y = row * 26;
    for (let col = 0; col < 8; col++) {
      const x = col * 32 + (row % 2 ? 16 : 0);
      const tone = ((row + col) % 3) * 10 - 10;
      ctx.fillStyle = `rgb(${96 + tone}, ${72 + tone}, ${56 + tone})`;
      ctx.fillRect(x, y, 30, 24);
      ctx.strokeStyle = 'rgba(30, 22, 16, 0.45)';
      ctx.strokeRect(x, y, 30, 24);
    }
  }
  return finalizeTex(c, anisotropy, 2, 2, true);
}

export function createNaturalStoneTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#747a80';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 360; i++) {
    const x = (Math.sin(i * 41.2) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 23.8) * 0.5 + 0.5) * 256;
    const r = 3 + (i % 14);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 97, 104, 0.32)' : 'rgba(158, 165, 173, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTex(c, anisotropy, 2, 2, true);
}

export function createTilledSoilTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  ctx.fillStyle = '#4a3321';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) {
    ctx.fillStyle = 'rgba(30, 19, 10, 0.55)';
    ctx.fillRect(0, row * 16 + 11, 128, 5);
    ctx.fillStyle = 'rgba(95, 68, 44, 0.35)';
    ctx.fillRect(0, row * 16 + 2, 128, 4);
  }
  return finalizeTex(c, anisotropy, 2, 2, true);
}

import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

const canvasCache = new Map<string, HTMLCanvasElement>();

function getOrDrawCanvas(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement {
  const existing = canvasCache.get(key);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  draw(ctx, width, height);
  canvasCache.set(key, c);
  return c;
}

export function createStoneTileTexture(
  baseHex: string,
  veinHex: string,
  seamHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const c = getOrDrawCanvas(`stone:${baseHex}:${veinHex}:${seamHex}`, 512, 512, (ctx, size) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 950; i++) {
      const x = ((i * 173 + (i % 19) * 31) % size);
      const y = ((i * 293 + (i % 23) * 17) % size);
      const r = 1 + (i % 4);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x, y, r, r);
    }

    ctx.strokeStyle = veinHex;
    ctx.lineWidth = 1.4;
    for (let v = 0; v < 14; v++) {
      ctx.beginPath();
      let vx = ((v * 97) % size);
      let vy = ((v * 151) % size);
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 4; s++) {
        vx += (((v * 13 + s * 29) % 70) - 35);
        vy += (((v * 19 + s * 41) % 70) - 35);
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = seamHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size / 2 - 4, size / 2 - 4);
    ctx.strokeRect(size / 2 + 2, 2, size / 2 - 4, size / 2 - 4);
    ctx.strokeRect(2, size / 2 + 2, size / 2 - 4, size / 2 - 4);
    ctx.strokeRect(size / 2 + 2, size / 2 + 2, size / 2 - 4, size / 2 - 4);

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.06)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 8, size / 2 - 16, size / 2 - 16);
    ctx.strokeRect(size / 2 + 8, 8, size / 2 - 16, size / 2 - 16);
    ctx.strokeRect(8, size / 2 + 8, size / 2 - 16, size / 2 - 16);
    ctx.strokeRect(size / 2 + 8, size / 2 + 8, size / 2 - 16, size / 2 - 16);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSteelDeckTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = getOrDrawCanvas('steel_deck', 512, 512, (ctx, size) => {
    ctx.fillStyle = '#15181E';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, (i * 23) % size, size, 1 + (i % 2));
    }

    ctx.fillStyle = 'rgba(203, 213, 225, 0.08)';
    const step = 32;
    for (let y = 16; y < size; y += step) {
      for (let x = 16; x < size; x += step) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((x + y) / step) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillRect(-5, -1.6, 10, 3.2);
        ctx.restore();
      }
    }

    ctx.strokeStyle = '#090B0E';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = getOrDrawCanvas('contact_shadow', 128, 128, (ctx, size) => {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedWeaveTex: THREE.CanvasTexture | null = null;
let cachedArmorGrainTex: THREE.CanvasTexture | null = null;

export function getTacticalWeaveTexture(): THREE.CanvasTexture {
  if (cachedWeaveTex) return cachedWeaveTex;
  const c = getOrDrawCanvas('tactical_weave', 128, 128, (ctx, size) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const odd = ((x + y) / 4) % 2 === 0;
        ctx.fillStyle = odd ? '#9b9b9b' : '#686868';
        ctx.fillRect(x, y, 3, 3);
      }
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.NoColorSpace;
  cachedWeaveTex = tex;
  return tex;
}

export function getArmorWearTexture(): THREE.CanvasTexture {
  if (cachedArmorGrainTex) return cachedArmorGrainTex;
  const c = getOrDrawCanvas('armor_wear', 256, 256, (ctx, size) => {
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, (i * 17) % size, size, 1);
    }
    ctx.strokeStyle = 'rgba(235, 240, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 73) % 210) + 12;
      const sy = ((i * 131) % 210) + 12;
      const dx = ((i % 5) - 2) * 10;
      const dy = ((i % 3) - 1) * 8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx, sy + dy);
      ctx.stroke();
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.NoColorSpace;
  cachedArmorGrainTex = tex;
  return tex;
}

export function createPlatformDeckTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = getOrDrawCanvas('platform_deck', 512, 512, (ctx, size) => {
    const half = size / 2;
    const baseGrad = ctx.createRadialGradient(half, half, 24, half, half, half);
    baseGrad.addColorStop(0, '#191c22');
    baseGrad.addColorStop(0.58, '#101217');
    baseGrad.addColorStop(0.86, '#1b1f27');
    baseGrad.addColorStop(1, '#0a0b0e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    const rings = [72, 134, 186, 214, 236];
    for (const r of rings) {
      ctx.strokeStyle = r === 186 ? 'rgba(226, 232, 240, 0.36)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = r === 186 ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(half, half, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.12)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(half + Math.cos(a) * 136, half + Math.sin(a) * 136);
      ctx.lineTo(half + Math.cos(a) * 234, half + Math.sin(a) * 234);
      ctx.stroke();
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

let cachedAnimeGradient: THREE.DataTexture | null = null;

export function getAnimeGradientMap(): THREE.DataTexture {
  if (cachedAnimeGradient) return cachedAnimeGradient;
  const tones = new Uint8Array([
    108, 114, 128, 255,
    168, 174, 186, 255,
    224, 228, 236, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(tones, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedAnimeGradient = tex;
  return tex;
}

export function createArchitecturalBumpTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = getOrDrawCanvas('arch_bump', 512, 512, (ctx, size) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1200; i++) {
      const x = (i * 97) % size;
      const y = (i * 193) % size;
      const s = 1 + (i % 3);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(x, y, s, s);
    }

    ctx.strokeStyle = '#363636';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, size / 2 - 4, size / 2 - 4);
    ctx.strokeRect(size / 2 + 2, 2, size / 2 - 4, size / 2 - 4);
    ctx.strokeRect(2, size / 2 + 2, size / 2 - 4, size / 2 - 4);
    ctx.strokeRect(size / 2 + 2, size / 2 + 2, size / 2 - 4, size / 2 - 4);

    ctx.strokeStyle = '#a8a8a8';
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, size / 2 - 14, size / 2 - 14);
    ctx.strokeRect(size / 2 + 7, 7, size / 2 - 14, size / 2 - 14);
    ctx.strokeRect(7, size / 2 + 7, size / 2 - 14, size / 2 - 14);
    ctx.strokeRect(size / 2 + 7, size / 2 + 7, size / 2 - 14, size / 2 - 14);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createConcreteCladdingTexture(
  baseHex = '#171b22',
  seamHex = '#0a0c10',
  anisotropy = 4
): THREE.CanvasTexture {
  const c = getOrDrawCanvas(`concrete:${baseHex}:${seamHex}`, 512, 512, (ctx, size) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect((size / 6) * i, 0, size / 6, size);
    }

    ctx.strokeStyle = seamHex;
    ctx.lineWidth = 4;
    for (let r = 0; r < 4; r++) {
      const y = (size / 4) * r;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let col = 0; col < 2; col++) {
      const x = (size / 2) * col;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(203, 213, 225, 0.12)';
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 2; col++) {
        const px = col * (size / 2);
        const py = r * (size / 4);
        ctx.fillRect(px + 14, py + 12, 4, 4);
        ctx.fillRect(px + size / 2 - 18, py + 12, 4, 4);
        ctx.fillRect(px + 14, py + size / 4 - 16, 4, 4);
        ctx.fillRect(px + size / 2 - 18, py + size / 4 - 16, 4, 4);
      }
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSurvivalGroundTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = getOrDrawCanvas('survival_ground', 512, 512, (ctx, size) => {
    ctx.fillStyle = '#252b31';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1600; i++) {
      const x = (i * 73 + (i % 17) * 19) % size;
      const y = (i * 137 + (i % 23) * 11) % size;
      const r = 2 + (i % 9);
      const tone =
        i % 3 === 0
          ? 'rgba(148, 163, 184, 0.035)'
          : i % 3 === 1
          ? 'rgba(15, 23, 42, 0.08)'
          : 'rgba(71, 85, 105, 0.04)';
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.025)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 65; i++) {
      const x = (i * 53) % size;
      const y = (i * 89) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 18 + (i % 14), y + 4);
      ctx.stroke();
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSkyDomeTexture(
  zenithHex: string,
  midHex: string,
  horizonHex: string
): THREE.CanvasTexture {
  const c = getOrDrawCanvas(`sky:${zenithHex}:${midHex}:${horizonHex}`, 64, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, zenithHex);
    grad.addColorStop(0.36, midHex);
    grad.addColorStop(0.52, horizonHex);
    grad.addColorStop(1.0, '#050608');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.03)';
    for (let i = 0; i < 14; i++) {
      const y = 38 + i * 6;
      ctx.fillRect(0, y, w, 2);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Pre-generates all heavy procedural textures into the canvas cache during app loading
 * so opening Arena Selection, Character Showcase, or Gameplay has 0ms canvas-draw stall.
 */
export function prewarmProceduralTextures(): void {
  if (typeof document === 'undefined') return;
  createContactShadowTexture();
  createPlatformDeckTexture(4);
  getTacticalWeaveTexture();
  getArmorWearTexture();
  getAnimeGradientMap();
  createArchitecturalBumpTexture(4);
  createSteelDeckTexture(4);
  createStoneTileTexture('#141923', 'rgba(226, 232, 240, 0.09)', '#07090e', 4);
  createStoneTileTexture('#101319', 'rgba(148, 163, 184, 0.08)', '#050608', 4);
  createConcreteCladdingTexture('#13161d', '#08090c', 4);
  createConcreteCladdingTexture('#161920', '#08090c', 4);
  createConcreteCladdingTexture('#171d27', '#08090c', 4);
  createSurvivalGroundTexture(4);
}

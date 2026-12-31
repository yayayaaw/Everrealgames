import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// ---------------------------------------------------------------------------
// Minimal Node PNG + Canvas Shim for GLTFExporter binary GLB texture baking
// ---------------------------------------------------------------------------
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function rgbaToPng(rgba, w, h) {
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * stride + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
globalThis.ImageData = class ImageData {
  constructor(data, w, h) {
    this.data = data;
    this.width = w;
    this.height = h;
  }
};
globalThis.FileReader = class FileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((ab) => {
      this.result = ab;
      this.onloadend?.();
    });
  }
};
const makeNodeCanvas = () => ({
  width: 0,
  height: 0,
  getContext() {
    const self = this;
    return {
      putImageData(imgData) {
        self._rgba = imgData.data;
      },
      createImageData(w, h) {
        return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
      },
      drawImage() {},
    };
  },
  toBlob(cb) {
    const png = rgbaToPng(
      this._rgba || new Uint8ClampedArray(this.width * this.height * 4),
      this.width,
      this.height
    );
    cb(new Blob([png], { type: 'image/png' }));
  },
  toDataURL() {
    const png = rgbaToPng(
      this._rgba || new Uint8ClampedArray(this.width * this.height * 4),
      this.width,
      this.height
    );
    return 'data:image/png;base64,' + png.toString('base64');
  },
});
globalThis.document = { createElement: makeNodeCanvas, createElementNS: makeNodeCanvas };

// ---------------------------------------------------------------------------
// High-Resolution Procedural UV Texture Painters (Pure RGBA Pixel Buffers)
// ---------------------------------------------------------------------------
function makePixelBuffer(w, h, r, g, b, a = 255) {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  }
  return { w, h, data };
}

function blendPixel(buf, x, y, r, g, b, alpha) {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h || alpha <= 0) return;
  const idx = (y * buf.w + x) * 4;
  const inv = 1 - alpha;
  buf.data[idx] = Math.round(buf.data[idx] * inv + r * alpha);
  buf.data[idx + 1] = Math.round(buf.data[idx + 1] * inv + g * alpha);
  buf.data[idx + 2] = Math.round(buf.data[idx + 2] * inv + b * alpha);
}

function fillEllipse(buf, cx, cy, rx, ry, r, g, b, alpha = 1, feather = 1.5) {
  const x0 = Math.max(0, Math.floor(cx - rx - feather));
  const x1 = Math.min(buf.w - 1, Math.ceil(cx + rx + feather));
  const y0 = Math.max(0, Math.floor(cy - ry - feather));
  const y1 = Math.min(buf.h - 1, Math.ceil(cy + ry + feather));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= 1 + feather / Math.min(rx, ry)) {
        const edge = Math.min(1, Math.max(0, (1 - d) * (Math.min(rx, ry) / feather) + 0.5));
        blendPixel(buf, x, y, r, g, b, alpha * edge);
      }
    }
  }
}

function drawSmoothStroke(buf, pts, thickness, r, g, b, alpha = 1) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      fillEllipse(buf, x, y, thickness, thickness * 0.85, r, g, b, alpha, 1.2);
    }
  }
}

function createFaceAlbedoTexture() {
  const S = 512;
  const buf = makePixelBuffer(S, S, 236, 215, 203);

  // Subtle vertical skin shading (brow & jawline ambient occlusion)
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const distCenter = Math.abs(u - 0.5) * 2;
      // Soft side-of-face & under-jaw occlusion
      const sideShade = Math.pow(distCenter, 1.8) * 24;
      const neckShade = v > 0.72 ? (v - 0.72) * 90 : 0;
      const idx = (y * S + x) * 4;
      buf.data[idx] = Math.max(0, Math.round(buf.data[idx] - sideShade - neckShade));
      buf.data[idx + 1] = Math.max(0, Math.round(buf.data[idx + 1] - sideShade * 1.05 - neckShade * 1.1));
      buf.data[idx + 2] = Math.max(0, Math.round(buf.data[idx + 2] - sideShade * 0.95 - neckShade * 1.05));
    }
  }

  // Subtle natural cheekbone & nose warmth
  fillEllipse(buf, S * 0.37, S * 0.54, S * 0.06, S * 0.032, 219, 178, 166, 0.28, 10);
  fillEllipse(buf, S * 0.63, S * 0.54, S * 0.06, S * 0.032, 219, 178, 166, 0.28, 10);
  // Subtle nose bridge highlight & under-tip shadow
  fillEllipse(buf, S * 0.5, S * 0.51, S * 0.011, S * 0.045, 248, 234, 224, 0.35, 4);
  fillEllipse(buf, S * 0.5, S * 0.568, S * 0.02, S * 0.009, 186, 152, 140, 0.42, 3);

  // Eyes (located around u=0.415 / 0.585, v=0.455 where head UVs map front face)
  for (const side of [-1, 1]) {
    const cx = S * (0.5 + side * 0.072);
    const cy = S * 0.46;

    // Soft upper eye socket crease
    fillEllipse(buf, cx, cy - S * 0.016, S * 0.036, S * 0.014, 192, 162, 150, 0.45, 4);
    // Sclera
    fillEllipse(buf, cx, cy, S * 0.029, S * 0.015, 238, 240, 244, 0.98, 1.5);
    // Top sclera shadow
    fillEllipse(buf, cx, cy - S * 0.008, S * 0.027, S * 0.007, 178, 182, 192, 0.48, 2);

    // Deep obsidian-charcoal iris + subtle lower cool reflection
    const ix = cx - side * S * 0.002;
    fillEllipse(buf, ix, cy + S * 0.001, S * 0.0145, S * 0.0145, 20, 24, 31, 1, 1.2);
    fillEllipse(buf, ix, cy + S * 0.006, S * 0.01, S * 0.006, 56, 65, 82, 0.72, 1.5);
    // Crisp pupil
    fillEllipse(buf, ix, cy, S * 0.0068, S * 0.0072, 8, 10, 14, 1, 0.8);
    // Crisp anime catchlight highlights
    fillEllipse(buf, ix - S * 0.0055, cy - S * 0.0055, S * 0.0038, S * 0.0038, 255, 255, 255, 0.96, 0.6);
    fillEllipse(buf, ix + S * 0.0045, cy + S * 0.005, S * 0.002, S * 0.002, 240, 244, 250, 0.85, 0.5);

    // Sharp dark upper eyelash line
    drawSmoothStroke(
      buf,
      [
        [cx - side * S * 0.032, cy - S * 0.003],
        [cx - side * S * 0.012, cy - S * 0.014],
        [cx + side * S * 0.016, cy - S * 0.013],
        [cx + side * S * 0.034, cy - S * 0.006],
      ],
      2.4,
      14,
      16,
      20,
      0.96
    );

    // Calm intense angled dark eyebrow
    drawSmoothStroke(
      buf,
      [
        [cx - side * S * 0.032, cy - S * 0.025],
        [cx, cy - S * 0.033],
        [cx + side * S * 0.034, cy - S * 0.036],
      ],
      2.2,
      18,
      20,
      25,
      0.92
    );
  }

  // Calm composed lips
  drawSmoothStroke(
    buf,
    [
      [S * 0.468, S * 0.625],
      [S * 0.488, S * 0.623],
      [S * 0.5, S * 0.626],
      [S * 0.512, S * 0.623],
      [S * 0.532, S * 0.625],
    ],
    1.5,
    148,
    112,
    102,
    0.88
  );
  fillEllipse(buf, S * 0.5, S * 0.635, S * 0.022, S * 0.006, 224, 188, 178, 0.55, 2.5);

  const tex = new THREE.DataTexture(buf.data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

function createHairTexture() {
  const S = 256;
  const buf = makePixelBuffer(S, S, 16, 18, 24);
  for (let x = 0; x < S; x++) {
    const strand = Math.sin(x * 0.45) * 0.5 + Math.sin(x * 1.1) * 0.5;
    const tone = strand > 0.35 ? 14 : strand < -0.35 ? -4 : 3;
    for (let y = 0; y < S; y++) {
      const v = y / S;
      // Subtle specular sheen band across mid-length
      const sheen = Math.exp(-Math.pow((v - 0.38) / 0.14, 2)) * 24;
      const tipDark = v > 0.78 ? -(v - 0.78) * 28 : 0;
      const idx = (y * S + x) * 4;
      buf.data[idx] = Math.min(255, Math.max(0, Math.round(18 + tone + sheen + tipDark)));
      buf.data[idx + 1] = Math.min(255, Math.max(0, Math.round(20 + tone + sheen + tipDark)));
      buf.data[idx + 2] = Math.min(255, Math.max(0, Math.round(26 + tone + sheen * 1.05 + tipDark)));
    }
  }
  const tex = new THREE.DataTexture(buf.data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSuitTexture() {
  const S = 512;
  const buf = makePixelBuffer(S, S, 18, 20, 26);

  // Subtle tactical micro-weave & seam grid
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const weave = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 3 : -2);
      const fold = Math.sin((x / S) * Math.PI * 10) * 2.5;
      const idx = (y * S + x) * 4;
      buf.data[idx] = Math.min(255, Math.max(0, Math.round(18 + weave + fold)));
      buf.data[idx + 1] = Math.min(255, Math.max(0, Math.round(20 + weave + fold)));
      buf.data[idx + 2] = Math.min(255, Math.max(0, Math.round(25 + weave + fold)));
    }
  }

  // Vertical silver metallic structural rails on front chest UVs (u around 0.42 & 0.58)
  for (let y = Math.floor(S * 0.25); y < Math.floor(S * 0.85); y++) {
    for (const cx of [S * 0.42, S * 0.58]) {
      for (let dx = -5; dx <= 5; dx++) {
        const x = Math.round(cx + dx);
        const shade = Math.abs(dx) < 3 ? 210 : 120;
        blendPixel(buf, x, y, shade, shade + 4, shade + 10, 0.92);
      }
    }
  }

  // Subtle upper chest chevron silver insignia at center front (u=0.5, v=0.35)
  drawSmoothStroke(
    buf,
    [
      [S * 0.47, S * 0.36],
      [S * 0.5, S * 0.32],
      [S * 0.53, S * 0.36],
    ],
    2.2,
    218,
    224,
    234,
    0.95
  );

  // Subtle horizontal tactical seam lines
  for (const sy of [0.46, 0.62, 0.78]) {
    drawSmoothStroke(
      buf,
      [
        [S * 0.15, S * sy],
        [S * 0.85, S * sy],
      ],
      1.2,
      46,
      52,
      64,
      0.85
    );
  }

  const tex = new THREE.DataTexture(buf.data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCoatTexture() {
  const S = 512;
  const buf = makePixelBuffer(S, S, 20, 22, 28);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const weave = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 2 : -2);
      const fold = Math.sin(u * Math.PI * 6) * 5;
      // Crisp cold silver-grey border baked directly along outer edge UVs (NO coplanar trim mesh!)
      const isBorder = u < 0.085 || u > 0.915 || v > 0.94;
      const idx = (y * S + x) * 4;
      if (isBorder) {
        buf.data[idx] = Math.round(146 + weave + fold);
        buf.data[idx + 1] = Math.round(153 + weave + fold);
        buf.data[idx + 2] = Math.round(166 + weave + fold);
      } else {
        buf.data[idx] = Math.max(0, Math.round(22 + weave + fold));
        buf.data[idx + 1] = Math.max(0, Math.round(24 + weave + fold));
        buf.data[idx + 2] = Math.max(0, Math.round(30 + weave + fold));
      }
    }
  }
  const tex = new THREE.DataTexture(buf.data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createArmorTexture(baseR, baseG, baseB) {
  const S = 256;
  const buf = makePixelBuffer(S, S, baseR, baseG, baseB);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const grain = (((x * 37 + y * 17) % 11) - 5) * 1.4;
      const seam = x === 128 || y === 128 ? -28 : x === 129 || y === 129 ? 16 : 0;
      const idx = (y * S + x) * 4;
      buf.data[idx] = Math.min(255, Math.max(0, Math.round(baseR + grain + seam)));
      buf.data[idx + 1] = Math.min(255, Math.max(0, Math.round(baseG + grain + seam)));
      buf.data[idx + 2] = Math.min(255, Math.max(0, Math.round(baseB + grain + seam)));
    }
  }
  const tex = new THREE.DataTexture(buf.data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Organic Lofted & Curved Shell SkinnedMesh Builders (Zero Robot Primitives!)
// ---------------------------------------------------------------------------
/**
 * Builds a smooth continuous skinned lofted geometry from anatomical cross-section rings.
 * Each ring defines: { y, rx, rz, cx?, cz?, skinIdx: [a,b,c,d], skinWt: [wa,wb,wc,wd], mod?(theta, x, z): [dx, dy, dz] }
 */
function buildSkinnedLoft(rings, radialSegs = 28, closedCaps = false) {
  const positions = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];

  const ringCount = rings.length;
  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const v = r / (ringCount - 1);
    const cx = ring.cx ?? 0;
    const cz = ring.cz ?? 0;
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      // theta = 0 faces +Z (front center at u = 0.5)
      const theta = (u - 0.5) * Math.PI * 2;
      let x = Math.sin(theta) * ring.rx;
      let z = Math.cos(theta) * ring.rz;
      let y = ring.y;

      if (ring.mod) {
        const [dx, dy, dz] = ring.mod(theta, x, z);
        x += dx;
        y += dy;
        z += dz;
      }

      positions.push(cx + x, y, cz + z);
      uvs.push(u, 1 - v);

      const idx = ring.skinIdx ?? [0, 0, 0, 0];
      const wt = ring.skinWt ?? [1, 0, 0, 0];
      skinIndices.push(idx[0], idx[1], idx[2], idx[3]);
      skinWeights.push(wt[0], wt[1], wt[2], wt[3]);
    }
  }

  const rowStride = radialSegs + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * rowStride + s;
      const b = a + rowStride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }

  if (closedCaps) {
    // Bottom cap (outward normal -Y)
    const botCenterIdx = positions.length / 3;
    const bot = rings[0];
    positions.push(bot.cx ?? 0, bot.y, bot.cz ?? 0);
    uvs.push(0.5, 1);
    const bIdx = bot.skinIdx ?? [0, 0, 0, 0];
    const bWt = bot.skinWt ?? [1, 0, 0, 0];
    skinIndices.push(bIdx[0], bIdx[1], bIdx[2], bIdx[3]);
    skinWeights.push(bWt[0], bWt[1], bWt[2], bWt[3]);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(botCenterIdx, s + 1, s);
    }

    // Top cap (outward normal +Y)
    const topCenterIdx = positions.length / 3;
    const top = rings[ringCount - 1];
    positions.push(top.cx ?? 0, top.y, top.cz ?? 0);
    uvs.push(0.5, 0);
    const tIdx = top.skinIdx ?? [0, 0, 0, 0];
    const tWt = top.skinWt ?? [1, 0, 0, 0];
    skinIndices.push(tIdx[0], tIdx[1], tIdx[2], tIdx[3]);
    skinWeights.push(tWt[0], tWt[1], tWt[2], tWt[3]);
    const topStart = (ringCount - 1) * rowStride;
    for (let s = 0; s < radialSegs; s++) {
      indices.push(topCenterIdx, topStart + s, topStart + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a closed curved armor shell grid with inner & outer faces (zero Z-fighting!).
 */
function buildCurvedShell(uSegs, vSegs, evalFn, thickness, boneIdx) {
  const positions = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];

  const nrm = new THREE.Vector3();
  const pu = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const eps = 0.004;

  const totalVertsPerSide = (uSegs + 1) * (vSegs + 1);

  for (let side = 0; side < 2; side++) {
    const sign = side === 0 ? 1 : -1;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        const p = evalFn(u, v);
        const pU = evalFn(Math.min(1, u + eps), v);
        const pV = evalFn(u, Math.min(1, v + eps));
        pu.subVectors(pU, p);
        pv.subVectors(pV, p);
        nrm.crossVectors(pu, pv).normalize();
        if (nrm.lengthSq() < 0.0001) nrm.set(0, 0, 1);

        const offset = sign * (thickness * 0.5);
        positions.push(p.x + nrm.x * offset, p.y + nrm.y * offset, p.z + nrm.z * offset);
        uvs.push(u, v);
        skinIndices.push(boneIdx, 0, 0, 0);
        skinWeights.push(1, 0, 0, 0);
      }
    }
  }

  const stride = uSegs + 1;
  // Side 0 (+nrm surface): (d-a) x (b-a) = pu x pv = +nrm
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }
  // Side 1 (-nrm surface): (b-a) x (d-a) = pv x pu = -nrm
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = totalVertsPerSide + iv * stride + iu;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(d, b, c);
    }
  }
  // Stitch perimeter edges so shell is watertight with outward normals
  for (let iu = 0; iu < uSegs; iu++) {
    // Top edge (iv=0)
    const a = iu;
    const b = iu + 1;
    const c = totalVertsPerSide + iu + 1;
    const d = totalVertsPerSide + iu;
    indices.push(a, b, d);
    indices.push(b, c, d);
    // Bottom edge (iv=vSegs)
    const a2 = vSegs * stride + iu;
    const b2 = a2 + 1;
    const c2 = totalVertsPerSide + vSegs * stride + iu + 1;
    const d2 = totalVertsPerSide + vSegs * stride + iu;
    indices.push(a2, d2, b2);
    indices.push(b2, d2, c2);
  }
  for (let iv = 0; iv < vSegs; iv++) {
    // Left edge (iu=0)
    const a = iv * stride;
    const b = (iv + 1) * stride;
    const c = totalVertsPerSide + (iv + 1) * stride;
    const d = totalVertsPerSide + iv * stride;
    indices.push(a, d, b);
    indices.push(b, d, c);
    // Right edge (iu=uSegs)
    const a2 = iv * stride + uSegs;
    const b2 = (iv + 1) * stride + uSegs;
    const c2 = totalVertsPerSide + (iv + 1) * stride + uSegs;
    const d2 = totalVertsPerSide + iv * stride + uSegs;
    indices.push(a2, b2, d2);
    indices.push(b2, c2, d2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tapered organic curved hair strand along a Catmull-Rom spline (NO cones!).
 */
function buildHairStrandGeo(points, baseWidth, baseThick, boneA, boneB, bWeight, steps = 10) {
  const curve = new THREE.CatmullRomCurve3(points);
  const positions = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];

  const up = new THREE.Vector3(0, 0, 1);
  const sideVec = new THREE.Vector3();
  const nrmVec = new THREE.Vector3();
  const segs = 6; // hexagonal sleek almond cross-section

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    sideVec.crossVectors(tangent, up);
    if (sideVec.lengthSq() < 0.001) sideVec.set(1, 0, 0);
    sideVec.normalize();
    nrmVec.crossVectors(sideVec, tangent).normalize();

    // Smooth root-to-wispy-tip taper
    const taper = Math.pow(1 - t, 0.72);
    const w = baseWidth * Math.max(0.04, taper);
    const th = baseThick * Math.max(0.05, taper);

    const wB = t * bWeight;
    const wA = 1 - wB;

    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const sx = Math.cos(a) * w;
      const sy = Math.sin(a) * th - Math.abs(Math.cos(a)) * th * 0.25; // slight crescent curl
      positions.push(
        p.x + sideVec.x * sx + nrmVec.x * sy,
        p.y + sideVec.y * sx + nrmVec.y * sy,
        p.z + sideVec.z * sx + nrmVec.z * sy
      );
      uvs.push(k / segs, t);
      skinIndices.push(boneA, boneB, 0, 0);
      skinWeights.push(wA, wB, 0, 0);
    }
  }

  const stride = segs + 1;
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < segs; k++) {
      const a = i * stride + k;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d);
      indices.push(d, b, c);
    }
  }

  // Close root & tip caps cleanly
  const rootEnd = curve.getPoint(0);
  const rootCapIdx = positions.length / 3;
  positions.push(rootEnd.x, rootEnd.y, rootEnd.z);
  uvs.push(0.5, 0);
  skinIndices.push(boneA, boneB, 0, 0);
  skinWeights.push(1, 0, 0, 0);
  for (let k = 0; k < segs; k++) indices.push(rootCapIdx, k, k + 1);

  const tipEnd = curve.getPoint(1);
  const tipCapIdx = positions.length / 3;
  positions.push(tipEnd.x, tipEnd.y, tipEnd.z);
  uvs.push(0.5, 1);
  skinIndices.push(boneA, boneB, 0, 0);
  skinWeights.push(1 - bWeight, bWeight, 0, 0);
  const tipStart = steps * stride;
  for (let k = 0; k < segs; k++) indices.push(tipCapIdx, tipStart + k + 1, tipStart + k);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function mergeSkinnedGeos(geos) {
  let totalVerts = 0;
  for (const g of geos) totalVerts += g.attributes.position.count;

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const sIdx = new Uint16Array(totalVerts * 4);
  const sWts = new Float32Array(totalVerts * 4);
  const idx = [];

  let vOffset = 0;
  for (const g of geos) {
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array, vOffset * 3);
    nrm.set(g.attributes.normal.array, vOffset * 3);
    uv.set(g.attributes.uv.array, vOffset * 2);
    sIdx.set(g.attributes.skinIndex.array, vOffset * 4);
    sWts.set(g.attributes.skinWeight.array, vOffset * 4);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx.push(gi[i] + vOffset);
    vOffset += count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(sIdx, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(sWts, 4));
  out.setIndex(idx);
  return out;
}

// ---------------------------------------------------------------------------
// Build Complete Rigged Humanoid Dark Vanguard Swordsman
// ---------------------------------------------------------------------------
async function generateDarkVanguardGlb() {
  const scene = new THREE.Scene();
  const characterRoot = new THREE.Group();
  characterRoot.name = 'DarkVanguardRoot';
  scene.add(characterRoot);

  // 1. Complete 26-Bone Humanoid Skeleton
  const bones = [];
  const makeBone = (name, parent, x, y, z) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    const idx = bones.length;
    bones.push(b);
    return { bone: b, idx };
  };

  const Hips = makeBone('Hips', null, 0, 0.96, 0);
  const Spine = makeBone('Spine', Hips.bone, 0, 0.11, 0);
  const Chest = makeBone('Chest', Spine.bone, 0, 0.21, 0);
  const Neck = makeBone('Neck', Chest.bone, 0, 0.24, 0);
  const Head = makeBone('Head', Neck.bone, 0, 0.1, 0);
  const HairFront = makeBone('HairFront', Head.bone, 0, 0.14, 0.08);
  const HairBack = makeBone('HairBack', Head.bone, 0, 0.11, -0.09);

  const ShoulderR = makeBone('ShoulderR', Chest.bone, -0.08, 0.19, 0);
  const UpperArmR = makeBone('UpperArmR', ShoulderR.bone, -0.11, -0.02, 0);
  const ForearmR = makeBone('ForearmR', UpperArmR.bone, 0, -0.27, 0);
  const HandR = makeBone('HandR', ForearmR.bone, 0, -0.24, 0);

  const ShoulderL = makeBone('ShoulderL', Chest.bone, 0.08, 0.19, 0);
  const UpperArmL = makeBone('UpperArmL', ShoulderL.bone, 0.11, -0.02, 0);
  const ForearmL = makeBone('ForearmL', UpperArmL.bone, 0, -0.27, 0);
  const HandL = makeBone('HandL', ForearmL.bone, 0, -0.24, 0);

  const RibbonR = makeBone('RibbonR', ShoulderR.bone, -0.12, -0.03, -0.08);
  const CoatBack = makeBone('CoatBack', Hips.bone, 0, -0.01, -0.1);
  const CoatLeft = makeBone('CoatLeft', Hips.bone, 0.13, -0.01, -0.02);
  const CoatRight = makeBone('CoatRight', Hips.bone, -0.13, -0.01, -0.02);

  const ThighR = makeBone('ThighR', Hips.bone, -0.105, -0.03, 0);
  const ShinR = makeBone('ShinR', ThighR.bone, 0, -0.44, 0);
  const FootR = makeBone('FootR', ShinR.bone, 0, -0.43, 0);

  const ThighL = makeBone('ThighL', Hips.bone, 0.105, -0.03, 0);
  const ShinL = makeBone('ShinL', ThighL.bone, 0, -0.44, 0);
  const FootL = makeBone('FootL', ShinL.bone, 0, -0.43, 0);

  characterRoot.add(Hips.bone);
  characterRoot.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  // Materials with baked PBR textures
  const faceMat = new THREE.MeshStandardMaterial({
    name: 'SkinFaceMat',
    map: createFaceAlbedoTexture(),
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    name: 'HairMat',
    map: createHairTexture(),
    roughness: 0.42,
    metalness: 0.12,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
  });
  const suitMat = new THREE.MeshPhysicalMaterial({
    name: 'TacticalSuitMat',
    map: createSuitTexture(),
    roughness: 0.78,
    metalness: 0.12,
    sheen: 0.25,
    sheenColor: new THREE.Color(0x475569),
  });
  const coatMat = new THREE.MeshPhysicalMaterial({
    name: 'CoatFabricMat',
    map: createCoatTexture(),
    roughness: 0.84,
    metalness: 0.06,
    sheen: 0.28,
    sheenColor: new THREE.Color(0x64748b),
  });
  const darkArmorMat = new THREE.MeshStandardMaterial({
    name: 'DarkArmorMat',
    map: createArmorTexture(22, 25, 31),
    roughness: 0.38,
    metalness: 0.72,
  });
  const whiteArmorMat = new THREE.MeshPhysicalMaterial({
    name: 'WhiteSilverArmorMat',
    map: createArmorTexture(224, 230, 238),
    roughness: 0.22,
    metalness: 0.84,
    clearcoat: 0.42,
    clearcoatRoughness: 0.18,
  });
  const silverMetalMat = new THREE.MeshPhysicalMaterial({
    name: 'SilverMetalMat',
    map: createArmorTexture(236, 240, 248),
    roughness: 0.15,
    metalness: 0.96,
    clearcoat: 0.55,
    clearcoatRoughness: 0.14,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    name: 'LeatherGearMat',
    map: createArmorTexture(32, 34, 40),
    roughness: 0.65,
    metalness: 0.14,
  });

  const bindSkinnedMesh = (name, geo, mat) => {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.bind(skeleton);
    characterRoot.add(m);
    return m;
  };

  // -------------------------------------------------------------------------
  // 2. Sculpted Humanoid Head, Neck, Ears & Face Mesh (UV-aligned to FaceMap)
  // -------------------------------------------------------------------------
  const faceRings = [
    // Neck base -> mid neck -> under-chin -> jawline -> lips -> nose -> eyes -> brow -> forehead -> crown
    { y: 1.5, rx: 0.068, rz: 0.066, cz: -0.008, skinIdx: [Chest.idx, Neck.idx, 0, 0], skinWt: [0.55, 0.45, 0, 0] },
    { y: 1.56, rx: 0.056, rz: 0.056, cz: -0.006, skinIdx: [Neck.idx, Head.idx, 0, 0], skinWt: [0.75, 0.25, 0, 0] },
    { y: 1.615, rx: 0.053, rz: 0.055, cz: -0.002, skinIdx: [Neck.idx, Head.idx, 0, 0], skinWt: [0.35, 0.65, 0, 0] },
    // Chin & Sharp Tapered Jawline
    {
      y: 1.635,
      rx: 0.052,
      rz: 0.062,
      cz: 0.025,
      skinIdx: [Head.idx, 0, 0, 0],
      skinWt: [1, 0, 0, 0],
      mod: (th) => [0, 0, Math.cos(th) > 0 ? Math.pow(Math.cos(th), 2) * 0.026 : 0],
    },
    {
      y: 1.665,
      rx: 0.074,
      rz: 0.078,
      cz: 0.018,
      skinIdx: [Head.idx, 0, 0, 0],
      skinWt: [1, 0, 0, 0],
      mod: (th) => [0, 0, Math.cos(th) > 0.4 ? Math.pow(Math.cos(th), 1.6) * 0.018 : 0],
    },
    // Lip & Cheek Contour
    {
      y: 1.69,
      rx: 0.086,
      rz: 0.088,
      cz: 0.014,
      skinIdx: [Head.idx, 0, 0, 0],
      skinWt: [1, 0, 0, 0],
      mod: (th) => [0, 0, Math.exp(-Math.pow(th / 0.24, 2)) * 0.008],
    },
    // Nose Tip & Cheekbones
    {
      y: 1.716,
      rx: 0.092,
      rz: 0.095,
      cz: 0.01,
      skinIdx: [Head.idx, 0, 0, 0],
      skinWt: [1, 0, 0, 0],
      mod: (th) => {
        const nose = Math.exp(-Math.pow(th / 0.15, 2)) * 0.024;
        const cheek = Math.exp(-Math.pow((Math.abs(th) - 0.62) / 0.28, 2)) * 0.006;
        return [0, 0, nose + cheek];
      },
    },
    // Eye Sockets (gently recessed orbital plane + sleek nose bridge)
    {
      y: 1.744,
      rx: 0.096,
      rz: 0.098,
      cz: 0.006,
      skinIdx: [Head.idx, 0, 0, 0],
      skinWt: [1, 0, 0, 0],
      mod: (th) => {
        const bridge = Math.exp(-Math.pow(th / 0.11, 2)) * 0.013;
        const socket = -Math.exp(-Math.pow((Math.abs(th) - 0.34) / 0.17, 2)) * 0.009;
        return [0, 0, bridge + socket];
      },
    },
    // Supraorbital Brow Ridge
    {
      y: 1.766,
      rx: 0.098,
      rz: 0.102,
      cz: 0.004,
      skinIdx: [Head.idx, 0, 0, 0],
      skinWt: [1, 0, 0, 0],
      mod: (th) => [0, 0, Math.cos(th) > 0.3 ? Math.cos(th) * 0.006 : 0],
    },
    // Forehead & Cranium Curve
    { y: 1.805, rx: 0.098, rz: 0.106, cz: -0.004, skinIdx: [Head.idx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
    { y: 1.845, rx: 0.082, rz: 0.092, cz: -0.01, skinIdx: [Head.idx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
    { y: 1.875, rx: 0.044, rz: 0.052, cz: -0.012, skinIdx: [Head.idx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
  ];
  const headGeo = buildSkinnedLoft(faceRings, 36, true);
  // Remap head UVs cleanly to face albedo region (flipY=false glTF convention: v=0 top, v=1 bottom)
  const hUv = headGeo.attributes.uv;
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hUv.count; i++) {
    const px = hPos.getX(i);
    const py = hPos.getY(i);
    const pz = hPos.getZ(i);
    if (pz > 0.02) {
      const u = THREE.MathUtils.clamp(0.5 + px * 2.25, 0.24, 0.76);
      const v = THREE.MathUtils.clamp(0.46 + (1.744 - py) * 2.95, 0.12, 0.88);
      hUv.setXY(i, u, v);
    } else {
      // Back/side skin behind hair stays clean neutral skin UV
      hUv.setXY(i, 0.12, 0.18);
    }
  }
  bindSkinnedMesh('HeadSkinMesh', headGeo, faceMat);

  // Sculpted Anatomical Ears
  const earGeos = [];
  for (const side of [-1, 1]) {
    const ear = buildCurvedShell(
      4,
      6,
      (u, v) =>
        new THREE.Vector3(
          side * (0.092 + Math.sin(u * Math.PI) * 0.016),
          1.705 + (0.5 - v) * 0.052,
          -0.01 + (0.5 - u) * 0.028 - Math.sin(v * Math.PI) * 0.008
        ),
      0.01,
      Head.idx
    );
    const eUv = ear.attributes.uv;
    for (let i = 0; i < eUv.count; i++) eUv.setXY(i, 0.15, 0.2);
    earGeos.push(ear);
  }
  bindSkinnedMesh('EarsMesh', mergeSkinnedGeos(earGeos), faceMat);

  // -------------------------------------------------------------------------
  // 3. Messy Layered Black Anime Hair (Curved Bezier Strands — ZERO Cones!)
  // -------------------------------------------------------------------------
  const hairGeos = [];
  // Fitted inner hair scalp shell cleanly offset outside cranium (+0.007m)
  const hairCapGeo = buildCurvedShell(
    18,
    12,
    (u, v) => {
      const az = (u - 0.5) * Math.PI * 1.46 + Math.PI; // wraps back & sides, open at front face!
      const el = v * Math.PI * 0.62;
      const r = 0.109;
      return new THREE.Vector3(
        Math.sin(az) * Math.sin(el) * r * 0.96,
        1.745 + Math.cos(el) * r * 1.18,
        Math.cos(az) * Math.sin(el) * r * 1.06 - 0.01
      );
    },
    0.016,
    Head.idx
  );
  hairGeos.push(hairCapGeo);

  // Crown & messy top volume locks
  const crownSpecs = [
    [[0, 1.875, -0.01], [0.02, 1.9, 0.03], [0.03, 1.88, 0.095], 0.034, 0.015],
    [[-0.02, 1.875, -0.02], [-0.06, 1.905, 0.015], [-0.085, 1.865, 0.075], 0.032, 0.014],
    [[0.02, 1.875, -0.02], [0.065, 1.9, 0.015], [0.092, 1.86, 0.07], 0.032, 0.014],
    [[-0.04, 1.86, -0.04], [-0.1, 1.875, -0.03], [-0.132, 1.805, -0.01], 0.03, 0.013],
    [[0.04, 1.86, -0.04], [0.1, 1.875, -0.03], [0.132, 1.805, -0.01], 0.03, 0.013],
    [[0, 1.86, -0.06], [0.01, 1.865, -0.115], [0.02, 1.795, -0.145], 0.035, 0.015],
    [[-0.05, 1.84, -0.06], [-0.1, 1.835, -0.105], [-0.125, 1.76, -0.115], 0.03, 0.014],
    [[0.05, 1.84, -0.06], [0.1, 1.835, -0.105], [0.125, 1.76, -0.115], 0.03, 0.014],
  ];
  for (const [p0, p1, p2, w, th] of crownSpecs) {
    hairGeos.push(
      buildHairStrandGeo(
        [new THREE.Vector3(...p0), new THREE.Vector3(...p1), new THREE.Vector3(...p2)],
        w,
        th,
        Head.idx,
        HairBack.idx,
        0.15,
        8
      )
    );
  }

  // Irregular Forehead Bangs & Eye-Framing Wispy Locks (weighted subtly to HairFront)
  const bangSpecs = [
    [[-0.015, 1.87, 0.045], [-0.03, 1.825, 0.104], [-0.046, 1.752, 0.114], 0.022, 0.009],
    [[0.006, 1.875, 0.05], [0.014, 1.828, 0.112], [0.006, 1.75, 0.12], 0.024, 0.009],
    [[0.028, 1.868, 0.045], [0.048, 1.82, 0.105], [0.058, 1.748, 0.11], 0.021, 0.009],
    [[-0.05, 1.858, 0.038], [-0.075, 1.805, 0.095], [-0.078, 1.725, 0.1], 0.022, 0.009],
    [[0.054, 1.855, 0.038], [0.08, 1.8, 0.092], [0.084, 1.722, 0.096], 0.022, 0.009],
    [[-0.072, 1.835, 0.015], [-0.104, 1.765, 0.06], [-0.092, 1.675, 0.068], 0.023, 0.01],
    [[0.074, 1.835, 0.015], [0.106, 1.765, 0.06], [0.094, 1.675, 0.068], 0.023, 0.01],
    // Subtle center rogue strand
    [[-0.004, 1.855, 0.062], [0.005, 1.808, 0.114], [0.022, 1.738, 0.118], 0.016, 0.007],
  ];
  for (const [p0, p1, p2, w, th] of bangSpecs) {
    hairGeos.push(
      buildHairStrandGeo(
        [new THREE.Vector3(...p0), new THREE.Vector3(...p1), new THREE.Vector3(...p2)],
        w,
        th,
        Head.idx,
        HairFront.idx,
        0.35,
        9
      )
    );
  }

  // Layered Back & Nape Hair Strands (weighted to HairBack)
  const napeSpecs = [
    [[0, 1.78, -0.105], [0.005, 1.705, -0.128], [0.012, 1.625, -0.115], 0.034, 0.012],
    [[-0.045, 1.775, -0.098], [-0.065, 1.7, -0.118], [-0.082, 1.62, -0.098], 0.03, 0.011],
    [[0.045, 1.775, -0.098], [0.065, 1.7, -0.118], [0.082, 1.62, -0.098], 0.03, 0.011],
    [[-0.082, 1.765, -0.065], [-0.112, 1.695, -0.078], [-0.118, 1.625, -0.052], 0.026, 0.01],
    [[0.082, 1.765, -0.065], [0.112, 1.695, -0.078], [0.118, 1.625, -0.052], 0.026, 0.01],
  ];
  for (const [p0, p1, p2, w, th] of napeSpecs) {
    hairGeos.push(
      buildHairStrandGeo(
        [new THREE.Vector3(...p0), new THREE.Vector3(...p1), new THREE.Vector3(...p2)],
        w,
        th,
        Head.idx,
        HairBack.idx,
        0.45,
        8
      )
    );
  }
  bindSkinnedMesh('HairMesh', mergeSkinnedGeos(hairGeos), hairMat);

  // -------------------------------------------------------------------------
  // 4. Seamless Humanoid Fitted Tactical Suit (Torso + Arms + Trousers)
  // -------------------------------------------------------------------------
  const torsoRings = [
    { y: 0.93, rx: 0.165, rz: 0.112, skinIdx: [Hips.idx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
    { y: 1.0, rx: 0.155, rz: 0.106, skinIdx: [Hips.idx, Spine.idx, 0, 0], skinWt: [0.7, 0.3, 0, 0] },
    { y: 1.08, rx: 0.145, rz: 0.098, skinIdx: [Spine.idx, Hips.idx, 0, 0], skinWt: [0.85, 0.15, 0, 0] },
    { y: 1.18, rx: 0.16, rz: 0.108, skinIdx: [Spine.idx, Chest.idx, 0, 0], skinWt: [0.6, 0.4, 0, 0] },
    {
      y: 1.3,
      rx: 0.192,
      rz: 0.12,
      skinIdx: [Chest.idx, Spine.idx, 0, 0],
      skinWt: [0.85, 0.15, 0, 0],
      // Sculpted pectoral chest fullness & central sternum groove
      mod: (th) => [0, 0, Math.cos(th) > 0 ? Math.cos(th) * 0.014 - Math.exp(-Math.pow(th / 0.12, 2)) * 0.008 : 0],
    },
    {
      y: 1.42,
      rx: 0.215,
      rz: 0.118,
      skinIdx: [Chest.idx, 0, 0, 0],
      skinWt: [1, 0, 0, 0],
      mod: (th) => [0, 0, Math.cos(th) > 0 ? Math.cos(th) * 0.012 : 0],
    },
    { y: 1.49, rx: 0.175, rz: 0.095, skinIdx: [Chest.idx, Neck.idx, 0, 0], skinWt: [0.75, 0.25, 0, 0] },
    { y: 1.535, rx: 0.072, rz: 0.07, cz: -0.006, skinIdx: [Neck.idx, Chest.idx, 0, 0], skinWt: [0.7, 0.3, 0, 0] },
  ];
  const torsoGeo = buildSkinnedLoft(torsoRings, 32, true);
  // Seamless Arms (Deltoid -> Bicep -> Elbow -> Forearm -> Wrist)
  const armGeos = [torsoGeo];
  for (const side of [-1, 1]) {
    const shIdx = side === -1 ? ShoulderR.idx : ShoulderL.idx;
    const uaIdx = side === -1 ? UpperArmR.idx : UpperArmL.idx;
    const faIdx = side === -1 ? ForearmR.idx : ForearmL.idx;
    const haIdx = side === -1 ? HandR.idx : HandL.idx;
    const sx = side * 0.19;
    const armRings = [
      { cx: side * 0.15, y: 1.44, rx: 0.062, rz: 0.068, skinIdx: [Chest.idx, shIdx, 0, 0], skinWt: [0.5, 0.5, 0, 0] },
      { cx: sx, y: 1.42, rx: 0.066, rz: 0.066, skinIdx: [shIdx, uaIdx, 0, 0], skinWt: [0.35, 0.65, 0, 0] },
      { cx: sx, y: 1.32, rx: 0.056, rz: 0.058, skinIdx: [uaIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
      { cx: sx, y: 1.21, rx: 0.048, rz: 0.05, skinIdx: [uaIdx, faIdx, 0, 0], skinWt: [0.6, 0.4, 0, 0] },
      { cx: sx, y: 1.15, rx: 0.044, rz: 0.046, skinIdx: [faIdx, uaIdx, 0, 0], skinWt: [0.75, 0.25, 0, 0] },
      { cx: sx, y: 1.04, rx: 0.048, rz: 0.048, skinIdx: [faIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
      { cx: sx, y: 0.94, rx: 0.036, rz: 0.034, skinIdx: [faIdx, haIdx, 0, 0], skinWt: [0.65, 0.35, 0, 0] },
    ];
    const limbGeo = buildSkinnedLoft(armRings, 18, true);
    const lUv = limbGeo.attributes.uv;
    for (let i = 0; i < lUv.count; i++) lUv.setX(i, lUv.getX(i) * 0.28);
    armGeos.push(limbGeo);
  }

  // Seamless Loose Tactical Trousers (Thighs + Knee Fabric Folds + Lower Calves into Boots)
  for (const side of [-1, 1]) {
    const thIdx = side === -1 ? ThighR.idx : ThighL.idx;
    const shIdx = side === -1 ? ShinR.idx : ShinL.idx;
    const lx = side * 0.105;
    const legRings = [
      { cx: lx, y: 0.94, rx: 0.098, rz: 0.096, skinIdx: [Hips.idx, thIdx, 0, 0], skinWt: [0.45, 0.55, 0, 0] },
      {
        cx: lx,
        y: 0.8,
        rx: 0.092,
        rz: 0.09,
        skinIdx: [thIdx, 0, 0, 0],
        skinWt: [1, 0, 0, 0],
        mod: (th) => [Math.sin(th * 3) * 0.004, 0, Math.cos(th * 2) * 0.004],
      },
      {
        cx: lx,
        y: 0.65,
        rx: 0.082,
        rz: 0.08,
        skinIdx: [thIdx, 0, 0, 0],
        skinWt: [1, 0, 0, 0],
        mod: (th) => [Math.cos(th * 4) * 0.004, 0, 0],
      },
      { cx: lx, y: 0.54, rx: 0.072, rz: 0.074, skinIdx: [thIdx, shIdx, 0, 0], skinWt: [0.55, 0.45, 0, 0] },
      { cx: lx, y: 0.46, rx: 0.065, rz: 0.068, skinIdx: [shIdx, thIdx, 0, 0], skinWt: [0.8, 0.2, 0, 0] },
      { cx: lx, y: 0.3, rx: 0.062, rz: 0.064, skinIdx: [shIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
      { cx: lx, y: 0.14, rx: 0.052, rz: 0.054, skinIdx: [shIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
    ];
    const legGeo = buildSkinnedLoft(legRings, 20, true);
    const lgUv = legGeo.attributes.uv;
    for (let i = 0; i < lgUv.count; i++) lgUv.setX(i, lgUv.getX(i) * 0.28);
    armGeos.push(legGeo);
  }
  bindSkinnedMesh('TacticalSuitMesh', mergeSkinnedGeos(armGeos), suitMat);

  // -------------------------------------------------------------------------
  // 5. High-Standing Collar, Layered Chest Plates, Belts & Asymmetric Coat
  // -------------------------------------------------------------------------
  const darkArmorGeos = [];
  const whiteArmorGeos = [];
  const silverGeos = [];
  const leatherGeos = [];

  // High-Standing Black Armored Collar (smooth curved C-shell around neck, open front throat V)
  darkArmorGeos.push(
    buildCurvedShell(
      18,
      6,
      (u, v) => {
        const az = (u - 0.5) * Math.PI * 1.54 + Math.PI;
        const flare = 0.092 + (1 - v) * 0.024;
        return new THREE.Vector3(
          Math.sin(az) * flare * 0.98,
          1.49 + (1 - v) * 0.145,
          Math.cos(az) * flare * 1.02 - 0.004
        );
      },
      0.012,
      Chest.idx
    )
  );

  // Layered Geometric Chest Armor Shell (cleanly offset +0.012m outside suit!)
  darkArmorGeos.push(
    buildCurvedShell(
      14,
      8,
      (u, v) => {
        const az = (u - 0.5) * Math.PI * 0.92;
        const y = 1.24 + (1 - v) * 0.22;
        const rx = 0.198 - v * 0.025;
        const rz = 0.132 + Math.sin(v * Math.PI) * 0.012;
        return new THREE.Vector3(Math.sin(az) * rx, y, Math.cos(az) * rz);
      },
      0.012,
      Chest.idx
    )
  );

  // Asymmetrical White-Silver Right Shoulder Armor (ZERO Z-fighting — strict radial shell separation!)
  // Tier 1: Dark protective under-pauldron
  darkArmorGeos.push(
    buildCurvedShell(
      12,
      8,
      (u, v) => {
        const az = (u - 0.5) * Math.PI * 1.15 - Math.PI * 0.5;
        const el = 0.2 + v * 1.05;
        const r = 0.095;
        return new THREE.Vector3(
          -0.19 + Math.sin(az) * Math.sin(el) * r * 1.12,
          1.44 + Math.cos(el) * r * 0.92,
          Math.cos(az) * Math.sin(el) * r * 1.15
        );
      },
      0.01,
      UpperArmR.idx
    )
  );
  // Tier 2: Main Cold White & Silver Metallic Shoulder Armor Plate (cleanly offset +0.018 outside Tier 1)
  whiteArmorGeos.push(
    buildCurvedShell(
      14,
      9,
      (u, v) => {
        const az = (u - 0.5) * Math.PI * 1.05 - Math.PI * 0.5;
        const el = 0.08 + v * 0.92;
        const r = 0.114 + v * 0.018;
        return new THREE.Vector3(
          -0.205 + Math.sin(az) * Math.sin(el) * r * 1.18,
          1.465 + Math.cos(el) * r * 0.85,
          Math.cos(az) * Math.sin(el) * r * 1.12
        );
      },
      0.014,
      ShoulderR.idx
    )
  );
  // Tier 3: Sharp Upper Mechanical Shoulder Fin (cleanly offset above Tier 2)
  whiteArmorGeos.push(
    buildCurvedShell(
      8,
      5,
      (u, v) => {
        const az = (u - 0.5) * Math.PI * 0.65 - Math.PI * 0.52;
        const el = -0.08 + v * 0.48;
        const r = 0.132;
        return new THREE.Vector3(
          -0.2 + Math.sin(az) * Math.sin(el) * r,
          1.515 + Math.cos(el) * r * 0.65,
          Math.cos(az) * Math.sin(el) * r
        );
      },
      0.01,
      ShoulderR.idx
    )
  );

  // Left Shoulder: Sleeker Contoured Dark Charcoal Guard
  darkArmorGeos.push(
    buildCurvedShell(
      12,
      7,
      (u, v) => {
        const az = (u - 0.5) * Math.PI * 0.95 + Math.PI * 0.5;
        const el = 0.18 + v * 0.82;
        const r = 0.092;
        return new THREE.Vector3(
          0.192 + Math.sin(az) * Math.sin(el) * r * 1.05,
          1.44 + Math.cos(el) * r * 0.86,
          Math.cos(az) * Math.sin(el) * r * 1.08
        );
      },
      0.011,
      ShoulderL.idx
    )
  );

  // Forearm Armor Bracers + Wrist Protection (Asymmetrical: White-Silver Right / Dark Charcoal Left)
  for (const side of [-1, 1]) {
    const faIdx = side === -1 ? ForearmR.idx : ForearmL.idx;
    const targetList = side === -1 ? whiteArmorGeos : darkArmorGeos;
    targetList.push(
      buildCurvedShell(
        10,
        7,
        (u, v) => {
          const az = (u - 0.5) * Math.PI * 0.95 + side * Math.PI * 0.5;
          const r = 0.058 + (1 - v) * 0.008;
          return new THREE.Vector3(
            side * 0.19 + Math.sin(az) * r,
            0.96 + (1 - v) * 0.18,
            Math.cos(az) * r
          );
        },
        0.01,
        faIdx
      )
    );
  }

  // Sculpted Human Hands + Individually Modeled Fingers (Armored Tactical Gloves)
  for (const side of [-1, 1]) {
    const haIdx = side === -1 ? HandR.idx : HandL.idx;
    const hx = side * 0.19;
    const palmRings = [
      { cx: hx, y: 0.94, rx: 0.032, rz: 0.022, skinIdx: [haIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
      { cx: hx, y: 0.895, rx: 0.036, rz: 0.021, skinIdx: [haIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
      { cx: hx, y: 0.862, rx: 0.033, rz: 0.017, skinIdx: [haIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
    ];
    darkArmorGeos.push(buildSkinnedLoft(palmRings, 14, true));

    // Knuckle protection plate
    silverGeos.push(
      buildCurvedShell(
        6,
        3,
        (u, v) =>
          new THREE.Vector3(
            hx + (u - 0.5) * 0.056,
            0.89 - v * 0.024,
            0.018 + Math.sin(u * Math.PI) * 0.006
          ),
        0.007,
        haIdx
      )
    );

    // 4 Sculpted Curved Articulated Fingers + Thumb
    for (let f = 0; f < 4; f++) {
      const fz = -0.014 + f * 0.011;
      const fx = hx + side * 0.004;
      const fingerPts = [
        new THREE.Vector3(fx, 0.864, fz),
        new THREE.Vector3(fx - side * 0.018, 0.838, fz + 0.016),
        new THREE.Vector3(fx - side * 0.024, 0.818, fz + 0.002),
      ];
      darkArmorGeos.push(buildHairStrandGeo(fingerPts, 0.0085, 0.0075, haIdx, haIdx, 0, 5));
    }
    const thumbPts = [
      new THREE.Vector3(hx - side * 0.022, 0.905, 0.016),
      new THREE.Vector3(hx - side * 0.034, 0.875, 0.028),
      new THREE.Vector3(hx - side * 0.026, 0.855, 0.018),
    ];
    darkArmorGeos.push(buildHairStrandGeo(thumbPts, 0.0095, 0.008, haIdx, haIdx, 0, 5));
  }

  // Multiple Crossed Tactical Belts + Silver Buckles + Hip Utility Pouches
  leatherGeos.push(
    buildSkinnedLoft(
      [
        { y: 1.015, rx: 0.168, rz: 0.114, skinIdx: [Hips.idx, Spine.idx, 0, 0], skinWt: [0.8, 0.2, 0, 0] },
        { y: 1.055, rx: 0.165, rz: 0.112, skinIdx: [Hips.idx, Spine.idx, 0, 0], skinWt: [0.8, 0.2, 0, 0] },
      ],
      28,
      false
    )
  );
  leatherGeos.push(
    buildSkinnedLoft(
      [
        { y: 0.945, rx: 0.178, rz: 0.122, skinIdx: [Hips.idx, 0, 0, 0], skinWt: [1, 0, 0, 0], mod: (th) => [0, Math.sin(th) * 0.018, 0] },
        { y: 0.985, rx: 0.176, rz: 0.12, skinIdx: [Hips.idx, 0, 0, 0], skinWt: [1, 0, 0, 0], mod: (th) => [0, Math.sin(th) * 0.018, 0] },
      ],
      28,
      false
    )
  );
  // Silver Buckles & Utility Pouches
  for (const [bx, by, bz] of [
    [0.015, 1.035, 0.118],
    [0.045, 0.97, 0.126],
  ]) {
    silverGeos.push(
      buildCurvedShell(
        6,
        4,
        (u, v) => new THREE.Vector3(bx + (u - 0.5) * 0.072, by + (0.5 - v) * 0.042, bz),
        0.014,
        Hips.idx
      )
    );
  }
  for (const side of [-1, 1]) {
    darkArmorGeos.push(
      buildCurvedShell(
        6,
        5,
        (u, v) =>
          new THREE.Vector3(
            side * 0.188 + side * 0.012 * Math.sin(v * Math.PI),
            0.96 + (0.5 - v) * 0.095,
            (u - 0.5) * 0.072 + 0.02
          ),
        0.036,
        Hips.idx
      )
    );
  }

  // Complex White-Silver & Dark Mechanical Knee Guards + Shin Armor + Combat Boots
  for (const side of [-1, 1]) {
    const shIdx = side === -1 ? ShinR.idx : ShinL.idx;
    const foIdx = side === -1 ? FootR.idx : FootL.idx;
    const lx = side * 0.105;

    // White-silver angular mechanical knee guard
    whiteArmorGeos.push(
      buildCurvedShell(
        10,
        8,
        (u, v) => {
          const az = (u - 0.5) * Math.PI * 0.72;
          const r = 0.078 + Math.sin(v * Math.PI) * 0.016;
          return new THREE.Vector3(
            lx + Math.sin(az) * r,
            0.46 + (1 - v) * 0.135,
            Math.cos(az) * r
          );
        },
        0.012,
        shIdx
      )
    );

    // Segmented Shin Protection (Upper white flare + dark armored shin greave)
    darkArmorGeos.push(
      buildCurvedShell(
        12,
        10,
        (u, v) => {
          const az = (u - 0.5) * Math.PI * 1.15;
          const r = 0.068 - v * 0.008;
          return new THREE.Vector3(
            lx + Math.sin(az) * r,
            0.16 + (1 - v) * 0.28,
            Math.cos(az) * r
          );
        },
        0.011,
        shIdx
      )
    );
    whiteArmorGeos.push(
      buildCurvedShell(
        8,
        5,
        (u, v) => {
          const az = (u - 0.5) * Math.PI * 0.65;
          const r = 0.076;
          return new THREE.Vector3(
            lx + side * 0.008 + Math.sin(az) * r,
            0.31 + (1 - v) * 0.11,
            Math.cos(az) * r
          );
        },
        0.01,
        shIdx
      )
    );

    // Sculpted Futuristic Combat Boot (Sole -> Vamp -> Heel Guard -> Layered White-Silver Toe Cap)
    const bootRings = [
      { cx: lx, cz: 0.032, y: 0.0, rx: 0.062, rz: 0.132, skinIdx: [foIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
      { cx: lx, cz: 0.032, y: 0.036, rx: 0.06, rz: 0.128, skinIdx: [foIdx, 0, 0, 0], skinWt: [1, 0, 0, 0] },
      { cx: lx, cz: 0.018, y: 0.085, rx: 0.056, rz: 0.098, skinIdx: [foIdx, shIdx, 0, 0], skinWt: [0.8, 0.2, 0, 0] },
      { cx: lx, cz: 0.0, y: 0.155, rx: 0.058, rz: 0.062, skinIdx: [shIdx, foIdx, 0, 0], skinWt: [0.7, 0.3, 0, 0] },
    ];
    darkArmorGeos.push(buildSkinnedLoft(bootRings, 18, true));

    // White-silver metallic toe guard & heel counter
    whiteArmorGeos.push(
      buildCurvedShell(
        8,
        4,
        (u, v) => {
          const az = (u - 0.5) * Math.PI * 0.85;
          const r = 0.055 + v * 0.008;
          return new THREE.Vector3(
            lx + Math.sin(az) * r,
            0.032 + (1 - v) * 0.044,
            0.085 + Math.cos(az) * r
          );
        },
        0.009,
        foIdx
      )
    );
    whiteArmorGeos.push(
      buildCurvedShell(
        8,
        4,
        (u, v) => {
          const az = (u - 0.5) * Math.PI * 0.8 + Math.PI;
          const r = 0.056;
          return new THREE.Vector3(
            lx + Math.sin(az) * r,
            0.036 + (1 - v) * 0.075,
            -0.025 + Math.cos(az) * r
          );
        },
        0.009,
        foIdx
      )
    );
  }

  bindSkinnedMesh('DarkArmorMesh', mergeSkinnedGeos(darkArmorGeos), darkArmorMat);
  bindSkinnedMesh('WhiteArmorMesh', mergeSkinnedGeos(whiteArmorGeos), whiteArmorMat);
  bindSkinnedMesh('SilverHardwareMesh', mergeSkinnedGeos(silverGeos), silverMetalMat);
  bindSkinnedMesh('LeatherGearMesh', mergeSkinnedGeos(leatherGeos), leatherMat);

  // -------------------------------------------------------------------------
  // 6. Long Asymmetrical Split Coat Tails & Shoulder Ribbon (Single-Shell Cloth, Zero Z-Fighting!)
  // -------------------------------------------------------------------------
  const coatGeos = [];
  // Right Coat Wing (flares dynamically behind right sword arm)
  coatGeos.push(
    buildCurvedShell(
      12,
      18,
      (u, v) => {
        const fold = Math.sin(u * Math.PI * 4) * 0.018 * v;
        const flareX = -0.14 - v * (0.28 * (1 - u) + 0.06 * u);
        const dropY = 0.96 - v * (0.76 + u * 0.08);
        const sweepZ = -0.02 - u * 0.12 - v * 0.18 + fold;
        return new THREE.Vector3(flareX, dropY, sweepZ);
      },
      0.009,
      CoatRight.idx
    )
  );
  // Left Coat Wing (long swept asymmetrical tail behind left leg)
  coatGeos.push(
    buildCurvedShell(
      12,
      18,
      (u, v) => {
        const fold = Math.sin(u * Math.PI * 4) * 0.018 * v;
        const flareX = 0.14 + v * (0.26 * u + 0.05 * (1 - u));
        const dropY = 0.96 - v * (0.8 + (1 - u) * 0.06);
        const sweepZ = -0.02 - (1 - u) * 0.12 - v * 0.19 + fold;
        return new THREE.Vector3(flareX, dropY, sweepZ);
      },
      0.009,
      CoatLeft.idx
    )
  );
  // Rear Coat Panel
  coatGeos.push(
    buildCurvedShell(
      10,
      14,
      (u, v) => {
        const fold = Math.sin(u * Math.PI * 3) * 0.014 * v;
        return new THREE.Vector3(
          (u - 0.5) * (0.26 + v * 0.18),
          0.96 - v * 0.72,
          -0.11 - v * 0.22 + fold
        );
      },
      0.009,
      CoatBack.idx
    )
  );
  // Right Shoulder Fabric Strap
  coatGeos.push(
    buildCurvedShell(
      4,
      10,
      (u, v) =>
        new THREE.Vector3(
          -0.23 - v * 0.12 + (u - 0.5) * (0.045 + v * 0.025),
          1.42 - v * 0.34,
          -0.08 - v * 0.12 + Math.sin(v * Math.PI) * 0.02
        ),
      0.006,
      RibbonR.idx
    )
  );
  bindSkinnedMesh('CoatMesh', mergeSkinnedGeos(coatGeos), coatMat);

  // -------------------------------------------------------------------------
  // 7. Elegant Futuristic Dual Swords (Attached Cleanly to HandR & HandL Bones)
  // -------------------------------------------------------------------------
  const makeFuturisticSword = (bladeLen, bladeW, isPrimary) => {
    const g = new THREE.Group();
    g.name = isPrimary ? 'PrimarySword' : 'SecondaryBlade';

    // Sculpted ergonomic grip
    const gripShape = new THREE.Shape();
    gripShape.absarc(0, 0, 0.014, 0, Math.PI * 2, false);
    const grip = new THREE.Mesh(
      new THREE.ExtrudeGeometry(gripShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.003 }),
      leatherMat
    );
    grip.position.z = -0.11;
    g.add(grip);

    // Angular mechanical handguard
    const guardShape = new THREE.Shape();
    guardShape.moveTo(-0.042, -0.014);
    guardShape.lineTo(0.042, -0.014);
    guardShape.lineTo(0.032, 0.018);
    guardShape.lineTo(-0.032, 0.018);
    guardShape.closePath();
    const guard = new THREE.Mesh(
      new THREE.ExtrudeGeometry(guardShape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004 }),
      darkArmorMat
    );
    guard.position.z = 0.105;
    g.add(guard);

    // Dark mechanical blade spine
    const spineShape = new THREE.Shape();
    spineShape.moveTo(0, -bladeW * 0.32);
    spineShape.quadraticCurveTo(bladeLen * 0.55, -bladeW * 0.25, bladeLen * 0.92, 0);
    spineShape.lineTo(0, bladeW * 0.15);
    spineShape.closePath();
    const spineGeo = new THREE.ExtrudeGeometry(spineShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002 });
    spineGeo.rotateY(-Math.PI / 2);
    spineGeo.translate(0.006, 0, 0.125);
    g.add(new THREE.Mesh(spineGeo, darkArmorMat));

    // Honed metallic silver cutting edge
    const edgeShape = new THREE.Shape();
    edgeShape.moveTo(0, -bladeW * 0.06);
    edgeShape.quadraticCurveTo(bladeLen * 0.58, -bladeW * 0.02, bladeLen, bladeW * 0.44);
    edgeShape.lineTo(bladeLen * 0.93, bladeW * 0.6);
    edgeShape.quadraticCurveTo(bladeLen * 0.5, bladeW * 0.48, 0, bladeW * 0.46);
    edgeShape.closePath();
    const edgeGeo = new THREE.ExtrudeGeometry(edgeShape, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002 });
    edgeGeo.rotateY(-Math.PI / 2);
    edgeGeo.translate(0.0025, 0, 0.125);
    g.add(new THREE.Mesh(edgeGeo, silverMetalMat));

    return g;
  };

  const primarySword = makeFuturisticSword(1.04, 0.044, true);
  primarySword.position.set(0, -0.09, 0.02);
  primarySword.rotation.set(0.86, 0.08, -0.2);
  HandR.bone.add(primarySword);

  const secondaryBlade = makeFuturisticSword(0.52, 0.036, false);
  secondaryBlade.position.set(0, -0.09, 0.02);
  secondaryBlade.rotation.set(0.95, -0.06, 0.16);
  HandL.bone.add(secondaryBlade);

  // -------------------------------------------------------------------------
  // 8. Baked Multi-Clip Skeletal Animations (Idle, Walk, Run, Attack, Skill, Ultimate, Hit, Victory, Defeat)
  // -------------------------------------------------------------------------
  const makeQuatTrack = (boneName, timesArr, eulerKeys) => {
    const vals = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const [rx, ry, rz] of eulerKeys) {
      e.set(rx, ry, rz);
      q.setFromEuler(e);
      vals.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, timesArr, vals);
  };

  const makePosTrack = (boneName, timesArr, posKeys) => {
    const vals = [];
    for (const [px, py, pz] of posKeys) vals.push(px, py, pz);
    return new THREE.VectorKeyframeTrack(`${boneName}.position`, timesArr, vals);
  };

  const buildClip = (name, duration, timesArr, boneSpecs, hipPositions) => {
    const tracks = [];
    if (hipPositions) {
      tracks.push(makePosTrack('Hips', timesArr, hipPositions));
    }
    for (const [bName, keys] of Object.entries(boneSpecs)) {
      tracks.push(makeQuatTrack(bName, timesArr, keys));
    }
    return new THREE.AnimationClip(name, duration, tracks);
  };

  // 1) Idle (4.0s natural breathing, subtle weight shift, coat & hair sway)
  const idleClip = buildClip(
    'Idle',
    4.0,
    [0, 1.0, 2.0, 3.0, 4.0],
    {
      Hips: [[0, 0.05, 0], [0.008, 0.06, -0.01], [0, 0.05, 0], [-0.005, 0.04, 0.01], [0, 0.05, 0]],
      Chest: [[0.02, -0.06, 0], [0.038, -0.052, 0.01], [0.02, -0.06, 0], [0.01, -0.068, -0.008], [0.02, -0.06, 0]],
      Head: [[0.02, -0.14, 0.03], [0.008, -0.11, 0.034], [0.02, -0.14, 0.03], [0.028, -0.16, 0.026], [0.02, -0.14, 0.03]],
      ShoulderR: [[0.04, 0, -0.06], [0.054, 0, -0.042], [0.04, 0, -0.06], [0.032, 0, -0.07], [0.04, 0, -0.06]],
      UpperArmR: [[0.14, 0, -0.12], [0.158, 0, -0.132], [0.14, 0, -0.12], [0.128, 0, -0.114], [0.14, 0, -0.12]],
      ForearmR: [[-0.28, 0, 0], [-0.3, 0, 0], [-0.28, 0, 0], [-0.268, 0, 0], [-0.28, 0, 0]],
      ShoulderL: [[0.03, 0, 0.05], [0.044, 0, 0.036], [0.03, 0, 0.05], [0.022, 0, 0.058], [0.03, 0, 0.05]],
      UpperArmL: [[0.06, 0, 0.1], [0.074, 0, 0.112], [0.06, 0, 0.1], [0.05, 0, 0.094], [0.06, 0, 0.1]],
      ForearmL: [[-0.18, 0, 0], [-0.195, 0, 0], [-0.18, 0, 0], [-0.17, 0, 0], [-0.18, 0, 0]],
      ThighR: [[-0.06, 0, -0.055], [-0.062, 0, -0.052], [-0.06, 0, -0.055], [-0.058, 0, -0.058], [-0.06, 0, -0.055]],
      ShinR: [[0.07, 0, 0], [0.074, 0, 0], [0.07, 0, 0], [0.068, 0, 0], [0.07, 0, 0]],
      ThighL: [[0.06, 0, 0.065], [0.062, 0, 0.068], [0.06, 0, 0.065], [0.058, 0, 0.062], [0.06, 0, 0.065]],
      ShinL: [[0.045, 0, 0], [0.048, 0, 0], [0.045, 0, 0], [0.042, 0, 0], [0.045, 0, 0]],
      CoatRight: [[0.04, 0, -0.05], [0.075, 0, -0.082], [0.04, 0, -0.05], [0.015, 0, -0.028], [0.04, 0, -0.05]],
      CoatLeft: [[0.04, 0, 0.05], [0.07, 0, 0.078], [0.04, 0, 0.05], [0.018, 0, 0.028], [0.04, 0, 0.05]],
      CoatBack: [[0.05, 0, 0], [0.088, 0, 0], [0.05, 0, 0], [0.025, 0, 0], [0.05, 0, 0]],
      RibbonR: [[0.04, 0, -0.04], [0.095, 0, -0.082], [0.04, 0, -0.04], [0.01, 0, -0.02], [0.04, 0, -0.04]],
      HairFront: [[0, 0, 0], [0.024, 0, 0.01], [0, 0, 0], [-0.015, 0, -0.008], [0, 0, 0]],
      HairBack: [[0, 0, 0], [0.034, 0, 0], [0, 0, 0], [-0.02, 0, 0], [0, 0, 0]],
    },
    [[0, 0.96, 0], [0.006, 0.968, 0], [0, 0.96, 0], [-0.005, 0.954, 0], [0, 0.96, 0]]
  );

  // 2) Walk (1.0s balanced natural stride with hip sway & counter-rotation)
  const walkClip = buildClip(
    'Walk',
    1.0,
    [0, 0.25, 0.5, 0.75, 1.0],
    {
      Hips: [[0.03, -0.06, -0.02], [0.02, 0, 0], [0.03, 0.06, 0.02], [0.02, 0, 0], [0.03, -0.06, -0.02]],
      Chest: [[0.06, 0.08, 0.02], [0.05, 0, 0], [0.06, -0.08, -0.02], [0.05, 0, 0], [0.06, 0.08, 0.02]],
      Head: [[-0.03, -0.02, 0], [-0.02, 0, 0], [-0.03, 0.02, 0], [-0.02, 0, 0], [-0.03, -0.02, 0]],
      UpperArmR: [[0.24, 0, -0.14], [0.08, 0, -0.12], [-0.26, 0, -0.12], [0.08, 0, -0.12], [0.24, 0, -0.14]],
      ForearmR: [[-0.36, 0, 0], [-0.42, 0, 0], [-0.48, 0, 0], [-0.4, 0, 0], [-0.36, 0, 0]],
      UpperArmL: [[-0.24, 0, 0.12], [0.06, 0, 0.1], [0.24, 0, 0.12], [0.06, 0, 0.1], [-0.24, 0, 0.12]],
      ForearmL: [[-0.45, 0, 0], [-0.34, 0, 0], [-0.26, 0, 0], [-0.35, 0, 0], [-0.45, 0, 0]],
      ThighR: [[-0.42, 0, -0.03], [0.08, 0, -0.03], [0.36, 0, -0.03], [-0.1, 0, -0.03], [-0.42, 0, -0.03]],
      ShinR: [[0.14, 0, 0], [0.08, 0, 0], [0.46, 0, 0], [0.62, 0, 0], [0.14, 0, 0]],
      ThighL: [[0.36, 0, 0.03], [-0.1, 0, 0.03], [-0.42, 0, 0.03], [0.08, 0, 0.03], [0.36, 0, 0.03]],
      ShinL: [[0.46, 0, 0], [0.62, 0, 0], [0.14, 0, 0], [0.08, 0, 0], [0.46, 0, 0]],
      CoatBack: [[0.22, 0, 0], [0.28, 0, 0], [0.22, 0, 0], [0.28, 0, 0], [0.22, 0, 0]],
      CoatRight: [[0.16, 0, -0.08], [0.2, 0, -0.11], [0.14, 0, -0.07], [0.2, 0, -0.1], [0.16, 0, -0.08]],
      CoatLeft: [[0.14, 0, 0.07], [0.2, 0, 0.11], [0.16, 0, 0.08], [0.2, 0, 0.1], [0.14, 0, 0.07]],
      HairBack: [[0.12, 0, 0], [0.18, 0, 0], [0.12, 0, 0], [0.18, 0, 0], [0.12, 0, 0]],
    },
    [[0, 0.945, 0], [0, 0.975, 0], [0, 0.945, 0], [0, 0.975, 0], [0, 0.945, 0]]
  );

  // 3) Run (0.68s athletic combat sprint, forward lean, trailing swords & flowing coat)
  const runClip = buildClip(
    'Run',
    0.68,
    [0, 0.17, 0.34, 0.51, 0.68],
    {
      Hips: [[0.14, -0.1, -0.03], [0.12, 0, 0], [0.14, 0.1, 0.03], [0.12, 0, 0], [0.14, -0.1, -0.03]],
      Chest: [[0.22, 0.14, 0.03], [0.2, 0, 0], [0.22, -0.14, -0.03], [0.2, 0, 0], [0.22, 0.14, 0.03]],
      Head: [[-0.22, -0.04, 0], [-0.2, 0, 0], [-0.22, 0.04, 0], [-0.2, 0, 0], [-0.22, -0.04, 0]],
      UpperArmR: [[0.52, 0, -0.2], [0.26, 0, -0.16], [-0.28, 0, -0.16], [0.24, 0, -0.16], [0.52, 0, -0.2]],
      ForearmR: [[-0.55, 0, 0], [-0.65, 0, 0], [-0.72, 0, 0], [-0.62, 0, 0], [-0.55, 0, 0]],
      UpperArmL: [[-0.45, 0, 0.16], [0.14, 0, 0.14], [0.48, 0, 0.16], [0.16, 0, 0.14], [-0.45, 0, 0.16]],
      ForearmL: [[-0.68, 0, 0], [-0.55, 0, 0], [-0.48, 0, 0], [-0.56, 0, 0], [-0.68, 0, 0]],
      ThighR: [[-0.78, 0, -0.03], [0.12, 0, -0.03], [0.68, 0, -0.03], [-0.22, 0, -0.03], [-0.78, 0, -0.03]],
      ShinR: [[0.24, 0, 0], [0.15, 0, 0], [0.88, 0, 0], [0.95, 0, 0], [0.24, 0, 0]],
      ThighL: [[0.68, 0, 0.03], [-0.22, 0, 0.03], [-0.78, 0, 0.03], [0.12, 0, 0.03], [0.68, 0, 0.03]],
      ShinL: [[0.88, 0, 0], [0.95, 0, 0], [0.24, 0, 0], [0.15, 0, 0], [0.88, 0, 0]],
      CoatBack: [[0.48, 0, 0], [0.56, 0, 0], [0.48, 0, 0], [0.56, 0, 0], [0.48, 0, 0]],
      CoatRight: [[0.36, 0, -0.18], [0.44, 0, -0.22], [0.36, 0, -0.18], [0.44, 0, -0.22], [0.36, 0, -0.18]],
      CoatLeft: [[0.36, 0, 0.18], [0.44, 0, 0.22], [0.36, 0, 0.18], [0.44, 0, 0.22], [0.36, 0, 0.18]],
      RibbonR: [[0.45, 0, -0.2], [0.54, 0, -0.24], [0.45, 0, -0.2], [0.54, 0, -0.24], [0.45, 0, -0.2]],
      HairBack: [[0.28, 0, 0], [0.36, 0, 0], [0.28, 0, 0], [0.36, 0, 0], [0.28, 0, 0]],
      HairFront: [[0.14, 0, 0], [0.18, 0, 0], [0.14, 0, 0], [0.18, 0, 0], [0.14, 0, 0]],
    },
    [[0, 0.91, 0], [0, 0.975, 0], [0, 0.91, 0], [0, 0.975, 0], [0, 0.91, 0]]
  );

  // 4) Attack (0.44s diagonal katana wind-up -> crisp forward slash -> recovery)
  const attackClip = buildClip(
    'Attack',
    0.44,
    [0, 0.11, 0.24, 0.44],
    {
      Hips: [[0.06, -0.24, 0], [0.14, 0.28, 0], [0.08, 0.16, 0], [0, 0.05, 0]],
      Chest: [[0.08, -0.35, 0], [0.22, 0.46, 0.08], [0.12, 0.22, 0], [0.02, -0.06, 0]],
      Head: [[-0.06, 0.3, 0], [-0.14, -0.35, 0], [-0.06, -0.18, 0], [0.02, -0.14, 0.03]],
      ShoulderR: [[-0.25, 0, -0.15], [0.22, 0.25, 0.1], [0.1, 0, -0.04], [0.04, 0, -0.06]],
      UpperArmR: [[-1.35, -0.45, -0.55], [-0.45, 0.65, 0.45], [0.18, 0.2, -0.1], [0.14, 0, -0.12]],
      ForearmR: [[-0.85, 0, 0], [-0.28, 0, 0], [-0.4, 0, 0], [-0.28, 0, 0]],
      UpperArmL: [[-0.45, 0.3, 0.25], [0.25, 0, 0.32], [0.16, 0, 0.18], [0.06, 0, 0.1]],
      ForearmL: [[-0.75, 0, 0], [-0.42, 0, 0], [-0.3, 0, 0], [-0.18, 0, 0]],
      ThighR: [[-0.2, 0, -0.08], [0.22, 0, -0.06], [0.06, 0, -0.06], [-0.06, 0, -0.055]],
      ShinR: [[0.24, 0, 0], [0.18, 0, 0], [0.12, 0, 0], [0.07, 0, 0]],
      ThighL: [[0.24, 0, 0.08], [-0.34, 0, 0.06], [-0.12, 0, 0.06], [0.06, 0, 0.065]],
      ShinL: [[0.18, 0, 0], [0.36, 0, 0], [0.16, 0, 0], [0.045, 0, 0]],
      CoatBack: [[0.16, 0, 0], [0.38, 0, 0], [0.22, 0, 0], [0.05, 0, 0]],
      CoatRight: [[0.12, 0, -0.16], [0.3, 0, -0.24], [0.16, 0, -0.12], [0.04, 0, -0.05]],
      CoatLeft: [[0.14, 0, 0.14], [0.28, 0, 0.22], [0.14, 0, 0.1], [0.04, 0, 0.05]],
    },
    [[0, 0.93, 0], [0, 0.89, 0], [0, 0.93, 0], [0, 0.96, 0]]
  );

  // 5) Skill (0.52s Crescent Slash wide horizontal dual-blade sweep)
  const skillClip = buildClip(
    'Skill',
    0.52,
    [0, 0.14, 0.3, 0.52],
    {
      Hips: [[0.1, -0.4, 0], [0.16, 0.45, 0], [0.1, 0.2, 0], [0, 0.05, 0]],
      Chest: [[0.14, -0.5, 0], [0.24, 0.65, 0.08], [0.14, 0.25, 0], [0.02, -0.06, 0]],
      UpperArmR: [[-0.95, -0.8, -0.9], [-0.85, 0.95, 0.45], [0.1, 0.2, -0.1], [0.14, 0, -0.12]],
      ForearmR: [[-0.4, 0, 0], [-0.15, 0, 0], [-0.32, 0, 0], [-0.28, 0, 0]],
      UpperArmL: [[-0.75, 0.5, 0.65], [-0.72, -0.65, -0.25], [0.08, 0, 0.18], [0.06, 0, 0.1]],
      ForearmL: [[-0.55, 0, 0], [-0.25, 0, 0], [-0.25, 0, 0], [-0.18, 0, 0]],
      ThighR: [[-0.28, 0, -0.1], [0.26, 0, -0.08], [0.05, 0, -0.06], [-0.06, 0, -0.055]],
      ShinR: [[0.34, 0, 0], [0.22, 0, 0], [0.1, 0, 0], [0.07, 0, 0]],
      ThighL: [[0.28, 0, 0.1], [-0.36, 0, 0.08], [-0.1, 0, 0.06], [0.06, 0, 0.065]],
      ShinL: [[0.22, 0, 0], [0.42, 0, 0], [0.15, 0, 0], [0.045, 0, 0]],
      CoatBack: [[0.25, 0, 0], [0.55, 0, 0], [0.24, 0, 0], [0.05, 0, 0]],
      CoatRight: [[0.22, 0, -0.22], [0.45, 0, -0.34], [0.18, 0, -0.12], [0.04, 0, -0.05]],
      CoatLeft: [[0.22, 0, 0.22], [0.45, 0, 0.34], [0.18, 0, 0.12], [0.04, 0, 0.05]],
    },
    [[0, 0.9, 0], [0, 0.87, 0], [0, 0.92, 0], [0, 0.96, 0]]
  );

  // 6) Ultimate (0.64s Blade Tempest aerial spin + slam finish)
  const ultimateClip = buildClip(
    'Ultimate',
    0.64,
    [0, 0.16, 0.32, 0.48, 0.64],
    {
      Hips: [[0.14, 0, 0], [0.12, Math.PI * 0.65, 0], [0.18, Math.PI * 1.4, 0], [0.2, Math.PI * 2, 0], [0, 0.05, 0]],
      Chest: [[0.22, -0.35, 0], [0.16, 0.4, 0], [0.24, 0.5, 0], [0.28, 0.15, 0], [0.02, -0.06, 0]],
      UpperArmR: [[-1.55, 0, -0.6], [-1.1, 0.4, -1.1], [-0.95, 0.7, -0.85], [-0.25, 0.4, 0.2], [0.14, 0, -0.12]],
      ForearmR: [[-0.5, 0, 0], [-0.2, 0, 0], [-0.2, 0, 0], [-0.35, 0, 0], [-0.28, 0, 0]],
      UpperArmL: [[-1.15, 0, 0.5], [-0.85, -0.3, 0.95], [-0.75, -0.4, 0.85], [-0.2, -0.2, 0.25], [0.06, 0, 0.1]],
      ThighR: [[-0.35, 0, -0.08], [-0.45, 0, -0.1], [-0.25, 0, -0.08], [0.18, 0, -0.06], [-0.06, 0, -0.055]],
      ShinR: [[0.55, 0, 0], [0.75, 0, 0], [0.45, 0, 0], [0.22, 0, 0], [0.07, 0, 0]],
      ThighL: [[0.2, 0, 0.08], [0.3, 0, 0.1], [0.15, 0, 0.08], [-0.35, 0, 0.08], [0.06, 0, 0.065]],
      ShinL: [[0.45, 0, 0], [0.65, 0, 0], [0.38, 0, 0], [0.48, 0, 0], [0.045, 0, 0]],
      CoatBack: [[0.4, 0, 0], [0.68, 0, 0], [0.72, 0, 0], [0.42, 0, 0], [0.05, 0, 0]],
      CoatRight: [[0.35, 0, -0.3], [0.55, 0, -0.48], [0.58, 0, -0.5], [0.3, 0, -0.2], [0.04, 0, -0.05]],
      CoatLeft: [[0.35, 0, 0.3], [0.55, 0, 0.48], [0.58, 0, 0.5], [0.3, 0, 0.2], [0.04, 0, 0.05]],
    },
    [[0, 0.86, 0], [0, 1.24, 0], [0, 1.28, 0], [0, 0.88, 0], [0, 0.96, 0]]
  );

  // 7) Hit (0.28s sharp upper-body stagger + arm guard + quick recovery)
  const hitClip = buildClip(
    'Hit',
    0.28,
    [0, 0.09, 0.28],
    {
      Hips: [[-0.08, 0.08, 0], [-0.14, 0.14, -0.04], [0, 0.05, 0]],
      Chest: [[-0.14, 0.15, 0], [-0.24, 0.22, -0.05], [0.02, -0.06, 0]],
      Head: [[-0.18, 0.1, 0], [-0.28, 0.18, 0.06], [0.02, -0.14, 0.03]],
      UpperArmR: [[-0.45, 0, -0.25], [-0.65, 0.2, -0.32], [0.14, 0, -0.12]],
      ForearmR: [[-0.85, 0, 0], [-1.05, 0, 0], [-0.28, 0, 0]],
      UpperArmL: [[-0.55, 0, 0.22], [-0.75, -0.2, 0.28], [0.06, 0, 0.1]],
      ForearmL: [[-0.95, 0, 0], [-1.12, 0, 0], [-0.18, 0, 0]],
    },
    [[0, 0.95, 0], [0, 0.91, 0], [0, 0.96, 0]]
  );

  // 8) Victory (3.0s sword flourish into composed Vanguard salute stance)
  const victoryClip = buildClip(
    'Victory',
    3.0,
    [0, 0.45, 0.95, 2.0, 3.0],
    {
      Hips: [[0, 0.05, 0], [0.02, -0.18, 0], [0, 0.14, 0], [0.006, 0.14, 0], [0, 0.14, 0]],
      Chest: [[0.02, -0.06, 0], [0.05, -0.25, 0], [0.02, -0.16, 0], [0.035, -0.15, 0], [0.02, -0.16, 0]],
      Head: [[0.02, -0.14, 0.03], [0, 0.04, 0], [0.02, 0.02, 0.03], [0.01, 0.03, 0.03], [0.02, 0.02, 0.03]],
      UpperArmR: [[0.14, 0, -0.12], [-1.15, -0.25, -0.4], [-0.42, 0.25, -0.26], [-0.4, 0.25, -0.26], [-0.42, 0.25, -0.26]],
      ForearmR: [[-0.28, 0, 0], [-0.38, 0, 0], [-0.75, 0, 0], [-0.78, 0, 0], [-0.75, 0, 0]],
      UpperArmL: [[0.06, 0, 0.1], [-0.15, 0, 0.22], [0.12, 0, 0.16], [0.14, 0, 0.16], [0.12, 0, 0.16]],
      ForearmL: [[-0.18, 0, 0], [-0.35, 0, 0], [-0.25, 0, 0], [-0.28, 0, 0], [-0.25, 0, 0]],
      CoatBack: [[0.05, 0, 0], [0.24, 0, 0], [0.09, 0, 0], [0.12, 0, 0], [0.09, 0, 0]],
      CoatRight: [[0.04, 0, -0.05], [0.2, 0, -0.16], [0.07, 0, -0.08], [0.1, 0, -0.1], [0.07, 0, -0.08]],
      CoatLeft: [[0.04, 0, 0.05], [0.18, 0, 0.14], [0.07, 0, 0.08], [0.09, 0, 0.09], [0.07, 0, 0.08]],
    },
    [[0, 0.96, 0], [0, 0.94, 0], [0, 0.96, 0], [0, 0.966, 0], [0, 0.96, 0]]
  );

  // 9) Defeat (1.1s articulated kneel collapse — no rigid board fall!)
  const defeatClip = buildClip(
    'Defeat',
    1.1,
    [0, 0.35, 0.72, 1.1],
    {
      Hips: [[0, 0.05, 0], [0.12, 0.08, 0], [0.22, 0.05, -0.04], [0.26, 0.04, -0.04]],
      Chest: [[0.02, -0.06, 0], [0.22, 0, 0], [0.46, 0.06, 0], [0.54, 0.08, 0]],
      Head: [[0.02, -0.14, 0.03], [0.18, -0.08, 0.04], [0.42, 0.05, 0.08], [0.48, 0.06, 0.08]],
      UpperArmR: [[0.14, 0, -0.12], [-0.25, 0, -0.18], [-0.52, 0.12, -0.14], [-0.58, 0.15, -0.12]],
      ForearmR: [[-0.28, 0, 0], [-0.45, 0, 0], [-0.25, 0, 0], [-0.2, 0, 0]],
      UpperArmL: [[0.06, 0, 0.1], [0.15, 0, 0.24], [0.35, 0, 0.26], [0.42, 0, 0.28]],
      ForearmL: [[-0.18, 0, 0], [-0.45, 0, 0], [-0.55, 0, 0], [-0.6, 0, 0]],
      ThighR: [[-0.06, 0, -0.055], [-0.48, 0, -0.08], [-1.05, 0, -0.1], [-1.15, 0, -0.1]],
      ShinR: [[0.07, 0, 0], [0.85, 0, 0], [1.75, 0, 0], [1.92, 0, 0]],
      ThighL: [[0.06, 0, 0.065], [-0.62, 0, 0.08], [-1.22, 0, 0.1], [-1.32, 0, 0.1]],
      ShinL: [[0.045, 0, 0], [0.75, 0, 0], [1.35, 0, 0], [1.45, 0, 0]],
      CoatBack: [[0.05, 0, 0], [0.18, 0, 0], [0.32, 0, 0], [0.38, 0, 0]],
      HairBack: [[0, 0, 0], [0.14, 0, 0], [0.28, 0, 0], [0.34, 0, 0]],
      HairFront: [[0, 0, 0], [0.08, 0, 0], [0.14, 0, 0], [0.16, 0, 0]],
    },
    [[0, 0.96, 0], [0, 0.74, 0], [0, 0.48, 0], [0, 0.44, 0]]
  );

  const clips = [
    idleClip,
    walkClip,
    runClip,
    attackClip,
    skillClip,
    ultimateClip,
    hitClip,
    victoryClip,
    defeatClip,
  ];

  const outDir = path.resolve(process.cwd(), 'public/models');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'dark_vanguard.glb');

  const exporter = new GLTFExporter();
  const glbBuffer = await exporter.parseAsync(scene, {
    binary: true,
    animations: clips,
  });

  fs.writeFileSync(outPath, Buffer.from(glbBuffer));
  console.log(
    `Exported ${outPath} (${(glbBuffer.byteLength / 1024).toFixed(1)} KB), bones=${bones.length}, clips=${clips.map((c) => c.name).join(',')}`
  );
}

generateDarkVanguardGlb().catch((err) => {
  console.error(err);
  process.exit(1);
});


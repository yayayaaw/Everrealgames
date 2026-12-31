import * as THREE from 'three';
import { getArmorWearTexture, getTacticalWeaveTexture } from '../materials';

export interface PaletteSet {
  darkArmor: THREE.MeshStandardMaterial;
  charcoalArmor: THREE.MeshStandardMaterial;
  whiteArmor: THREE.MeshPhysicalMaterial;
  silverTrim: THREE.MeshPhysicalMaterial;
  matteCloth: THREE.MeshPhysicalMaterial;
  coatInner: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshPhysicalMaterial;
  weaponMetal: THREE.MeshPhysicalMaterial;
  weaponDark: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
}

export function makeHeroMaterials(heroId: string, team: 'A' | 'B'): PaletteSet {
  const weaveTex = getTacticalWeaveTexture();
  const wearTex = getArmorWearTexture();

  const teamGlow = team === 'A' ? 0xe2e8f0 : 0xef4444;
  const isKuro = heroId === 'kuro';
  const accentHex = isKuro
    ? team === 'B'
      ? 0xdc2626
      : 0xdbe2ec
    : heroId === 'bastion'
    ? 0xf59e0b
    : heroId === 'nyx'
    ? 0xe2e8f0
    : heroId === 'vesper'
    ? 0xf8fafc
    : heroId === 'zephyr'
    ? 0xcbd5e1
    : teamGlow;

  return {
    darkArmor: new THREE.MeshStandardMaterial({
      color: isKuro ? 0x15181f : heroId === 'bastion' ? 0x1c2028 : 0x101218,
      roughness: 0.42,
      metalness: 0.66,
      roughnessMap: wearTex,
      bumpMap: wearTex,
      bumpScale: 0.004,
    }),
    charcoalArmor: new THREE.MeshStandardMaterial({
      color: isKuro ? 0x262b35 : heroId === 'nyx' ? 0x20242e : 0x1d212b,
      roughness: 0.34,
      metalness: 0.76,
      roughnessMap: wearTex,
    }),
    whiteArmor: new THREE.MeshPhysicalMaterial({
      color: 0xdce2eb,
      roughness: 0.24,
      metalness: 0.78,
      clearcoat: 0.38,
      clearcoatRoughness: 0.22,
      roughnessMap: wearTex,
    }),
    silverTrim: new THREE.MeshPhysicalMaterial({
      color: heroId === 'bastion' ? 0xcbd5e1 : 0xe4eaf2,
      roughness: 0.18,
      metalness: 0.94,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    }),
    matteCloth: new THREE.MeshPhysicalMaterial({
      color: isKuro ? 0x0e1015 : heroId === 'vesper' ? 0x252a34 : heroId === 'nyx' ? 0x191d26 : 0x14161c,
      roughness: 0.86,
      metalness: 0.05,
      sheen: 0.28,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0x475569),
      bumpMap: weaveTex,
      bumpScale: 0.006,
      side: THREE.DoubleSide,
    }),
    coatInner: new THREE.MeshStandardMaterial({
      color: 0x646c7a,
      roughness: 0.74,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }),
    leather: new THREE.MeshStandardMaterial({
      color: isKuro ? 0x1b1d22 : 0x292524,
      roughness: 0.68,
      metalness: 0.14,
    }),
    skin: new THREE.MeshStandardMaterial({
      color: isKuro ? 0xe6cfc2 : heroId === 'nyx' ? 0xd9bfa9 : 0xc7a188,
      roughness: 0.56,
      metalness: 0.02,
    }),
    hair: new THREE.MeshPhysicalMaterial({
      color: isKuro ? 0x111318 : heroId === 'nyx' ? 0xe2e8f0 : heroId === 'vesper' ? 0x1e222b : 0x14161b,
      roughness: 0.44,
      metalness: 0.16,
      clearcoat: 0.16,
      clearcoatRoughness: 0.45,
    }),
    weaponMetal: new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.13,
      metalness: 0.97,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
    }),
    weaponDark: new THREE.MeshStandardMaterial({
      color: 0x1c2028,
      roughness: 0.28,
      metalness: 0.86,
      roughnessMap: wearTex,
    }),
    emissive: new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: isKuro ? (team === 'B' ? 0.9 : 0.22) : 1.4,
      roughness: 0.2,
      metalness: isKuro ? 0.8 : 0.3,
    }),
  };
}

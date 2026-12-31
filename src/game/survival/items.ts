import { InventorySlot, OutfitId, SurvivalItemDef, ToolId } from './types';

export const SURVIVAL_ITEMS: SurvivalItemDef[] = [
  // --- Tools ---
  {
    id: 'tool_axe',
    name: 'Kapak Kayu & Batu',
    category: 'tool',
    description: 'Menebang pohon dan mengumpulkan batang kayu dengan cepat.',
    maxStack: 1,
    toolId: 'axe',
    durabilityMax: 120,
  },
  {
    id: 'tool_hoe',
    name: 'Cangkul Lahan',
    category: 'tool',
    description: 'Menggali dan mengolah tanah lapang menjadi petak bercocok tanam.',
    maxStack: 1,
    toolId: 'hoe',
    durabilityMax: 120,
  },
  {
    id: 'tool_hammer',
    name: 'Palu Tukang',
    category: 'tool',
    description: 'Menambang batu, bijih besi, dan merakit struktur bangunan rumah.',
    maxStack: 1,
    toolId: 'hammer',
    durabilityMax: 140,
  },
  {
    id: 'tool_sickle',
    name: 'Sabit Rumput',
    category: 'tool',
    description: 'Memanen rumput liar, serat tumbuhan, herbal, dan hasil kebun.',
    maxStack: 1,
    toolId: 'sickle',
    durabilityMax: 110,
  },
  {
    id: 'tool_spear',
    name: 'Tombak Penjelajah',
    category: 'tool',
    description: 'Alat pertahanan jarak sedang dan penjelajahan medan terjal.',
    maxStack: 1,
    toolId: 'spear',
    durabilityMax: 120,
  },
  {
    id: 'tool_water_flask',
    name: 'Kantung Air',
    category: 'tool',
    description: 'Menyimpan air bersih dari sungai atau danau untuk diminum & menyiram tanaman.',
    maxStack: 1,
    toolId: 'water_flask',
    durabilityMax: 5, // represents water charges 0..5
    restoreThirst: 36,
  },

  // --- Materials ---
  {
    id: 'mat_wood',
    name: 'Kayu Gelondong',
    category: 'material',
    description: 'Bahan utama bangunan, perabotan, dan peralatan dasar.',
    maxStack: 99,
  },
  {
    id: 'mat_stone',
    name: 'Batu Alam',
    category: 'material',
    description: 'Batu padat untuk pondasi, tungku, dan kepala perkakas.',
    maxStack: 99,
  },
  {
    id: 'mat_flint',
    name: 'Batu Api',
    category: 'material',
    description: 'Serpihan keras untuk membuat mata kapak, sabit, dan tungku.',
    maxStack: 99,
  },
  {
    id: 'mat_grass',
    name: 'Rumput Kering',
    category: 'material',
    description: 'Bisa dianyam menjadi serat tali atau dipakai sebagai pakan ternak.',
    maxStack: 99,
  },
  {
    id: 'mat_leaves',
    name: 'Dedaunan',
    category: 'material',
    description: 'Daun segar untuk kompos, obat herbal, dan penyaringan atap.',
    maxStack: 99,
  },
  {
    id: 'mat_fiber',
    name: 'Serat Tanaman',
    category: 'material',
    description: 'Pengikat kuat untuk pakaian, cangkul, dan sambungan kayu.',
    maxStack: 99,
  },
  {
    id: 'mat_iron_ore',
    name: 'Bijih Besi',
    category: 'material',
    description: 'Mineral pegunungan untuk memperkuat bangunan dan lampu.',
    maxStack: 99,
  },
  {
    id: 'mat_wool',
    name: 'Wol Halus',
    category: 'material',
    description: 'Diperoleh dari domba dengan tenang untuk kasur dan pakaian hangat.',
    maxStack: 99,
  },
  {
    id: 'mat_plank',
    name: 'Papan Kayu',
    category: 'material',
    description: 'Kayu olahan rapi untuk lantai, dinding, dan perabot interior.',
    maxStack: 99,
  },

  // --- Seeds ---
  {
    id: 'seed_wheat',
    name: 'Benih Gandum',
    category: 'seed',
    description: 'Ditanam di tanah cangkul untuk menghasilkan gandum.',
    maxStack: 50,
    cropId: 'wheat',
  },
  {
    id: 'seed_berry',
    name: 'Bibit Beri Liar',
    category: 'seed',
    description: 'Ditanam di tanah cangkul untuk memanen buah beri segar.',
    maxStack: 50,
    cropId: 'berry',
  },

  // --- Consumables & Produce ---
  {
    id: 'food_berry',
    name: 'Buah Beri Liar',
    category: 'consumable',
    description: 'Buah segar yang mengurangi rasa lapar dan sedikit dahaga.',
    maxStack: 40,
    restoreHp: 6,
    restoreHunger: 16,
    restoreThirst: 8,
  },
  {
    id: 'food_apple',
    name: 'Apel Hutan',
    category: 'consumable',
    description: 'Jatuh dari pohon rimbun. Segar, renyah, dan mengenyangkan.',
    maxStack: 30,
    restoreHp: 10,
    restoreHunger: 22,
    restoreThirst: 12,
  },
  {
    id: 'food_wheat',
    name: 'Gandum Panen',
    category: 'consumable',
    description: 'Hasil panen kebun. Dapat diolah menjadi roti atau pakan ternak.',
    maxStack: 60,
    restoreHunger: 8,
  },
  {
    id: 'food_milk',
    name: 'Susu Segar',
    category: 'consumable',
    description: 'Susu alami hasil memerah sapi atau kambing.',
    maxStack: 20,
    restoreHp: 12,
    restoreHunger: 14,
    restoreThirst: 28,
    restoreStamina: 20,
  },
  {
    id: 'food_egg',
    name: 'Telur Segar',
    category: 'consumable',
    description: 'Diambil dari ayam peternakan, kaya protein saat dimasak.',
    maxStack: 30,
    restoreHunger: 12,
  },
  {
    id: 'food_bread',
    name: 'Roti Panggang Hangat',
    category: 'consumable',
    description: 'Olahan gandum panggang tungku yang sangat mengenyangkan.',
    maxStack: 25,
    restoreHp: 18,
    restoreHunger: 42,
    restoreStamina: 25,
  },
  {
    id: 'food_omelet',
    name: 'Omelet Telur Susu',
    category: 'consumable',
    description: 'Hidangan hangat penuh energi untuk perjalanan jauh.',
    maxStack: 20,
    restoreHp: 28,
    restoreHunger: 54,
    restoreThirst: 10,
    restoreStamina: 40,
  },
  {
    id: 'food_herb_tea',
    name: 'Ramuan Herbal Hangat',
    category: 'consumable',
    description: 'Memulihkan luka ringan, dahaga, dan stamina.',
    maxStack: 20,
    restoreHp: 38,
    restoreThirst: 34,
    restoreStamina: 35,
  },
  {
    id: 'mat_herb',
    name: 'Daun Herbal',
    category: 'material',
    description: 'Tanaman obat hutan untuk meracik ramuan pemulihan.',
    maxStack: 40,
  },

  // --- Clothing / Outfits ---
  {
    id: 'outfit_casual',
    name: 'Kaos Sederhana (Tanpa Jaket)',
    category: 'clothing',
    description: 'Pakaian santai ringan tanpa jaket luar, nyaman untuk bertani dan membangun.',
    maxStack: 1,
    outfitId: 'casual',
  },
  {
    id: 'outfit_traveler',
    name: 'Jaket Penjelajah Lapangan',
    category: 'clothing',
    description: 'Mantel penjelajah praktis dengan saku peralatan.',
    maxStack: 1,
    outfitId: 'traveler',
  },
  {
    id: 'outfit_linen',
    name: 'Kemeja Linen Alam',
    category: 'clothing',
    description: 'Kemeja tenun serat tanaman yang sejuk di siang hari.',
    maxStack: 1,
    outfitId: 'linen',
  },
  {
    id: 'outfit_leather',
    name: 'Rompi Wol Hangat',
    category: 'clothing',
    description: 'Rompi berlapis wol domba yang nyaman di malam hari dan pegunungan.',
    maxStack: 1,
    outfitId: 'leather_vest',
  },
];

export const ITEMS_BY_ID: Record<string, SurvivalItemDef> = Object.fromEntries(
  SURVIVAL_ITEMS.map((item) => [item.id, item])
);

export function getItemDef(itemId: string): SurvivalItemDef | undefined {
  return ITEMS_BY_ID[itemId];
}

export function countItemInSlots(slots: InventorySlot[], itemId: string): number {
  let total = 0;
  for (const s of slots) {
    if (s.itemId === itemId) total += s.quantity;
  }
  return total;
}

export function addItemToSlots(
  slots: InventorySlot[],
  maxSlots: number,
  itemId: string,
  qty: number,
  durability?: number
): boolean {
  const def = ITEMS_BY_ID[itemId];
  if (!def || qty <= 0) return false;

  let remaining = qty;
  // Stack into existing matching slots
  if (def.maxStack > 1) {
    for (const slot of slots) {
      if (slot.itemId === itemId && slot.quantity < def.maxStack) {
        const take = Math.min(remaining, def.maxStack - slot.quantity);
        slot.quantity += take;
        remaining -= take;
        if (remaining <= 0) return true;
      }
    }
  }

  // Create new slots while capacity allows
  while (remaining > 0 && slots.length < maxSlots) {
    const take = Math.min(remaining, def.maxStack);
    slots.push({
      itemId,
      quantity: take,
      durability: durability ?? def.durabilityMax,
    });
    remaining -= take;
  }

  return remaining < qty;
}

export function removeItemFromSlots(
  slots: InventorySlot[],
  itemId: string,
  qty: number
): boolean {
  if (countItemInSlots(slots, itemId) < qty) return false;
  let remaining = qty;
  for (let i = slots.length - 1; i >= 0 && remaining > 0; i--) {
    if (slots[i].itemId !== itemId) continue;
    if (slots[i].quantity <= remaining) {
      remaining -= slots[i].quantity;
      slots.splice(i, 1);
    } else {
      slots[i].quantity -= remaining;
      remaining = 0;
    }
  }
  return remaining === 0;
}

export function getToolLabel(tool: ToolId): string {
  switch (tool) {
    case 'none':
      return 'Tangan Kosong';
    case 'axe':
      return 'Kapak';
    case 'hoe':
      return 'Cangkul';
    case 'hammer':
      return 'Palu';
    case 'sickle':
      return 'Sabit';
    case 'spear':
      return 'Tombak';
    case 'water_flask':
      return 'Kantung Air';
  }
}

export function getOutfitLabel(outfit: OutfitId): string {
  switch (outfit) {
    case 'casual':
      return 'Kaos Sederhana';
    case 'traveler':
      return 'Jaket Penjelajah';
    case 'linen':
      return 'Kemeja Linen';
    case 'leather_vest':
      return 'Rompi Wol Hangat';
  }
}

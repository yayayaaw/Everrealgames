import { countItemInSlots } from './items';
import { CraftingRecipe, InventorySlot } from './types';

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // Materials
  {
    id: 'craft_fiber',
    resultItemId: 'mat_fiber',
    resultQty: 2,
    category: 'material',
    station: 'hand',
    ingredients: [{ itemId: 'mat_grass', quantity: 2 }],
    craftTimeSec: 0.6,
  },
  {
    id: 'craft_plank',
    resultItemId: 'mat_plank',
    resultQty: 4,
    category: 'material',
    station: 'hand',
    ingredients: [{ itemId: 'mat_wood', quantity: 2 }],
    craftTimeSec: 0.7,
  },
  // Tools
  {
    id: 'craft_axe',
    resultItemId: 'tool_axe',
    resultQty: 1,
    category: 'tool',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_wood', quantity: 2 },
      { itemId: 'mat_stone', quantity: 2 },
      { itemId: 'mat_fiber', quantity: 2 },
    ],
    craftTimeSec: 1.0,
  },
  {
    id: 'craft_hoe',
    resultItemId: 'tool_hoe',
    resultQty: 1,
    category: 'tool',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_wood', quantity: 2 },
      { itemId: 'mat_flint', quantity: 1 },
      { itemId: 'mat_fiber', quantity: 2 },
    ],
    craftTimeSec: 1.0,
  },
  {
    id: 'craft_hammer',
    resultItemId: 'tool_hammer',
    resultQty: 1,
    category: 'tool',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_wood', quantity: 2 },
      { itemId: 'mat_stone', quantity: 3 },
      { itemId: 'mat_fiber', quantity: 2 },
    ],
    craftTimeSec: 1.0,
  },
  {
    id: 'craft_sickle',
    resultItemId: 'tool_sickle',
    resultQty: 1,
    category: 'tool',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_wood', quantity: 1 },
      { itemId: 'mat_flint', quantity: 2 },
      { itemId: 'mat_fiber', quantity: 1 },
    ],
    craftTimeSec: 0.9,
  },
  {
    id: 'craft_spear',
    resultItemId: 'tool_spear',
    resultQty: 1,
    category: 'tool',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_wood', quantity: 3 },
      { itemId: 'mat_flint', quantity: 2 },
      { itemId: 'mat_fiber', quantity: 2 },
    ],
    craftTimeSec: 1.1,
  },
  {
    id: 'craft_water_flask',
    resultItemId: 'tool_water_flask',
    resultQty: 1,
    category: 'tool',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_fiber', quantity: 4 },
      { itemId: 'mat_leaves', quantity: 3 },
    ],
    craftTimeSec: 0.9,
  },
  // Clothing
  {
    id: 'craft_linen_outfit',
    resultItemId: 'outfit_linen',
    resultQty: 1,
    category: 'clothing',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_fiber', quantity: 6 },
      { itemId: 'mat_leaves', quantity: 2 },
    ],
    craftTimeSec: 1.2,
  },
  {
    id: 'craft_leather_vest',
    resultItemId: 'outfit_leather',
    resultQty: 1,
    category: 'clothing',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_wool', quantity: 4 },
      { itemId: 'mat_fiber', quantity: 4 },
    ],
    craftTimeSec: 1.3,
  },
  // Consumables / Cooking
  {
    id: 'craft_herb_tea',
    resultItemId: 'food_herb_tea',
    resultQty: 1,
    category: 'consumable',
    station: 'hand',
    ingredients: [
      { itemId: 'mat_herb', quantity: 2 },
      { itemId: 'mat_leaves', quantity: 2 },
    ],
    craftTimeSec: 0.9,
  },
  {
    id: 'cook_bread',
    resultItemId: 'food_bread',
    resultQty: 2,
    category: 'consumable',
    station: 'campfire',
    ingredients: [{ itemId: 'food_wheat', quantity: 3 }],
    craftTimeSec: 1.2,
  },
  {
    id: 'cook_omelet',
    resultItemId: 'food_omelet',
    resultQty: 1,
    category: 'consumable',
    station: 'campfire',
    ingredients: [
      { itemId: 'food_egg', quantity: 2 },
      { itemId: 'food_milk', quantity: 1 },
    ],
    craftTimeSec: 1.3,
  },
];

export function canCraftRecipe(slots: InventorySlot[], recipe: CraftingRecipe): boolean {
  return recipe.ingredients.every((ing) => countItemInSlots(slots, ing.itemId) >= ing.quantity);
}

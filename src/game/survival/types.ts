export type SurvivalBiomeId =
  | 'homestead'
  | 'meadow'
  | 'forest'
  | 'riverbank'
  | 'lake'
  | 'pasture'
  | 'mountain';

export type OutfitId = 'casual' | 'traveler' | 'linen' | 'leather_vest';

export type ToolId =
  | 'none'
  | 'axe'
  | 'hoe'
  | 'hammer'
  | 'sickle'
  | 'spear'
  | 'water_flask';

export type ItemCategory = 'tool' | 'material' | 'consumable' | 'seed' | 'clothing';

export interface SurvivalItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  maxStack: number;
  toolId?: ToolId;
  outfitId?: OutfitId;
  cropId?: CropType;
  restoreHp?: number;
  restoreHunger?: number;
  restoreThirst?: number;
  restoreStamina?: number;
  durabilityMax?: number;
}

export interface InventorySlot {
  itemId: string;
  quantity: number;
  durability?: number;
}

export interface CraftingIngredient {
  itemId: string;
  quantity: number;
}

export interface CraftingRecipe {
  id: string;
  resultItemId: string;
  resultQty: number;
  category: 'tool' | 'material' | 'consumable' | 'clothing';
  station: 'hand' | 'campfire';
  ingredients: CraftingIngredient[];
  craftTimeSec: number;
}

export type StructureKind =
  | 'foundation'
  | 'floor'
  | 'wall'
  | 'wall_window'
  | 'doorway'
  | 'roof'
  | 'stairs'
  | 'pillar'
  | 'bed'
  | 'table'
  | 'chair'
  | 'cabinet'
  | 'shelf'
  | 'lamp'
  | 'campfire'
  | 'decor';

export interface BuildingBlueprint {
  kind: StructureKind;
  name: string;
  category: 'structure' | 'furniture';
  description: string;
  sizeX: number; // meters
  sizeY: number; // meters
  sizeZ: number; // meters
  isSolid: boolean;
  isWalkableSurface?: boolean;
  cost: CraftingIngredient[];
}

export interface PlacedStructure {
  id: string;
  kind: StructureKind;
  x: number; // world meters
  y: number; // ground/floor elevation in meters
  z: number; // world meters
  rotationY: number; // radians (snapped 90 deg)
  hp: number;
  maxHp: number;
  doorOpen?: boolean;
  lampOn?: boolean;
  campfireLit?: boolean;
  storageSlots?: InventorySlot[];
}

export type ResourceNodeKind =
  | 'tree_oak'
  | 'tree_pine'
  | 'tree_birch'
  | 'rock_granite'
  | 'rock_flint'
  | 'ore_iron'
  | 'grass_tuft'
  | 'berry_bush'
  | 'herb_patch';

export type TreeStage = 'intact' | 'stump' | 'sapling';

export interface WorldResourceNode {
  id: string;
  kind: ResourceNodeKind;
  x: number; // world meters
  y: number; // ground height
  z: number; // world meters
  scale: number;
  rotationY: number;
  hp: number;
  maxHp: number;
  depleted: boolean;
  regrowTimer: number; // seconds remaining to next growth stage or respawn
  regrowDuration: number;
  treeStage?: TreeStage;
  shakeTimer: number;
}

export type CropType = 'wheat' | 'berry';

export interface TilledPlot {
  id: string;
  x: number; // world meters
  y: number;
  z: number;
  cropType: CropType | null;
  stage: 0 | 1 | 2 | 3; // 0 empty/seedling, 1 sprout, 2 growing, 3 mature
  watered: boolean;
  growthProgress: number; // 0..1 to next stage
}

export type AnimalSpecies = 'cow' | 'goat' | 'sheep' | 'chicken' | 'deer';

export type AnimalBehaviorState = 'walk' | 'graze' | 'rest' | 'react';

export interface AnimalEntity {
  id: string;
  species: AnimalSpecies;
  name: string;
  x: number; // world meters
  y: number;
  z: number;
  vx: number;
  vz: number;
  rotationY: number;
  state: AnimalBehaviorState;
  stateTimer: number;
  targetX: number;
  targetZ: number;
  produceTimer: number; // 0 = ready for milk/wool/egg
  fedTimer: number;
  walkPhase: number;
}

export interface MapMarker {
  id: string;
  label: string;
  x: number;
  z: number;
  kind: 'home' | 'pin' | 'water' | 'forest' | 'pasture' | 'mountain';
}

export type SurvivalActivity =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crouch'
  | 'crouch_walk'
  | 'jump'
  | 'chop'
  | 'dig'
  | 'gather'
  | 'craft'
  | 'bag'
  | 'eat'
  | 'drink'
  | 'build'
  | 'door'
  | 'sleep';

export interface SurvivalVitals {
  hp: number;
  maxHp: number;
  hunger: number; // 0..100
  thirst: number; // 0..100
  stamina: number; // 0..100
  maxStamina: number;
}

export type InteractionKind =
  | 'chop_tree'
  | 'mine_rock'
  | 'gather_plant'
  | 'drink_water'
  | 'fill_flask'
  | 'till_soil'
  | 'plant_seed'
  | 'water_crop'
  | 'harvest_crop'
  | 'milk_cow'
  | 'shear_sheep'
  | 'collect_egg'
  | 'feed_animal'
  | 'toggle_door'
  | 'sleep_bed'
  | 'sit_chair'
  | 'open_cabinet'
  | 'toggle_lamp'
  | 'use_campfire';

export interface SurvivalInteractionTarget {
  id: string;
  kind: InteractionKind;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  z: number;
  dist: number;
}

export interface GhostBuildState {
  active: boolean;
  kind: StructureKind;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  valid: boolean;
  reason?: string;
}

export interface SurvivalInputSignals {
  interactPressed: boolean;
  secondaryActionPressed: boolean;
  crouchToggled: boolean;
  sprintHeld: boolean;
}

export interface SurvivalToast {
  id: string;
  text: string;
  tone: 'neutral' | 'gain' | 'warn';
  ttl: number;
}

export interface SurvivalWorldState {
  version: number;
  seed: number;
  dayCount: number;
  worldTime: number; // 0..1 (0.25 = dawn, 0.5 = noon, 0.75 = sunset, 0.0/1.0 = midnight)
  vitals: SurvivalVitals;
  equippedTool: ToolId;
  equippedOutfit: OutfitId;
  selectedHotbarItemId: string | null;
  inventory: InventorySlot[];
  maxInventorySlots: number;
  nodes: WorldResourceNode[];
  plots: TilledPlot[];
  structures: PlacedStructure[];
  animals: AnimalEntity[];
  homePos: { x: number; z: number } | null;
  markers: MapMarker[];
  discoveredGrid: number[]; // 36x36 flat array of 0 | 1
  discoveredGridSize: number;
  isCrouching: boolean;
  activity: SurvivalActivity;
  activityTimer: number;
  nearestTarget: SurvivalInteractionTarget | null;
  ghostBuild: GhostBuildState;
  activeStationId: string | null; // cabinet or campfire currently opened
  activeStationKind: 'cabinet' | 'campfire' | null;
  sittingStructureId: string | null;
  toasts: SurvivalToast[];
  totalGathered: number;
  totalCrafted: number;
  totalBuilt: number;
  discoveredDistanceMeters: number;
}

import type { RegionId, RoleId } from "./types";

export const PARODY_NOTICE =
  "RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.";

export type RegionDefinition = {
  readonly id: RegionId;
  readonly name: string;
  readonly contractorModifier: number;
  readonly startingTrust: number;
};

export type RoleDefinition = {
  readonly id: RoleId;
  readonly name: string;
  readonly creditModifier: number;
};

export type ProjectDefinition = {
  readonly id: string;
  readonly regionId: RegionId;
  readonly name: string;
  readonly requiredRoleIds: readonly RoleId[];
};

export const REGIONS: readonly RegionDefinition[] = [
  { id: "west", name: "Lääs", contractorModifier: 1, startingTrust: 50 },
  { id: "north", name: "Põhi", contractorModifier: 0, startingTrust: 50 },
  { id: "south", name: "Lõuna", contractorModifier: -1, startingTrust: 50 },
  { id: "east", name: "Ida", contractorModifier: 0, startingTrust: 50 },
];

export const ROLES: readonly RoleDefinition[] = [
  { id: "ventilation", name: "Ventilatsioonitöövõtja", creditModifier: 10 },
  { id: "pipes", name: "Torutöövõtja", creditModifier: 5 },
  { id: "automation", name: "Automaatikatöövõtja", creditModifier: 0 },
  { id: "supplier", name: "Seadmetarnija", creditModifier: -5 },
];

export const PROJECTS: readonly ProjectDefinition[] = [
  {
    id: "glass-office",
    regionId: "west",
    name: "Klaasmaja",
    requiredRoleIds: ["ventilation"],
  },
  {
    id: "district-pump",
    regionId: "north",
    name: "Pumplasõlm",
    requiredRoleIds: ["pipes"],
  },
  {
    id: "signal-hub",
    regionId: "south",
    name: "Signaalikeskus",
    requiredRoleIds: ["automation"],
  },
  {
    id: "warehouse-supply",
    regionId: "east",
    name: "Laokeskus",
    requiredRoleIds: ["supplier"],
  },
];

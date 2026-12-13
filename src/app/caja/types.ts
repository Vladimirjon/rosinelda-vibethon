import type { ProductKind } from "../../server/catalog/meta";

export type PosCustomer = { id: number; name: string; points: number };
export type PosReward = { name: string; points: number };

export type PosProduct = {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  kind: ProductKind;
  priceCents: number;
  imageUrl: string;
};

export type PosSettings = {
  vatBps: number;
  maxFlavorScoops: number;
  maxToppings: number;
};

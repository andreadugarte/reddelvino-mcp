// Catalogue logic. Nothing here knows about MCP, so it can be tested on its own.
import { readFileSync } from "node:fs";

export const STYLES = ["red", "white", "rose", "sweet"] as const;
export type Style = (typeof STYLES)[number];

export interface Wine {
  slug: string;
  name: string;
  brand: string;
  grape: string;
  style: Style;
  vintage: number | null;
  price: number; // Chilean pesos (CLP)
  inStock: boolean;
}

export interface Catalog {
  source: string;
  snapshotDate: string;
  currency: string;
  wines: Wine[];
}

export interface SearchFilters {
  query?: string;
  grape?: string;
  brand?: string;
  maxPrice?: number;
  inStockOnly?: boolean;
}

export function loadCatalog(): Catalog {
  return JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8")) as Catalog;
}

// "Carménère" -> "carmenere", so customers can type without accents.
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export function searchWines(wines: Wine[], filters: SearchFilters): Wine[] {
  const words = normalize(filters.query ?? "").split(/\s+/).filter(Boolean);
  return wines.filter((wine) => {
    const text = normalize(`${wine.name} ${wine.brand} ${wine.grape} ${wine.style}`);
    if (!words.every((word) => text.includes(word))) return false;
    if (filters.grape && !normalize(wine.grape).includes(normalize(filters.grape))) return false;
    if (filters.brand && !normalize(wine.brand).includes(normalize(filters.brand))) return false;
    if (filters.maxPrice !== undefined && wine.price > filters.maxPrice) return false;
    if (filters.inStockOnly && !wine.inStock) return false;
    return true;
  });
}

export function getWine(wines: Wine[], slug: string): Wine | undefined {
  return wines.find((wine) => wine.slug === slug);
}

export function listBrands(wines: Wine[]) {
  const brands = new Map<string, { brand: string; total: number; inStock: number }>();
  for (const wine of wines) {
    const entry = brands.get(wine.brand) ?? { brand: wine.brand, total: 0, inStock: 0 };
    entry.total += 1;
    if (wine.inStock) entry.inStock += 1;
    brands.set(wine.brand, entry);
  }
  return [...brands.values()].sort((a, b) => a.brand.localeCompare(b.brand));
}

// Up to three in-stock wines within budget, closest to the budget first.
export function recommendWines(wines: Wine[], budget: number, style: Style): Wine[] {
  return wines
    .filter((wine) => wine.inStock && wine.style === style && wine.price <= budget)
    .sort((a, b) => b.price - a.price || a.name.localeCompare(b.name))
    .slice(0, 3);
}

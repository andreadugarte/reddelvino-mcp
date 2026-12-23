import assert from "node:assert/strict";
import { test } from "node:test";
import { getWine, listBrands, loadCatalog, recommendWines, searchWines } from "../dist/catalog.js";

const { wines } = loadCatalog();

test("catalogue has 24 wines, 17 in stock, with unique slugs", () => {
  assert.equal(wines.length, 24);
  assert.equal(wines.filter((w) => w.inStock).length, 17);
  assert.equal(new Set(wines.map((w) => w.slug)).size, 24);
});

test("search ignores accents and capitals", () => {
  const plain = searchWines(wines, { query: "CARMENERE" });
  assert.equal(plain.length, 4);
  assert.deepEqual(plain, searchWines(wines, { query: "carménère" }));
});

test("search combines filters", () => {
  const found = searchWines(wines, { grape: "cabernet", maxPrice: 10000, inStockOnly: true });
  assert.deepEqual(found.map((w) => w.slug).sort(), [
    "cea-relato-cabernet-sauvignon",
    "un-buen-caballero-cabernet-sauvignon",
  ]);
});

test("get_wine finds a slug or returns undefined", () => {
  assert.equal(getWine(wines, "don-dago-merlot")?.price, 10000);
  assert.equal(getWine(wines, "nope"), undefined);
});

test("brands count total and in-stock wines", () => {
  const brands = listBrands(wines);
  assert.equal(brands.length, 9);
  assert.deepEqual(brands.find((b) => b.brand === "Guairabo"), { brand: "Guairabo", total: 5, inStock: 0 });
});

test("recommendations respect stock, budget, style and the limit of three", () => {
  const picks = recommendWines(wines, 14000, "red");
  assert.equal(picks.length, 3);
  assert.ok(picks.every((w) => w.inStock && w.style === "red" && w.price <= 14000));
  assert.equal(picks[0].price, 13750);
  assert.deepEqual(recommendWines(wines, 1000, "red"), []);
});

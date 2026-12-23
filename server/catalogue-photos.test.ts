import { describe, expect, it } from "vitest";
import { displayPhoto, detailPhotos, matchingPhotos } from "./catalogue-photos";

const nsn = "1005-00-399-6803";
const base = "/images/products/kkairis-nsn-" + nsn;
const product = { nsn, imageKey:null };
const files = new Set(["kkairis-nsn-" + nsn + ".jpg", "kkairis-nsn-" + nsn + "-3.jpg"]);

describe("photos publiées dans le catalogue", () => {
  it.each([
    "2520-00-655-9331", "2520-12-181-9076", "2920-01-415-9497",
    "3020-01-022-8276", "4330-01-326-8037", "5995-00-840-0793", "6680-00-730-0561",
  ])("ne déduit pas de photo du fichier mal identifié %s", (nsn) => {
    const row = { nsn, imageKey: null };
    const candidate = "kkairis-nsn-" + nsn + ".jpg";
    expect(matchingPhotos(row, new Set([candidate]))).toEqual([]);
    expect(displayPhoto(row).imageKey).toBeNull();
    expect(detailPhotos(row)).toEqual({ ...row, otherPhotos: [] });
    const custom = { nsn, imageKey: "/media/operator.jpg" };
    expect(detailPhotos(custom)).toEqual({ ...custom, otherPhotos: [] });
  });
  it("relie une photo réellement présente au NSN sans modifier la ligne", () => {
    expect(displayPhoto(product).imageKey).toBe(base + ".jpg");
    expect(detailPhotos(product).imageKey).toBe(base + ".jpg");
    expect(product.imageKey).toBeNull();
  });
  it("conserve la priorité de la photo de l'opérateur et de sa galerie", () => {
    const custom = { nsn, imageKey:"/media/operator.jpg" };
    expect(displayPhoto(custom)).toBe(custom);
    expect(detailPhotos(custom)).toEqual({...custom, otherPhotos:[]});
  });
  it("ignore les numéros inconnus, les codes ambigus et les fichiers absents", () => {
    for (const key of [null, "", nsn + "0", nsn.replaceAll("-", ""), "../" + nsn]) {
      expect(matchingPhotos({...product,nsn:key},files)).toEqual([]);
    }
    expect(matchingPhotos(product, new Set(["kkairis-nsn-" + nsn + "-2.jpg"]))).toEqual([]);
  });
  it("affiche uniquement les vues existantes, dans l'ordre", () => {
    expect(matchingPhotos(product,files)).toEqual([base + ".jpg", base + "-3.jpg"]);
    expect(matchingPhotos({nsn,imageKey:base + ".jpg"},files)).toEqual([base + ".jpg",base + "-3.jpg"]);
  });
});

it("hides unverified search hits without touching the reference or operator uploads", () => {
  const key = "/images/products/web-nsn-2920-01-415-9497.jpg";
  const row = {nsn:"2920-01-415-9497", imageKey:key};
  expect(displayPhoto(row).imageKey).toBeNull();
  expect(detailPhotos(row)).toEqual({...row,imageKey:null,otherPhotos:[]});
  expect(row.imageKey).toBe(key);
  const upload = {...row,imageKey:"/media/web-nsn-reviewed.jpg"};
  expect(detailPhotos(upload).imageKey).toBe(upload.imageKey);
});

it("does not zoom or store category graphics as product photos", () => {
  const visual = {nsn:null,imageKey:"/images/products/categorie-mecanique.jpg"};
  expect(displayPhoto(visual).imageKey).toBeNull();
  expect(detailPhotos(visual).imageKey).toBeNull();
  expect(detailPhotos({...visual,nsn}).imageKey).toBe(base + ".jpg");
  const upload = {...visual,imageKey:"/images/products/categorie-custom.jpg"};
  expect(displayPhoto(upload)).toBe(upload);
});

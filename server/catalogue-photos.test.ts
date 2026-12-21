import { describe, expect, it } from "vitest";
import { displayPhoto, detailPhotos, matchingPhotos } from "./catalogue-photos";

const nsn = "1005-00-399-6803";
const base = "/images/products/kkairis-nsn-" + nsn;
const product = { nsn, imageKey:null };
const files = new Set(["kkairis-nsn-" + nsn + ".jpg", "kkairis-nsn-" + nsn + "-3.jpg"]);

describe("photos publiées dans le catalogue", () => {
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

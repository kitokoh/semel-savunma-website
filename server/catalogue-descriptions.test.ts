import {expect,it} from "vitest";
import {describeProduct} from "./catalogue-descriptions";
it("fills six descriptions at display time without changing editorial data",()=>{
 const row={code:"ABC",nsn:null,category:"transmission",platform:"Diğer Ürünler",partNumber:"A-1",specFr:"Texte saisi"};
 const d=describeProduct({...row,specEn:null,specTr:null,specAr:null,specRu:null,specUk:null});
 expect(d.specFr).toBe(row.specFr);
 for(const value of [d.specTr,d.specEn,d.specAr,d.specRu,d.specUk]){
   expect(value).toContain("P/N A-1");
   expect(value).not.toContain("NSN");
 }
 expect(d.specEn).toContain("Other Products");
 expect(d.specUk).toContain("Трансмісія");
 expect(row).not.toHaveProperty("specUk");
});

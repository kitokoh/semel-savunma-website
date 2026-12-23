import {expect,it} from "vitest";
import {canApply,propose,reviewKey} from "./catalogue-review";
import {normalizeTerm,type TermEntry} from "./catalogue-terminologie";

const source = "PARÇA KITI";
const terms = new Map<string,TermEntry>([[normalizeTerm(source),{
  source,sourceLang:"tr",nameFr:"Kit de pièces",nameUk:"Набір деталей"
}]]);
it("only suggests exact labels and supports Ukrainian",()=>{
  expect(propose("a","fr",source+" ABC",null,terms)).toBeNull();
  expect(propose("a","ru",source,null,terms)).toBeNull();
  expect(propose("a","fr",source,"Kit de pièces",terms)).toBeNull();
  const p=propose("a","uk",source,null,terms)!;
  expect(p.proposed).toBe("Набір деталей");
  expect(canApply(p,new Set())).toBe(true);
});
it.each([source,"Pièce Kit","Nom personnalisé"])("preserves %s unless the exact change was approved",current=>{
  const p=propose("a","fr",source,current,terms)!;
  expect(canApply(p,new Set())).toBe(false);
  const approvals=new Set([reviewKey(p)]);
  expect(canApply(p,approvals)).toBe(true);
  for(const key of ["code","current","locale","source","proposed"]){
    expect(canApply({...p,[key]:"changed"},approvals)).toBe(false);
  }
});

it("excludes Russian copies and mixed terms in legacy Ukrainian data",()=>{
  const bad = new Map<string,TermEntry>(["UNKNOWN","HOSE ASSY"].map(source=>[
    normalizeTerm(source),{source,sourceLang:"en",nameUk:"Шланг в сборе"}
  ]));
  expect(propose("a","uk","UNKNOWN",null,bad)).toBeNull();
  expect(propose("a","uk","HOSE ASSY",null,bad)?.proposed).toBe("Шланг у зборі");
});

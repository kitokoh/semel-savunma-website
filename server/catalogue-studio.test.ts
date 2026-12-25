import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decodePhoto, editInstructions, prepareCataloguePhoto, references } from "./services/catalogue-photo";
import { labelSvg, layouts } from "../client/src/lib/catalogue-labels";

const codes = ["2520-01-061-5766", "2520-01-067-8933"];
const b64 = readFileSync("catalogue/2520-01-067-8933/semel-2520-01-067-8933.webp").toString("base64");
const image = "data:image/webp;base64," + b64;

describe("catalogue studio", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("canonicalizes references, retaining order and rejecting duplicates", () => {
    expect(references.parse(["2520010615766",codes[1]])).toEqual(codes);
    for (const bad of [[], ["2520-01-067-9-89-33"], [codes[0],"2520010615766"], [...codes,codes[1]]]) {
      expect(references.safeParse(bad).success).toBe(false);
    }
    expect(editInstructions(codes,true)).toContain("TOP unit only: NSN "+codes[0]+". BOTTOM unit only: NSN "+codes[1]);
    expect(editInstructions(codes,false)).not.toContain(codes[0]);
  });
  it("rejects disguised uploads, truncated WEBP and alien content", () => {
    expect(decodePhoto(image).ext).toEqual("webp");
    for(const invalid of [image.replace("webp","png"),image.slice(0,-16),image+"!", "data:image/svg+xml;base64,"+b64]){
      expect(()=>decodePhoto(invalid)).toThrow("INVALID_IMAGE");
    }
  });
  it("keeps fixed dimensions, logo, NCAGE and escaped text in every label", () => {
    for(const template of Object.keys(layouts) as (keyof typeof layouts)[]) {
      const svg = labelSvg({nsn:codes[0],template,code:'</text>',title:'<script> & "x"'},"/logo.png");
      expect(svg).toContain('width="'+layouts[template].width+'mm"');
      expect(svg).toContain('height="'+layouts[template].height+'mm"');
      expect(svg).toContain('NCAGE TN127');
      expect(svg).toContain(codes[0]);
      expect(svg).not.toContain("<script>");
      if(template==="technical")expect(svg).toContain("&lt;script&gt;");
    }
  });
  it("prints the catalogue code when a product has no NATO number", () => {
    const svg=labelSvg({nsn:"",code:"SEM-123",title:"Test",template:"semel"},"/logo.png");
    expect(svg).toContain("SEM-123");
    expect(svg).not.toContain("NSN ");
  });
  it("limits suggestions to requested products and sends the logo only in branded mode",async()=>{
    const mock=vi.fn(async (url:string,_init:RequestInit)=>{
      if(url.endsWith("/images/edits"))return Response.json({data:[{b64_json:b64}]});
      const item={category:"mecanique",nameTr:"A",nameEn:"A",nameAr:"A",nameFr:"A",nameUk:"A",nameRu:"A"};
      const content=JSON.stringify({items:[{...item,nsn:codes[0]},{...item,nsn:"9999012345678"}]});
      return Response.json({choices:[{message:{content}}]});
    });
    vi.stubGlobal("fetch",mock);
    for(const labels of [true,false]){
      const result=await prepareCataloguePhoto({image,codes,labels},"fake-test","gpt-image-2");
      expect(result.items.map(i=>i.nsn)).toEqual([codes[0]]);
      expect(result.image).toEqual(image);
      const [url,init]=mock.mock.calls.at(-2)!;
      expect(url).toEqual("https://api.openai.com/v1/images/edits");
      expect((init.body as FormData).getAll("image[]")).toHaveLength(labels?2:1);
    }
  });
  it("does not expose provider errors",async()=>{
    vi.stubGlobal("fetch",async()=>{throw new Error("private details")});
    await expect(prepareCataloguePhoto({image,codes,labels:false},"fake","gpt-image-2")).rejects.toThrow("CATALOGUE_PREVIEW_UNAVAILABLE");
  });
});

describe("atelier photo — validation humaine (#148)", () => {
  it("interrompt une recherche ambiguë pour choix explicite", async () => {
    const { classifyLookup } = await import("./services/catalogue-photo");
    const one = classifyLookup("2520-01-061-5766", [{ id: "a", code: "A", nameTr: "A", available: true }]);
    expect(one.ambiguous).toBe(false);
    expect(one.needsChoice).toBe(false);
    const two = classifyLookup("2520-01-061-5766", [
      { id: "a", code: "A", nameTr: "A", available: true },
      { id: "b", code: "B", nameTr: "B", available: true },
    ]);
    expect(two.ambiguous).toBe(true);
    expect(two.needsChoice).toBe(true);
    const none = classifyLookup("2520-01-061-5766", []);
    expect(none.needsChoice).toBe(true);
  });

  it("trace l'approbation humaine et conserve l'original", async () => {
    const { approvalTrace } = await import("./services/catalogue-photo");
    const trace = approvalTrace({ actorId: "u1", actorEmail: "admin@example.com",
      codes: ["2520-01-061-5766"], digest: "a".repeat(32), approvedAt: new Date("2026-12-25T10:00:00Z") });
    expect(trace.originalKept).toBe(true);
    expect(trace.approvedAt).toBe("2026-12-25T10:00:00.000Z");
    expect(() => approvalTrace({ actorId: "u1", actorEmail: "a@b.c", codes: [], digest: "a".repeat(32) })).toThrow();
    expect(() => approvalTrace({ actorId: "u1", actorEmail: "a@b.c", codes: ["X"], digest: "bad" })).toThrow();
  });
});

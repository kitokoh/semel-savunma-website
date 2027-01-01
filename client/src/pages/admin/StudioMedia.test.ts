import { describe, expect, it } from "vitest";
import { frameArea } from "./StudioMedia";

describe("catalogue studio frame selection", () => {
  it("keeps the original aspect ratio on a central crop and never enlarges a small image", () => {
    expect(frameArea(320,180,10)).toEqual({x:32,y:18,w:256,h:144,outW:256,outH:144});
    expect(frameArea(3000,4000,0)).toMatchObject({outW:1800,outH:2400});
    expect(frameArea(1920,1080,0)).toMatchObject({outW:1920,outH:1080});
  });
  it.each([[0,20,0],[20,0,0],[20,20,-1],[20,20,36],[20,NaN,0]])(
    "refuses undecoded frames and invalid crops", (w,h,crop)=>expect(()=>frameArea(w,h,crop)).toThrow(),
  );
});

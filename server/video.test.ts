import {it,expect} from "vitest";
import {byteRange,validMp4} from "./video";
import {DICTIONARIES} from "../client/src/i18n/dictionary";
it("covers all Ukrainian dictionary keys without blank entries",()=>{
 expect(Object.keys(DICTIONARIES.uk).sort()).toEqual(Object.keys(DICTIONARIES.tr).sort());
 expect(Object.values(DICTIONARIES.uk).every(s=>s.trim())).toBe(true);
});
it("supports suffix and open ranges and rejects invalid requests",()=>{
 expect(byteRange("bytes=-4",10)).toEqual({start:6,end:9});
 expect(byteRange("bytes=5-",10)).toEqual({start:5,end:9});
 expect(byteRange("bytes=0-18",10)).toEqual({start:0,end:9});
 for(const h of ["bytes=-0","bytes=10-","bytes=8-4","bytes=0-1,3-4","bytes=-"])expect(byteRange(h,10)).toBeNull();
});
it("rejects truncated or non-video MP4 containers",()=>{
 const box=(s:string)=>{const b=Buffer.alloc(4);b.writeUInt32BE(s.length+4);return Buffer.concat([b,Buffer.from(s)])};
 const data=Buffer.concat([box("ftypisom0000"),box("moovvide"),box("mdatcontent")]);
 expect(validMp4(data)).toBe(true);
 expect(validMp4(data.subarray(0,-1))).toBe(false);
 expect(validMp4(Buffer.from("<html>"))).toBe(false);
 expect(validMp4(Buffer.concat([box("ftypisom0000"),box("moovsoun"),box("mdatcontent")]))).toBe(false);
});

import test from "node:test";
import assert from "node:assert/strict";
import { audit, encodeCsv, filePresent, query } from "./audit-catalogue-local";

const row = {
  code: "X", nsn: "9999-00-111-2222", part_number: null, image_key: "/images/products/wbparts-demo.jpg",
  names: Array(6).fill("Sample"), descriptions: Array(6).fill("Example"), media_present: false,
};

test("the query is read-only and does not retrieve image data", () => {
  assert.match(query, /BEGIN TRANSACTION READ ONLY/);
  assert.match(query, /WHERE p.active/);
  assert.doesNotMatch(query, /\b(insert|update|delete|alter|drop)\b/i);
  assert.equal(query.match(/data_base64/g)?.length, 1);
  assert.match(query, /length\(m.data_base64\)/);
});
test("distinguishes shared, generic, missing, unavailable and external assets", () => {
  const {summary, details} = audit([
    row, {...row,code:"B",nsn:"9999001112222"}, {...row,code:"C",nsn:null,image_key:""},
    {...row,code:"D",nsn:null,image_key:"/images/components.jpg",descriptions:["fr","en","tr","ar","ru"," "]},
    {...row,code:"E",nsn:null,image_key:"/media/missing"},
    {...row,code:"F",nsn:null,image_key:"https://example.invalid/demo.jpg"},
    {...row,code:"G",nsn:null,image_key:"/media/g",media_present:true},
  ], () => true);
  assert.equal(summary.flags.shared_nsn, 2);
  assert.equal(summary.flags.shared_image, 2);
  assert.equal(summary.flags.brand_to_review, 2);
  assert.equal(summary.flags.generic_or_hidden, 1);
  assert.equal(summary.missingByLanguage.uk.descriptions, 1);
  assert.equal(summary.storage.broken, 1);
  assert.equal(summary.storage.missing, 1);
  assert.equal(summary.storage.unverified_path, 1);
  assert.equal(summary.storage.media, 1);
  assert.equal(details.length, 7);
});
test("rejects out-of-scope paths and neutralizes spreadsheet formulas", () => {
  for (const key of ["/images/../package.json", "/images/C:/windows/test", "/images/..\\package.json", "/other"]) {
    assert.equal(filePresent(import.meta.dirname, key), false);
  }
  assert.equal(encodeCsv([['=1+1','a"b','+X']]), '\uFEFF"\'=1+1";"a""b";"\'+X"\r\n');
});

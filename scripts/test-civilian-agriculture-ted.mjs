import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCivilianAgricultureTedRequest as build,
  reduceCivilianAgricultureTedResponse as reduce,
} from "../server/services/civilian-agriculture-ted.ts";

const buyers = [{ registryId: "000123456", country: "FRA" }];
const today = "2026-12-07";
const sample = (extra = {}) => ({
  "publication-number": "00123-2026",
  "buyer-identifier": ["000123456"],
  "buyer-country": "FRA",
  "classification-cpv": ["16810000"],
  "notice-type": "cn-standard",
  "deadline-receipt-tender-date-lot": ["2026-12-12"],
  "notice-title": { fra: ["Pièces détachées pour machines agricoles"] },
  ...extra,
});
const project = (...notices) => reduce({ notices }, today, buyers);

test("no approved, valid registry allowlist means no request and no result", () => {
  assert.equal(build(), null);
  assert.deepEqual(reduce({ notices: [sample()] }, today), []);
  assert.equal(build([{ registryId: "12345678) OR x", country: "FRA" }]), null);
  assert.equal(build([{ registryId: "12345678", country: "FRA) OR x" }]), null);
  assert.equal(build([...buyers, { registryId: "000123456", country: "DEU" }]), null);
});

test("request is fixed to first-party TED, two CPVs, civil language and exact approved pairs", () => {
  const r = build([...buyers, { registryId: "000123457", country: "DEU" }]);
  assert.equal(r.url, "https://api.ted.europa.eu/v3/notices/search");
  assert.equal(r.method, "POST");
  assert.equal(r.body.scope, "ACTIVE");
  assert.equal(r.body.limit, 20);
  assert.match(r.body.query, /classification-cpv IN \(16810000 16000000\)/);
  assert.match(r.body.query, /\(buyer-identifier = 000123456 AND buyer-country = FRA\) OR \(buyer-identifier = 000123457 AND buyer-country = DEU\)/);
  assert.match(r.body.query, /notice-title ~ "machines agricoles"/);
  assert.deepEqual(r.body.fields, ["publication-number", "buyer-identifier", "buyer-country", "classification-cpv", "notice-type", "deadline-receipt-tender-date-lot", "notice-title"]);
});

test("reducer emits only a rebuilt TED link, typed metadata and review status", () => {
  const input = sample({
    "buyer-email": "private@example.test",
    "buyer-tel": "+12025550110",
    "buyer-name": "Fictional Person",
    "links": { fr: "https://invalid.example/foreign" },
    "consent": true,
  });
  assert.deepEqual(project(input), [{
    source: "TED",
    publicationNumber: "00123-2026",
    officialNoticeUrl: "https://ted.europa.eu/fr/notice/00123-2026/html",
    buyerRegistryId: "000123456",
    buyerCountry: "FRA",
    cpv: ["16810000"],
    deadline: "2026-12-12",
    state: "requires-civilian-review",
  }]);
});

test("unknown identifiers/country, ambiguous scope, unsupported formats and expired notices are rejected", () => {
  for (const extra of [
    { "buyer-country": "DEU" },
    { "buyer-identifier": ["000123456", "000987654"] },
    { "buyer-identifier": undefined },
    { "publication-number": "123-2026/../x" },
    { "publication-number": "0000-2026" },
    { "classification-cpv": ["16810000", "99999999"] },
    { "classification-cpv": undefined },
    { "notice-type": "pin-only" },
    { "notice-title": "Spare parts for mixed vehicle fleets" },
    { "notice-title": { fra: ["Pièces détachées pour machines agricoles", "another line"] } },
    { "notice-title": { fra: ["Pièces détachées pour machines agricoles"], eng: ["Name, email and extra context"] } },
    { "notice-title": "Pièces détachées pour machines agricoles / autre besoin" },
    { "deadline-receipt-tender-date-lot": "2026-12-06" },
    { "deadline-receipt-tender-date-lot": "2026-12-07" },
    { "deadline-receipt-tender-date-lot": ["2026-12-09", "2026-12-15"] },
    { "deadline-receipt-tender-date-lot": "2026-12-32" },
  ]) assert.deepEqual(project(sample(extra)), []);
  assert.deepEqual(reduce({ notices: [sample()] }, "2026-02-30", buyers), []);
  assert.deepEqual(reduce({ notices: Array.from({ length: 21 }, () => sample()) }, today, buyers), []);
});

test("a duplicate publication number cannot override a previously accepted candidate", () => {
  assert.deepEqual(project(sample(), sample({ "buyer-country": "DEU" })), []);
});

test("the general agriculture CPV still needs exact agricultural notice purpose", () => {
  assert.equal(project(sample({
    "classification-cpv": "16000000",
    "notice-title": { eng: "Agricultural machinery" },
  })).length, 1);
  assert.deepEqual(project(sample({
    "classification-cpv": "16000000", "notice-title": { eng: "Equipment for shared fleet" },
  })), []);
});

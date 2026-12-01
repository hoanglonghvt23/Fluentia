import assert from "node:assert/strict";
import { test } from "node:test";
import { arpabetToIpa } from "./ipa.ts";

test("arpabetToIpa", () => {
  assert.equal(arpabetToIpa("HH AH0 L OW1"), "həlˈoʊ");
  assert.equal(arpabetToIpa("TH IH1 NG K"), "θˈɪŋk");
});

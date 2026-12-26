import assert from "node:assert/strict";
import test from "node:test";
import { passwordIssue } from "./password.ts";

test("passwordIssue accepts a mixed password", () => {
  assert.equal(passwordIssue("Library1"), null);
});

test("passwordIssue rejects short and single-case passwords", () => {
  assert.match(passwordIssue("short1A") ?? "", /8 characters/);
  assert.match(passwordIssue("alllowercase1") ?? "", /uppercase/);
  assert.match(passwordIssue("ALLUPPERCASE1") ?? "", /lowercase/);
  assert.match(passwordIssue("NoDigitsHere") ?? "", /number/);
});

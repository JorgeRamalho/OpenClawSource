import assert from "node:assert/strict";
import test from "node:test";
import { bdkApiPrefix } from "../src/cursor-agent-client.js";

test("bdkApiPrefix single mode usa /v1 na raiz", () => {
  const { base, pathPrefix } = bdkApiPrefix({
    baseUrl: "http://127.0.0.1:3010",
    mode: "single",
    slug: "garra-bdk",
  });
  assert.equal(base, "http://127.0.0.1:3010");
  assert.equal(pathPrefix, "");
});

test("bdkApiPrefix multi mode inclui slug", () => {
  const { pathPrefix } = bdkApiPrefix({
    baseUrl: "http://127.0.0.1:3010/",
    mode: "multi",
    slug: "garra-bdk",
  });
  assert.equal(pathPrefix, "/garra-bdk");
});
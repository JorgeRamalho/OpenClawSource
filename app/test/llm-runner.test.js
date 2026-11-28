import assert from "node:assert/strict";
import test from "node:test";
import { resolveLlmBackend } from "../src/llm-runner.js";

test("resolveLlmBackend respeita variável e fallback", () => {
  const prev = process.env.GARRA_LLM_BACKEND;
  try {
    delete process.env.GARRA_LLM_BACKEND;
    assert.equal(resolveLlmBackend(), "openclaw");
    process.env.GARRA_LLM_BACKEND = "cursor";
    assert.equal(resolveLlmBackend(), "cursor");
    process.env.GARRA_LLM_BACKEND = "auto";
    assert.equal(resolveLlmBackend(), "auto");
    process.env.GARRA_LLM_BACKEND = "invalido";
    assert.equal(resolveLlmBackend(), "openclaw");
  } finally {
    if (prev === undefined) delete process.env.GARRA_LLM_BACKEND;
    else process.env.GARRA_LLM_BACKEND = prev;
  }
});
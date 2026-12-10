import { describe, expect, it } from "vitest";

import { IpcError, IpcErrorCode } from "#shared/errors";

import { isPlanRequired, retryUnlessPlanRequired } from "./plan-required";

describe("plan required", () => {
  it("when the error is PLAN_REQUIRED, should recognize it and not retry", () => {
    const error = new IpcError(IpcErrorCode.PLAN_REQUIRED, "Livros fazem parte do plano Pro.");

    expect(isPlanRequired(error)).toBe(true);
    expect(retryUnlessPlanRequired(0, error)).toBe(false);
  });

  it("when the error is any other failure, should not call it a plan problem and retry once", () => {
    const error = new IpcError(IpcErrorCode.INTERNAL, "falhou");

    expect(isPlanRequired(error)).toBe(false);
    expect(isPlanRequired(new Error("x"))).toBe(false);
    expect(retryUnlessPlanRequired(0, error)).toBe(true);
    expect(retryUnlessPlanRequired(1, error)).toBe(false);
  });
});

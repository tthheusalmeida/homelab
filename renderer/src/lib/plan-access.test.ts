import { describe, expect, it } from "vitest";

import { planAllows, ProPermission } from "./plan-access";

describe("planAllows", () => {
  it("when the plan has the permission, should allow it", () => {
    expect(planAllows({ permissions: ["summary.create", ProPermission.books] }, ProPermission.books)).toBe(true);
  });

  it("when the permission is missing (trial or expired), should not allow it", () => {
    expect(planAllows({ permissions: ["summary.create"] }, ProPermission.chat)).toBe(false);
    expect(planAllows({ permissions: [] }, ProPermission.books)).toBe(false);
  });

  it("when the development access grants everything, should allow any permission", () => {
    expect(planAllows({ permissions: ["*"] }, ProPermission.chat)).toBe(true);
  });
});

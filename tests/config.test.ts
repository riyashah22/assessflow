import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("coerces the port and supplies safe local defaults", () => {
    const config = loadConfig({ PORT: "4100", NODE_ENV: "test" });
    expect(config.PORT).toBe(4100);
    expect(config.INFRA_MODE).toBe("memory");
  });

  it("rejects invalid infrastructure modes", () => {
    expect(() => loadConfig({ INFRA_MODE: "unknown" })).toThrow();
  });
});

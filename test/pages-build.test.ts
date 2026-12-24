import { build } from "vite";
import { describe, expect, it } from "vitest";

describe("TASK-005: GitHub Pages build", () => {
  it("AC1: index.html only uses relative addresses of files in the build", async () => {
    const result = await build({ logLevel: "silent", build: { write: false } });
    if (!("output" in result)) throw new Error("expected a single build output");

    const files = result.output.map((file) => file.fileName);
    const page = result.output.find((file) => file.fileName === "index.html");
    if (page?.type !== "asset") throw new Error("index.html is missing from the build");

    const addresses = [...String(page.source).matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1] ?? "");
    expect(addresses.length).toBeGreaterThanOrEqual(2);
    for (const address of addresses) {
      expect(address).toMatch(/^\.\//);
      expect(files).toContain(address.slice(2));
    }
  });
});

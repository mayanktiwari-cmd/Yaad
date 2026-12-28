// Rebuild the checked-in browser distribution from the exact MIT-licensed npm release.
// No install scripts, Node audio drivers or React Native entry points are needed.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const version = "0.0.42";
const integrity = "sha512-j+5Y+FQiCiVQyUs1HZ9c26FkHtm3lThSEezZ44zAIYWfnS2U6YKH7uDqYsGMNfT0kUfnoDp13SUjtrVJTzDynw==";
const response = await fetch(`https://registry.npmjs.org/@sarvam/voice-agents-sdk/-/voice-agents-sdk-${version}.tgz`);
if (!response.ok) throw new Error("Cannot fetch the pinned Voice Agents SDK");
const bytes = Buffer.from(await response.arrayBuffer());
if ("sha512-" + createHash("sha512").update(bytes).digest("base64") !== integrity) {
  throw new Error("Voice Agents SDK checksum mismatch");
}

const dir = mkdtempSync(join(tmpdir(), "yaad-sdk-"));
const vendor = resolve("vendor");
try {
  mkdirSync(vendor, { recursive: true });
  execFileSync("tar", ["-xz", "--strip-components=1", "-C", dir, "package/dist", "package/LICENSE"], { input: bytes });
  writeFileSync(join(vendor, "SARVAM-LICENSE"), readFileSync(join(dir, "LICENSE"), "utf8").trimEnd() + "\n");
  writeFileSync(join(dir, "package.json"), JSON.stringify({
    name: "@yaad/sarvam-browser", version, license: "MIT",
    description: "Browser build from @sarvam/voice-agents-sdk@" + version,
    browser: { ws: false },
    main: "./dist/browser.js", types: "./dist/browser.d.ts",
    files: ["dist/browser.*", "dist/conversation.*", "dist/interfaces/browser.*",
      "dist/modules", "dist/types", "dist/utils"],
  }, null, 2));
  execFileSync("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", vendor], { cwd: dir });
} finally {
  rmSync(dir, { recursive: true, force: true });
}

// Homebase tells people that nothing they write leaves their machine. These
// checks keep that from quietly becoming untrue: no source file may name
// another origin except as a plain link, and both HTML entry points must
// carry the Content Security Policy that makes the browser enforce it.

// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { CONTENT_SECURITY_POLICY } from "./vite.config";

// Origins that may appear in source. Each is only ever a link target, a
// canonical/preview URL, or an XML namespace; none is loaded as a resource.
const LINK_ONLY_HOSTS = new Set(["homebase.you", "github.com", "www.w3.org"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    if (/\.test\.tsx?$/.test(name)) return [];
    return /\.(ts|tsx|css|html|js|svg)$/.test(name) ? [path] : [];
  });
}

describe("nothing leaves the machine", () => {
  it("names no outside origin in shipped source", () => {
    const offenders: string[] = [];
    for (const file of [...sourceFiles("src"), ...sourceFiles("public"), "index.html"]) {
      for (const match of readFileSync(file, "utf8").matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
        if (!LINK_ONLY_HOSTS.has(match[1].toLowerCase())) offenders.push(`${file}: ${match[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("allows only same-origin loads and connections", () => {
    for (const directive of ["default-src", "script-src", "connect-src", "font-src"]) {
      expect(CONTENT_SECURITY_POLICY).toContain(`${directive} 'self'`);
    }
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https?:|\*/);
  });

  it("puts the same policy on the static welcome page", () => {
    expect(readFileSync("public/welcome/index.html", "utf8")).toContain(
      `content="${CONTENT_SECURITY_POLICY}"`,
    );
  });
});

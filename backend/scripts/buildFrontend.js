const { spawnSync } = require("node:child_process");
const { cpSync, existsSync, mkdtempSync, rmSync } = require("node:fs");
const path = require("node:path");

const frontend = path.resolve(__dirname, "../../frontend");
if (!existsSync(path.join(frontend, "package-lock.json"))) {
  console.log("Frontend source is unavailable. Installing the API only.");
  process.exit(0);
}

const dist = path.resolve(__dirname, "../dist");
buildSite(frontend, dist);
if (!process.exitCode) {
  buildSite(path.resolve(__dirname, "../../website/tokioTravelItinerary"), path.join(dist, "tokiotravel"), "/tokiotravel/");
}

function buildSite(source, output, base) {
  const workspace = mkdtempSync(path.resolve(__dirname, "../.frontend-build-"));
  try {
    for (const entry of ["package.json", "package-lock.json", "index.html", "vite.config.js", "src", "public"]) {
      cpSync(path.join(source, entry), path.join(workspace, entry), { recursive: true });
    }
    for (const args of [
      ["ci", "--include=dev", "--no-audit", "--no-fund"],
      ["run", "build", "--", "--outDir", output, "--emptyOutDir", ...(base ? ["--base", base] : [])],
    ]) {
      const result = spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
        cwd: workspace,
        stdio: "inherit",
      });
      if (result.error) throw result.error;
      if (result.status !== 0) {
        process.exitCode = result.status ?? 1;
        break;
      }
    }
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

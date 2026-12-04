import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { projectRoot } from "./sites-env.mjs";

const build = spawnSync(process.execPath, [path.join(projectRoot, "scripts/run-framework.mjs"), "build"], {
  cwd: projectRoot,
  stdio: "inherit",
});
if (build.status !== 0) process.exit(build.status ?? 1);

const configPath = path.join(projectRoot, "dist/server/wrangler.json");
const deployConfigPath = path.join(projectRoot, "dist/server/wrangler.deploy.json");
const cfg = JSON.parse(readFileSync(configPath, "utf8"));
cfg.name = "svyatye-raby";
cfg.topLevelName = "svyatye-raby";
cfg.r2_buckets = [];
cfg.preview_urls = false;
writeFileSync(deployConfigPath, JSON.stringify(cfg, null, 2), "utf8");

const deploy = spawnSync(process.execPath, [
  path.join(projectRoot, "node_modules/wrangler/bin/wrangler.js"),
  "deploy",
  "--config",
  deployConfigPath,
], {
  cwd: projectRoot,
  stdio: "inherit",
});
process.exit(deploy.status ?? 1);

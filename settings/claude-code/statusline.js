// Claude Code status line: model | dir | branch | ctx | 5h | 7d
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

let i = {};
try {
  i = JSON.parse(fs.readFileSync(0, "utf8"));
} catch {}

const c = (k, t) => `\x1b[${k}m${t}\x1b[0m`;
const sep = c("90", " | ");
const pad = (n) => String(n).padStart(2, "0");

function resetTime(v, withDate) {
  if (v === null || v === undefined || v === "") return "";
  const d = typeof v === "number" || /^\d+(\.\d+)?$/.test(v) ? new Date(Number(v) * 1000) : new Date(v);
  if (isNaN(d)) return "";
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return ` (${withDate ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ` : ""}${hm})`;
}

const dir = i.workspace?.project_dir || i.workspace?.current_dir || i.cwd || process.cwd();
let model = i.model?.display_name ?? "";
if (i.effort?.level) model += ` (${i.effort.level})`;
let o = c("1;36", model) + sep + c("34", path.basename(dir.replace(/[\\/]+$/, "")));

try {
  const branch = execFileSync("git", ["-C", dir, "--no-optional-locks", "branch", "--show-current"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 1000,
  }).trim();
  if (branch) o += sep + c("35", branch);
} catch {}

const ctx = i.context_window?.used_percentage;
if (ctx != null) o += sep + c("33", `ctx ${Math.round(ctx)}%`);

const five = i.rate_limits?.five_hour;
if (five?.used_percentage != null) o += sep + c("32", `5h ${Math.round(five.used_percentage)}%${resetTime(five.resets_at, false)}`);

const seven = i.rate_limits?.seven_day;
if (seven?.used_percentage != null) o += sep + c("91", `7d ${Math.round(seven.used_percentage)}%${resetTime(seven.resets_at, true)}`);

process.stdout.write(o + "\n");

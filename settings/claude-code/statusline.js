// Claude Code의 status line: model | dir | branch | ctx | 5h | 7d
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const c = (k, t) => `\x1b[${k}m${t}\x1b[0m`; // ANSI 색상 적용
const sep = c("90", " | ");
const pad = (n) => String(n).padStart(2, "0");

// 표준 입력에서 읽은 JSON(읽지 못하면 빈 객체)
function readInput() {
  try {
    return JSON.parse(fs.readFileSync(0, "utf8"));
  } catch {
    return {};
  }
}

// 사용량 초기화 시각의 표시 문구(시각이 없거나 잘못되면 빈 문자열)
function resetTime(v, withDate) {
  if (v === null || v === undefined || v === "") return "";
  const d = typeof v === "number" || /^\d+(\.\d+)?$/.test(v) ? new Date(Number(v) * 1000) : new Date(v);
  if (isNaN(d)) return "";

  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return ` (${withDate ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ` : ""}${hm})`;
}

// 모델 이름과 effort 수준
function modelLabel(i) {
  const model = i.model?.display_name ?? "";
  return i.effort?.level ? `${model} (${i.effort.level})` : model;
}

// 현재 브랜치(git 저장소가 아니거나 1초 안에 응답이 없으면 빈 문자열)
function gitBranch(dir) {
  try {
    return execFileSync("git", ["-C", dir, "--no-optional-locks", "branch", "--show-current"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 1000,
    }).trim();
  } catch {
    return "";
  }
}

// 사용률 구간의 표시 문구(사용률이 없으면 빈 문자열)
function usage(color, label, limit, withDate) {
  if (limit?.used_percentage == null) return "";
  return sep + c(color, `${label} ${Math.round(limit.used_percentage)}%${resetTime(limit.resets_at, withDate)}`);
}

function statusLine(i) {
  const dir = i.workspace?.project_dir || i.workspace?.current_dir || i.cwd || process.cwd();
  let o = c("1;36", modelLabel(i)) + sep + c("34", path.basename(dir.replace(/[\\/]+$/, "")));

  const branch = gitBranch(dir);
  if (branch) o += sep + c("35", branch);

  const ctx = i.context_window?.used_percentage;
  if (ctx != null) o += sep + c("33", `ctx ${Math.round(ctx)}%`);

  o += usage("32", "5h", i.rate_limits?.five_hour, false);
  o += usage("91", "7d", i.rate_limits?.seven_day, true);
  return o;
}

process.stdout.write(statusLine(readInput()) + "\n");

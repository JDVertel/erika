const { spawn } = require("child_process");
const path = require("path");

const children = [];

function start(name, cwd) {
  const child = spawn("npm", ["run", "dev"], {
    cwd,
    stdio: "inherit",
    shell: true,
    env: process.env,
  });
  children.push(child);
  child.on("exit", (code, signal) => {
    if (signal) {
      return;
    }
    console.log(`[${name}] terminó con código ${code}`);
  });
}

function stop() {
  for (const child of children) {
    if (!child.pid || child.killed) {
      continue;
    }
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", shell: true });
    } else {
      child.kill("SIGTERM");
    }
  }
}

process.on("SIGINT", () => {
  stop();
  process.exit(0);
});
process.on("SIGTERM", () => {
  stop();
  process.exit(0);
});

start("api", path.join(__dirname, "api"));
start("front", path.join(__dirname, "front"));

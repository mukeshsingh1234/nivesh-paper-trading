// Starts the API server (auto-restarts on change) and the Vite dev server together.
// Ctrl+C stops both.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

const run = (name, args) => {
  const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit" });
  child.on("exit", (code) => {
    console.log(`${name} stopped${code ? ` (exit code ${code})` : ""}.`);
    shutdown(code ?? 0);
  });
  return child;
};

const children = [
  run("API server", ["--watch-path=server", "--watch-path=src/lib", "--watch-path=src/data", "server/index.js"]),
  run("Vite", ["node_modules/vite/bin/vite.js"]),
];

let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

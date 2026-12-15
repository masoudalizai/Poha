const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

const ragHome = process.env.AFGHAN_TUTOR_RAG_HOME || path.resolve(__dirname, "../../my tech/tutor-rag");
const python = process.env.AFGHAN_TUTOR_PYTHON || path.resolve(ragHome, "../vector-pilot/.venv/Scripts/python.exe");
const server = path.join(ragHome, "tutor_web.py");

if (!existsSync(server) || !existsSync(python)) {
  console.error("The local tutor service or its Python environment is missing. See the project README.");
  process.exit(1);
}

const service = spawn(python, ["-B", "-X", "utf8", server, "--no-browser", ...process.argv.slice(2)], {
  cwd: ragHome,
  stdio: "inherit",
  env: { ...process.env, AFGHAN_TUTOR_LESSONS: process.env.AFGHAN_TUTOR_LESSONS || path.resolve(__dirname, "../assets/lessons") },
});
service.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
service.on("exit", (code) => { process.exitCode = code ?? 1; });

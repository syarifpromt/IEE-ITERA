import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const candidates = [
  path.join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs"),
  path.join(
    root,
    "node_modules",
    "react-pdf",
    "node_modules",
    "pdfjs-dist",
    "build",
    "pdf.worker.min.mjs"
  ),
];

const source = candidates.find((candidate) => fs.existsSync(candidate));
if (!source) {
  console.error(
    "[copy-pdf-worker] pdf.worker.min.mjs tidak ditemukan di node_modules."
  );
  process.exit(1);
}

const targetDir = path.join(root, "public");
fs.mkdirSync(targetDir, { recursive: true });
const target = path.join(targetDir, "pdf.worker.min.mjs");
fs.copyFileSync(source, target);
console.log(`[copy-pdf-worker] Berhasil menyalin worker ke ${target}`);

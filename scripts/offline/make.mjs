// Writes public/sw.js after a build: worker.js, with the list of everything the app needs to open without a connection.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const filesIn = (folder) =>
  fs
    .readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(path.join(root, folder), path.join(entry.parentPath, entry.name)))
    .map((file) => file.split(path.sep).join("/"));

const built = filesIn(".next/static").filter((file) => !file.endsWith(".map"));
const own = filesIn("public").filter((file) => file !== "sw.js");
const files = [
  "/",
  // Made by Next.js from the files of the same names in src/app.
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon.png",
  ...own.map((file) => encodeURI(`/${file}`)),
  ...built.map((file) => encodeURI(`/_next/static/${file}`)),
];
const version = createHash("sha256").update(fs.readFileSync(path.join(root, ".next/BUILD_ID"))).digest("hex").slice(0, 12);
const worker = fs.readFileSync(path.join(root, "scripts/offline/worker.js"), "utf8");
fs.writeFileSync(
  path.join(root, "public/sw.js"),
  `const VERSION = ${JSON.stringify(version)};\nconst FILES = ${JSON.stringify(files)};\n${worker}`,
);
console.log(`public/sw.js keeps ${files.length} files for offline use`);

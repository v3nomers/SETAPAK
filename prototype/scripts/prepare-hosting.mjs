import fs from "node:fs/promises";
import path from "node:path";

const projectRoot = process.cwd();
const source = path.join(projectRoot, ".openai", "hosting.json");
const destinationDirectory = path.join(projectRoot, "dist", ".openai");
const destination = path.join(destinationDirectory, "hosting.json");

await fs.mkdir(destinationDirectory, { recursive: true });
await fs.copyFile(source, destination);

console.log("Prepared dist/.openai/hosting.json");

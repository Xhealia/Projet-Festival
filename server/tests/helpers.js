import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Dossier temporaire pour un test
export const tmpDir = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`));

// Petit PNG valide
export const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
);

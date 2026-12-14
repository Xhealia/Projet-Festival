import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

// Identifiant valide : lettres, chiffres, _ et - (protège contre "../")
export const isValidId = (id) => typeof id === "string" && /^[\w-]+$/.test(id);

// Stockage dans des fichiers (aucune base de données) :
//   pending/<id>.png + <id>.json : dessins en attente de validation
//   events.jsonl                 : journal, une ligne JSON par événement
export function createStore({ dataDir }) {
    const pendingDir = path.join(dataDir, "pending");
    const eventsFile = path.join(dataDir, "events.jsonl");

    return {
        // Ajoute une ligne au journal. Ne fait jamais échouer la requête.
        async log(type, data = {}) {
            try {
                await fs.mkdir(dataDir, { recursive: true });
                const line = JSON.stringify({ t: new Date().toISOString(), type, ...data });
                await fs.appendFile(eventsFile, line + "\n");
            } catch (err) {
                console.error("Journal impossible :", err.message);
            }
        },

        async readEvents() {
            let raw;
            try {
                raw = await fs.readFile(eventsFile, "utf8");
            } catch {
                return [];
            }
            const events = [];
            for (const line of raw.split("\n")) {
                if (!line.trim()) continue;
                try {
                    events.push(JSON.parse(line));
                } catch {
                    // ligne abîmée : on l'ignore
                }
            }
            return events;
        },

        async addPending(buffer, meta = {}) {
            const id = randomUUID();
            await fs.mkdir(pendingDir, { recursive: true });
            await fs.writeFile(path.join(pendingDir, `${id}.png`), buffer);
            const info = { id, createdAt: new Date().toISOString(), ...meta };
            await fs.writeFile(path.join(pendingDir, `${id}.json`), JSON.stringify(info));
            return id;
        },

        // Du plus ancien au plus récent
        async listPending() {
            let names;
            try {
                names = await fs.readdir(pendingDir);
            } catch {
                return [];
            }
            const list = [];
            for (const name of names.filter((n) => n.endsWith(".json"))) {
                try {
                    list.push(JSON.parse(await fs.readFile(path.join(pendingDir, name), "utf8")));
                } catch {
                    // fichier abîmé : on l'ignore
                }
            }
            return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        },

        async countPending() {
            return (await this.listPending()).length;
        },

        // Chemin de l'image en attente, ou null si elle n'existe pas
        async pendingImagePath(id) {
            if (!isValidId(id)) return null;
            const file = path.join(pendingDir, `${id}.png`);
            try {
                await fs.access(file);
                return file;
            } catch {
                return null;
            }
        },

        async removePending(id) {
            if (!isValidId(id)) return;
            await fs.rm(path.join(pendingDir, `${id}.png`), { force: true });
            await fs.rm(path.join(pendingDir, `${id}.json`), { force: true });
        },
    };
}

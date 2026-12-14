// Usage : node scripts/hash-password.js "mon mot de passe"
// Affiche la ligne à copier dans server/.env (le mot de passe n'est jamais stocké).
import { hashPassword } from "../src/auth.js";
import crypto from "node:crypto";

const password = process.argv[2];
if (!password || password.length < 10) {
    console.error('Usage : node scripts/hash-password.js "mot de passe de 10 caractères minimum"');
    process.exit(1);
}
console.log(`ADMIN_PASSWORD_HASH=${hashPassword(password)}`);
console.log(`# Si tu n'as pas encore de SESSION_SECRET, utilise :`);
console.log(`SESSION_SECRET=${crypto.randomBytes(32).toString("hex")}`);

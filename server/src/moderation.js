import { readText } from "./ocr.js";
import { hasBlockedWord, moderateText } from "./textModeration.js";
import { ModerationUnavailableError } from "./errors.js";

const SCORE_THRESHOLD = Number(process.env.MODERATION_THRESHOLD || 0.5);

// Analyse de l'image par Sightengine (2 modèles = 2 opérations)
async function checkImage(buffer, mimetype) {
  const form = new FormData();
  form.append("media", new Blob([buffer], { type: mimetype }), "drawing.png");
  form.append("models", "nudity-2.1,offensive");
  form.append("api_user", process.env.SIGHTENGINE_USER);
  form.append("api_secret", process.env.SIGHTENGINE_SECRET);

  const res = await fetch("https://api.sightengine.com/1.0/check.json", {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const body = await res.text();
    console.error("Détail modération image :", res.status, body);
    throw new Error(`Modération indisponible (${res.status})`);
  }
  const data = await res.json();
  if (data.status !== "success") throw new Error("Réponse de modération invalide");

  const n = data.nudity ?? {};
  const o = data.offensive ?? {};
  const scores = {
    sexual_activity: n.sexual_activity ?? 0,
    sexual_display: n.sexual_display ?? 0,
    erotica: n.erotica ?? 0,
    nazi: o.nazi ?? 0,
    confederate: o.confederate ?? 0,
    supremacist: o.supremacist ?? 0,
    terrorist: o.terrorist ?? 0,
    middle_finger: o.middle_finger ?? 0,
  };
  const worst = Math.max(...Object.values(scores));
  return { flagged: worst >= SCORE_THRESHOLD, scores };
}

// Appelle un service. Toute erreur devient une ModerationUnavailableError
// qui dit quel service est en cause. `ops` compte les appels (quota).
async function callService(service, ops, fn) {
  ops[service] += 1;
  try {
    return await fn();
  } catch (err) {
    console.error(`[modération] ${service} indisponible :`, err.message);
    throw new ModerationUnavailableError(service, err.message);
  }
}

// Chaîne complète : OCR -> texte -> image.
// Résultat : { flagged, pending, reason, down, ops, ms, scores }
//  - flagged : refusé (texte ou image)
//  - pending : un service est en panne, un humain doit valider
//  - down    : liste des services en panne ("ocr", "openai", "sightengine")
export async function moderateImage(buffer, mimetype = "image/png") {
  const start = Date.now();
  const ops = { ocr: 0, openai: 0, sightengine: 0 };
  const down = [];
  const done = (extra) => ({
    flagged: false,
    pending: false,
    reason: null,
    down,
    ops,
    ms: Date.now() - start,
    ...extra,
  });

  // 1. L'OCR lit le texte écrit sur le dessin
  let text = "";
  try {
    text = await callService("ocr", ops, () => readText(buffer));
  } catch (err) {
    if (!(err instanceof ModerationUnavailableError)) throw err;
    down.push("ocr");
  }

  // 2. S'il y a du texte, on le vérifie (liste locale, puis API OpenAI)
  if (text) {
    if (hasBlockedWord(text)) return done({ flagged: true, reason: "text" });
    try {
      const verdict = await callService("openai", ops, () => moderateText(text));
      if (verdict.flagged) return done({ flagged: true, reason: "text" });
    } catch (err) {
      if (!(err instanceof ModerationUnavailableError)) throw err;
      down.push("openai");
    }
  }

  // 3. L'image passe par Sightengine (quota limité)
  let image;
  try {
    image = await callService("sightengine", ops, () => checkImage(buffer, mimetype));
  } catch (err) {
    if (!(err instanceof ModerationUnavailableError)) throw err;
    down.push("sightengine");
    return done({ pending: true });
  }

  console.log(`[modération] ${Date.now() - start} ms, texte lu : ${text ? "oui" : "non"}`);
  if (image.flagged) return done({ flagged: true, reason: "image", scores: image.scores });
  // Image propre, mais le texte n'a pas pu être vérifié : validation humaine
  return done({ pending: down.length > 0, scores: image.scores });
}
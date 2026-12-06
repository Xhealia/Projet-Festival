import { readText } from "./ocr.js";
import { hasBlockedWord, moderateText } from "./textModeration.js";

const SCORE_THRESHOLD = Number(process.env.MODERATION_THRESHOLD || 0.5);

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
  console.log("TEXT:", JSON.stringify(data, null, 2));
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
  return { flagged: worst >= SCORE_THRESHOLD, scores }
}

export async function moderateImage(buffer, mimetype = "image/png") {
  const start = Date.now();

  const text = await readText(buffer);

  if (text) {
    if (hasBlockedWord(text)) return { flagged: true, reason: "text" };
    const verdict = await moderateText(text);
    if (verdict.flagged) return { flagged: true, reason: "text" };
  }

  const image = await checkImage(buffer, mimetype);
  console.log(`[modération] ${Date.now() - start} ms, texte lu : ${text ?
    "oui" : "non"}`);
  return {
    flagged: image.flagged,
    reason: image.flagged ? "image" : null,
    scores: image.scores,
  };
}

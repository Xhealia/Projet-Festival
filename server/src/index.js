import { createApp } from "./app.js";
import { notify } from "./notify.js";

const port = process.env.PORT || 3001;
createApp().listen(port, () => {
    console.log(`API sur le port ${port}`);
    notify("alerts", "start", "✅ Serveur démarré");
});
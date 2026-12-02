import React from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.jsx";
import "./styles.css";

// The build is precached, so a visit shows the build already on the device while the browser looks
// for a new service worker. Reload once a new one has taken over, so the first open after a deploy
// shows the deploy, not the one before it. The browser only looks at page load: an installed app
// brought back from the background looks again itself.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") registration?.update().catch(() => {});
    });
  },
});

createRoot(document.getElementById("root")).render(
  <React.StrictMode><App /></React.StrictMode>,
);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SkulletProvider } from "skullet/react";
import "skullet/styles.css";
import "./index.css";
import App from "./App";

if (window.location.hostname === "localhost" && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => r.unregister());
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SkulletProvider
      mode="dark"
      theme={{
        dark: { base: "#171B23", highlight: "#252B37" },
        animation: "shimmer",
        radius: "8px"
      }}
      reveal="smart"
    >
      <App />
    </SkulletProvider>
  </StrictMode>
);

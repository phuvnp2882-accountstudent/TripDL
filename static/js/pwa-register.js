if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => console.log("[PWA] SW registered:", reg.scope))
      .catch((err) => console.error("[PWA] SW error:", err));
  });
}
(() => {
  if (window.__dulearnInstallReady) return;
  window.__dulearnInstallReady = true;
  let installPrompt = null;
  const style = document.createElement("style");
  style.textContent = `
    #dulearnInstallButton {
      position: fixed; top: 12px; right: 12px; z-index: 20000;
      display: inline-flex; align-items: center; gap: 8px;
      padding: 10px 15px; border: 1px solid #60a5fa; border-radius: 999px;
      background: #1746d1; color: #fff; font: 700 13px system-ui,sans-serif;
      box-shadow: 0 5px 18px #0005; cursor: pointer;
    }
    #dulearnInstallButton:hover { filter: brightness(1.12); }
    #dulearnInstallStatus {
      position: fixed; top: 58px; right: 12px; z-index: 20000;
      max-width: min(340px, calc(100vw - 24px)); padding: 10px 12px;
      border: 1px solid #405675; border-radius: 10px; background: #101d30;
      color: #eef5ff; font: 12px/1.5 system-ui,sans-serif;
      box-shadow: 0 5px 18px #0005;
    }
    #dulearnInstallStatus[hidden] { display:none; }
    @media (max-width:600px) {
      #dulearnInstallButton { top: 8px; right: 8px; padding: 8px 11px; font-size: 12px; }
      #dulearnInstallStatus { top: 50px; right: 8px; }
    }
  `;
  document.head.appendChild(style);
  const button = document.createElement("button");
  button.id = "dulearnInstallButton";
  button.type = "button";
  button.textContent = "⬇ Install App";
  button.setAttribute("aria-label", "Install DULEARN Studio app");
  const status = document.createElement("div");
  status.id = "dulearnInstallStatus";
  status.hidden = true;
  status.setAttribute("role", "status");
  document.body.append(button, status);
  const show = message => { status.textContent = message; status.hidden = false; };
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    button.textContent = "⬇ Install App";
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    button.hidden = true;
    show("DULEARN Studio is installed. You can open it from your apps.");
  });
  button.addEventListener("click", async () => {
    if (installPrompt) {
      const promptEvent = installPrompt;
      installPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        show(choice.outcome === "accepted" ? "Installation started. Follow the browser prompt to finish." : "Installation was cancelled. You can try again from the browser menu.");
      } catch (_) {
        show("To install, open your browser menu and choose Install app or Add to Home Screen.");
      }
      return;
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (standalone) {
      show("DULEARN Studio is already installed.");
    } else if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
      show("On iPhone/iPad: tap Share, then choose Add to Home Screen.");
    } else {
      show("If no install prompt appears, open the browser menu (⋮) and choose Install app or Add to Home Screen. If that option is missing, the browser may not support PWA installation on this device.");
    }
  });
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
})();

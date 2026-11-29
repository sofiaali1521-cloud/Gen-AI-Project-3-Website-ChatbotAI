// static/js/main.js
// NOVA AI Observatory controller: scroll morph sync, sector focus, motion toggle, and Nova Gemini chat.

import { CosmosEngine } from "/static/js/cosmos_engine.js";

const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

const state = {
  morphMode: "scroll",
  targetMorph: 0,
  effectiveMorph: 0,
  scrollProgress: 0,
  lastScrollProgress: 0,
  sectorPulse: 0,
  pointer: { x: 0, y: 0 },
  reducedMotion: mqReduced.matches,
  userMotionOverride: null,
  webglActive: true,
  particleCount: 52000,
  activeSectorId: null,
  chatOpen: false,
  isStreaming: false,
  interactionId: null,
  history: [],
  lastFailedPrompt: null,
};

const els = {
  loadingOverlay: document.getElementById("loading-overlay"),
  heroGalaxyDot: document.getElementById("hero-galaxy-dot"),
  heroGalaxyLabel: document.getElementById("hero-galaxy-label"),
  heroMorphLabel: document.getElementById("hero-morph-label"),
  heroMorphDir: document.getElementById("hero-morph-dir"),
  navMorphText: document.getElementById("nav-morph-text"),
  gaugePct: document.getElementById("gauge-pct"),
  gaugeFill: document.getElementById("gauge-fill"),
  consolePct: document.getElementById("console-pct"),
  consoleFill: document.getElementById("console-fill"),
  consoleUmorph: document.getElementById("console-umorph"),
  consoleFormation: document.getElementById("console-formation"),
  consoleSyncBadge: document.getElementById("console-sync-badge"),
  syncModeLabel: document.getElementById("sync-mode-label"),
  resumeScrollBtn: document.getElementById("resume-scroll-btn"),
  journeySyncBtn: document.getElementById("journey-sync-btn"),
  rendererStatus: document.getElementById("renderer-status"),
  particleCountText: document.getElementById("particle-count-text"),
  fpsReadout: document.getElementById("fps-readout"),
  footerRenderer: document.getElementById("footer-renderer"),
  footerParticles: document.getElementById("footer-particles"),
  footerMotion: document.getElementById("footer-motion"),
  motionToggleBtn: document.getElementById("motion-toggle-btn"),
  motionLabel: document.getElementById("motion-label"),
  motionDot: document.getElementById("motion-dot"),
  mobileMotionBtn: document.getElementById("mobile-motion-btn"),
  mobileToggle: document.getElementById("mobile-menu-toggle"),
  mobileDrawer: document.getElementById("mobile-drawer"),
  chatLauncher: document.getElementById("nova-chat-launcher"),
  chatPanel: document.getElementById("nova-chat-panel"),
  chatCloseBtn: document.getElementById("chat-close-btn"),
  chatClearBtn: document.getElementById("chat-clear-btn"),
  chatMessages: document.getElementById("chat-messages"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatSendBtn: document.getElementById("chat-send-btn"),
  chatApiBadge: document.getElementById("chat-api-badge"),
  chatTelemetrySub: document.getElementById("chat-telemetry-sub"),
  chatKeyWarning: document.getElementById("chat-key-warning"),
  chatErrorStrip: document.getElementById("chat-error-strip"),
  chatErrorText: document.getElementById("chat-error-text"),
  chatRetryBtn: document.getElementById("chat-retry-btn"),
  chatStarterChips: document.getElementById("chat-starter-chips"),
};

let lastReportedPct = -1;

function updateMorphUI(pct) {
  if (pct === lastReportedPct) return;
  lastReportedPct = pct;
  const g2 = pct >= 50;

  els.heroGalaxyDot.className = g2 ? "dot dot-violet" : "dot dot-cyan";
  els.heroGalaxyLabel.textContent = g2
    ? "GALAXY II · VELA SINGULARITY"
    : "GALAXY I · ANDROMEDA CORE";
  els.heroMorphLabel.textContent = `MORPH ${pct}%`;
  els.heroMorphDir.textContent = g2 ? "II → I" : "I → II";
  els.navMorphText.textContent = `G${g2 ? 2 : 1} · ${pct}%`;
  els.gaugePct.textContent = `${pct}%`;
  els.gaugeFill.style.width = `${pct}%`;
  els.consolePct.textContent = `${pct}%`;
  els.consoleFill.style.width = `${pct}%`;
  els.consoleUmorph.textContent = (pct / 100).toFixed(2);
  els.consoleFormation.textContent = g2 ? "Galaxy II · Vela" : "Galaxy I · Spiral";
  els.chatTelemetrySub.textContent = `Phase ${g2 ? "II · Vela" : "I · Spiral"} · ${pct}% morphed`;
}

function updateSyncModeUI() {
  const manual = state.morphMode === "manual";
  els.syncModeLabel.textContent = manual ? "Manual Override" : "Scroll Coupled";
  els.consoleSyncBadge.textContent = manual ? "MANUAL LOCK" : "SCROLL-SYNCED";
  els.resumeScrollBtn.classList.toggle("hidden", !manual);
  els.journeySyncBtn.classList.toggle("hidden", !manual);
}

function updateMotionUI() {
  const rm = state.reducedMotion;
  els.motionToggleBtn.setAttribute("aria-pressed", String(rm));
  els.motionLabel.textContent = rm ? "Reduced" : "Motion";
  els.motionDot.className = rm ? "dot dot-violet" : "dot dot-cyan";
  els.mobileMotionBtn.textContent = rm ? "Motion: Reduced" : "Motion: Full";
  els.footerMotion.textContent = rm ? "Reduced" : "Full";
}

function toggleMorph() {
  state.morphMode = "manual";
  state.targetMorph = state.effectiveMorph < 0.5 ? 1 : 0;
  state.sectorPulse = 1.0;
  updateSyncModeUI();
}

function resumeScrollSync() {
  state.morphMode = "scroll";
  state.targetMorph = state.scrollProgress;
  updateSyncModeUI();
}

function focusSector(sectorId, targetMorph) {
  state.activeSectorId = sectorId;
  state.morphMode = "manual";
  state.targetMorph = Number(targetMorph);
  state.sectorPulse = 1.0;
  document.querySelectorAll(".sector-card").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.sectorId === sectorId);
  });
  updateSyncModeUI();
}

function updateScrollSync() {
  const journey = document.getElementById("journey");
  if (!journey) return;
  const rect = journey.getBoundingClientRect();
  const vh = window.innerHeight;
  const start = vh * 0.5;
  const total = Math.max(1, rect.height);
  const progress = Math.max(0, Math.min(1, (start - rect.top) / total));
  state.scrollProgress = progress;

  if (state.morphMode === "scroll") {
    state.targetMorph = progress;
  } else if (
    Math.abs(progress - state.lastScrollProgress) > 0.035 &&
    progress > 0.04
  ) {
    state.morphMode = "scroll";
    state.targetMorph = progress;
    updateSyncModeUI();
  }
  state.lastScrollProgress = progress;

  const stageIdx =
    progress < 0.25 ? 0 : progress < 0.55 ? 1 : progress < 0.85 ? 2 : 3;
  document.querySelectorAll(".chapter-card").forEach((card, idx) => {
    const active = idx === stageIdx;
    card.classList.toggle("is-active", active);
    if (active) {
      document.getElementById("console-stage-title").textContent =
        card.dataset.stageTitle;
      document.getElementById("console-stage-range").textContent =
        card.dataset.stageRange;
      document.getElementById("console-stage-telemetry").textContent =
        card.dataset.stageTelemetry;
    }
  });
}

window.addEventListener("scroll", updateScrollSync, { passive: true });
window.addEventListener(
  "pointermove",
  (e) => {
    state.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    state.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
  },
  { passive: true }
);

mqReduced.addEventListener("change", (e) => {
  if (state.userMotionOverride === null) {
    state.reducedMotion = e.matches;
    updateMotionUI();
  }
});

// Controls
document.getElementById("hero-morph-btn").addEventListener("click", toggleMorph);
document.getElementById("nav-morph-pill").addEventListener("click", toggleMorph);
document.getElementById("journey-morph-btn").addEventListener("click", toggleMorph);
document.getElementById("mobile-morph-btn").addEventListener("click", () => {
  toggleMorph();
  els.mobileDrawer.classList.add("hidden");
});

els.resumeScrollBtn.addEventListener("click", resumeScrollSync);
els.journeySyncBtn.addEventListener("click", resumeScrollSync);

const handleMotionToggle = () => {
  state.userMotionOverride = !state.reducedMotion;
  state.reducedMotion = state.userMotionOverride;
  updateMotionUI();
};
els.motionToggleBtn.addEventListener("click", handleMotionToggle);
els.mobileMotionBtn.addEventListener("click", handleMotionToggle);

els.mobileToggle.addEventListener("click", () => {
  const closed = els.mobileDrawer.classList.toggle("hidden");
  els.mobileToggle.setAttribute("aria-expanded", String(!closed));
});
document.querySelectorAll(".mobile-link").forEach((a) => {
  a.addEventListener("click", () => els.mobileDrawer.classList.add("hidden"));
});

document.querySelectorAll(".btn-sector-morph").forEach((btn) => {
  btn.addEventListener("click", () => {
    focusSector(btn.dataset.sectorId, btn.dataset.targetMorph);
  });
});

document.querySelectorAll(".btn-sector-ask").forEach((btn) => {
  btn.addEventListener("click", () => {
    focusSector(btn.dataset.sectorId, btn.dataset.targetMorph);
    openChatAndSend(btn.dataset.prompt);
  });
});

document.querySelectorAll(".quick-topic-btn, .chip-btn").forEach((btn) => {
  btn.addEventListener("click", () => openChatAndSend(btn.dataset.prompt));
});

// ---------------- NOVA GEMINI CHATBOT ----------------

function setChatOpen(open) {
  state.chatOpen = open;
  els.chatPanel.classList.toggle("hidden", !open);
  els.chatLauncher.classList.toggle("hidden", open);
  if (open) setTimeout(() => els.chatInput.focus(), 80);
}

function renderFormattedText(bubbleEl, text) {
  bubbleEl.textContent = "";
  const lines = text.split("\n");
  lines.forEach((line, lIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    parts.forEach((part) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        const strong = document.createElement("strong");
        strong.style.color = "#a5f3fc";
        strong.textContent = part.slice(2, -2);
        bubbleEl.appendChild(strong);
      } else if (part.startsWith("`") && part.endsWith("`")) {
        const code = document.createElement("code");
        code.style.background = "rgba(255,255,255,0.1)";
        code.style.padding = "1px 5px";
        code.style.borderRadius = "4px";
        code.textContent = part.slice(1, -1);
        bubbleEl.appendChild(code);
      } else {
        bubbleEl.appendChild(document.createTextNode(part));
      }
    });
    if (lIdx < lines.length - 1) bubbleEl.appendChild(document.createElement("br"));
  });
}

function appendMessageBubble(role, initialText = "") {
  const row = document.createElement("div");
  row.className = `msg-row ${role === "user" ? "msg-user" : "msg-assistant"}`;
  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  if (initialText) renderFormattedText(bubble, initialText);
  else bubble.textContent = "...";
  row.appendChild(bubble);
  els.chatMessages.appendChild(row);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  return { row, bubble };
}

async function sendChatMessage(text) {
  const trimmed = (text || "").trim();
  if (!trimmed || state.isStreaming) return;

  els.chatErrorStrip.classList.add("hidden");
  state.lastFailedPrompt = null;
  els.chatInput.value = "";
  state.isStreaming = true;
  els.chatSendBtn.disabled = true;

  appendMessageBubble("user", trimmed);
  const { bubble: assistantBubble } = appendMessageBubble("assistant", "");
  const historySnapshot = [...state.history];
  let accumulated = "";

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: trimmed,
        previousInteractionId: state.interactionId,
        history: historySnapshot,
        galaxyContext: {
          activeGalaxy: Math.round(state.effectiveMorph * 100) >= 50 ? 2 : 1,
          morphPercent: Math.round(state.effectiveMorph * 100),
          morphMode: state.morphMode,
          activeSector: state.activeSectorId,
        },
      }),
    });

    if (!res.ok) {
      let errData = {};
      try {
        errData = await res.json();
      } catch {}
      const errMsg = errData.error || `HTTP ${res.status} error from /api/chat`;
      assistantBubble.classList.add("is-error");
      assistantBubble.textContent = errMsg;
      state.lastFailedPrompt = trimmed;
      els.chatErrorText.textContent = errMsg;
      els.chatErrorStrip.classList.remove("hidden");
      if (errData.code === "MISSING_API_KEY") {
        els.chatApiBadge.textContent = "Key Needed";
        els.chatApiBadge.classList.add("is-warn");
        els.chatKeyWarning.classList.remove("hidden");
      }
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        const line = frame.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;
        try {
          const ev = JSON.parse(line.slice(6));
          if (ev.type === "meta" && ev.interactionId) {
            state.interactionId = ev.interactionId;
          } else if (ev.type === "delta" && ev.text) {
            accumulated += ev.text;
            renderFormattedText(assistantBubble, accumulated);
            els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
          } else if (ev.type === "done") {
            if (ev.interactionId) state.interactionId = ev.interactionId;
            els.chatApiBadge.textContent = "Gemini 4";
            els.chatApiBadge.classList.remove("is-warn");
            els.chatKeyWarning.classList.add("hidden");
          } else if (ev.type === "error") {
            const msg = ev.error || "Stream error from Gemini API.";
            if (!accumulated) {
              assistantBubble.classList.add("is-error");
              assistantBubble.textContent = msg;
            }
            state.lastFailedPrompt = trimmed;
            els.chatErrorText.textContent = msg;
            els.chatErrorStrip.classList.remove("hidden");
          }
        } catch {}
      }
    }

    if (accumulated) {
      state.history.push({ role: "user", content: trimmed });
      state.history.push({ role: "assistant", content: accumulated });
      els.chatStarterChips.classList.add("hidden");
    }
  } catch (err) {
    const msg = err?.message || "Network error communicating with Nova.";
    assistantBubble.classList.add("is-error");
    assistantBubble.textContent = msg;
    state.lastFailedPrompt = trimmed;
    els.chatErrorText.textContent = msg;
    els.chatErrorStrip.classList.remove("hidden");
  } finally {
    state.isStreaming = false;
    els.chatSendBtn.disabled = false;
  }
}

function openChatAndSend(prompt) {
  setChatOpen(true);
  if (prompt) sendChatMessage(prompt);
}

els.chatLauncher.addEventListener("click", () => setChatOpen(true));
document.getElementById("nav-nova-btn").addEventListener("click", () => setChatOpen(true));
document.getElementById("launch-nova-intro-btn").addEventListener("click", () => setChatOpen(true));
document.getElementById("mobile-nova-btn").addEventListener("click", () => {
  els.mobileDrawer.classList.add("hidden");
  setChatOpen(true);
});
document.getElementById("hero-ask-btn").addEventListener("click", () => {
  openChatAndSend(
    "Welcome! Give me a brief tour of Andromeda Core (Galaxy I) and Vela Singularity (Galaxy II)."
  );
});
els.chatCloseBtn.addEventListener("click", () => setChatOpen(false));
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.chatOpen) setChatOpen(false);
});

els.chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendChatMessage(els.chatInput.value);
});

els.chatRetryBtn.addEventListener("click", () => {
  if (state.lastFailedPrompt) sendChatMessage(state.lastFailedPrompt);
});

els.chatClearBtn.addEventListener("click", () => {
  state.interactionId = null;
  state.history = [];
  state.lastFailedPrompt = null;
  els.chatErrorStrip.classList.add("hidden");
  els.chatStarterChips.classList.remove("hidden");
  els.chatMessages.innerHTML = "";
  appendMessageBubble(
    "assistant",
    "Telemetry link reset. Ask **Nova** anything about the galaxy transformation, astrophysics, or our GLSL shader pipeline."
  );
});

fetch("/api/chat")
  .then((r) => r.json())
  .then((data) => {
    if (!data.configured) {
      els.chatApiBadge.textContent = "Key Needed";
      els.chatApiBadge.classList.add("is-warn");
      els.chatKeyWarning.classList.remove("hidden");
    }
  })
  .catch(() => {});

const dismissLoader = () => els.loadingOverlay.classList.add("is-done");
setTimeout(dismissLoader, 1600);
updateMotionUI();
updateSyncModeUI();
updateScrollSync();

const engine = new CosmosEngine(state, {
  onReady: () => setTimeout(dismissLoader, state.reducedMotion ? 80 : 300),
  onMorphUpdate: updateMorphUI,
  onFps: (fps) => {
    els.fpsReadout.textContent = `${fps} FPS`;
  },
  onRendererMode: (mode, count) => {
    const formatted = count.toLocaleString();
    els.particleCountText.textContent = formatted;
    els.footerParticles.textContent = formatted;
    if (mode === "fallback") {
      els.rendererStatus.textContent = "2D Cosmic Fallback";
      els.footerRenderer.textContent = "2D Fallback";
      els.fpsReadout.classList.add("hidden");
    } else {
      els.rendererStatus.textContent = `${Math.round(count / 1000)}k GPU Particles`;
      els.footerRenderer.textContent = "WebGL GPU";
    }
  },
});

engine.start();

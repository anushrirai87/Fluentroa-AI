/* ==========================================================================
   Fluentroa AI — groq.js
   Groq API wrapper (llama-3.3-70b-versatile) + API key modal
   ========================================================================== */

(function () {
  "use strict";
  const { KEYS, toast } = window.Fluentroa;

  const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
  const MODEL = "llama-3.3-70b-versatile";

  /* ---------------- API key modal (injected once) ---------------- */
  function injectModal() {
    if (document.getElementById("api-key-modal")) return;
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="modal-overlay" id="api-key-modal">
        <div class="modal-box glass">
          <h3>Connect your Groq API key</h3>
          <p>Fluentroa AI runs on Groq's <span style="font-family:var(--font-mono)">llama-3.3-70b-versatile</span> model. Your key stays in this browser's local storage and is never sent anywhere except Groq.</p>
          <div class="field">
            <label for="api-key-input">Groq API key</label>
            <input type="password" id="api-key-input" placeholder="gsk_..." autocomplete="off" />
            <p class="field-hint">Get a free key at console.groq.com/keys</p>
          </div>
          <div class="modal-actions">
            <button class="btn btn-outline btn-block" id="api-key-cancel">Cancel</button>
            <button class="btn btn-primary btn-block" id="api-key-save">Save key</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrap.firstElementChild);

    const overlay = document.getElementById("api-key-modal");
    const input = document.getElementById("api-key-input");
    document.getElementById("api-key-cancel").addEventListener("click", () => closeModal());
    overlay.addEventListener("click", (e) => { if (e.target === overlay) closeModal(); });
    document.getElementById("api-key-save").addEventListener("click", () => {
      const val = input.value.trim();
      if (!val) { toast("Enter a valid API key", "error"); return; }
      localStorage.setItem(KEYS.API_KEY, val);
      toast("API key saved", "success");
      const resolve = pendingResolve;
      pendingResolve = null; // clear first so closeModal() doesn't resolve with null
      closeModal();
      if (resolve) resolve(val);
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") document.getElementById("api-key-save").click(); });
  }

  let pendingResolve = null;
  function openModal() {
    injectModal();
    const overlay = document.getElementById("api-key-modal");
    const existing = localStorage.getItem(KEYS.API_KEY);
    if (existing) document.getElementById("api-key-input").value = existing;
    overlay.classList.add("open");
    setTimeout(() => document.getElementById("api-key-input").focus(), 100);
  }
  function closeModal() {
    const overlay = document.getElementById("api-key-modal");
    if (overlay) overlay.classList.remove("open");
    if (pendingResolve) { pendingResolve(null); pendingResolve = null; }
  }

  function getApiKey() {
    return localStorage.getItem(KEYS.API_KEY);
  }

  /** Ensures an API key exists, prompting the user via modal if needed. */
  function ensureApiKey() {
    const key = getApiKey();
    if (key) return Promise.resolve(key);
    return new Promise((resolve) => {
      pendingResolve = resolve;
      openModal();
    });
  }

  /* ---------------- Core Groq call ---------------- */
  async function askGroq(prompt, opts) {
    opts = opts || {};
    const key = await ensureApiKey();
    if (!key) throw new Error("NO_API_KEY");

    const messages = [];
    if (opts.systemPrompt) messages.push({ role: "system", content: opts.systemPrompt });
    if (Array.isArray(opts.history)) messages.push(...opts.history);
    messages.push({ role: "user", content: prompt });

    let response;
    try {
      response = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          temperature: opts.temperature ?? 0.7,
          max_tokens: opts.maxTokens ?? 1800,
        }),
      });
    } catch (networkErr) {
      throw new Error("NETWORK_ERROR");
    }

    if (response.status === 401) {
      localStorage.removeItem(KEYS.API_KEY);
      throw new Error("INVALID_API_KEY");
    }
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`GROQ_ERROR: ${response.status} ${body.slice(0, 200)}`);
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("EMPTY_RESPONSE");
    return text;
  }

  /** Asks Groq for strict JSON and safely parses it, stripping code fences if present. */
  async function askGroqJSON(prompt, systemPrompt, opts) {
    const fullSystem = (systemPrompt || "") +
      "\nRespond ONLY with valid JSON. No preamble, no explanation, no markdown code fences.";
    const raw = await askGroq(prompt, Object.assign({}, opts, { systemPrompt: fullSystem, temperature: opts?.temperature ?? 0.4 }));
    const cleaned = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    try {
      return JSON.parse(cleaned);
    } catch (e) {
      const match = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
      if (match) {
        try { return JSON.parse(match[0]); } catch (e2) { /* fall through */ }
      }
      throw new Error("PARSE_ERROR");
    }
  }

  /** Friendly error → toast message mapping used across modules. */
  function handleGroqError(err) {
    const msg = err?.message || "";
    if (msg === "NO_API_KEY") { toast("Add your Groq API key to continue", "error"); return; }
    if (msg === "INVALID_API_KEY") { toast("That API key was rejected — check and try again", "error"); return; }
    if (msg === "NETWORK_ERROR") { toast("Network error — check your connection", "error"); return; }
    if (msg === "PARSE_ERROR") { toast("AI response couldn't be read — try again", "error"); return; }
    toast("Something went wrong talking to the AI", "error");
    console.error("Fluentroa Groq error:", err);
  }

  document.addEventListener("DOMContentLoaded", injectModal);

  window.FluentroaGroq = { askGroq, askGroqJSON, ensureApiKey, getApiKey, openModal, handleGroqError, MODEL };
})();

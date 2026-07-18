/* ==========================================================================
   Fluentroa AI — vocabulary.js
   AI Vocabulary Builder (Practice Tab 2)
   ========================================================================== */

(function () {
  "use strict";
  const { toast, escapeHtml, getJSON, setJSON, KEYS, recordSession, recordWordsLearned } = window.Fluentroa;

  function init() {
    const grid = document.getElementById("vocab-grid");
    const input = document.getElementById("vocab-topic-input");
    const genBtn = document.getElementById("vocab-generate");
    const chips = document.querySelectorAll(".topic-chip");
    if (!grid || !input) return;

    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chips.forEach((c) => c.classList.remove("selected"));
        chip.classList.add("selected");
        input.value = chip.dataset.topic;
      });
    });

    genBtn.addEventListener("click", () => generate(input.value.trim()));
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") generate(input.value.trim()); });

    async function generate(topic) {
      if (!topic) { toast("Enter a topic like Technology or Travel", "error"); return; }
      grid.innerHTML = loadingState();

      try {
        const words = await window.FluentroaGroq.askGroqJSON(
          `Generate 10 advanced English vocabulary words related to the topic "${topic}", suitable for an intermediate-advanced English learner.`,
          `You are an English vocabulary coach. Return only a JSON array of exactly 10 objects, each with keys:
"word" (string), "pronunciation" (IPA-style or simple phonetic string), "meaning" (one clear sentence),
"example" (one natural example sentence using the word), "synonyms" (array of 3 short synonym strings).`
        );

        if (!Array.isArray(words) || !words.length) throw new Error("PARSE_ERROR");
        renderCards(words, topic);
        recordSession("vocabulary");
      } catch (err) {
        window.FluentroaGroq.handleGroqError(err);
        grid.innerHTML = emptyState("Couldn't generate words for that topic — try again.");
      }
    }

    function renderCards(words, topic) {
      const saved = getJSON(KEYS.VOCAB, []);
      grid.innerHTML = words
        .map((w, i) => {
          const isSaved = saved.some((s) => s.word.toLowerCase() === w.word.toLowerCase());
          return `
          <div class="vocab-card glass reveal in-view" data-idx="${i}">
            <div class="vc-top">
              <div>
                <h4>${escapeHtml(w.word)}</h4>
                <span class="phon">${escapeHtml(w.pronunciation || "")}</span>
              </div>
            </div>
            <p class="meaning">${escapeHtml(w.meaning)}</p>
            <p class="example">"${escapeHtml(w.example)}"</p>
            <div class="synonyms">${(w.synonyms || []).map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}</div>
            <div class="vc-actions">
              <button class="save-btn ${isSaved ? "saved" : ""}" data-word='${encodeURIComponent(JSON.stringify(w))}' data-topic="${escapeHtml(topic)}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
                ${isSaved ? "Saved" : "Save"}
              </button>
              <button class="copy-btn" data-copy="${escapeHtml(w.word)} — ${escapeHtml(w.meaning)}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                Copy
              </button>
            </div>
          </div>`;
        })
        .join("");

      grid.querySelectorAll(".save-btn").forEach((btn) => btn.addEventListener("click", () => toggleSave(btn)));
      grid.querySelectorAll(".copy-btn").forEach((btn) =>
        btn.addEventListener("click", () => {
          navigator.clipboard.writeText(btn.dataset.copy).then(() => toast("Copied to clipboard", "success"));
        })
      );
    }

    function toggleSave(btn) {
      const word = JSON.parse(decodeURIComponent(btn.dataset.word));
      const topic = btn.dataset.topic;
      const saved = getJSON(KEYS.VOCAB, []);
      const idx = saved.findIndex((s) => s.word.toLowerCase() === word.word.toLowerCase());
      if (idx >= 0) {
        saved.splice(idx, 1);
        btn.classList.remove("saved");
        btn.lastChild.textContent = " Save";
        toast("Removed from saved words", "info");
      } else {
        saved.push(Object.assign({}, word, { topic, savedAt: new Date().toISOString() }));
        btn.classList.add("saved");
        btn.lastChild.textContent = " Saved";
        toast("Word saved to your vocabulary", "success");
        recordWordsLearned(1);
      }
      setJSON(KEYS.VOCAB, saved);
    }

    function loadingState() {
      return `<div class="empty-state" style="grid-column:1/-1">
        <div class="spinner" style="margin:0 auto 14px"></div>
        <p>AI is curating 10 words for you…</p>
      </div>`;
    }
    function emptyState(msg) {
      return `<div class="empty-state" style="grid-column:1/-1">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        <p>${msg || "Pick a topic above and Fluentroa will generate 10 advanced words with meanings, pronunciation, and examples."}</p>
      </div>`;
    }

    grid.innerHTML = emptyState();
  }

  document.addEventListener("DOMContentLoaded", init);
})();

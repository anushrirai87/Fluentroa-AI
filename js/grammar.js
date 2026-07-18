/* ==========================================================================
   Fluentroa AI — grammar.js
   AI Grammar Coach (Practice Tab 3)
   ========================================================================== */

(function () {
  "use strict";
  const { toast, escapeHtml, recordSession, recordGrammarScore } = window.Fluentroa;

  function init() {
    const input = document.getElementById("grammar-input");
    const checkBtn = document.getElementById("grammar-check");
    const resultBox = document.getElementById("grammar-result");
    if (!input || !checkBtn) return;

    resultBox.innerHTML = emptyState();

    checkBtn.addEventListener("click", async () => {
      const text = input.value.trim();
      if (!text) { toast("Write or paste a sentence or paragraph first", "error"); return; }

      resultBox.innerHTML = `<div class="empty-state"><div class="spinner" style="margin:0 auto 14px"></div><p>Reviewing grammar, tone, and vocabulary…</p></div>`;

      try {
        const data = await window.FluentroaGroq.askGroqJSON(
          `Analyze this English text written by a learner:\n"""${text}"""`,
          `You are a meticulous English grammar coach. Return only a JSON object with keys:
"corrected" (string: fully corrected version),
"score" (number 0-100: overall grammatical correctness of the original),
"mistakes" (array of objects: {"before": string snippet, "after": string corrected snippet, "why": short explanation}),
"vocabulary_suggestions" (array of {"original": string, "better": string, "why": short reason} — up to 5 stronger word choices),
"formal_version" (string: the text rewritten in a formal register),
"professional_version" (string: the text rewritten in a professional workplace register)`
        );

        renderResult(data, text);
        recordSession("grammar");
        if (typeof data.score === "number") recordGrammarScore(data.score);
      } catch (err) {
        window.FluentroaGroq.handleGroqError(err);
        resultBox.innerHTML = emptyState("Couldn't analyze that text — try again.");
      }
    });

    function renderResult(data) {
      const mistakes = data.mistakes || [];
      const vocab = data.vocabulary_suggestions || [];
      resultBox.innerHTML = `
        <div class="grammar-result">
          <div class="grammar-block">
            <h4>${icon("check")} Corrected version <span style="margin-left:auto;font-family:var(--font-mono);color:var(--accent)">${data.score ?? "—"}/100</span></h4>
            <p>${escapeHtml(data.corrected)}</p>
          </div>

          ${mistakes.length ? `
          <div class="grammar-block">
            <h4>${icon("flag")} Mistakes found (${mistakes.length})</h4>
            ${mistakes.map((m) => `
              <div class="mistake-item">
                <span class="before">${escapeHtml(m.before)}</span>
                <span class="after">${escapeHtml(m.after)}</span>
                <span class="why">${escapeHtml(m.why)}</span>
              </div>`).join("")}
          </div>` : ""}

          ${vocab.length ? `
          <div class="grammar-block">
            <h4>${icon("sparkle")} Stronger vocabulary</h4>
            ${vocab.map((v) => `
              <div class="mistake-item">
                <span class="before">${escapeHtml(v.original)}</span>
                <span class="after">${escapeHtml(v.better)}</span>
                <span class="why">${escapeHtml(v.why)}</span>
              </div>`).join("")}
          </div>` : ""}

          <div class="grammar-block">
            <div class="tone-tabs">
              <button class="tone-tab active" data-tone="formal">Formal</button>
              <button class="tone-tab" data-tone="professional">Professional</button>
            </div>
            <p id="tone-output">${escapeHtml(data.formal_version)}</p>
          </div>
        </div>
      `;

      resultBox.querySelectorAll(".tone-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          resultBox.querySelectorAll(".tone-tab").forEach((t) => t.classList.remove("active"));
          tab.classList.add("active");
          document.getElementById("tone-output").textContent =
            tab.dataset.tone === "formal" ? data.formal_version : data.professional_version;
        });
      });
    }

    function icon(name) {
      const icons = {
        check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>',
        flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22V15"/></svg>',
        sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>',
      };
      return icons[name] || "";
    }

    function emptyState(msg) {
      return `<div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        <p>${msg || "Paste any sentence or paragraph and Fluentroa will correct it, explain your mistakes, and offer formal and professional rewrites."}</p>
      </div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();

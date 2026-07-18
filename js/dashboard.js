/* ==========================================================================
   Fluentroa AI — dashboard.js
   Dashboard stats, canvas charts, achievements, settings
   ========================================================================== */

(function () {
  "use strict";
  const { getStats, getUnlockedAchievements, ACHIEVEMENT_DEFS, getJSON, setJSON, KEYS, toast, escapeHtml, todayISO } = window.Fluentroa;

  function init() {
    const statsGrid = document.getElementById("stats-grid");
    if (!statsGrid) return; // not on this page

    renderStats();
    renderWeeklyChart();
    renderVocabChart();
    renderAchievements();
    renderRecentWords();
    initSettings();
    initDashTabs();
  }

  /* ---------------- Stat cards ---------------- */
  function renderStats() {
    const stats = getStats();
    const vocab = getJSON(KEYS.VOCAB, []);
    const avgSpeaking = stats.speakingScoreCount ? Math.round(stats.speakingScoreSum / stats.speakingScoreCount) : 0;
    const avgGrammar = stats.grammarScoreCount ? Math.round(stats.grammarScoreSum / stats.grammarScoreCount) : 0;

    const cards = [
      { label: "Words Learned", val: vocab.length, icon: "book" },
      { label: "Practice Sessions", val: stats.sessions, icon: "target" },
      { label: "Speaking Score", val: avgSpeaking ? `${avgSpeaking}` : "—", icon: "mic" },
      { label: "Grammar Score", val: avgGrammar ? `${avgGrammar}` : "—", icon: "check" },
      { label: "Learning Streak", val: `${stats.streak}d`, icon: "flame" },
    ];

    document.getElementById("stats-grid").innerHTML = cards
      .map(
        (c) => `
      <div class="stat-card glass reveal in-view">
        <div class="stat-icon">${icon(c.icon)}</div>
        <div class="stat-val">${c.val}</div>
        <div class="stat-label">${c.label}</div>
      </div>`
      )
      .join("");

    const streakEl = document.getElementById("streak-count");
    if (streakEl) streakEl.textContent = stats.streak;
  }

  /* ---------------- Canvas: weekly progress (bar) ---------------- */
  function renderWeeklyChart() {
    const canvas = document.getElementById("weekly-chart");
    if (!canvas) return;
    const stats = getStats();
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = 220;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      days.push({ label: d.toLocaleDateString(undefined, { weekday: "short" }), count: stats.weekly[key] || 0 });
    }
    const max = Math.max(1, ...days.map((d) => d.count));
    const barW = (w / days.length) * 0.5;
    const gap = (w / days.length) * 0.5;
    const styles = getComputedStyle(document.documentElement);
    const primary = styles.getPropertyValue("--primary").trim();
    const accent = styles.getPropertyValue("--accent").trim();
    const muted = styles.getPropertyValue("--text-muted").trim();

    ctx.clearRect(0, 0, w, h);
    days.forEach((d, i) => {
      const x = i * (barW + gap) + gap / 2;
      const barH = (d.count / max) * (h - 50);
      const y = h - 30 - barH;
      const grad = ctx.createLinearGradient(0, y, 0, h - 30);
      grad.addColorStop(0, accent);
      grad.addColorStop(1, primary);
      ctx.fillStyle = d.count ? grad : "rgba(128,128,128,.15)";
      roundRect(ctx, x, y, barW, Math.max(barH, 4), 6);
      ctx.fill();
      ctx.fillStyle = muted;
      ctx.font = "11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(d.label, x + barW / 2, h - 10);
      if (d.count) {
        ctx.fillStyle = primary;
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText(String(d.count), x + barW / 2, y - 8);
      }
    });
  }

  /* ---------------- Canvas: vocabulary growth (line/area) ---------------- */
  function renderVocabChart() {
    const canvas = document.getElementById("vocab-chart");
    if (!canvas) return;
    const vocab = getJSON(KEYS.VOCAB, []);
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = 220;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const cumulative = vocab.filter((v) => (v.savedAt || "").slice(0, 10) <= key).length;
      days.push({ label: d.toLocaleDateString(undefined, { weekday: "short" }), count: cumulative });
    }
    const max = Math.max(1, ...days.map((d) => d.count));
    const padX = 20, padY = 20;
    const stepX = (w - padX * 2) / (days.length - 1);
    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue("--accent").trim();
    const primary = styles.getPropertyValue("--primary").trim();
    const muted = styles.getPropertyValue("--text-muted").trim();

    ctx.clearRect(0, 0, w, h);
    const pts = days.map((d, i) => [padX + i * stepX, h - 30 - (d.count / max) * (h - 60)]);

    // area fill
    ctx.beginPath();
    ctx.moveTo(pts[0][0], h - 30);
    pts.forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(pts[pts.length - 1][0], h - 30);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(0,201,167,.28)");
    grad.addColorStop(1, "rgba(0,201,167,0)");
    ctx.fillStyle = grad;
    ctx.fill();

    // line
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.stroke();

    // dots + labels
    pts.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p[0], p[1], 3.5, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.fillStyle = muted;
      ctx.font = "11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(days[i].label, p[0], h - 10);
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------------- Achievements ---------------- */
  function renderAchievements() {
    const grid = document.getElementById("ach-grid");
    if (!grid) return;
    const unlocked = getUnlockedAchievements();
    grid.innerHTML = ACHIEVEMENT_DEFS.map((a) => {
      const isUnlocked = unlocked.includes(a.id);
      return `
      <div class="ach-card glass reveal in-view ${isUnlocked ? "unlocked" : ""}">
        <div class="ach-badge">${icon(a.icon)}</div>
        <h4>${a.name}</h4>
        <p>${a.desc}</p>
        <span class="ach-status">${isUnlocked ? "Unlocked" : "Locked"}</span>
      </div>`;
    }).join("");
  }

  /* ---------------- Recently learned words ---------------- */
  function renderRecentWords() {
    const list = document.getElementById("recent-words");
    if (!list) return;
    const vocab = getJSON(KEYS.VOCAB, []).slice().reverse().slice(0, 6);
    if (!vocab.length) {
      list.innerHTML = `<div class="empty-state"><p>No words saved yet — head to AI Practice → Vocabulary Builder.</p></div>`;
      return;
    }
    list.innerHTML = vocab
      .map((v) => `<div class="word-row"><strong>${escapeHtml(v.word)}</strong><span>${escapeHtml(v.topic || "")}</span></div>`)
      .join("");
  }

  /* ---------------- Dashboard tabs (Overview / Achievements / Settings) ---------------- */
  function initDashTabs() {
    const tabs = document.querySelectorAll(".dash-tab");
    const views = document.querySelectorAll(".dash-view");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => t.classList.remove("active"));
        views.forEach((v) => v.classList.remove("active"));
        tab.classList.add("active");
        document.getElementById(`view-${tab.dataset.view}`).classList.add("active");
      });
    });
  }

  /* ---------------- Settings ---------------- */
  function initSettings() {
    const voiceSelect = document.getElementById("settings-voice");
    const speedRange = document.getElementById("settings-speed");
    const speedVal = document.getElementById("settings-speed-val");
    const exportBtn = document.getElementById("export-vocab");
    const resetBtn = document.getElementById("reset-progress");
    const clearBtn = document.getElementById("clear-history");

    if (voiceSelect) {
      const populate = () => {
        const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
        const saved = localStorage.getItem(KEYS.VOICE);
        voiceSelect.innerHTML = voices.map((v) => `<option value="${v.name}">${v.name} (${v.lang})</option>`).join("");
        if (saved) voiceSelect.value = saved;
      };
      populate();
      speechSynthesis.onvoiceschanged = populate;
      voiceSelect.addEventListener("change", () => {
        localStorage.setItem(KEYS.VOICE, voiceSelect.value);
        toast("Default voice updated", "success");
      });
    }

    if (speedRange) {
      const saved = localStorage.getItem(KEYS.SPEED) || "1";
      speedRange.value = saved;
      speedVal.textContent = saved;
      speedRange.addEventListener("input", () => {
        speedVal.textContent = speedRange.value;
        localStorage.setItem(KEYS.SPEED, speedRange.value);
      });
    }

    if (exportBtn) exportBtn.addEventListener("click", exportVocabPDF);

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (!confirm("Reset all progress? Stats, streaks, and achievements will be cleared. Saved vocabulary is kept.")) return;
        setJSON(KEYS.STATS, {});
        setJSON(KEYS.ACHIEVEMENTS, []);
        toast("Progress reset", "success");
        renderStats(); renderWeeklyChart(); renderAchievements();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (!confirm("Clear speech history and saved vocabulary? This can't be undone.")) return;
        setJSON(KEYS.HISTORY, []);
        setJSON(KEYS.VOCAB, []);
        toast("History and vocabulary cleared", "success");
        renderStats(); renderVocabChart(); renderRecentWords();
      });
    }
  }

  async function exportVocabPDF() {
    const vocab = getJSON(KEYS.VOCAB, []);
    if (!vocab.length) { toast("No saved words to export yet", "error"); return; }
    if (!window.jspdf) { toast("PDF library failed to load — check your connection", "error"); return; }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const margin = 16;
    let y = margin;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Fluentroa AI — Vocabulary List", margin, y);
    y += 10;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Exported ${new Date().toLocaleDateString()} · ${vocab.length} words`, margin, y);
    y += 10;

    vocab.forEach((w, i) => {
      if (y > 275) { doc.addPage(); y = margin; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(`${i + 1}. ${w.word}`, margin, y);
      y += 6;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      const meaningLines = doc.splitTextToSize(`Meaning: ${w.meaning || ""}`, 180);
      doc.text(meaningLines, margin + 4, y);
      y += meaningLines.length * 5;
      const exLines = doc.splitTextToSize(`Example: ${w.example || ""}`, 180);
      doc.text(exLines, margin + 4, y);
      y += exLines.length * 5 + 4;
    });

    doc.save("fluentroa-vocabulary.pdf");
    toast("Vocabulary exported as PDF", "success");
  }

  function icon(name) {
    const icons = {
      book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
      target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
      mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>',
      check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>',
      flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 17a2.5 2.5 0 0 0 2.5-2.5c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7.5 7.5 0 1 1-15 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
    };
    return icons[name] || "";
  }

  document.addEventListener("DOMContentLoaded", init);
})();

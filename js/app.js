/* ==========================================================================
   Fluentroa AI — app.js
   Shared utilities: theme, nav, toasts, storage, scroll reveal, stats
   Exposes everything on window.Fluentroa so other modules can use it.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------- Storage keys ---------------- */
  const KEYS = {
    THEME: "fluentroa_theme",
    API_KEY: "groq_api_key",
    VOICE: "fluentroa_voice",
    SPEED: "fluentroa_speed",
    STATS: "fluentroa_stats",
    VOCAB: "fluentroa_vocab",
    HISTORY: "fluentroa_speech_history",
    ACHIEVEMENTS: "fluentroa_achievements",
    WEEKLY: "fluentroa_weekly",
  };

  const todayISO = () => new Date().toISOString().slice(0, 10);

  /* ---------------- Generic storage helpers ---------------- */
  function getJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function setJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn("Fluentroa: could not persist", key, e);
    }
  }

  /* ---------------- Stats model ---------------- */
  function defaultStats() {
    return {
      wordsLearned: 0,
      sessions: 0,
      speakingScoreSum: 0,
      speakingScoreCount: 0,
      grammarScoreSum: 0,
      grammarScoreCount: 0,
      streak: 0,
      lastActiveDate: null,
      weekly: {}, // { "2026-07-14": sessionsCount }
    };
  }
  function getStats() {
    return Object.assign(defaultStats(), getJSON(KEYS.STATS, {}));
  }
  function saveStats(stats) {
    setJSON(KEYS.STATS, stats);
  }
  function touchStreak(stats) {
    const today = todayISO();
    if (stats.lastActiveDate === today) return stats;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (stats.lastActiveDate === yesterday) {
      stats.streak += 1;
    } else if (stats.lastActiveDate !== today) {
      stats.streak = 1;
    }
    stats.lastActiveDate = today;
    return stats;
  }
  function recordSession(type) {
    const stats = getStats();
    stats.sessions += 1;
    touchStreak(stats);
    stats.weekly[todayISO()] = (stats.weekly[todayISO()] || 0) + 1;
    saveStats(stats);
    checkAchievements(stats);
    return stats;
  }
  function recordSpeakingScore(overall) {
    const stats = getStats();
    stats.speakingScoreSum += overall;
    stats.speakingScoreCount += 1;
    saveStats(stats);
  }
  function recordGrammarScore(score) {
    const stats = getStats();
    stats.grammarScoreSum += score;
    stats.grammarScoreCount += 1;
    saveStats(stats);
  }
  function recordWordsLearned(n) {
    const stats = getStats();
    stats.wordsLearned += n;
    saveStats(stats);
    checkAchievements(stats);
  }

  /* ---------------- Achievements ---------------- */
  const ACHIEVEMENT_DEFS = [
    { id: "beginner", name: "Beginner Speaker", desc: "Complete your first speaking session", icon: "mic", test: (s) => s.speakingScoreCount >= 1 },
    { id: "vocab", name: "Vocabulary Master", desc: "Learn 50 words", icon: "book", test: (s) => s.wordsLearned >= 50 },
    { id: "streak7", name: "7-Day Streak", desc: "Practice 7 days in a row", icon: "flame", test: (s) => s.streak >= 7 },
    { id: "grammar", name: "Grammar Expert", desc: "Average grammar score above 85", icon: "check", test: (s) => s.grammarScoreCount >= 5 && (s.grammarScoreSum / s.grammarScoreCount) >= 85 },
  ];
  function checkAchievements(stats) {
    const unlocked = getJSON(KEYS.ACHIEVEMENTS, []);
    let changed = false;
    ACHIEVEMENT_DEFS.forEach((a) => {
      if (!unlocked.includes(a.id) && a.test(stats)) {
        unlocked.push(a.id);
        changed = true;
        toast(`Achievement unlocked: ${a.name}`, "success");
      }
    });
    if (changed) setJSON(KEYS.ACHIEVEMENTS, unlocked);
  }
  function getUnlockedAchievements() {
    return getJSON(KEYS.ACHIEVEMENTS, []);
  }

  /* ---------------- Theme ---------------- */
  function initTheme() {
    const saved = localStorage.getItem(KEYS.THEME) ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", saved);
    updateThemeIcon(saved);
  }
  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(KEYS.THEME, next);
    updateThemeIcon(next);
  }
  function updateThemeIcon(theme) {
    document.querySelectorAll("[data-theme-icon]").forEach((el) => {
      el.innerHTML = theme === "dark" ? ICONS.sun : ICONS.moon;
    });
  }

  const ICONS = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
  };

  /* ---------------- Mobile nav ---------------- */
  function initNav() {
    const toggle = document.querySelector(".nav-toggle");
    const links = document.querySelector(".nav-links");
    if (!toggle || !links) return;
    toggle.addEventListener("click", () => links.classList.toggle("open"));
    links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => links.classList.remove("open")));
  }

  /* ---------------- Toasts ---------------- */
  let toastStack;
  function ensureToastStack() {
    if (!toastStack) {
      toastStack = document.createElement("div");
      toastStack.className = "toast-stack";
      document.body.appendChild(toastStack);
    }
    return toastStack;
  }
  function toast(message, type) {
    type = type || "info";
    const stack = ensureToastStack();
    const el = document.createElement("div");
    el.className = `toast glass ${type}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add("leaving");
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  /* ---------------- Scroll reveal ---------------- */
  function initReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!items.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ---------------- Misc helpers ---------------- */
  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }
  function setYear() {
    document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  }
  function debounce(fn, ms) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  /* ---------------- Init on load ---------------- */
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initNav();
    initReveal();
    setYear();
    document.querySelectorAll(".theme-toggle").forEach((btn) => btn.addEventListener("click", toggleTheme));
  });

  /* ---------------- Export ---------------- */
  window.Fluentroa = {
    KEYS,
    getJSON,
    setJSON,
    getStats,
    saveStats,
    recordSession,
    recordSpeakingScore,
    recordGrammarScore,
    recordWordsLearned,
    getUnlockedAchievements,
    ACHIEVEMENT_DEFS,
    toast,
    escapeHtml,
    debounce,
    todayISO,
  };
})();

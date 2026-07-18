/* ==========================================================================
   Fluentroa AI — speech.js
   Web Speech API: Text-to-Speech studio (Tab 1) + Speech-to-Text (Tab 4)
   Only runs its setup on practice.html (guards check for DOM nodes).
   ========================================================================== */

(function () {
  "use strict";
  const { toast, escapeHtml, recordSession, recordSpeakingScore } = window.Fluentroa;

  /* =========================================================
     TEXT TO SPEECH
     ========================================================= */
  const TTS = (function () {
    let voices = [];
    let utterance = null;
    let words = [];
    let isPaused = false;
    let isSpeaking = false;

    function loadVoices() {
      voices = speechSynthesis.getVoices();
      return voices;
    }

    function categorize(voice) {
      const n = voice.name.toLowerCase();
      const lang = voice.lang.toLowerCase();
      const isFemale = /female|zira|samantha|victoria|susan|karen|moira|tessa|fiona|allison|ava|serena/.test(n);
      const isMale = /male|david|daniel|alex|fred|george|james|mark|tom/.test(n);
      const isBritish = lang.includes("gb") || lang.includes("uk");
      const isAmerican = lang.includes("us");
      return { isFemale, isMale, isBritish, isAmerican };
    }

    function populateSelect(selectEl) {
      if (!selectEl) return;
      loadVoices();
      const groups = { "British Accent": [], "American Accent": [], "Male English": [], "Female English": [], "Other": [] };
      const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
      const pool = englishVoices.length ? englishVoices : voices;

      pool.forEach((v) => {
        const c = categorize(v);
        if (c.isBritish) groups["British Accent"].push(v);
        else if (c.isAmerican) groups["American Accent"].push(v);
        else if (c.isFemale) groups["Female English"].push(v);
        else if (c.isMale) groups["Male English"].push(v);
        else groups["Other"].push(v);
      });

      selectEl.innerHTML = "";
      Object.entries(groups).forEach(([label, list]) => {
        if (!list.length) return;
        const og = document.createElement("optgroup");
        og.label = label;
        list.forEach((v) => {
          const opt = document.createElement("option");
          opt.value = v.name;
          opt.textContent = `${v.name} (${v.lang})`;
          og.appendChild(opt);
        });
        selectEl.appendChild(og);
      });

      if (!selectEl.options.length) {
        const opt = document.createElement("option");
        opt.textContent = "Loading voices…";
        selectEl.appendChild(opt);
      }
    }

    function buildReadout(text, readoutEl) {
      words = text.split(/(\s+)/); // keep whitespace tokens for accurate rejoining
      let idx = 0;
      readoutEl.innerHTML = words
        .map((tok) => {
          if (/^\s+$/.test(tok)) return tok;
          const html = `<span class="w" data-start="${idx}" data-end="${idx + tok.length}">${escapeHtml(tok)}</span>`;
          idx += tok.length;
          return html;
        })
        .join("");
    }

    function highlightAt(charIndex, readoutEl) {
      readoutEl.querySelectorAll(".w.speaking").forEach((el) => el.classList.remove("speaking"));
      const span = readoutEl.querySelector(`.w[data-start="${charIndex}"]`) ||
        [...readoutEl.querySelectorAll(".w")].find((el) => {
          const s = +el.dataset.start, e = +el.dataset.end;
          return charIndex >= s && charIndex < e;
        });
      if (span) span.classList.add("speaking");
    }

    function speak(text, config, readoutEl, onEnd) {
      if (!text.trim()) { toast("Type or paste something to read aloud first", "error"); return; }
      speechSynthesis.cancel();
      buildReadout(text, readoutEl);

      utterance = new SpeechSynthesisUtterance(text);
      const voice = voices.find((v) => v.name === config.voiceName);
      if (voice) utterance.voice = voice;
      utterance.rate = config.rate;
      utterance.pitch = config.pitch;
      utterance.volume = config.volume;

      utterance.onboundary = (e) => {
        if (e.name === "word" || e.charIndex !== undefined) highlightAt(e.charIndex, readoutEl);
      };
      utterance.onend = () => {
        isSpeaking = false;
        isPaused = false;
        readoutEl.querySelectorAll(".w.speaking").forEach((el) => el.classList.remove("speaking"));
        if (onEnd) onEnd();
      };
      utterance.onerror = () => { isSpeaking = false; isPaused = false; };

      speechSynthesis.speak(utterance);
      isSpeaking = true;
      isPaused = false;
    }

    function pause() { if (isSpeaking && !isPaused) { speechSynthesis.pause(); isPaused = true; } }
    function resume() { if (isSpeaking && isPaused) { speechSynthesis.resume(); isPaused = false; } }
    function stop() { speechSynthesis.cancel(); isSpeaking = false; isPaused = false; }
    function getState() { return { isSpeaking, isPaused }; }

    return { loadVoices, populateSelect, speak, pause, resume, stop, getState };
  })();

  function initTTSPage() {
    const input = document.getElementById("tts-input");
    const readout = document.getElementById("tts-readout");
    const voiceSelect = document.getElementById("tts-voice");
    const rate = document.getElementById("tts-rate");
    const pitch = document.getElementById("tts-pitch");
    const volume = document.getElementById("tts-volume");
    if (!input || !readout) return;

    const { KEYS } = window.Fluentroa;
    const applySavedDefaults = () => {
      TTS.populateSelect(voiceSelect);
      const savedVoice = localStorage.getItem(KEYS.VOICE);
      if (savedVoice && [...voiceSelect.options].some((o) => o.value === savedVoice)) voiceSelect.value = savedVoice;
    };
    applySavedDefaults();
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = applySavedDefaults;
    }
    const savedSpeed = localStorage.getItem(KEYS.SPEED);
    if (savedSpeed) { rate.value = savedSpeed; }

    const playBtn = document.getElementById("tts-play");
    const pauseBtn = document.getElementById("tts-pause");
    const resumeBtn = document.getElementById("tts-resume");
    const stopBtn = document.getElementById("tts-stop");

    document.getElementById("rate-val").textContent = rate.value;
    document.getElementById("pitch-val").textContent = pitch.value;
    document.getElementById("volume-val").textContent = volume.value;
    rate.addEventListener("input", () => (document.getElementById("rate-val").textContent = rate.value));
    pitch.addEventListener("input", () => (document.getElementById("pitch-val").textContent = pitch.value));
    volume.addEventListener("input", () => (document.getElementById("volume-val").textContent = volume.value));

    playBtn.addEventListener("click", () => {
      TTS.speak(
        input.value,
        { voiceName: voiceSelect.value, rate: +rate.value, pitch: +pitch.value, volume: +volume.value },
        readout,
        () => recordSession("tts")
      );
    });
    pauseBtn.addEventListener("click", () => TTS.pause());
    resumeBtn.addEventListener("click", () => TTS.resume());
    stopBtn.addEventListener("click", () => TTS.stop());

    document.addEventListener("keydown", (e) => {
      if (!document.getElementById("panel-tts")?.classList.contains("active")) return;
      if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
      if (e.code === "Space") { e.preventDefault(); TTS.getState().isSpeaking ? TTS.pause() : playBtn.click(); }
    });
  }

  /* =========================================================
     SPEECH TO TEXT — Speaking Practice
     ========================================================= */
  function initSpeakingPractice() {
    const micBtn = document.getElementById("mic-btn");
    const micStatus = document.getElementById("mic-status");
    const transcriptBox = document.getElementById("transcript-box");
    const wave = document.getElementById("mic-wave");
    const resultsCard = document.getElementById("speaking-results");
    if (!micBtn) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      micStatus.textContent = "Speech recognition isn't supported in this browser. Try Chrome or Edge.";
      micBtn.disabled = true;
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    let recording = false;
    let finalTranscript = "";
    let startTime = null;

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += chunk + " ";
        else interim += chunk;
      }
      transcriptBox.textContent = (finalTranscript + interim).trim() || "Listening…";
    };

    recognition.onerror = (e) => {
      if (e.error === "no-speech") return;
      toast("Microphone error: " + e.error, "error");
      stopRecording();
    };

    recognition.onend = () => {
      if (recording) {
        // auto-restart if user hasn't manually stopped (handles browser auto-timeout)
        try { recognition.start(); } catch (e) { /* already started */ }
      }
    };

    function startRecording() {
      finalTranscript = "";
      transcriptBox.textContent = "Listening…";
      resultsCard.innerHTML = emptyResultsState();
      try { recognition.start(); } catch (e) { /* ignore double-start */ }
      recording = true;
      startTime = Date.now();
      micBtn.classList.add("recording");
      micStatus.textContent = "Listening — tap again to finish";
      wave.classList.remove("paused");
    }

    async function stopRecording() {
      recording = false;
      recognition.stop();
      micBtn.classList.remove("recording");
      wave.classList.add("paused");
      micStatus.textContent = "Analyzing your speech…";

      const durationSec = Math.max(1, (Date.now() - startTime) / 1000);
      const text = finalTranscript.trim();
      if (!text) {
        micStatus.textContent = "No speech detected — tap the mic and try again";
        return;
      }
      await analyzeSpeech(text, durationSec);
      micStatus.textContent = "Tap the mic to practice again";
    }

    micBtn.addEventListener("click", () => (recording ? stopRecording() : startRecording()));

    async function analyzeSpeech(text, durationSec) {
      resultsCard.innerHTML = `<div class="empty-state"><div class="spinner" style="margin:0 auto 14px"></div><p>AI is scoring your fluency, grammar, vocabulary and confidence…</p></div>`;
      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const wpm = Math.round((wordCount / durationSec) * 60);

      try {
        const scores = await window.FluentroaGroq.askGroqJSON(
          `A learner said this out loud (transcribed via speech recognition): "${text}"\nTheir speaking pace was ${wpm} words per minute over ${durationSec.toFixed(1)} seconds.\nScore their spoken English on 4 dimensions from 0-100: fluency, grammar, confidence, vocabulary. Confidence should reflect sentence completeness, filler-word usage, and assertiveness of phrasing (not audio tone, since you only have text).`,
          `You are an expert spoken-English evaluator for language learners. Be encouraging but honest.
Return only a JSON object exactly like: {"fluency":number,"grammar":number,"confidence":number,"vocabulary":number,"overall":number,"feedback":["tip1","tip2","tip3"]} with all scores 0-100 and 3 short actionable feedback tips.`
        );

        const overall = Math.round(scores.overall ?? (scores.fluency + scores.grammar + scores.confidence + scores.vocabulary) / 4);
        renderScores({
          fluency: Math.round(scores.fluency),
          grammar: Math.round(scores.grammar),
          confidence: Math.round(scores.confidence),
          vocabulary: Math.round(scores.vocabulary),
          overall,
          feedback: scores.feedback || [],
        });

        recordSpeakingScore(overall);
        recordSession("speaking");
        saveSpeechHistory({ text, wpm, overall, date: new Date().toISOString() });
      } catch (err) {
        window.FluentroaGroq.handleGroqError(err);
        resultsCard.innerHTML = emptyResultsState("Couldn't score that attempt — try again.");
      }
    }

    function saveSpeechHistory(entry) {
      const { KEYS, getJSON, setJSON } = window.Fluentroa;
      const hist = getJSON(KEYS.HISTORY, []);
      hist.unshift(entry);
      setJSON(KEYS.HISTORY, hist.slice(0, 30));
    }

    function ring(id, value, color) {
      const r = 34, c = 2 * Math.PI * r;
      const offset = c - (value / 100) * c;
      return `
        <div class="score-item">
          <div class="score-ring">
            <svg viewBox="0 0 84 84">
              <circle class="track" cx="42" cy="42" r="${r}"></circle>
              <circle class="fill" cx="42" cy="42" r="${r}" stroke="${color}" stroke-dasharray="${c}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <div class="val">${value}</div>
          </div>
          <span class="label">${id}</span>
        </div>`;
    }

    function renderScores(s) {
      resultsCard.innerHTML = `
        <div class="scores-grid">
          ${ring("Fluency", s.fluency, "var(--primary)")}
          ${ring("Grammar", s.grammar, "var(--secondary)")}
          ${ring("Confidence", s.confidence, "var(--accent)")}
          ${ring("Vocabulary", s.vocabulary, "var(--primary)")}
        </div>
        <div class="score-overall">
          <div class="big">${s.overall}<span style="font-size:1.1rem">/100</span></div>
          <span>Overall speaking score</span>
        </div>
        ${s.feedback.length ? `<ul class="feedback-list">${s.feedback.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>` : ""}
      `;
    }

    function emptyResultsState(msg) {
      return `<div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>
        <p>${msg || "Record yourself speaking and your AI scorecard will appear here."}</p>
      </div>`;
    }

    resultsCard.innerHTML = emptyResultsState();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTTSPage();
    initSpeakingPractice();
  });

  window.FluentroaSpeech = { TTS };
})();

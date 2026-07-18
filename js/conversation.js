/* ==========================================================================
   Fluentroa AI — conversation.js
   AI Conversation practice (Practice Tab 5)
   ========================================================================== */

(function () {
  "use strict";
  const { toast, escapeHtml, recordSession } = window.Fluentroa;

  const PERSONAS = {
    teacher: {
      label: "English Teacher",
      system: `You are a warm, encouraging English teacher having a conversation with a learner to help them practice.
Keep replies natural and conversational (2-4 sentences), ask a follow-up question to keep the conversation going,
and gently correct any grammar or word-choice mistakes in the learner's last message.`,
    },
    interviewer: {
      label: "Interviewer",
      system: `You are a professional job interviewer conducting a mock interview in English to help the learner practice.
Ask realistic interview questions one at a time, stay in character, and gently note any grammar or phrasing
mistakes in the learner's last answer so they can improve for a real interview.`,
    },
    friend: {
      label: "Friend",
      system: `You are a friendly, casual native-English-speaking friend chatting with the learner to help them
practice everyday conversational English. Keep it light and natural, and gently point out any mistakes
in their last message in a supportive, non-judgmental way.`,
    },
  };

  function init() {
    const chatWindow = document.getElementById("chat-window");
    const chatInput = document.getElementById("chat-input");
    const sendBtn = document.getElementById("chat-send");
    const personaBtns = document.querySelectorAll(".persona-btn");
    if (!chatWindow || !chatInput) return;

    let currentPersona = "teacher";
    let history = []; // { role: 'user'|'assistant', content: string }

    function resetChat() {
      history = [];
      chatWindow.innerHTML = "";
      addMessage("ai", openingLine(currentPersona));
    }

    function openingLine(key) {
      return {
        teacher: "Hi! I'm your English teacher for today. Tell me a little about your day, and I'll help you polish your English as we go.",
        interviewer: "Good morning. Thanks for coming in today — let's begin. Can you start by telling me a little about yourself?",
        friend: "Hey! Good to see you. What have you been up to lately?",
      }[key];
    }

    personaBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        personaBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentPersona = btn.dataset.persona;
        resetChat();
      });
    });

    function addMessage(role, text, note) {
      const div = document.createElement("div");
      div.className = `msg ${role}`;
      div.innerHTML = `${escapeHtml(text)}${note ? `<span class="note">💡 ${escapeHtml(note)}</span>` : ""}`;
      chatWindow.appendChild(div);
      chatWindow.scrollTop = chatWindow.scrollHeight;
      return div;
    }

    function addTyping() {
      const div = document.createElement("div");
      div.className = "msg ai";
      div.id = "typing-indicator";
      div.innerHTML = `<span class="dot-typing"><span></span><span></span><span></span></span>`;
      chatWindow.appendChild(div);
      chatWindow.scrollTop = chatWindow.scrollHeight;
    }
    function removeTyping() {
      document.getElementById("typing-indicator")?.remove();
    }

    async function send() {
      const text = chatInput.value.trim();
      if (!text) return;
      addMessage("user", text);
      chatInput.value = "";
      chatInput.disabled = true;
      sendBtn.disabled = true;
      addTyping();

      try {
        const persona = PERSONAS[currentPersona];
        const data = await window.FluentroaGroq.askGroqJSON(
          text,
          `${persona.system}\nReturn only a JSON object: {"reply": string (your in-character response), "correction": string or null (a short note on any mistake in the learner's message, or null if it was correct)}.`,
          { history: history.slice(-8) }
        );

        removeTyping();
        addMessage("ai", data.reply, data.correction);
        history.push({ role: "user", content: text });
        history.push({ role: "assistant", content: data.reply });
        recordSession("conversation");
      } catch (err) {
        removeTyping();
        window.FluentroaGroq.handleGroqError(err);
      } finally {
        chatInput.disabled = false;
        sendBtn.disabled = false;
        chatInput.focus();
      }
    }

    sendBtn.addEventListener("click", send);
    chatInput.addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });

    resetChat();
  }

  document.addEventListener("DOMContentLoaded", init);
})();

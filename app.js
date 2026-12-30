"use strict";
/* ============================================================
   BOOKING EMAIL CONFIG — activate real email in ~1 minute:
   Option A (recommended, no backend): create a free access key at
   https://web3forms.com (enter the owner's email, key arrives by
   email), then paste it into WEB3FORMS_ACCESS_KEY below.
   Option B: set OWNER_EMAIL and BOOKING_EMAIL_ENDPOINT to a
   FormSubmit AJAX endpoint: "https://formsubmit.co/ajax/YOUR_EMAIL"
   (first submission sends an activation email to that inbox).
   Until one is set, the demo does NOT fake sending: it prepares a
   prefilled mailto: draft and says so in the UI.
   ============================================================ */
const OWNER_EMAIL = "";               // e.g. "bookings@yourbusiness.com"
const WEB3FORMS_ACCESS_KEY = "";      // paste free key from web3forms.com
const BOOKING_EMAIL_ENDPOINT = "";    // or a FormSubmit/custom endpoint URL

const SCENARIOS = {
  restaurant: {
    biz: "Bella Italia — Restaurant", short: "Bella Italia", type: "restaurant",
    greet: "Hi hi! Thanks so much for calling Bella Italia, I'm Mia. Haha, you caught us right before the dinner rush — perfect timing. I can book a table, sort a takeaway, or answer questions. What can I do for you?",
    services: ["Table for two", "Table for four", "Family table for six", "Takeaway order"],
    serviceKeys: [["table for two", "Table for two"], ["table for 2", "Table for two"], ["two people", "Table for two"], ["table for four", "Table for four"], ["table for 4", "Table for four"], ["four people", "Table for four"], ["family", "Family table for six"], ["six", "Family table for six"], ["takeaway", "Takeaway order"], ["take away", "Takeaway order"], ["table", "Table for two"]],
    serviceQ: "Ooh, lovely. What are we booking — a cosy table for two, something bigger for the family, or a takeaway?",
    times: ["Today 7:00 PM", "Today 8:30 PM", "Tomorrow 7:30 PM"],
    confirm: (s) => `Yay, done! Haha, that was easy. ${s.name}, your ${s.service.toLowerCase()} is reserved for ${s.time}. I've got you all locked in.`,
  },
  clinic: {
    biz: "BrightSmile Dental — Clinic", short: "BrightSmile Dental", type: "dental clinic",
    greet: "Hello hello, thanks for calling BrightSmile Dental, I'm Mia. Don't worry, I'll make this quick and painless — well, the booking part, anyway. Haha. I can book an appointment or answer treatment questions. How can I help?",
    services: ["Check-up & clean", "Tooth pain visit", "Whitening consult", "Braces consult"],
    serviceKeys: [["check", "Check-up & clean"], ["clean", "Check-up & clean"], ["pain", "Tooth pain visit"], ["hurt", "Tooth pain visit"], ["whiten", "Whitening consult"], ["brace", "Braces consult"], ["appointment", "Check-up & clean"], ["checkup", "Check-up & clean"], ["dental", "Check-up & clean"]],
    serviceQ: "Of course, no problem at all. Is it a check-up and clean, tooth pain, whitening, or braces you're after?",
    times: ["Tomorrow 10:00 AM", "Tomorrow 3:30 PM", "Friday 11:00 AM"],
    confirm: (s) => `Perfect, all booked! ${s.name}, your ${s.service.toLowerCase()} is set for ${s.time}. Just pop in ten minutes early, okay?`,
  },
  salon: {
    biz: "Glow Studio — Salon", short: "Glow Studio", type: "salon",
    greet: "Hey hey, thanks for calling Glow Studio, I'm Mia. Ooh, someone's treating themselves — I love it. Haha. I can book your appointment or talk services and prices. What are we doing today?",
    services: ["Haircut & finish", "Balayage colour", "Manicure", "Bridal trial"],
    serviceKeys: [["haircut", "Haircut & finish"], ["hair cut", "Haircut & finish"], ["balayage", "Balayage colour"], ["colour", "Balayage colour"], ["color", "Balayage colour"], ["manicure", "Manicure"], ["nails", "Manicure"], ["bridal", "Bridal trial"], ["bride", "Bridal trial"], ["hair", "Haircut & finish"]],
    serviceQ: "Lovely choice. Are we thinking haircut, balayage colour, manicure, or a bridal trial?",
    times: ["Today 4:00 PM", "Tomorrow 12:00 PM", "Saturday 2:00 PM"],
    confirm: (s) => `Yay, you're in! ${s.name}, your ${s.service.toLowerCase()} is booked for ${s.time}. We can't wait to see you.`,
  },
};

const $ = (id) => document.getElementById(id);
const els = {
  biz: $("bizName"), status: $("callStatus"), timer: $("callTimer"), orb: $("orb"), orbIcon: $("orbIcon"),
  line: $("agentLine"), hearing: $("hearingLine"), chips: $("quickReplies"), form: $("replyForm"), input: $("replyInput"),
  mic: $("micBtn"), send: $("sendBtn"), start: $("startBtn"), end: $("endBtn"),
  textDemo: $("textDemoBtn"), voiceError: $("voiceError"), emailStatus: $("emailStatus"),
  transcript: $("transcript"), summary: $("summary"),
};
let scenario = "restaurant", step = "idle", state = {}, timerId = null, seconds = 0;
let speaking = false, listening = false, shouldListen = false, rec = null, micDenied = false;
let finalBuffer = "", silenceTimer = null, emailAsked = false, emailDone = false, emailResult = "";

/* ---------------- Voice: Mia (ElevenLabs SDK) ONLY — no browser TTS ----------------
   Start call = direct ElevenLabs JS SDK session in OUR console (no widget hack).
   SDK: @elevenlabs/client Conversation.startSession({agentId, dynamicVariables,
   onConnect, onDisconnect, onMessage, onModeChange, onError}) — option names
   verified against @elevenlabs/client@1.45.0 types (dynamicVariables camelCase).
   Text demo is text-only: speak() only displays text. */
const MIA_AGENT_ID = "agent_4001mb30grvqf1jrqrqafgkjdvng";
const ELEVENLABS_SDK_URL = "https://esm.sh/@elevenlabs/client@1.45.0";
let voiceActive = false;
let voiceState = "idle"; // idle | connecting | active
let voiceConversation = null;
let voiceMode = "listening";
function scenarioVars() {
  const sc = SCENARIOS[scenario];
  return { business_name: sc.short, business_type: sc.type };
}
function showVoiceError(msg) {
  if (els.voiceError) { els.voiceError.textContent = msg; els.voiceError.hidden = false; }
  els.hearing.textContent = msg;
}
function clearVoiceError() {
  if (els.voiceError) { els.voiceError.textContent = ""; els.voiceError.hidden = true; }
}
/* Test hook: tests inject window.__elevenLabsLoader = async () => mockModule. */
async function loadElevenLabs() {
  if (typeof window.__elevenLabsLoader === "function") return window.__elevenLabsLoader();
  return import(ELEVENLABS_SDK_URL);
}
function setVoiceMode(mode) {
  voiceMode = mode;
  speaking = mode === "speaking";
  listening = mode === "listening" && voiceState === "active";
  els.orb.classList.toggle("speaking", speaking);
  els.orb.classList.toggle("listening", listening);
  els.orbIcon.textContent = speaking ? "🗣" : "🎙";
  if (voiceState === "active") {
    els.hearing.textContent = speaking
      ? "🗣 Mia is speaking… (you can interrupt, like a real call)"
      : "🎙 Mia is listening — just talk.";
  }
}
function setVoiceConnectedUI() {
  voiceState = "active"; voiceActive = true;
  seconds = 0; els.timer.textContent = "00:00";
  clearInterval(timerId);
  timerId = setInterval(() => {
    seconds++;
    els.timer.textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }, 1000);
  els.start.disabled = true; els.end.disabled = false;
  els.status.textContent = "Connected · Mia (ElevenLabs) · " + SCENARIOS[scenario].biz;
  els.line.textContent = "You're talking to Mia at " + SCENARIOS[scenario].short + " — just speak naturally, like a real call.";
  setLead("status", "On voice call with Mia…");
  setVoiceMode("listening");
}
function resetVoiceUI(status, line) {
  voiceState = "idle"; voiceActive = false; voiceConversation = null;
  speaking = false; listening = false;
  clearInterval(timerId);
  els.start.disabled = false; els.end.disabled = true;
  els.orb.classList.remove("speaking", "listening"); els.orbIcon.textContent = "📞";
  if (status) els.status.textContent = status;
  if (line) els.line.textContent = line;
}
function failVoiceStart(msg) {
  const conv = voiceConversation; voiceConversation = null;
  if (conv && typeof conv.endSession === "function") { try { conv.endSession(); } catch (_) {} }
  resetVoiceUI("Voice call could not start", "Mia's voice call did not connect. Press Start call to retry, or use the text demo (no voice).");
  showVoiceError(msg);
  setLead("status", "Voice call failed — retry");
}
async function startVoiceCall() {
  if (voiceState !== "idle") return;
  // Stop any text demo first so states never overlap.
  if (step !== "idle" && step !== "done") { step = "idle"; stopListening(); clearInterval(timerId);
    els.input.disabled = true; els.send.disabled = true; els.mic.disabled = true; els.chips.innerHTML = ""; }
  clearVoiceError();
  voiceState = "connecting";
  els.start.disabled = true; els.end.disabled = false;
  els.status.textContent = "Opening Mia voice call…";
  els.line.textContent = "Opening Mia (ElevenLabs) — allow microphone access when asked…";
  els.hearing.textContent = "Connecting… this is not connected yet.";
  els.transcript.innerHTML = "";
  // 1) Microphone permission first — clear error if denied, never fake Connected.
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("microphone is not available in this browser (use Chrome/Edge over HTTPS)");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((tr) => tr.stop()); // SDK opens its own mic stream
  } catch (err) {
    if (voiceState !== "connecting") return;
    failVoiceStart("⚠️ Microphone access was blocked — Mia cannot hear you. Allow mic access for this site, then press Start call to retry. (No fallback voice is used.)");
    return;
  }
  if (voiceState !== "connecting") return; // user ended while waiting
  // 2) Load official SDK.
  let Conversation;
  try {
    const sdk = await loadElevenLabs();
    Conversation = sdk && (sdk.Conversation || (sdk.default && sdk.default.Conversation));
    if (!Conversation || typeof Conversation.startSession !== "function") throw new Error("SDK loaded without Conversation.startSession");
  } catch (err) {
    if (voiceState !== "connecting") return;
    failVoiceStart("⚠️ Mia's voice service (ElevenLabs SDK) could not load — check your connection and press Start call to retry.");
    return;
  }
  if (voiceState !== "connecting") return;
  // 3) Direct session; only onConnect may mark us Connected / start timer.
  try {
    voiceConversation = await Conversation.startSession({
      agentId: MIA_AGENT_ID,
      dynamicVariables: scenarioVars(),
      onConnect: () => { if (voiceState === "connecting") setVoiceConnectedUI(); },
      onDisconnect: (details) => {
        if (voiceState === "idle") return;
        const wasConnecting = voiceState === "connecting";
        if (wasConnecting) {
          failVoiceStart("⚠️ Mia's voice call disconnected before connecting" + (details && details.message ? " (" + details.message + ")" : "") + ". Press Start call to retry.");
          return;
        }
        resetVoiceUI("Voice call ended", "Call ended. Press Start call to talk to Mia again, or try the text demo (no voice).");
        els.hearing.textContent = "";
        setLead("status", "Voice call ended");
      },
      onMessage: (props) => {
        if (!props || !props.message) return;
        const who = (props.role === "agent" || props.source === "ai") ? "agent" : "user";
        addMsg(who, props.message);
        if (who === "agent") els.line.textContent = props.message;
        else extractAll(props.message); // live lead capture from caller's words
      },
      onModeChange: (prop) => { if (prop && prop.mode) setVoiceMode(prop.mode); },
      onError: (message) => {
        if (voiceState === "connecting") {
          failVoiceStart("⚠️ Mia's voice call could not start (" + message + "). Press Start call to retry.");
        } else if (voiceState === "active") {
          showVoiceError("⚠️ Voice call error: " + message);
        }
      },
    });
    // startSession resolved but onConnect is the source of truth for Connected.
    if (voiceState === "connecting" && voiceConversation) {
      // Some SDK builds resolve after connect without firing before resolve;
      // give onConnect a brief chance, then treat resolved session as connected
      // ONLY if session object exists (still never on failure paths above).
      setTimeout(() => { if (voiceState === "connecting" && voiceConversation) setVoiceConnectedUI(); }, 1500);
    }
  } catch (err) {
    if (voiceState === "connecting") {
      failVoiceStart("⚠️ Mia's voice call could not start (" + (err && err.message ? err.message : err) + "). Press Start call to retry.");
    }
  }
}
async function endVoiceCall() {
  const conv = voiceConversation;
  resetVoiceUI("Voice call ended", "Call ended. Press Start call to talk to Mia again, or try the text demo (no voice).");
  els.hearing.textContent = "";
  setLead("status", "Voice call ended");
  if (conv && typeof conv.endSession === "function") {
    try { await conv.endSession(); } catch (_) { /* already ended */ }
  }
}
/* Text demo display only — NEVER speaks with a browser voice. */
function speak(text, mood = "warm", onDone) {
  els.line.textContent = text;
  addMsg("agent", text);
  if (onDone) onDone();
}
function bargeIn() { /* text demo has no agent audio to interrupt */ }

/* ---------------- Real-time listening (auto, interim results, barge-in) ---------------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function startListening() {
  if (!SR || listening || step === "idle" || step === "done") return;
  bargeIn();
  shouldListen = true; finalBuffer = "";
  rec = new SR();
  rec.lang = "en-US"; rec.continuous = true; rec.interimResults = true;
  rec.onstart = () => {
    listening = true;
    els.orb.classList.add("listening"); els.orbIcon.textContent = "🎙";
    els.hearing.textContent = "🎙 Listening… just talk, like a real call.";
    els.mic.classList.add("live");
  };
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalBuffer += t + " "; else interim += t;
    }
    const heard = (finalBuffer + interim).trim();
    if (heard) { els.hearing.textContent = "🎙 Hearing: “" + heard + "”"; els.input.value = heard; }
    clearTimeout(silenceTimer);
    if (finalBuffer.trim()) silenceTimer = setTimeout(flushSpeech, 900);  // pause = end of turn
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      micDenied = true; shouldListen = false;
      els.hearing.textContent = "🎙 Microphone blocked — allow mic access for voice, or just type / tap replies.";
    }
  };
  rec.onend = () => {
    listening = false; els.orb.classList.remove("listening"); els.mic.classList.remove("live");
    if (!speaking) els.orbIcon.textContent = "📞";
    if (shouldListen && !micDenied && step !== "idle" && step !== "done" && !speaking) {
      try { rec.start(); } catch (_) { /* already restarting */ }
    }
  };
  try { rec.start(); } catch (_) { /* already started */ }
}
function stopListening() {
  shouldListen = false; clearTimeout(silenceTimer);
  if (rec && listening) { try { rec.stop(); } catch (_) {} }
  listening = false; els.orb.classList.remove("listening"); els.mic.classList.remove("live");
}
function flushSpeech() {
  const text = finalBuffer.trim();
  finalBuffer = "";
  if (text) { stopListening(); els.hearing.textContent = ""; handleUser(text); }
}
els.mic.onclick = () => {
  if (!SR) { els.hearing.textContent = "🎙 Speech recognition isn't available in this browser (Chrome works best) — typing and quick replies still work."; return; }
  if (listening) { flushSpeech(); stopListening(); }
  else { micDenied = false; startListening(); }
};
els.input.addEventListener("input", () => { if (els.input.value) bargeIn(); });

/* ---------------- Conversation + extraction from real speech ---------------- */
function setLead(key, value) {
  const dd = document.querySelector(`[data-lead="${key}"]`);
  if (dd) dd.textContent = value;
}
function addMsg(who, text) {
  if (els.transcript.querySelector(".muted")) els.transcript.innerHTML = "";
  const div = document.createElement("div");
  div.className = "msg " + who;
  div.innerHTML = `<small>${who === "agent" ? "Mia · AI Agent" : "Caller"}</small>`;
  div.appendChild(document.createTextNode(text));
  els.transcript.appendChild(div);
  els.transcript.scrollTop = els.transcript.scrollHeight;
}
function chips(options) {
  els.chips.innerHTML = "";
  options.forEach((opt) => {
    const b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.textContent = opt;
    b.onclick = () => { bargeIn(); stopListening(); handleUser(opt); };
    els.chips.appendChild(b);
  });
}
function detectIntent(text) {
  const t = text.toLowerCase();
  if (/price|cost|how much|charge|fee/.test(t)) return "Pricing question";
  if (/hour|open|close|where|location|address|parking/.test(t)) return "Info question";
  return "Booking";
}
function extractEmail(text) {
  const spoken = text.toLowerCase().replace(/\s+at\s+/g, "@").replace(/\s+dot\s+/g, ".").replace(/\s+/g, "");
  const m = spoken.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/);
  return m ? m[0] : null;
}
const NAME_STOP = /^(book|booking|here|calling|looking|after|fine|good|okay|ok|sorry|interested|wondering|trying|going|hoping|just|not|sure|happy|ready|available|free|busy|a|an|the|in|at|on|for|to|with|from)$/i;
const WORD_HOURS = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12 };
function extractAll(text) {
  const sc = SCENARIOS[scenario];
  const found = { name: null, service: null, time: null, email: null };
  const t = " " + text.toLowerCase().replace(/[’]/g, "'") + " ";
  const email = extractEmail(text);
  if (email) { found.email = email; state.email = email; setLead("email", email); }
  // Name: "my name is Ahmed", "name's Ahmed", "I'm Ahmed", "I am Ahmed", "this is Ahmed", "call me Ahmed"
  const nameM = text.match(/(?:my name(?:\s+is|'s|s)?|name(?:\s+is|'s)|i\s*am|i'm|this is|call me)\s+([A-Za-z][A-Za-z'-]*)(?:\s+([A-Z][A-Za-z'-]*))?/i);
  if (nameM && !NAME_STOP.test(nameM[1])) {
    let nm = nameM[1];
    if (nameM[2] && !NAME_STOP.test(nameM[2]) && !/^(and|for|at|to|the|a|an|today|tomorrow)$/i.test(nameM[2])) nm += " " + nameM[2];
    found.name = nm.replace(/\b\w/g, (c) => c.toUpperCase());
    state.name = found.name; setLead("name", state.name);
  }
  for (const [key, label] of sc.serviceKeys) {
    if (t.includes(key)) { found.service = label; state.service = label; setLead("service", label); break; }
  }
  // Time: "today at 7pm", "today 7:00 PM", "tomorrow 10am", "Saturday 5pm", "at seven pm", "tomorrow morning"
  const dayRe = "(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)";
  let m = text.match(new RegExp("\\b" + dayRe + "?\\s*(?:at\\s*)?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)\\b", "i"));
  if (!m) {
    const wm = text.match(new RegExp("\\b" + dayRe + "?\\s*(?:at\\s*)?(" + Object.keys(WORD_HOURS).join("|") + ")\\s*(am|pm)\\b", "i"));
    if (wm) m = [wm[0], wm[1], String(WORD_HOURS[wm[2].toLowerCase()]), null, wm[3]];
  }
  if (m) {
    const day = m[1] ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() + " " : "";
    found.time = (day + m[2] + ":" + (m[3] || "00") + " " + m[4].toUpperCase().replace(/\./g, "")).trim();
  } else {
    const dm = text.match(new RegExp("\\b" + dayRe + "\\s+(morning|afternoon|evening)\\b", "i"));
    if (dm) found.time = dm[1][0].toUpperCase() + dm[1].slice(1).toLowerCase() + " " + dm[2].toLowerCase();
  }
  if (found.time) { state.time = found.time; setLead("time", state.time); }
  return found;
}
function askNext() {
  const sc = SCENARIOS[scenario];
  if (!state.name) { step = "name"; speak("And who am I booking this for? What's your name?", "warm"); chips(["My name is Ahmed", "My name is Sarah"]); }
  else if (!state.service) { step = "service"; speak(`Thanks, ${state.name}! ${sc.serviceQ}`, "cheerful"); chips(sc.services); }
  else if (!state.time) { step = "time"; speak(`${state.service} — ooh, good choice. What day and time suits you best?`, "warm"); chips(sc.times); }
  else confirmBooking();
}
function confirmBooking() {
  const sc = SCENARIOS[scenario];
  setLead("status", "Booked ✓");
  if (!emailDone) {
    emailAsked = true; step = "email";
    speak(sc.confirm(state) + " Now, want me to email you the booking details? Just say your email address — or say skip, no pressure at all.", "excited");
    chips(["Skip email"]);
  } else {
    step = "closing";
    speak(sc.confirm(state) + " Anything else I can do for you?", "excited");
    chips(["That's all, thank you", "Actually, can I change the time?"]);
  }
}

/* ---------------- Booking email: real send if configured, honest mailto otherwise ---------------- */
function bookingSummaryText() {
  const sc = SCENARIOS[scenario];
  return `New booking at ${sc.biz}\nName: ${state.name || "-"}\nService: ${state.service || "-"}\nPreferred time: ${state.time || "-"}\nCaller email: ${state.email || "-"}\nIntent: ${state.intent || "Booking"}\nCaptured by RingReady AI demo call (${els.timer.textContent}).`;
}
async function sendBookingEmail() {
  const subject = `Booking confirmed — ${state.service} for ${state.name} (${SCENARIOS[scenario].short})`;
  const message = bookingSummaryText();
  try {
    if (WEB3FORMS_ACCESS_KEY) {
      const r = await fetch("https://api.web3forms.com/submit", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: WEB3FORMS_ACCESS_KEY, subject, message, email: state.email || OWNER_EMAIL, name: state.name }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.success) return { sent: true, note: `✅ Booking email sent via Web3Forms${state.email ? " (copy details for " + state.email + ")" : ""}.` };
      return { sent: false, note: "⚠️ Email service rejected the send (" + (j.message || r.status) + "). Nothing was emailed — mailto draft prepared instead." };
    }
    if (BOOKING_EMAIL_ENDPOINT) {
      const r = await fetch(BOOKING_EMAIL_ENDPOINT, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ _subject: subject, message, email: state.email || OWNER_EMAIL, name: state.name, service: state.service, time: state.time }),
      });
      if (r.ok) return { sent: true, note: "✅ Booking email submitted to the configured endpoint." };
      return { sent: false, note: "⚠️ Email endpoint returned " + r.status + ". Nothing was emailed — mailto draft prepared instead." };
    }
  } catch (err) {
    return { sent: false, note: "⚠️ Email send failed (" + err.message + "). Nothing was emailed — mailto draft prepared instead." };
  }
  return { sent: false, note: "📧 Email not sent automatically — no email service is connected to this demo yet. A prefilled email draft is ready below; one tap opens your mail app to send it. (Owner: add a free Web3Forms key in app.js to send automatically.)" };
}
function showMailtoDraft() {
  const to = OWNER_EMAIL || state.email || "";
  const subject = encodeURIComponent(`Booking confirmed — ${state.service} for ${state.name} (${SCENARIOS[scenario].short})`);
  const body = encodeURIComponent(bookingSummaryText());
  const cc = OWNER_EMAIL && state.email ? "&cc=" + encodeURIComponent(state.email) : "";
  const a = document.createElement("a");
  a.className = "btn btn-small mailto-btn";
  a.href = `mailto:${to}?subject=${subject}${cc}&body=${body}`;
  a.textContent = "📧 Open prefilled booking email";
  els.emailStatus.appendChild(document.createElement("br"));
  els.emailStatus.appendChild(a);
}

function handleUser(raw) {
  const text = String(raw || "").trim();
  if (!text || step === "idle" || step === "done") return;
  bargeIn(); stopListening();
  addMsg("user", text);
  els.input.value = ""; els.hearing.textContent = "";
  const sc = SCENARIOS[scenario];
  const intent = detectIntent(text);
  state.intent = intent; setLead("intent", intent);
  const before = { ...state };
  const found = extractAll(text);

  if (step === "email") {
    if (/skip|no thanks|no email|don't|do not/i.test(text) && !state.email) {
      emailDone = true;
      emailResult = "Caller skipped email.";
      els.emailStatus.textContent = "📧 " + emailResult;
      step = "closing";
      speak("No worries at all. Anything else I can help with?", "warm");
      chips(["That's all, thank you", "Actually, can I change the time?"]);
      return;
    }
    if (state.email) {
      emailDone = true;
      step = "closing";
      els.emailStatus.textContent = "📧 Sending booking email…";
      speak(`Perfect, I've got ${state.email}. One sec, sending your booking details now.`, "warm");
      sendBookingEmail().then((res) => {
        emailResult = res.note;
        els.emailStatus.textContent = res.note;
        if (!res.sent) showMailtoDraft();
        setTimeout(() => {
          speak(res.sent
            ? "Done! Your booking email is on its way. Haha, look at us, so organised. Anything else?"
            : "Hmm, honest moment — this demo isn't connected to an email service yet, so I prepared the email draft for you below instead of pretending. Anything else?", "warm");
          chips(["That's all, thank you", "Actually, can I change the time?"]);
        }, 1400);
      });
      return;
    }
    speak("Hmm, I didn't quite catch that email. Say it slowly like, ahmed at gmail dot com — or just say skip.", "calm");
    chips(["Skip email"]);
    return;
  }

  if (step === "closing") {
    if (!emailDone && !/change|different|reschedule|price|cost|how much/i.test(text)) { confirmBooking(); return; }
    if (/change|different|reschedule/i.test(text)) {
      state.time = ""; setLead("time", "—");
      step = "time";
      speak("Of course, no problem at all. What time works better for you?", "warm");
      chips(sc.times);
    } else if (/price|cost|how much/i.test(text)) {
      speak("The team confirms the exact price before your visit, so there are no surprises. Anything else?", "calm");
      chips(["That's all, thank you"]);
    } else {
      speak(`You're so welcome, ${state.name || "friend"}. Thanks for calling ${sc.short} — have a lovely day. Bye bye!`, "cheerful");
      finishCall();
    }
    return;
  }

  if (step === "greet" && intent !== "Booking" && !state.service && !state.time) {
    if (intent === "Pricing question") {
      speak("Good question. Prices depend on exactly what you need, and the team confirms the quote before your visit — no surprises, promise. Shall I book you in while you're here?", "calm");
    } else {
      speak("We're open seven days, and all the details are on our website. But honestly? Booking now takes twenty seconds with me. Haha. Shall we?", "cheerful");
    }
    step = "name"; chips(["Yes, book me in", "My name is Ahmed"]);
    return;
  }
  if (step === "name" && !state.name) {
    const cleaned = text.replace(/^(yes,? book me in|book me in|yes|sure|okay|ok)[,.!]?\s*/i, "").trim();
    if (cleaned && cleaned.length <= 40 && !/book|price|hour/i.test(cleaned)) {
      state.name = cleaned.replace(/[.]/g, "").replace(/\b\w/g, (c) => c.toUpperCase());
      setLead("name", state.name);
    }
  }
  // A time given in the service step ("today at 7pm") is a time, not a service — ask service next.
  if (step === "service" && !state.service && !found.time) { state.service = text; setLead("service", text); }
  if (step === "time" && !state.time && !found.service) { state.time = text; setLead("time", text); }
  if (before.name !== state.name && state.name && step === "greet") { /* name came free-form */ }
  askNext();
}

function startTextDemo() {
  state = {}; seconds = 0; step = "greet"; emailAsked = false; emailDone = false; emailResult = ""; micDenied = false;
  els.transcript.innerHTML = "";
  ["name", "service", "time", "intent", "email"].forEach((k) => setLead(k, "—"));
  setLead("status", "On call…");
  els.emailStatus.textContent = "";
  els.summary.innerHTML = '<p class="muted">Call in progress — summary appears when it ends.</p>';
  els.start.disabled = true; els.end.disabled = false;
  els.input.disabled = false; els.send.disabled = false; els.mic.disabled = false;
  els.status.textContent = "Text demo (no voice) · type or tap replies";
  els.timer.textContent = "00:00";
  clearInterval(timerId);
  timerId = setInterval(() => {
    seconds++;
    els.timer.textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }, 1000);
  speak(SCENARIOS[scenario].greet, "cheerful");
  chips(["I'd like to book", "What are your prices?", "What time do you open?"]);
}
function finishCall() {
  const wasStep = step;
  step = "done";
  clearInterval(timerId);
  stopListening();
  els.hearing.textContent = "";
  els.start.disabled = false; els.end.disabled = true;
  els.input.disabled = true; els.send.disabled = true; els.mic.disabled = true;
  els.status.textContent = "Call ended · summary ready";
  els.chips.innerHTML = "";
  const booked = state.name && state.service && state.time;
  if (!booked) setLead("status", "Lead captured — follow up");
  els.summary.innerHTML = booked
    ? `<p><strong>${state.name}</strong> booked <strong>${state.service}</strong> for <strong>${state.time}</strong> at ${SCENARIOS[scenario].biz}.</p>
       <p class="muted">Intent: ${state.intent || "Booking"} · Duration: ${els.timer.textContent}${state.email ? " · Email: " + state.email : ""}</p>
       <p class="muted">${emailResult || "No booking email requested."}</p>`
    : `<p>Caller enquiry captured at ${SCENARIOS[scenario].biz}${state.name ? " from <strong>" + state.name + "</strong>" : ""}.</p>
       <p class="muted">Duration: ${els.timer.textContent} · Next step: team follow-up. (Demo summary.)</p>`;
  return wasStep;
}
els.start.onclick = startVoiceCall;
if (els.textDemo) els.textDemo.onclick = () => {
  if (voiceState !== "idle") endVoiceCall();  // never let a voice state block the text demo
  startTextDemo();
};
els.end.onclick = () => {
  if (voiceState !== "idle") { endVoiceCall(); return; }
  bargeIn();
  const booked = state.name && state.service && state.time;
  if (booked && !emailDone && step !== "idle" && step !== "done") {
    if (step === "email") { emailDone = true; emailResult = emailResult || "Caller ended call at email step."; finishCall(); return; }
    confirmBooking(); return;  // ask email before summary, never skip it
  }
  finishCall();
};
els.form.onsubmit = (e) => { e.preventDefault(); handleUser(els.input.value); };
document.querySelectorAll(".tab").forEach((tab) => {
  tab.onclick = () => {
    if (voiceState !== "idle" || (step !== "idle" && step !== "done")) return;
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    scenario = tab.dataset.scenario;
    els.biz.textContent = SCENARIOS[scenario].biz;
    els.line.textContent = "Press “Start call” to talk to Mia (ElevenLabs voice) at " + SCENARIOS[scenario].short + ".";
  };
});
/* Waveform */
const ctx = $("wave").getContext("2d");
let t = 0;
(function draw() {
  t += 0.045;
  const { width: w, height: h } = $("wave");
  ctx.clearRect(0, 0, w, h);
  const amp = speaking ? 34 : listening ? 24 : step !== "idle" && step !== "done" ? 14 : 6;
  for (let i = 0; i < 56; i++) {
    const x = (i / 56) * w;
    const y = Math.abs(Math.sin(t + i * 0.55)) * amp * (0.4 + Math.random() * 0.6) + 3;
    ctx.fillStyle = listening ? "#7c6cff" : i % 5 === 0 ? "#7c6cff" : "#22d3a5";
    ctx.beginPath();
    ctx.roundRect(x, h / 2 - y, 5, y * 2, 3);
    ctx.fill();
  }
  requestAnimationFrame(draw);
})();
/* Scroll reveal */
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

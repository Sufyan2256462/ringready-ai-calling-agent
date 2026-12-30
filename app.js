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
    biz: "Bella Italia — Restaurant", short: "Bella Italia",
    greet: "Hi hi! Thanks so much for calling Bella Italia, I'm Mia. Haha, you caught us right before the dinner rush — perfect timing. I can book a table, sort a takeaway, or answer questions. What can I do for you?",
    services: ["Table for two", "Table for four", "Family table for six", "Takeaway order"],
    serviceKeys: [["table for two", "Table for two"], ["table for 2", "Table for two"], ["two people", "Table for two"], ["table for four", "Table for four"], ["table for 4", "Table for four"], ["four people", "Table for four"], ["family", "Family table for six"], ["six", "Family table for six"], ["takeaway", "Takeaway order"], ["take away", "Takeaway order"], ["table", "Table for two"]],
    serviceQ: "Ooh, lovely. What are we booking — a cosy table for two, something bigger for the family, or a takeaway?",
    times: ["Today 7:00 PM", "Today 8:30 PM", "Tomorrow 7:30 PM"],
    confirm: (s) => `Yay, done! Haha, that was easy. ${s.name}, your ${s.service.toLowerCase()} is reserved for ${s.time}. I've got you all locked in.`,
  },
  clinic: {
    biz: "BrightSmile Dental — Clinic", short: "BrightSmile Dental",
    greet: "Hello hello, thanks for calling BrightSmile Dental, I'm Mia. Don't worry, I'll make this quick and painless — well, the booking part, anyway. Haha. I can book an appointment or answer treatment questions. How can I help?",
    services: ["Check-up & clean", "Tooth pain visit", "Whitening consult", "Braces consult"],
    serviceKeys: [["check", "Check-up & clean"], ["clean", "Check-up & clean"], ["pain", "Tooth pain visit"], ["hurt", "Tooth pain visit"], ["whiten", "Whitening consult"], ["brace", "Braces consult"], ["appointment", "Check-up & clean"], ["checkup", "Check-up & clean"], ["dental", "Check-up & clean"]],
    serviceQ: "Of course, no problem at all. Is it a check-up and clean, tooth pain, whitening, or braces you're after?",
    times: ["Tomorrow 10:00 AM", "Tomorrow 3:30 PM", "Friday 11:00 AM"],
    confirm: (s) => `Perfect, all booked! ${s.name}, your ${s.service.toLowerCase()} is set for ${s.time}. Just pop in ten minutes early, okay?`,
  },
  salon: {
    biz: "Glow Studio — Salon", short: "Glow Studio",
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
  mic: $("micBtn"), send: $("sendBtn"), start: $("startBtn"), end: $("endBtn"), voice: $("voiceToggle"),
  autoListen: $("autoListenToggle"), voicePicker: $("voicePicker"), emailStatus: $("emailStatus"),
  transcript: $("transcript"), summary: $("summary"),
};
let scenario = "restaurant", step = "idle", state = {}, timerId = null, seconds = 0;
let speaking = false, listening = false, shouldListen = false, rec = null, micDenied = false;
let finalBuffer = "", silenceTimer = null, emailAsked = false, emailDone = false, emailResult = "";

/* ---------------- Voice: pick the most natural female voice available ---------------- */
const FEMALE_PREFS = [
  /google uk english female/i, /microsoft aria/i, /microsoft jenny/i, /microsoft natasha/i,
  /microsoft sonia/i, /microsoft libby/i, /samantha/i, /microsoft zira/i, /google us english/i,
  /karen/i, /moira/i, /tessa/i, /fiona/i, /veena/i, /female/i, /zira/i, /aria/i, /jenny/i,
];
function voiceScore(v) {
  let s = 0;
  FEMALE_PREFS.forEach((re, i) => { if (re.test(v.name)) s += (FEMALE_PREFS.length - i) * 10; });
  if (/^en[-_]GB/i.test(v.lang)) s += 6; else if (/^en[-_]US/i.test(v.lang)) s += 5; else if (/^en/i.test(v.lang)) s += 3;
  if (/natural|neural|online/i.test(v.name)) s += 8;
  if (/male|david|daniel|alex|fred|george|ryan|christopher|eric|guy/i.test(v.name) && !/female/i.test(v.name)) s -= 60;
  return s;
}
function englishVoices() {
  if (!("speechSynthesis" in window)) return [];
  return speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a));
}
function chosenVoice() {
  const list = englishVoices();
  if (!list.length) return null;
  const saved = els.voicePicker && els.voicePicker.value;
  return list.find((v) => v.name === saved) || list[0];
}
function fillVoicePicker() {
  if (!els.voicePicker) return;
  const list = englishVoices();
  if (!list.length) { els.voicePicker.innerHTML = "<option value=\"\">Default female voice (browser)</option>"; els.voicePicker.value = ""; return; }
  const saved = localStorage.getItem("ringready-voice");
  els.voicePicker.innerHTML = "";
  list.slice(0, 14).forEach((v, i) => {
    const o = document.createElement("option");
    o.value = v.name;
    o.textContent = (i === 0 ? "★ " : "") + v.name.replace(/^Microsoft |^Google /, "") + " (" + v.lang + ")";
    els.voicePicker.appendChild(o);
  });
  els.voicePicker.value = list.some((v) => v.name === saved) ? saved : list[0].name;
}
fillVoicePicker();
if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = fillVoicePicker;
if (els.voicePicker) els.voicePicker.onchange = () => {
  localStorage.setItem("ringready-voice", els.voicePicker.value);
  if (step === "idle" || step === "done") speak("Hi! I'm Mia. Haha, how do I sound now? Pick the voice you like best.", "cheerful");
};

/* Expressive speech: chunked sentences with pauses + mood-based rate/pitch */
const MOODS = {
  cheerful: { rate: 1.04, pitch: 1.18 }, excited: { rate: 1.07, pitch: 1.24 },
  warm: { rate: 1.0, pitch: 1.12 }, calm: { rate: 0.96, pitch: 1.06 },
};
function speak(text, mood = "warm", onDone) {
  els.line.textContent = text;
  addMsg("agent", text);
  stopListening();
  if (!els.voice.checked || !("speechSynthesis" in window)) { maybeAutoListen(); if (onDone) onDone(); return; }
  speechSynthesis.cancel();
  const chunks = text.match(/[^.!?…]+[.!?…]+["']?\s*|[^.!?…]+$/g) || [text];
  const v = chosenVoice();
  const m = MOODS[mood] || MOODS.warm;
  speaking = true; els.orb.classList.add("speaking"); els.orbIcon.textContent = "🗣";
  let i = 0;
  const next = () => {
    if (i >= chunks.length) {
      speaking = false; els.orb.classList.remove("speaking"); els.orbIcon.textContent = "📞";
      maybeAutoListen(); if (onDone) onDone(); return;
    }
    const u = new SpeechSynthesisUtterance(chunks[i].trim());
    if (v) { try { u.voice = v; } catch (_) { /* voice vanished; browser default speaks */ } u.lang = v.lang; }
    u.rate = m.rate + (i % 2 ? -0.02 : 0.01);
    u.pitch = m.pitch + (/haha|yay|ooh|lovely/i.test(chunks[i]) ? 0.08 : 0);
    u.onend = () => { i++; setTimeout(next, 180); };       // natural pause between sentences
    u.onerror = () => { i++; next(); };
    speechSynthesis.speak(u);
  };
  next();
}
function bargeIn() {  // user starts talking/typing -> agent stops, like a real call
  if (speaking && "speechSynthesis" in window) {
    speechSynthesis.cancel(); speaking = false;
    els.orb.classList.remove("speaking"); els.orbIcon.textContent = "📞";
  }
}

/* ---------------- Real-time listening (auto, interim results, barge-in) ---------------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function maybeAutoListen() {
  if (step === "idle" || step === "done" || micDenied || !SR) return;
  if (els.autoListen && !els.autoListen.checked) return;
  startListening();
}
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

function startCall() {
  state = {}; seconds = 0; step = "greet"; emailAsked = false; emailDone = false; emailResult = ""; micDenied = false;
  els.transcript.innerHTML = "";
  ["name", "service", "time", "intent", "email"].forEach((k) => setLead(k, "—"));
  setLead("status", "On call…");
  els.emailStatus.textContent = "";
  els.summary.innerHTML = '<p class="muted">Call in progress — summary appears when it ends.</p>';
  els.start.disabled = true; els.end.disabled = false;
  els.input.disabled = false; els.send.disabled = false; els.mic.disabled = false;
  els.status.textContent = "Connected · simulated line · talk naturally";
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
els.start.onclick = startCall;
els.end.onclick = () => {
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
    if (step !== "idle" && step !== "done") return;
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    scenario = tab.dataset.scenario;
    els.biz.textContent = SCENARIOS[scenario].biz;
    els.line.textContent = "Press “Start call” and Mia will greet you — then just talk.";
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

"use strict";
const SCENARIOS = {
  restaurant: {
    biz: "Bella Italia — Restaurant",
    greet: "Hello, thanks for calling Bella Italia. I can book a table, take a takeaway order, or answer questions. How can I help?",
    services: ["Table for two", "Table for four", "Family table for six", "Takeaway order"],
    serviceQ: "Of course. What would you like to book?",
    times: ["Today 7:00 PM", "Today 8:30 PM", "Tomorrow 7:30 PM"],
    confirm: (s) => `Perfect, ${s.name}. Your ${s.service.toLowerCase()} is reserved for ${s.time}. We'll text a confirmation shortly. Anything else?`,
  },
  clinic: {
    biz: "BrightSmile Dental — Clinic",
    greet: "Hello, thanks for calling BrightSmile Dental. I can book an appointment or answer questions about treatments. How can I help?",
    services: ["Check-up & clean", "Tooth pain visit", "Whitening consult", "Braces consult"],
    serviceQ: "Of course. Which appointment do you need?",
    times: ["Tomorrow 10:00 AM", "Tomorrow 3:30 PM", "Friday 11:00 AM"],
    confirm: (s) => `All set, ${s.name}. Your ${s.service.toLowerCase()} is booked for ${s.time}. Please arrive ten minutes early. Anything else?`,
  },
  salon: {
    biz: "Glow Studio — Salon",
    greet: "Hello, thanks for calling Glow Studio. I can book your appointment or help with services and prices. How can I help?",
    services: ["Haircut & finish", "Balayage colour", "Manicure", "Bridal trial"],
    serviceQ: "Lovely. Which service would you like?",
    times: ["Today 4:00 PM", "Tomorrow 12:00 PM", "Saturday 2:00 PM"],
    confirm: (s) => `Wonderful, ${s.name}. Your ${s.service.toLowerCase()} is booked for ${s.time}. We look forward to seeing you. Anything else?`,
  },
};

const $ = (id) => document.getElementById(id);
const els = {
  biz: $("bizName"), status: $("callStatus"), timer: $("callTimer"), orb: $("orb"), orbIcon: $("orbIcon"),
  line: $("agentLine"), chips: $("quickReplies"), form: $("replyForm"), input: $("replyInput"),
  mic: $("micBtn"), send: $("sendBtn"), start: $("startBtn"), end: $("endBtn"), voice: $("voiceToggle"),
  transcript: $("transcript"), summary: $("summary"),
};
let scenario = "restaurant", step = "idle", state = {}, timerId = null, seconds = 0, speaking = false;

function setLead(key, value) {
  const dd = document.querySelector(`[data-lead="${key}"]`);
  if (dd) dd.textContent = value;
}
function addMsg(who, text) {
  if (els.transcript.querySelector(".muted")) els.transcript.innerHTML = "";
  const div = document.createElement("div");
  div.className = "msg " + who;
  div.innerHTML = `<small>${who === "agent" ? "AI Agent" : "Caller"}</small>`;
  div.appendChild(document.createTextNode(text));
  els.transcript.appendChild(div);
  els.transcript.scrollTop = els.transcript.scrollHeight;
}
function speak(text) {
  els.line.textContent = text;
  addMsg("agent", text);
  if (!els.voice.checked || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.02;
  const v = speechSynthesis.getVoices().find((x) => /en[-_]GB|en[-_]US/i.test(x.lang) && /female|zira|samantha|google uk english female/i.test(x.name))
    || speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
  if (v) u.voice = v;
  u.onstart = () => { speaking = true; els.orb.classList.add("speaking"); els.orbIcon.textContent = "🗣"; };
  u.onend = u.onerror = () => { speaking = false; els.orb.classList.remove("speaking"); els.orbIcon.textContent = "📞"; };
  speechSynthesis.speak(u);
}
function chips(options) {
  els.chips.innerHTML = "";
  options.forEach((opt) => {
    const b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.textContent = opt;
    b.onclick = () => handleUser(opt);
    els.chips.appendChild(b);
  });
}
function detectIntent(text) {
  const t = text.toLowerCase();
  if (/price|cost|how much|charge/.test(t)) return "Pricing question";
  if (/book|appointment|table|reserve|order/.test(t)) return "Booking";
  if (/hour|open|close|where|location|address/.test(t)) return "Info question";
  return "Booking";
}
function handleUser(raw) {
  const text = String(raw || "").trim();
  if (!text || step === "idle" || step === "done") return;
  addMsg("user", text);
  els.input.value = "";
  const sc = SCENARIOS[scenario];
  const intent = detectIntent(text);
  setLead("intent", intent);

  if (step === "greet") {
    if (intent === "Pricing question") {
      speak("Prices depend on the service, and the team confirms the exact quote before your visit — no surprises. Shall I book you in? First, may I take your name?");
    } else if (intent === "Info question") {
      speak("We're open seven days, and the full details are on our website. I can also book you right now. May I take your name?");
    } else {
      speak("Great, I can book that for you. May I take your name first?");
    }
    step = "name"; chips(["My name is Ahmed", "My name is Sarah"]);
  } else if (step === "name") {
    state.name = text.replace(/^(my name is|i am|i'm|this is)\s+/i, "").replace(/[.]/g, "").trim() || text;
    state.name = state.name.charAt(0).toUpperCase() + state.name.slice(1);
    setLead("name", state.name);
    speak(`Thanks, ${state.name}. ${sc.serviceQ}`);
    step = "service"; chips(sc.services);
  } else if (step === "service") {
    const match = sc.services.find((s) => text.toLowerCase().includes(s.toLowerCase().split(" ")[0])) || text;
    state.service = match;
    setLead("service", state.service);
    speak(`${state.service} — noted. Which time suits you best?`);
    step = "time"; chips(sc.times);
  } else if (step === "time") {
    state.time = text;
    setLead("time", state.time);
    setLead("status", "Booked ✓");
    speak(sc.confirm(state));
    step = "closing"; chips(["That's all, thank you", "Actually, can I change the time?"]);
  } else if (step === "closing") {
    if (/change/i.test(text)) {
      speak("No problem. Which of these times works better?");
      step = "time"; chips(sc.times);
    } else {
      speak(`You're welcome, ${state.name}. Thanks for calling ${sc.biz.split(" — ")[0]}. Goodbye!`);
      finishCall();
    }
  }
}
function startCall() {
  state = {}; seconds = 0; step = "greet";
  els.transcript.innerHTML = "";
  ["name", "service", "time", "intent"].forEach((k) => setLead(k, "—"));
  setLead("status", "On call…");
  els.summary.innerHTML = '<p class="muted">Call in progress — summary appears when it ends.</p>';
  els.start.disabled = true; els.end.disabled = false;
  els.input.disabled = false; els.send.disabled = false; els.mic.disabled = false;
  els.status.textContent = "Connected · simulated line";
  els.timer.textContent = "00:00";
  clearInterval(timerId);
  timerId = setInterval(() => {
    seconds++;
    els.timer.textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }, 1000);
  speak(SCENARIOS[scenario].greet);
  chips(["I'd like to book", "What are your prices?", "What time do you open?"]);
}
function finishCall() {
  step = "done";
  clearInterval(timerId);
  els.start.disabled = false; els.end.disabled = true;
  els.input.disabled = true; els.send.disabled = true; els.mic.disabled = true;
  els.status.textContent = "Call ended · summary ready";
  els.chips.innerHTML = "";
  const booked = state.name && state.service && state.time;
  if (!booked) setLead("status", "Lead captured — follow up");
  els.summary.innerHTML = booked
    ? `<p><strong>${state.name}</strong> booked <strong>${state.service}</strong> for <strong>${state.time}</strong> at ${SCENARIOS[scenario].biz}.</p>
       <p class="muted">Intent: booking · Duration: ${els.timer.textContent} · Next step: send confirmation text and add to calendar. (Demo summary — nothing was sent.)</p>`
    : `<p>Caller enquiry captured at ${SCENARIOS[scenario].biz}${state.name ? " from <strong>" + state.name + "</strong>" : ""}.</p>
       <p class="muted">Duration: ${els.timer.textContent} · Next step: team follow-up. (Demo summary — nothing was sent.)</p>`;
}
els.start.onclick = startCall;
els.end.onclick = () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); finishCall(); };
els.form.onsubmit = (e) => { e.preventDefault(); handleUser(els.input.value); };
document.querySelectorAll(".tab").forEach((tab) => {
  tab.onclick = () => {
    if (step !== "idle" && step !== "done") return;
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    scenario = tab.dataset.scenario;
    els.biz.textContent = SCENARIOS[scenario].biz;
    els.line.textContent = "Press “Start call” and the agent will greet you.";
  };
});
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
els.mic.onclick = () => {
  if (!SR) { els.line.textContent = "Speech recognition isn't available in this browser — typing and quick replies still work."; return; }
  const rec = new SR();
  rec.lang = "en-US"; rec.interimResults = false;
  els.orb.classList.add("listening"); els.orbIcon.textContent = "🎙";
  rec.onresult = (e) => handleUser(e.results[0][0].transcript);
  rec.onend = rec.onerror = () => { els.orb.classList.remove("listening"); els.orbIcon.textContent = "📞"; };
  rec.start();
};
/* Waveform */
const ctx = $("wave").getContext("2d");
let t = 0;
(function draw() {
  t += 0.045;
  const { width: w, height: h } = $("wave");
  ctx.clearRect(0, 0, w, h);
  const amp = speaking ? 34 : step !== "idle" && step !== "done" ? 14 : 6;
  for (let i = 0; i < 56; i++) {
    const x = (i / 56) * w;
    const y = Math.abs(Math.sin(t + i * 0.55)) * amp * (0.4 + Math.random() * 0.6) + 3;
    ctx.fillStyle = i % 5 === 0 ? "#7c6cff" : "#22d3a5";
    ctx.beginPath();
    ctx.roundRect(x, h / 2 - y, 5, y * 2, 3);
    ctx.fill();
  }
  requestAnimationFrame(draw);
})();
/* Scroll reveal */
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
if ("speechSynthesis" in window) speechSynthesis.getVoices();

# RingReady AI — AI Calling Agent Demo

Browser-based AI calling/voice agent demo for small businesses (restaurant, clinic, salon), built by Muhammad Sufyan as a build-in-public project.

**Live demo:** https://sufyan2256462.github.io/ringready-ai-calling-agent/

## What it does
- **Start call = real voice call with Mia (ElevenLabs)** — human-like female voice (Jessica, expressive mode), same voice for all three scenarios. The button opens a **direct ElevenLabs JS SDK session** (`@elevenlabs/client` `Conversation.startSession({agentId, dynamicVariables, onConnect, onDisconnect, onMessage, onModeChange, onError})`, loaded from esm.sh) inside our own console — no widget. Microphone permission is requested first; scenario dynamic variables (`business_name`, `business_type`: Bella Italia/restaurant, BrightSmile Dental/dental clinic, Glow Studio/salon) are passed per call; real transcript lines arrive via `onMessage`, speaking/listening mode via `onModeChange`, timer starts only on `onConnect`; End call calls `conversation.endSession()`
- **No browser voice anywhere:** the old speechSynthesis voice and voice picker are removed. If mic is denied, the SDK fails to load, or the session fails, the page shows a clear error with retry — it never silently falls back to a robotic voice
- **Text demo (no voice)** button: the on-page console (typing/quick replies, booking extraction, transcript, lead panel, email step) as a clearly labelled no-voice fallback
- Booking from your actual words: name, service and time are extracted from free-form speech ("Hi, my name is Ahmed, table for two today at 7 pm" books in one turn), lead panel updates live
- **Booking email step:** Mia asks for your email (spoken "ahmed at gmail dot com" works) and sends the booking summary — see activation below
- Live transcript, lead-captured panel and automatic call summary
- Three switchable business scenarios: restaurant, dental clinic, salon
- Premium dark design with motion/scroll reveal, fully responsive

## Activate automatic booking email (1 minute, free)
The demo ships **unconnected** — it never fakes "email sent". Until configured it prepares a prefilled `mailto:` draft and says so in the UI. To send automatically:
1. Go to https://web3forms.com, enter the owner's email, and copy the free access key they email you.
2. Paste it into `WEB3FORMS_ACCESS_KEY` at the top of `app.js` (or set `OWNER_EMAIL` + `BOOKING_EMAIL_ENDPOINT` to a FormSubmit AJAX endpoint `https://formsubmit.co/ajax/YOUR_EMAIL` — first submission sends an activation email to that inbox).
3. Redeploy. Booking summaries then arrive by email in real time, and the UI confirms the actual send result.

## Honest limits
This is a **browser demo** — no phone number is dialled. Mia's voice is ElevenLabs human-like voice AI (agent `agent_4001mb30grvqf1jrqrqafgkjdvng`, public agent ID via official JS SDK, no API key in code), AI-generated, not a recorded person. Free ElevenLabs tier = **15 agent minutes/month**, so demo calls must stay short; a client version needs a paid plan. For scenario personalisation the agent prompt should reference `{{business_name}}` / `{{business_type}}` (the site passes them as dynamic variables on every Start call). A production version connects telephony, the business calendar/CRM, an email service and its knowledge base.

## Run locally
Open `index.html` in a browser, or serve the folder: `python3 -m http.server` (microphone needs localhost or HTTPS).

## Stack
HTML, CSS, vanilla JavaScript, ElevenLabs Conversational AI JS SDK `@elevenlabs/client` (Mia voice), Canvas waveform.

## Competitor research note
Format informed by public AI voice-agent product sites (live demo call, transcript, booking, post-call summary/lead capture) — original design and code, no copied assets, copy or branding.

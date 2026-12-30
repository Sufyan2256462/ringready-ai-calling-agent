# RingReady AI — AI Calling Agent Demo

Browser-based AI calling/voice agent demo for small businesses (restaurant, clinic, salon), built by Muhammad Sufyan as a build-in-public project.

**Live demo:** https://sufyan2256462.github.io/ringready-ai-calling-agent/

## What it does
- Simulated live call UI with animated waveform and call timer
- Agent "Mia" speaks with the most natural **female voice built into your browser** (auto-selected: Google UK English Female, Microsoft Aria/Jenny/Natasha, Samantha, Zira…), with a voice-picker dropdown, expressive script (fillers, soft "haha", pauses between sentences) and mood-based rate/pitch (cheerful greeting, excited confirmation, calm pricing)
- **Real-time conversation:** after Mia speaks, the microphone auto-listens (continuous recognition with live interim captions — "🎙 Hearing: …"); you can interrupt her by talking or typing (barge-in), like a real call. Typing and quick replies always work as fallback; mic denial is handled gracefully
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
This is a **browser demo only** — no real phone call is made. The voice is the browser's best built-in female voice, **not a recorded human**: real laughter, emotion and human-like expression need a voice-AI service (ElevenLabs / Retell / Vapi) with an account and API key. Speech recognition works best in Chrome. A production version connects telephony, a voice-AI model, the business calendar/CRM, an email service and its knowledge base. No API keys or secrets are included.

## Run locally
Open `index.html` in a browser, or serve the folder: `python3 -m http.server` (microphone needs localhost or HTTPS).

## Stack
HTML, CSS, vanilla JavaScript, Web Speech API (speechSynthesis + SpeechRecognition), Canvas waveform.

## Competitor research note
Format informed by public AI voice-agent product sites (live demo call, transcript, booking, post-call summary/lead capture) — original design and code, no copied assets, copy or branding.

# RingReady AI — AI Calling Agent Demo

Browser-based AI calling/voice agent demo for small businesses (restaurant, clinic, salon), built by Muhammad Sufyan as a build-in-public project.

**Live demo:** https://sufyan2256462.github.io/ringready-ai-calling-agent/

## What it does
- Simulated live call UI with animated waveform and call timer
- Agent greets and speaks back using the browser's speech synthesis voice
- Caller can speak (Web Speech recognition where supported), type, or tap quick replies
- Booking flow: intent detection → name → service → preferred time → confirmation
- Live transcript, lead-captured panel and automatic call summary
- Three switchable business scenarios: restaurant, dental clinic, salon
- Premium dark design with motion/scroll reveal, fully responsive

## Honest limits
This is a **browser demo only** — no real phone call is made, no data leaves the device, and no booking is sent anywhere. A production version connects a telephony provider, a voice-AI model, the business calendar/CRM and its knowledge base. No API keys or secrets are used.

## Run locally
Open `index.html` in a browser, or serve the folder: `python3 -m http.server`

## Stack
HTML, CSS, vanilla JavaScript, Web Speech API (speechSynthesis + SpeechRecognition), Canvas waveform.

## Competitor research note
Format informed by public AI voice-agent product sites (live demo call, transcript, booking, post-call summary/lead capture) — original design and code, no copied assets, copy or branding.

# VocaBridge

> **“Every conversation deserves a voice.”**  
> An accessible, multilingual (**English · Telugu · Hindi**) two-device communication platform built with **Next.js 16 + TypeScript + Tailwind CSS + Capacitor Android + PeerJS WebRTC**.

---

## 1. What VocaBridge Does

**One person speaks. The other reads (even in another language). The other types shorthand, taps a picture, or signs. The first person hears a natural voice — with no human relay.**

### Core Features Built
- **3 Ways to Call (with double-ring sound & phone vibration)**:
  1. **QR Code Scan** — 15-minute expiring session token.
  2. **6-Character Code Calling (`callByCode`)** — Type `VB-XXXXXX` (or `XXXXXX`) and tap **Call**.
  3. **Phone-Number Internet Calling (`callByPhoneNumber`)** — Call saved/synced 10-digit phone numbers over the internet via `vb-tel-<digits>` (both devices must have VocaBridge open).
- **Live Captions + Cross-Language Translation (`English` ↔ `తెలుగు` ↔ `हिन्दी`)**:
  - Speaking partner chooses **English / తెలుగు / हिन्दी** (`en-IN`, `te-IN`, `hi-IN`).
  - Receiver can read incoming captions in **Original**, **English**, **తెలుగు**, or **हिन्दी** (instant offline phrase dictionary + online fallback).
  - Automatic Unicode script detection (`te-IN` / `hi-IN` / `en-IN`) ensures typed Telugu or Hindi words are spoken in the exact matching voice.
- **IntentLock (Meaning-Safe Shorthand Expansion)**:
  - Expands shorthand in **Neutral / Polite / Urgent / Friendly** tone while protecting negations, dates, times, and core actions.
  - Mandatory **editable confirm-before-speak** review.
  - Powered by **Google Gemini (`gemini-3.1-flash-lite-preview`)** when running with the Next.js server, with automatic **built-in offline IntentLock** fallback inside the Android APK.
- **Single-Word Smart Options (100% Offline)**:
  - Typing a single word (e.g., `Water`, `Food`, `Medicine`, `Pain`, `Doctor`, `Help`, or any custom word) shows **4 one-tap sentence chips** (*Want*, *Don't want*, *Where?*, *Please bring/Urgent*) in English, Telugu, and Hindi.
- **Optional Video Call + On-Device Gestures (`LiveVideoPanel`)**:
  - Toggle **Video / Video Off** inside **Live Call** with captions displayed directly underneath.
  - Runs the on-device **MediaPipe 21-point hand landmark prototype** (**8 basic signs**: `HELLO`, `THANK_YOU`, `YES`, `NO`, `HELP`, `WATER`, `FOOD`, `WAIT`) with confirm-before-send. *(Honest note: not full ISL translation.)*
- **Direct Messages (WhatsApp-Style, No Call Needed)**:
  - Send & receive text messages once two devices are connected — includes floating notification toast, 2-tone chime, unread badge, and background OS notification.
- **Zero-Typing Accessibility**:
  - **Picture Board** (`All` | `Emergency` | `Everyday` + Sentence Builder), **Quick Phrases**, **ContextPulse** suggested replies, **Emergency Alert**, large text, and **Light / Dark / System** themes.
- **Separate Website & Standalone App UI**:
  - Marketing website (`/`) uses a **Tesser-inspired Light & Dark design** with animated footer wordmark.
  - App (`/app`, `/app/settings`, `/login`) hides website navbar/footer completely, starts with an animated splash → **4-state Auth** (`INITIALIZING` | `UNAUTHENTICATED` | `AUTHENTICATED` | `GUEST`) with **Sign Out as Guest**.

---

## 2. Without Backend vs. With Backend

| Feature | Without Backend (APK / Local) | With Backend (`npm run dev/start` + `.env.local`) |
|---|---|---|
| QR / Code / Phone Internet Calling | **Yes** (PeerJS WebRTC signaling + STUN; both apps must be open) | **Yes** |
| Direct Messages + Notifications | **Yes** (PeerJS DataChannel) | **Yes** |
| Live Captions (EN/TE/HI) | **Yes** (Native Android `SpeechRecognizer` / Web Speech) | **Yes** + optional Deepgram `/api/transcribe` |
| Caption Translation (EN↔TE↔HI) | **Yes** (offline phrases + online GTX fallback) | **Yes** |
| Voice Output (TTS) | **Yes** (Native Android TTS / Browser TTS) | **Yes** + **ElevenLabs** `eleven_multilingual_v2` |
| IntentLock & ContextPulse | **Yes** (Built-in offline engine) | **Yes** + **Gemini** (`gemini-3.1-flash-lite-preview`) |
| Single-Word Smart Options | **Yes** (100% offline) | **Yes** |
| Video + 8-Sign Gesture Prototype | **Yes** (on-device MediaPipe) | **Yes** |
| Google / Email Login | Guest Mode | **Supabase Auth** (when configured) |

---

## 3. Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local` on the machine running the Next.js server (**never** commit `.env.local` to Git and **never** embed secret keys inside the Android APK):

```env
GEMINI_API_KEY=your_google_ai_studio_key
ELEVENLABS_API_KEY=your_elevenlabs_key
DEEPGRAM_API_KEY=your_deepgram_key

# Optional (for Google/Email login & cloud sync)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

---

## 4. API Routes (`src/app/api/`)
- **`POST /api/expand`** — IntentLock shorthand expansion (**Gemini** `gemini-3.1-flash-lite-preview` → optional Anthropic → offline `intentLock.ts`).
- **`POST /api/suggest`** — ContextPulse 3 suggested replies (**Gemini** → optional Anthropic → offline `contextPulse.ts`).
- **`POST /api/tts`** — **ElevenLabs** (`eleven_multilingual_v2` for English, Telugu, Hindi) → native Android / browser TTS fallback.
- **`POST /api/transcribe`** — **Deepgram** (`nova-2`, auto language detection for EN/TE/HI).

---

## 5. Key Project Files
- `src/app/page.tsx` — Marketing website (Light/Dark, 6-group feature showcase, comparison, FAQ).
- `src/app/app/page.tsx` — Main Android/Web Call Studio (Splash, 4-state Auth, 5-tab nav, Live Call, Video, Messages, Captions, Reply/Translate language selectors).
- `src/app/app/settings/page.tsx` — Independent App / Caption / Speech languages, voice controls, Theme selector, **Sign Out as Guest**.
- `src/lib/usePeer.ts` — PeerJS WebRTC audio, optional `video-relay`, `DataConnection`, `startCall` (QR+token), `callByCode` (`VB-XXXXXX`), `callByPhoneNumber` (`vb-tel-<digits>`), `connectForMessages`.
- `src/lib/intentLock.ts` — Offline IntentLock expander, verifier, and `getSingleWordOptions`.
- `src/lib/useTTS.ts` & `src/lib/useSpeechRecognition.ts` — Native-first Android TTS/STT with Unicode script detection (`te-IN` / `hi-IN` / `en-IN`) and lifecycle cleanup.
- `src/lib/translate.ts` — EN ↔ TE ↔ HI caption translator.
- `src/lib/signRecognizer.ts` & `src/components/app/LiveVideoPanel.tsx` — 8-sign MediaPipe hand-landmark prototype.
- `src/components/app/IncomingCallModal.tsx` — Double-ring tone + repeating phone vibration.
- `src/components/app/MessagesPanel.tsx` — Connected-only WhatsApp-style messaging.
- `android/app/src/main/java/com/vocabridge/app/MainActivity.java` — Native Android TTS, continuous STT (with `onPause()`/`destroy()` mic cleanup), contacts, and back-button bridge.

---

## 6. Run, Test & Build Android APK

```powershell
# 1. Install dependencies & run web dev server
npm install
npm run dev

# 2. Run checks (22 core unit tests, ESLint, TypeScript)
npm test
npm run lint
.\node_modules\.bin\tsc --noEmit

# 3. Build standalone Android APK (temporarily move src/app/api out for static export)
# Move src/app/api -> backup, run:
$env:STATIC_EXPORT="true"; npm run build; Remove-Item Env:STATIC_EXPORT
# Restore src/app/api from backup, then:
npx cap sync android
# Set android/app/src/main/assets/public/index.html to redirect to /app.html
cd android; .\gradlew.bat assembleDebug; cd ..
# Copy android/app/build/outputs/apk/debug/app-debug.apk -> VocaBridge-debug.apk

# 4. Always restore the full web build after static export:
npm run build
```

---

## 7. Quick Testing Guide (Two Devices)
1. Install **`VocaBridge-debug.apk`** on both Android phones (or open `http://localhost:3000/app` on laptop + APK on phone).
2. Splash animation plays → **Login** appears → tap **Continue as Guest** and enter a name & 10-digit phone number.
3. **Call**: Scan QR code, **OR** type the 6-char **`VB-XXXXXX`** code, **OR** dial the 10-digit phone number → receiving phone **rings + vibrates**.
4. **Telugu / Hindi Test**:
   - Speaking phone selects **తెలుగు** or **हिन्दी** → speaks → captions appear in Telugu/Hindi on the other phone (or translated via **Translate Captions To**).
   - Replying phone types `Water` (sees 4 1-tap chips in EN/TE/HI), or types Telugu/Hindi text → taps **Speak** → partner hears it in the exact matching language.
5. **IntentLock Test**: Type `appt tmrw 5 dr rao cancel` or `cancel mtg dont resched` → switch tones (`Neutral`, `Polite`, `Urgent`, `Friendly`) → verify **Intent Preserved** badge.
6. **Disconnect Test**: End call → verify the microphone stops immediately with no lingering on/off beeps.

> **Important Android Voice Pack Note:** For offline Telugu/Hindi voice output on Android, ensure Telugu (`te-IN`) and Hindi (`hi-IN`) speech data are installed in **Android Settings → Text-to-speech output → Speech Services by Google**.

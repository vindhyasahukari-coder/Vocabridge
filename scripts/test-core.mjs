import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function loadTsModule(relPath) {
  const abs = path.resolve(relPath);
  const src = fs.readFileSync(abs, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", outputText);
  fn(mod.exports, require, mod);
  return mod.exports;
}

const intentLock = loadTsModule("src/lib/intentLock.ts");
const contextPulse = loadTsModule("src/lib/contextPulse.ts");

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`PASS  ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

// 1. IntentLock runtime tests
test("IntentLock preserves negation ('no pain now med taken 2pm')", () => {
  const expanded = intentLock.expandShorthandLocally("no pain now med taken 2pm", "neutral", "en");
  const analysis = intentLock.analyzeIntentLock("no pain now med taken 2pm", expanded);
  assert.equal(analysis.negationPreserved, true);
  assert.equal(analysis.intentPreserved, true);
  assert.ok(/no|not|don't/i.test(expanded), `Expected negation in: ${expanded}`);
  assert.ok(/2\s*pm/i.test(expanded), `Expected 2pm preserved in: ${expanded}`);
});

test("IntentLock preserves cancel vs reschedule ('cancel mtg dont resched')", () => {
  const expanded = intentLock.expandShorthandLocally("cancel mtg dont resched", "polite", "en");
  const analysis = intentLock.analyzeIntentLock("cancel mtg dont resched", expanded);
  assert.equal(analysis.negationPreserved, true);
  assert.ok(/cancel/i.test(expanded));
  assert.ok(/do not|don't/i.test(expanded));
});

test("IntentLock detects ambiguous shorthand", () => {
  const amb = intentLock.detectAmbiguity("later");
  assert.equal(amb.ambiguous, true);
  assert.ok(amb.clarificationQuestion && amb.clarificationQuestion.length > 5);
});

test("IntentLock flags unsupported additions if injected", () => {
  const analysis = intentLock.analyzeIntentLock(
    "4pm ok",
    "4 PM works for me and I will bring Dr. Sharma from Hyderabad."
  );
  assert.ok(analysis.unsupportedAdditions.length > 0);
  assert.equal(analysis.intentPreserved, false);
});

// 2. ContextPulse runtime tests
test("ContextPulse generates 3 appointment suggestions in English", () => {
  const res = contextPulse.generateContextualSuggestions("Can you attend the meeting at 4 PM?", "en");
  assert.equal(res.length, 3);
  assert.ok(res.some((s) => s.includes("4 PM")));
});

test("ContextPulse generates 3 Telugu suggestions", () => {
  const res = contextPulse.generateContextualSuggestions("మీకు నొప్పి ఉందా?", "te");
  assert.equal(res.length, 3);
});

test("ContextPulse generates 3 Hindi suggestions", () => {
  const res = contextPulse.generateContextualSuggestions("क्या हम समय बदल सकते हैं?", "hi");
  assert.equal(res.length, 3);
});

// 3. Security, Deduplication, Native Bridge & Settings Contract Tests
const usePeerSrc = fs.readFileSync(path.resolve("src/lib/usePeer.ts"), "utf8");
const useTTSSrc = fs.readFileSync(path.resolve("src/lib/useTTS.ts"), "utf8");
const useSttSrc = fs.readFileSync(path.resolve("src/lib/useSpeechRecognition.ts"), "utf8");
const settingsSrc = fs.readFileSync(path.resolve("src/app/app/settings/page.tsx"), "utf8");

test("usePeer enforces strict non-empty token & session expiry validation", () => {
  assert.ok(usePeerSrc.includes("SESSION_TTL_MS"));
  assert.ok(usePeerSrc.includes("Boolean(msg.token) && Boolean(sessionTokenRef.current) && msg.token === sessionTokenRef.current"));
  assert.ok(usePeerSrc.includes("Date.now() > sessionExpiresAtRef.current"));
  assert.ok(!usePeerSrc.includes('if (demoMode) {\n        setPeerState("connected")'));
});

test("usePeer deduplicates DataChannel messages by ID", () => {
  assert.ok(usePeerSrc.includes("seenMessageIdsRef"));
  assert.ok(usePeerSrc.includes("if (seenMessageIdsRef.current.has(msg.id)) return"));
});

test("useTTS skips /api/tts in native Android APK and static export", () => {
  assert.ok(useTTSSrc.includes("!isNativeApk && !isStaticExport"));
  assert.ok(useTTSSrc.includes("__vbOnTtsDone"));
  assert.ok(useTTSSrc.includes("tts-lang-unavailable:"));
  assert.ok(useTTSSrc.includes("window.VocaBridgeTTS.stop()"));
});

test("useSpeechRecognition handles permission denial, unavailable service, and network errors", () => {
  assert.ok(useSttSrc.includes("waiting-permission"));
  assert.ok(useSttSrc.includes("stt-unavailable"));
  assert.ok(useSttSrc.includes("network-error"));
  assert.ok(useSttSrc.includes("speech-timeout"));
});

test("Settings page maintains independent appLang, captionLang, and speechLang", () => {
  assert.ok(settingsSrc.includes("appLang:"));
  assert.ok(settingsSrc.includes("captionLang:"));
  assert.ok(settingsSrc.includes("speechLang:"));
  assert.ok(settingsSrc.includes("isLanguageAvailable"));
});

// 4. Sign-to-Text Prototype Landmark Classification & Temporal Smoothing Tests
const signRecognizer = loadTsModule("src/lib/signRecognizer.ts");

function makeBaseHand(offsetX = 0.5) {
  // 21 landmarks centered around (offsetX, 0.7) with all fingers curled by default
  const pts = Array.from({ length: 21 }, () => ({ x: offsetX, y: 0.65, z: 0 }));
  pts[0] = { x: offsetX, y: 0.8, z: 0 };   // wrist
  pts[2] = { x: offsetX - 0.04, y: 0.72, z: 0 }; // thumb mcp
  pts[4] = { x: offsetX - 0.01, y: 0.68, z: 0 }; // thumb tip curled near palm
  pts[9] = { x: offsetX, y: 0.6, z: 0 };   // middle mcp (scale = 0.2)
  pts[17] = { x: offsetX + 0.05, y: 0.65, z: 0 }; // pinky mcp
  // PIPs at y=0.62, TIPs at y=0.66 (curled closer to wrist than PIP)
  for (const [pip, tip, xOff] of [[6, 8, -0.03], [10, 12, 0], [14, 16, 0.03], [18, 20, 0.06]]) {
    pts[pip] = { x: offsetX + xOff, y: 0.55, z: 0 };
    pts[tip] = { x: offsetX + xOff, y: 0.62, z: 0 };
  }
  return pts;
}

test("SignRecognizer returns no-hand when landmarks are empty", () => {
  const res = signRecognizer.classifyHandLandmarks([], "en");
  assert.equal(res.status, "no-hand");
});

test("SignRecognizer recognizes YES (closed fist) and localizes to Telugu", () => {
  const fist = makeBaseHand();
  const res = signRecognizer.classifyHandLandmarks([fist], "te");
  assert.equal(res.status, "recognized");
  assert.equal(res.signId, "YES");
  assert.equal(res.text, "అవును");
});

test("SignRecognizer recognizes NO (index + middle extended)", () => {
  const twoFingers = makeBaseHand();
  twoFingers[8] = { x: 0.47, y: 0.35, z: 0 };
  twoFingers[12] = { x: 0.5, y: 0.35, z: 0 };
  const res = signRecognizer.classifyHandLandmarks([twoFingers], "en");
  assert.equal(res.status, "recognized");
  assert.equal(res.signId, "NO");
});

test("SignRecognizer returns uncertain for unsupported finger pose (never guesses)", () => {
  const pinkyOnly = makeBaseHand();
  pinkyOnly[20] = { x: 0.56, y: 0.35, z: 0 };
  const res = signRecognizer.classifyHandLandmarks([pinkyOnly], "en");
  assert.equal(res.status, "uncertain");
  assert.equal(res.message, "Sign not recognised. Please try again.");
});

test("TemporalSignBuffer requires >= 4 consistent frames before emitting recognized sign", () => {
  const buf = new signRecognizer.TemporalSignBuffer();
  const fist = makeBaseHand();
  const single = signRecognizer.classifyHandLandmarks([fist], "en");
  assert.equal(buf.push(single).status, "uncertain");
  assert.equal(buf.push(single).status, "uncertain");
  assert.equal(buf.push(single).status, "uncertain");
  const fourth = buf.push(single);
  assert.equal(fourth.status, "recognized");
  assert.equal(fourth.signId, "YES");
});

// 5. Auth State Model & Theme System Contract Tests
const appPageSrc = fs.readFileSync(path.resolve("src/app/app/page.tsx"), "utf8");
const themeSrc = fs.readFileSync(path.resolve("src/components/ThemeProvider.tsx"), "utf8");

test("AppPage uses 4-state auth model and never auto-enters Guest Mode from vb-profile", () => {
  assert.ok(appPageSrc.includes('"INITIALIZING"'));
  assert.ok(appPageSrc.includes('"UNAUTHENTICATED"'));
  assert.ok(appPageSrc.includes('"AUTHENTICATED"'));
  assert.ok(appPageSrc.includes('"GUEST"'));
  assert.ok(!appPageSrc.includes('Boolean(localStorage.getItem("vb-profile"))'));
});

test("ThemeProvider supports light, dark, and system with light as default", () => {
  assert.ok(themeSrc.includes('"light" | "dark" | "system"'));
  assert.ok(themeSrc.includes('return "light"; // Light theme is default'));
});

const translateSrc = fs.readFileSync(path.resolve("src/lib/translate.ts"), "utf8");
test("Translate helper supports offline English, Telugu, and Hindi caption translation", () => {
  assert.ok(translateSrc.includes("translateCaptionText"));
  assert.ok(translateSrc.includes("నమస్కారం"));
  assert.ok(translateSrc.includes("नमस्ते"));
});

test("IntentLock expands hero example 'appt tmrw 5 dr rao cancel' naturally with tone", () => {
  const polite = intentLock.expandShorthandLocally("appt tmrw 5 dr rao cancel", "polite", "en");
  assert.ok(polite.includes("Please cancel my appointment with Dr. Rao tomorrow at 5 PM."));
  const urgent = intentLock.expandShorthandLocally("appt tmrw 5 dr rao cancel", "urgent", "en");
  assert.ok(urgent.startsWith("Urgent:"));
  const check = intentLock.analyzeIntentLock("appt tmrw 5 dr rao cancel", polite);
  assert.strictEqual(check.intentPreserved, true);
});

test("Single-Word Smart Options return positive/negative/question choices in EN, TE, HI", () => {
  const en = intentLock.getSingleWordOptions("Water", "en");
  assert.strictEqual(en.length, 4);
  assert.ok(en.some((o) => o.sentence === "I want water."));
  assert.ok(en.some((o) => o.sentence === "I don't want water."));
  const te = intentLock.getSingleWordOptions("Water", "te");
  assert.ok(te.some((o) => o.sentence.includes("నీళ్ళు")));
  const hi = intentLock.getSingleWordOptions("Water", "hi");
  assert.ok(hi.some((o) => o.sentence.includes("पानी")));
  const movie = intentLock.getSingleWordOptions("Movie", "en");
  assert.ok(movie.some((o) => o.sentence === "Let's watch a movie."));
  assert.ok(movie.every((o) => !o.sentence.includes("Where is the Movie?")));
  const full = intentLock.getSingleWordOptions("Full", "en");
  assert.ok(full.some((o) => o.sentence.includes("stomach") || o.sentence.includes("I am full")));
  assert.ok(full.every((o) => !o.sentence.includes("I want Full.")));
  const custom = intentLock.getSingleWordOptions("Blanket", "en");
  assert.strictEqual(custom.length, 4);
  assert.ok(custom.every((o) => !o.sentence.includes("Where is the")));
  assert.strictEqual(intentLock.getSingleWordOptions("I want water", "en").length, 0);
});

const manifestSrc = fs.readFileSync(path.resolve("android/app/src/main/AndroidManifest.xml"), "utf8");
const mainActivitySrc = fs.readFileSync(path.resolve("android/app/src/main/java/com/vocabridge/app/MainActivity.java"), "utf8");
test("AndroidManifest declares STT/TTS queries, VIBRATE, and native Ringtone bridge", () => {
  assert.ok(manifestSrc.includes("android.speech.RecognitionService"));
  assert.ok(manifestSrc.includes("android.intent.action.TTS_SERVICE"));
  assert.ok(manifestSrc.includes("android.permission.VIBRATE"));
  assert.ok(mainActivitySrc.includes("VocaBridgeRingtone"));
  assert.ok(mainActivitySrc.includes("RingtoneManager.TYPE_RINGTONE"));
});

const ttsRouteSrc = fs.readFileSync(path.resolve("src/app/api/tts/route.ts"), "utf8");
const useTtsSrc2 = fs.readFileSync(path.resolve("src/lib/useTTS.ts"), "utf8");
test("TTS supports Telugu & Hindi via eleven_multilingual_v2 and script detection", () => {
  assert.ok(ttsRouteSrc.includes("eleven_multilingual_v2"));
  assert.ok(ttsRouteSrc.includes("\\u0C00-\\u0C7F"));
  assert.ok(useTtsSrc2.includes("detectScriptBcp47"));
  assert.ok(useTtsSrc2.includes("effectiveLang"));
});

test("IntentLock preserves exact Telugu and Hindi messages with tone", () => {
  const te = intentLock.expandShorthandLocally("నాకు నీళ్ళు కావాలి", "polite", "te");
  assert.ok(te.includes("నీళ్ళు"));
  const hi = intentLock.expandShorthandLocally("मुझे पानी चाहिए", "polite", "hi");
  assert.ok(hi.includes("पानी"));
});

console.log(`\nTotal passed: ${passed}`);

package com.vocabridge.app;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.ContactsContract;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.google.firebase.messaging.FirebaseMessaging;
import org.json.JSONArray;
import org.json.JSONObject;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends BridgeActivity {

    private static final int REQ_CONTACTS = 1001;
    private static final int REQ_MIC = 1002;
    private static final int REQ_CAMERA = 1003;
    private static final int REQ_NOTIFICATIONS = 1004;

    private static WeakReference<MainActivity> currentInstance = new WeakReference<>(null);
    private volatile String pendingCallIntentJson = null;

    public static void onFcmTokenUpdated(String token) {
        MainActivity inst = currentInstance.get();
        if (inst != null && !inst.isActivityDestroyed) {
            inst.emitToWeb("window.__vbOnFcmToken && window.__vbOnFcmToken(" + JSONObject.quote(token) + ")");
        }
    }

    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private SpeechRecognizer speechRecognizer;
    private Ringtone activeRingtone;
    private volatile boolean isActivityDestroyed = false;
    private volatile boolean sttKeepListening = false;
    private String sttActiveLang = "en-IN";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        isActivityDestroyed = false;
        currentInstance = new WeakReference<>(this);
        EdgeToEdge.enable(this);
        VocaBridgeMessagingService.ensureCallChannel(this);
        handleCallIntent(getIntent());
        handleAuthIntent(getIntent());

        tts = new TextToSpeech(this, status -> {
            if (isActivityDestroyed) return;
            ttsReady = (status == TextToSpeech.SUCCESS);
            if (ttsReady && tts != null) {
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                        emitToWeb("window.__vbOnTtsStart && window.__vbOnTtsStart(" + JSONObject.quote(utteranceId) + ")");
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        emitToWeb("window.__vbOnTtsDone && window.__vbOnTtsDone(" + JSONObject.quote(utteranceId) + ")");
                    }

                    @Override
                    @Deprecated
                    public void onError(String utteranceId) {
                        emitToWeb("window.__vbOnTtsError && window.__vbOnTtsError(" + JSONObject.quote(utteranceId) + ", 'tts-error')");
                    }

                    @Override
                    public void onError(String utteranceId, int errorCode) {
                        emitToWeb("window.__vbOnTtsError && window.__vbOnTtsError(" + JSONObject.quote(utteranceId) + ", 'tts-error-" + errorCode + "')");
                    }

                    @Override
                    public void onStop(String utteranceId, boolean interrupted) {
                        emitToWeb("window.__vbOnTtsStop && window.__vbOnTtsStop(" + JSONObject.quote(utteranceId) + ")");
                    }
                });
            }
        });

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new ContactsBridge(), "VocaBridgeContacts");
            this.bridge.getWebView().addJavascriptInterface(new NativeTTSBridge(), "VocaBridgeTTS");
            this.bridge.getWebView().addJavascriptInterface(new NativeSTTBridge(), "VocaBridgeSTT");
            this.bridge.getWebView().addJavascriptInterface(new NativeRingtoneBridge(), "VocaBridgeRingtone");
            this.bridge.getWebView().addJavascriptInterface(new NativePushBridge(), "VocaBridgePush");
            this.bridge.getWebView().addJavascriptInterface(new AppBridge(), "VocaBridgeApp");
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null && !isActivityDestroyed) {
                    bridge.getWebView().evaluateJavascript(
                        "(function(){ return window.__vbOnAndroidBack ? window.__vbOnAndroidBack() : 'unhandled'; })()",
                        result -> {
                            if (result != null && result.contains("unhandled")) {
                                moveTaskToBack(true);
                            }
                        }
                    );
                }
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleCallIntent(intent);
        handleAuthIntent(intent);
    }

    private volatile String pendingOAuthUrl = null;

    private void handleAuthIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if ("vocabridge".equals(data.getScheme()) && "auth-callback".equals(data.getHost())) {
            String fullUrl = data.toString();
            pendingOAuthUrl = fullUrl;
            emitToWeb("window.__vbOnOAuthCallback && window.__vbOnOAuthCallback(" + JSONObject.quote(fullUrl) + ")");
        }
    }

    private void handleCallIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra("vb_call_action");
        if (action == null || action.isEmpty()) return;

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(VocaBridgeMessagingService.CALL_NOTIFICATION_ID);
        }

        if ("decline".equals(action)) {
            stopNativeRingtone();
            pendingCallIntentJson = null;
            return;
        }

        try {
            JSONObject obj = new JSONObject();
            obj.put("action", action);
            obj.put("callerName", intent.getStringExtra("vb_caller_name"));
            obj.put("sessionCode", intent.getStringExtra("vb_session_code"));
            obj.put("callerPeerId", intent.getStringExtra("vb_caller_peer_id"));
            String json = obj.toString();
            pendingCallIntentJson = json;
            emitToWeb("window.__vbOnIncomingCallNotification && window.__vbOnIncomingCallNotification(" + JSONObject.quote(json) + ")");
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onPause() {
        sttKeepListening = false;
        mainHandler.removeCallbacksAndMessages(null);
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
        super.onPause();
    }

    @Override
    public void onDestroy() {
        isActivityDestroyed = true;
        sttKeepListening = false;
        mainHandler.removeCallbacksAndMessages(null);
        stopNativeRingtone();
        ttsReady = false;
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
            tts = null;
        }
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_MIC && grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            emitToWeb("window.__vbOnMicPermissionGranted && window.__vbOnMicPermissionGranted()");
        }
    }

    private void emitToWeb(String jsCall) {
        if (isActivityDestroyed || isFinishing()) return;
        if (this.bridge != null && this.bridge.getWebView() != null) {
            runOnUiThread(() -> {
                if (!isActivityDestroyed && !isFinishing() && this.bridge != null && this.bridge.getWebView() != null) {
                    this.bridge.getWebView().evaluateJavascript(jsCall, null);
                }
            });
        }
    }

    private static String mapSttError(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_NETWORK:
                return "network-error";
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                return "network-timeout";
            case SpeechRecognizer.ERROR_AUDIO:
                return "audio-error";
            case SpeechRecognizer.ERROR_SERVER:
                return "server-error";
            case SpeechRecognizer.ERROR_CLIENT:
                return "client-error";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                return "speech-timeout";
            case SpeechRecognizer.ERROR_NO_MATCH:
                return "no-match";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                return "recognizer-busy";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "permission-denied";
            default:
                return "stt-error-" + error;
        }
    }

    public class ContactsBridge {
        @JavascriptInterface
        public boolean hasPermission() {
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS)
                == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestPermission() {
            runOnUiThread(() -> ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[] { Manifest.permission.READ_CONTACTS },
                REQ_CONTACTS
            ));
        }

        @JavascriptInterface
        public String getContactsJson() {
            JSONArray arr = new JSONArray();
            if (!hasPermission()) return arr.toString();
            Set<String> seen = new HashSet<>();
            Cursor cursor = null;
            try {
                cursor = getContentResolver().query(
                    ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                    new String[] {
                        ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                        ContactsContract.CommonDataKinds.Phone.NUMBER
                    },
                    null,
                    null,
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
                );
                if (cursor != null) {
                    int nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                    int numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                    while (cursor.moveToNext() && arr.length() < 300) {
                        String name = nameIdx >= 0 ? cursor.getString(nameIdx) : "";
                        String num = numIdx >= 0 ? cursor.getString(numIdx) : "";
                        String digits = num != null ? num.replaceAll("[^0-9]", "") : "";
                        if (digits.length() > 10) digits = digits.substring(digits.length() - 10);
                        if (name != null && !name.isEmpty() && digits.length() >= 7 && !seen.contains(digits)) {
                            seen.add(digits);
                            JSONObject obj = new JSONObject();
                            obj.put("name", name);
                            obj.put("phone", digits);
                            arr.put(obj);
                        }
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (cursor != null) cursor.close();
            }
            return arr.toString();
        }
    }

    public class NativeTTSBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return ttsReady && tts != null && !isActivityDestroyed;
        }

        @JavascriptInterface
        public boolean isLanguageAvailable(String bcp47) {
            if (!ttsReady || tts == null || bcp47 == null || bcp47.isEmpty()) return false;
            int res = tts.isLanguageAvailable(Locale.forLanguageTag(bcp47));
            return res >= TextToSpeech.LANG_AVAILABLE;
        }

        @JavascriptInterface
        public void speak(String text, String bcp47, float rate, float pitch) {
            speakWithId("vb-" + System.currentTimeMillis(), text, bcp47, rate, pitch, true);
        }

        @JavascriptInterface
        public void speakWithId(String utteranceId, String text, String bcp47, float rate, float pitch, boolean interrupt) {
            if (!ttsReady || tts == null || isActivityDestroyed) {
                emitToWeb("window.__vbOnTtsError && window.__vbOnTtsError(" + JSONObject.quote(utteranceId) + ", 'tts-not-ready')");
                return;
            }
            if (text == null || text.trim().isEmpty()) return;
            runOnUiThread(() -> {
                if (tts == null || isActivityDestroyed) return;
                Locale locale = Locale.forLanguageTag(bcp47 != null && !bcp47.isEmpty() ? bcp47 : "en-IN");
                int avail = tts.isLanguageAvailable(locale);
                if (avail < TextToSpeech.LANG_AVAILABLE) {
                    emitToWeb("window.__vbOnTtsError && window.__vbOnTtsError(" + JSONObject.quote(utteranceId) + ", " + JSONObject.quote("tts-lang-unavailable:" + locale.toLanguageTag()) + ")");
                    return;
                }
                tts.setLanguage(locale);
                tts.setSpeechRate(rate > 0 ? rate : 1.0f);
                tts.setPitch(pitch > 0 ? pitch : 1.0f);
                int queueMode = interrupt ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
                tts.speak(text, queueMode, null, utteranceId);
            });
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null && !isActivityDestroyed) {
                runOnUiThread(() -> {
                    if (tts != null) tts.stop();
                });
            }
        }
    }

    public class NativeSTTBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return SpeechRecognizer.isRecognitionAvailable(MainActivity.this);
        }

        @JavascriptInterface
        public boolean hasMicPermission() {
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestMicPermission() {
            runOnUiThread(() -> ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[] { Manifest.permission.RECORD_AUDIO },
                REQ_MIC
            ));
        }

        @JavascriptInterface
        public boolean hasCameraPermission() {
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestCameraPermission() {
            runOnUiThread(() -> ActivityCompat.requestPermissions(
                MainActivity.this,
                new String[] { Manifest.permission.CAMERA },
                REQ_CAMERA
            ));
        }

        @JavascriptInterface
        public void startListening(String bcp47) {
            if (isActivityDestroyed) return;
            sttActiveLang = (bcp47 != null && !bcp47.isEmpty()) ? bcp47 : "en-IN";
            if (!hasMicPermission()) {
                sttKeepListening = false;
                requestMicPermission();
                emitToWeb("window.__vbOnSttError && window.__vbOnSttError('mic-permission-required')");
                return;
            }
            if (!isAvailable()) {
                sttKeepListening = false;
                emitToWeb("window.__vbOnSttError && window.__vbOnSttError('stt-unavailable')");
                return;
            }
            sttKeepListening = true;
            startRecognizerOnce();
        }

        private void scheduleRestartIfActive() {
            if (!sttKeepListening || isActivityDestroyed) return;
            mainHandler.removeCallbacksAndMessages(null);
            mainHandler.postDelayed(() -> {
                if (sttKeepListening && !isActivityDestroyed && hasMicPermission()) {
                    startRecognizerOnce();
                }
            }, 350);
        }

        private void startRecognizerOnce() {
            runOnUiThread(() -> {
                if (isActivityDestroyed || !sttKeepListening) return;
                if (speechRecognizer != null) {
                    try {
                        speechRecognizer.cancel();
                        speechRecognizer.destroy();
                    } catch (Exception ignored) {
                    }
                    speechRecognizer = null;
                }
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
                speechRecognizer.setRecognitionListener(new RecognitionListener() {
                    @Override
                    public void onReadyForSpeech(Bundle params) {
                        emitToWeb("window.__vbOnSttState && window.__vbOnSttState('listening')");
                    }
                    @Override
                    public void onBeginningOfSpeech() {
                        emitToWeb("window.__vbOnSttState && window.__vbOnSttState('recognizing')");
                    }
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override
                    public void onEndOfSpeech() {
                        if (!sttKeepListening) {
                            emitToWeb("window.__vbOnSttState && window.__vbOnSttState('idle')");
                        }
                    }
                    @Override
                    public void onError(int error) {
                        boolean recoverable = (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT);
                        if (recoverable && sttKeepListening) {
                            scheduleRestartIfActive();
                            return;
                        }
                        sttKeepListening = false;
                        emitToWeb("window.__vbOnSttState && window.__vbOnSttState('idle')");
                        emitToWeb("window.__vbOnSttError && window.__vbOnSttError(" + JSONObject.quote(mapSttError(error)) + ")");
                    }
                    @Override
                    public void onResults(Bundle results) {
                        if (results != null) {
                            ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                            if (matches != null && !matches.isEmpty()) {
                                String quoted = JSONObject.quote(matches.get(0));
                                emitToWeb("window.__vbOnSttResult && window.__vbOnSttResult(" + quoted + ", true)");
                            }
                        }
                        if (sttKeepListening) {
                            scheduleRestartIfActive();
                        } else {
                            emitToWeb("window.__vbOnSttState && window.__vbOnSttState('idle')");
                        }
                    }
                    @Override
                    public void onPartialResults(Bundle partialResults) {
                        if (partialResults == null) return;
                        ArrayList<String> matches = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (matches != null && !matches.isEmpty()) {
                            String quoted = JSONObject.quote(matches.get(0));
                            emitToWeb("window.__vbOnSttResult && window.__vbOnSttResult(" + quoted + ", false)");
                        }
                    }
                    @Override public void onEvent(int eventType, Bundle params) {}
                });

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, sttActiveLang);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                speechRecognizer.startListening(intent);
            });
        }

        @JavascriptInterface
        public void stopListening() {
            sttKeepListening = false;
            mainHandler.removeCallbacksAndMessages(null);
            if (!isActivityDestroyed) {
                runOnUiThread(() -> {
                    if (speechRecognizer != null) {
                        try {
                            speechRecognizer.cancel();
                            speechRecognizer.destroy();
                        } catch (Exception ignored) {
                        }
                        speechRecognizer = null;
                    }
                    emitToWeb("window.__vbOnSttState && window.__vbOnSttState('idle')");
                });
            }
        }
    }

    private void stopNativeRingtone() {
        runOnUiThread(() -> {
            if (activeRingtone != null) {
                try {
                    if (activeRingtone.isPlaying()) {
                        activeRingtone.stop();
                    }
                } catch (Exception ignored) {
                }
                activeRingtone = null;
            }
        });
    }

    public class NativeRingtoneBridge {
        @JavascriptInterface
        public void startRing() {
            if (isActivityDestroyed) return;
            runOnUiThread(() -> {
                try {
                    if (activeRingtone != null && activeRingtone.isPlaying()) {
                        return;
                    }
                    Uri uri = Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.vb_ringtone);
                    Ringtone ringtone = RingtoneManager.getRingtone(getApplicationContext(), uri);
                    if (ringtone == null) {
                        Uri fallbackUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
                        if (fallbackUri != null) {
                            ringtone = RingtoneManager.getRingtone(getApplicationContext(), fallbackUri);
                        }
                    }
                    if (ringtone == null) return;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        ringtone.setAudioAttributes(
                            new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                        );
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        ringtone.setLooping(true);
                    }
                    activeRingtone = ringtone;
                    ringtone.play();
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void stopRing() {
            stopNativeRingtone();
        }
    }

    public class NativePushBridge {
        @JavascriptInterface
        public boolean hasNotificationPermission() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true;
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                runOnUiThread(() -> ActivityCompat.requestPermissions(
                    MainActivity.this,
                    new String[] { Manifest.permission.POST_NOTIFICATIONS },
                    REQ_NOTIFICATIONS
                ));
            }
        }

        @JavascriptInterface
        public String getCachedFcmToken() {
            SharedPreferences prefs = getSharedPreferences(VocaBridgeMessagingService.PREFS_NAME, Context.MODE_PRIVATE);
            return prefs.getString(VocaBridgeMessagingService.KEY_FCM_TOKEN, "");
        }

        @JavascriptInterface
        public void refreshFcmToken() {
            try {
                FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                    if (task.isSuccessful() && task.getResult() != null) {
                        String token = task.getResult();
                        SharedPreferences prefs = getSharedPreferences(VocaBridgeMessagingService.PREFS_NAME, Context.MODE_PRIVATE);
                        prefs.edit().putString(VocaBridgeMessagingService.KEY_FCM_TOKEN, token).apply();
                        onFcmTokenUpdated(token);
                    }
                });
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public String consumePendingCallIntentJson() {
            String json = pendingCallIntentJson;
            pendingCallIntentJson = null;
            return json != null ? json : "";
        }

        @JavascriptInterface
        public void clearCallNotification() {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(VocaBridgeMessagingService.CALL_NOTIFICATION_ID);
            }
        }
    }

    public class AppBridge {
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> {
                if (!isActivityDestroyed) {
                    finish();
                }
            });
        }

        @JavascriptInterface
        public void openExternalAuth(String url) {
            if (url == null || url.trim().isEmpty()) return;
            runOnUiThread(() -> {
                try {
                    Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(browserIntent);
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public String consumePendingOAuthUrl() {
            String url = pendingOAuthUrl;
            pendingOAuthUrl = null;
            return url != null ? url : "";
        }
    }
}

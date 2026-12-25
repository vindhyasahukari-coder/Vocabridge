package com.vocabridge.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * Handles Firebase Cloud Messaging (FCM v1) high-priority data payloads so
 * VocaBridge shows WhatsApp-style call & message notifications even when the
 * app is closed or killed in the background.
 */
public class VocaBridgeMessagingService extends FirebaseMessagingService {

    public static final String CHANNEL_ID = "vocabridge_calls_v3";
    public static final String MSG_CHANNEL_ID = "vocabridge_messages";
    public static final String PREFS_NAME = "vb_push_prefs";
    public static final String KEY_FCM_TOKEN = "fcm_token";
    public static final int CALL_NOTIFICATION_ID = 9001;

    public static void ensureCallChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel callChannel = new NotificationChannel(
                CHANNEL_ID,
                "Incoming VocaBridge Calls",
                NotificationManager.IMPORTANCE_HIGH
            );
            callChannel.setDescription("High-priority alerts for incoming VocaBridge voice calls");
            callChannel.enableVibration(true);
            callChannel.setVibrationPattern(new long[]{0, 700, 400, 700, 400, 700, 400, 700, 400, 700, 400, 700, 400, 700, 400, 700});
            callChannel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);

            Uri ringtoneUri = Uri.parse("android.resource://" + context.getPackageName() + "/" + R.raw.vb_ringtone);
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            callChannel.setSound(ringtoneUri, attrs);
            nm.createNotificationChannel(callChannel);
        }

        if (nm.getNotificationChannel(MSG_CHANNEL_ID) == null) {
            NotificationChannel msgChannel = new NotificationChannel(
                MSG_CHANNEL_ID,
                "VocaBridge Messages",
                NotificationManager.IMPORTANCE_HIGH
            );
            msgChannel.setDescription("Alerts for incoming VocaBridge chat messages");
            msgChannel.enableVibration(true);
            msgChannel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(msgChannel);
        }
    }

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_FCM_TOKEN, token).apply();
        MainActivity.onFcmTokenUpdated(token);
    }

    @Override
    public void onMessageReceived(RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        ensureCallChannel(this);

        Map<String, String> data = remoteMessage.getData();
        String type = data.getOrDefault("type", "");
        String callerName = data.getOrDefault("callerName", "VocaBridge Caller");
        String messageText = data.getOrDefault("messageText", "");
        String sessionCode = data.getOrDefault("sessionCode", "");
        String callerPeerId = data.getOrDefault("callerPeerId", "");

        if ("chat_message".equals(type)) {
            showMessageNotification(callerName, messageText);
        } else if ("incoming_call".equals(type) || remoteMessage.getNotification() != null) {
            showIncomingCallNotification(callerName, sessionCode, callerPeerId);
        }
    }

    private void showMessageNotification(String senderName, String messageText) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pending = PendingIntent.getActivity(this, 201, openIntent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, MSG_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(senderName)
            .setContentText(messageText.isEmpty() ? "New message on VocaBridge" : messageText)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pending);

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify((int) (System.currentTimeMillis() & 0x7fffffff), builder.build());
        }
    }

    private void showIncomingCallNotification(String callerName, String sessionCode, String callerPeerId) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("vb_call_action", "answer");
        openIntent.putExtra("vb_caller_name", callerName);
        openIntent.putExtra("vb_session_code", sessionCode);
        openIntent.putExtra("vb_caller_peer_id", callerPeerId);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent fullScreenPending = PendingIntent.getActivity(this, 101, openIntent, flags);

        Intent declineIntent = new Intent(this, MainActivity.class);
        declineIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        declineIntent.putExtra("vb_call_action", "decline");
        PendingIntent declinePending = PendingIntent.getActivity(this, 102, declineIntent, flags);

        Uri ringtoneUri = Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.vb_ringtone);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Incoming VocaBridge Call")
            .setContentText(callerName + " is calling you")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setSound(ringtoneUri)
            .setVibrate(new long[]{0, 700, 400, 700, 400, 700, 400, 700, 400, 700, 400, 700, 400, 700, 400, 700})
            .setAutoCancel(true)
            .setOngoing(true)
            .setContentIntent(fullScreenPending)
            .setFullScreenIntent(fullScreenPending, true)
            .addAction(android.R.drawable.ic_menu_call, "Answer", fullScreenPending)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Decline", declinePending);

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(CALL_NOTIFICATION_ID, builder.build());
        }
    }
}

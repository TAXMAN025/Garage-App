package com.garage.app.dispatch

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.garage.app.MainActivity
import com.garage.app.R

/** Notification channels and the full-screen job offer. */
object Notifications {
  const val CHANNEL_ONLINE = "online"
  const val CHANNEL_OFFERS = "job_offers"
  const val EXTRA_OFFER_ID = "garageOfferId"

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL_ONLINE, "Online status", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Shown while you are online and sharing your location"
        setShowBadge(false)
      },
    )
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL_OFFERS, "Job requests", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "New job requests; you have a few seconds to accept"
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 600, 300, 600, 300, 600)
        setSound(
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
      },
    )
  }

  private fun notificationId(offerId: String) = offerId.hashCode()

  /**
   * Heads-up notification that opens the app straight on the offer popup. With the screen off or
   * locked, the full-screen intent launches it without a tap (if the user allowed full-screen
   * notifications); otherwise it shows as a heads-up banner.
   */
  fun showOffer(context: Context, offerId: String, title: String, body: String, expiresAtMs: Long) {
    ensureChannels(context)
    val intent = Intent(context, MainActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      .putExtra(EXTRA_OFFER_ID, offerId)
    val pending = PendingIntent.getActivity(
      context,
      notificationId(offerId),
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val timeout = (expiresAtMs - System.currentTimeMillis()).coerceAtLeast(1_000L)
    val n = NotificationCompat.Builder(context, CHANNEL_OFFERS)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(body)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setTimeoutAfter(timeout)
      .setContentIntent(pending)
      .setFullScreenIntent(pending, true)
      .build()
    try {
      NotificationManagerCompat.from(context).notify(notificationId(offerId), n)
    } catch (e: SecurityException) {
      // Notifications not allowed: the offer still shows when the app is opened.
    }
  }

  fun cancelOffer(context: Context, offerId: String) {
    NotificationManagerCompat.from(context).cancel(notificationId(offerId))
  }
}

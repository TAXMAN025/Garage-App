package com.garage.app.dispatch

import android.Manifest
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.garage.app.MainActivity
import com.garage.app.R

/**
 * Foreground service that runs only while the mechanic is online. It keeps the app process (and
 * its socket) alive in the background and reads a location fix every few seconds, which
 * DispatchModule forwards to JS to stream to the API. Location is never read while offline.
 */
class OnlineService : Service(), LocationListener {

  companion object {
    const val INTERVAL_MS = 4_000L
    private const val NOTIFICATION_ID = 4101

    /** Set by DispatchModule; receives every fix while the service runs. */
    @Volatile var onLocation: ((Location) -> Unit)? = null
    @Volatile var running = false

    fun start(context: Context) {
      ContextCompat.startForegroundService(context, Intent(context, OnlineService::class.java))
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, OnlineService::class.java))
    }
  }

  private val locationManager by lazy { getSystemService(LOCATION_SERVICE) as LocationManager }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    Notifications.ensureChannels(this)
    val type =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0
    ServiceCompat.startForeground(this, NOTIFICATION_ID, buildNotification(), type)
    running = true
    startUpdates()
    // If Android kills the process, don't restart without the app: JS decides whether to go online again.
    return START_NOT_STICKY
  }

  private fun buildNotification(): Notification {
    val open = PendingIntent.getActivity(
      this,
      0,
      Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    return NotificationCompat.Builder(this, Notifications.CHANNEL_ONLINE)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle("You're online")
      .setContentText("Sharing your location to get nearby jobs. Go offline in the app to stop.")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setContentIntent(open)
      .build()
  }

  private fun startUpdates() {
    val fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) ==
      PackageManager.PERMISSION_GRANTED
    if (!fine) return
    try {
      for (provider in listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)) {
        if (locationManager.isProviderEnabled(provider)) {
          locationManager.requestLocationUpdates(provider, INTERVAL_MS, 0f, this, Looper.getMainLooper())
          locationManager.getLastKnownLocation(provider)?.let { onLocationChanged(it) }
        }
      }
    } catch (e: SecurityException) {
      // Permission revoked while running: stay alive, JS shows the permission explainer.
    }
  }

  override fun onLocationChanged(location: Location) {
    onLocation?.invoke(location)
  }

  @Deprecated("Deprecated in Java")
  override fun onStatusChanged(provider: String?, status: Int, extras: android.os.Bundle?) {}
  override fun onProviderEnabled(provider: String) {}
  override fun onProviderDisabled(provider: String) {}

  override fun onDestroy() {
    running = false
    locationManager.removeUpdates(this)
    super.onDestroy()
  }
}

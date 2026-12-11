package com.garage.app.dispatch

import android.app.NotificationManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * JS bridge for going online (foreground location service) and job offer notifications.
 * Events: "GarageLocation" { lat, lng, accuracyM?, heading?, speedMps?, at }.
 */
class DispatchModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {

  override fun getName() = "GarageDispatch"

  private fun emitLocation(l: android.location.Location) {
    if (!ctx.hasActiveReactInstance()) return
    val m = Arguments.createMap().apply {
      putDouble("lat", l.latitude)
      putDouble("lng", l.longitude)
      if (l.hasAccuracy()) putDouble("accuracyM", l.accuracy.toDouble())
      if (l.hasBearing()) putDouble("heading", l.bearing.toDouble())
      if (l.hasSpeed()) putDouble("speedMps", l.speed.toDouble())
      putDouble("at", l.time.toDouble())
    }
    ctx.emitDeviceEvent("GarageLocation", m)
  }

  @ReactMethod
  fun startOnline(promise: Promise) {
    try {
      OnlineService.onLocation = { emitLocation(it) }
      OnlineService.start(ctx)
      promise.resolve(true)
    } catch (e: Exception) {
      // e.g. ForegroundServiceStartNotAllowedException when started from the background.
      promise.reject("start_failed", e.message, e)
    }
  }

  @ReactMethod
  fun stopOnline(promise: Promise) {
    OnlineService.onLocation = null
    OnlineService.stop(ctx)
    promise.resolve(true)
  }

  @ReactMethod
  fun isOnlineServiceRunning(promise: Promise) {
    promise.resolve(OnlineService.running)
  }

  @ReactMethod
  fun showOffer(offerId: String, title: String, body: String, expiresAtMs: Double) {
    Notifications.showOffer(ctx, offerId, title, body, expiresAtMs.toLong())
  }

  /** Looping siren + vibration while the offer popup is open; stops itself at `untilMs`. */
  @ReactMethod
  fun startOfferAlert(untilMs: Double) {
    OfferAlert.start(ctx, untilMs.toLong())
  }

  @ReactMethod
  fun stopOfferAlert() {
    OfferAlert.stop()
  }

  @ReactMethod
  fun cancelOffer(offerId: String) {
    Notifications.cancelOffer(ctx, offerId)
  }

  /** Android 14+ lets users turn off full-screen notifications per app. */
  @ReactMethod
  fun canUseFullScreenIntent(promise: Promise) {
    if (Build.VERSION.SDK_INT < 34) return promise.resolve(true)
    val nm = ctx.getSystemService(NotificationManager::class.java)
    promise.resolve(nm.canUseFullScreenIntent())
  }

  @ReactMethod
  fun openFullScreenIntentSettings() {
    val intent =
      if (Build.VERSION.SDK_INT >= 34)
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${ctx.packageName}"))
      else
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
    ctx.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  // Required by NativeEventEmitter.
  @ReactMethod fun addListener(eventName: String) {}
  @ReactMethod fun removeListeners(count: Double) {}
}

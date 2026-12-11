package com.garage.app.dispatch

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.garage.app.R

/**
 * Loud, looping siren plus vibration for a new job offer, like ride-hailing driver apps. Plays on
 * the alarm stream so it is heard over media and in silent mode, and always stops by itself when
 * the offer expires (or when the mechanic accepts, rejects, or the offer closes).
 */
object OfferAlert {
  private const val MAX_RING_MS = 120_000L
  /** While ringing, the alarm stream is raised to at least this share of its maximum. */
  private const val MIN_VOLUME_SHARE = 0.85

  private var player: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private var restoreVolume: Int? = null
  private var audio: AudioManager? = null
  private val handler = Handler(Looper.getMainLooper())
  private val stopper = Runnable { stop() }

  @Synchronized
  fun start(context: Context, untilMs: Long) {
    handler.removeCallbacks(stopper)
    val ringMs = (untilMs - System.currentTimeMillis()).coerceIn(1_000L, MAX_RING_MS)
    handler.postDelayed(stopper, ringMs)
    if (player != null) return
    val app = context.applicationContext
    raiseAlarmVolume(app)
    try {
      val p = MediaPlayer()
      p.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      app.resources.openRawResourceFd(R.raw.offer_siren).use { afd ->
        p.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
      }
      p.isLooping = true
      p.prepare()
      p.start()
      player = p
    } catch (_: Exception) {
      player = null // No sound is better than a crash; the vibration and popup still show.
    }
    val pattern = longArrayOf(0, 700, 500)
    vibrator = vibratorOf(app)?.also {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        it.vibrate(VibrationEffect.createWaveform(pattern, 0))
      } else {
        @Suppress("DEPRECATION")
        it.vibrate(pattern, 0)
      }
    }
  }

  @Synchronized
  fun stop() {
    handler.removeCallbacks(stopper)
    player?.let {
      try {
        it.stop()
      } catch (_: IllegalStateException) {
        // Already stopped.
      }
      it.release()
    }
    player = null
    vibrator?.cancel()
    vibrator = null
    restoreAlarmVolume()
  }

  /** Make sure the siren is heard even if the alarm volume was turned down; undone in stop(). */
  private fun raiseAlarmVolume(context: Context) {
    val am = context.getSystemService(AudioManager::class.java) ?: return
    val max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM)
    val current = am.getStreamVolume(AudioManager.STREAM_ALARM)
    val target = Math.ceil(max * MIN_VOLUME_SHARE).toInt()
    if (current >= target) return
    try {
      am.setStreamVolume(AudioManager.STREAM_ALARM, target, 0)
      audio = am
      restoreVolume = current
    } catch (_: SecurityException) {
      // Do Not Disturb can refuse volume changes; the siren still plays at the current volume.
    }
  }

  private fun restoreAlarmVolume() {
    val am = audio
    val v = restoreVolume
    if (am != null && v != null) {
      try {
        am.setStreamVolume(AudioManager.STREAM_ALARM, v, 0)
      } catch (_: SecurityException) {
        // Leave it.
      }
    }
    audio = null
    restoreVolume = null
  }

  private fun vibratorOf(context: Context): Vibrator? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      context.getSystemService(VibratorManager::class.java)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
}

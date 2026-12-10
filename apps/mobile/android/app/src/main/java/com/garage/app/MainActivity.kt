package com.garage.app

import android.content.Intent
import android.os.Build
import android.os.Bundle
import com.garage.app.dispatch.Notifications
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "Garage"

  /**
   * react-native-screens: don't restore fragments after the process is killed, or the app
   * crashes because the screens can't be re-attached. Pass null instead of savedInstanceState.
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
    showOverLockScreenFor(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    showOverLockScreenFor(intent)
  }

  /** A job offer's full-screen notification may open the app on a locked phone; show it there. */
  private fun showOverLockScreenFor(intent: Intent?) {
    if (intent?.getStringExtra(Notifications.EXTRA_OFFER_ID) == null) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    }
  }

  override fun onStop() {
    super.onStop()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(false)
      setTurnScreenOn(false)
    }
  }

  /**
   * Returns the instance of the [ReactActivityDelegate].
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName)
}

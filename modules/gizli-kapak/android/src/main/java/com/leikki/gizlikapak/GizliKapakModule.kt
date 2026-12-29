package com.leikki.gizlikapak

import android.os.Build
import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Son uygulamalar ekranında içerik görünmesin. Android 13+: sistemin kendi ayarı (ekran görüntüsü almayı engellemez).
// Öncesinde yalnız arka plana geçerken pencere güvenli sayılır, dönünce kalkar.
class GizliKapakModule : Module() {
  private fun apply(background: Boolean) {
    val a = appContext.currentActivity ?: return
    a.runOnUiThread {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) a.setRecentsScreenshotEnabled(false)
      else if (background) a.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      else a.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("GizliKapak")
    OnActivityEntersForeground { apply(false) }
    OnActivityEntersBackground { apply(true) }
  }
}

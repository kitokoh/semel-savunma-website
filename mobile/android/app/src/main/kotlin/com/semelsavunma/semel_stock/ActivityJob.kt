package com.semelsavunma.semel_stock

import android.app.*
import android.app.job.JobParameters
import android.app.job.JobService
import android.content.Intent
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import io.flutter.FlutterInjector
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.embedding.engine.dart.DartExecutor
import io.flutter.plugin.common.MethodChannel

internal const val CHANNEL = "semel/activity"
internal const val JOB = 16312

class ActivityJob : JobService() {
    private var engine: FlutterEngine? = null
    private val handler = Handler(Looper.getMainLooper())

    override fun onStartJob(params: JobParameters): Boolean {
        val prefs = getSharedPreferences(CHANNEL, MODE_PRIVATE)
        val generation = prefs.getString("generation", null) ?: return false
        running = true
        val loader = FlutterInjector.instance().flutterLoader()
        loader.startInitialization(applicationContext)
        handler.postDelayed({ finish(params) }, 55000)
        loader.ensureInitializationCompleteAsync(applicationContext, null, handler) {
            if (prefs.getString("generation", null) != generation || !running) return@ensureInitializationCompleteAsync
            val worker = FlutterEngine(applicationContext)
            engine = worker
            MethodChannel(worker.dartExecutor.binaryMessenger, CHANNEL).setMethodCallHandler { call, result ->
                val stamp = (call.arguments as? Number)?.toLong()
                if (call.method == "latest" && stamp != null && running &&
                    prefs.getString("generation", null) == generation && stamp > prefs.getLong("last", 0)) {
                    if (notifyActivity()) prefs.edit().putLong("last", stamp).apply()
                }
                result.success(null)
                handler.post { finish(params) }
            }
            worker.dartExecutor.executeDartEntrypoint(
                DartExecutor.DartEntrypoint(loader.findAppBundlePath(), "activityWorker"))
        }
        return true
    }

    private var running = false
    private fun finish(params: JobParameters) {
        if (!running) return
        cleanup()
        jobFinished(params, false)
    }
    private fun cleanup() {
        running = false
        handler.removeCallbacksAndMessages(null)
        engine?.destroy()
        engine = null
    }
    override fun onStopJob(params: JobParameters): Boolean {
        cleanup()
        return false
    }

}

internal fun Context.alertsAllowed(): Boolean {
    val manager = getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return false
    return Build.VERSION.SDK_INT < 26 ||
        manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
}

@Suppress("DEPRECATION")
internal fun Context.notifyActivity(test: Boolean = false): Boolean {
    val manager = getSystemService(NotificationManager::class.java)
    if (!alertsAllowed()) return false
    val title = applicationInfo.loadLabel(packageManager)
    val builder = if (Build.VERSION.SDK_INT >= 26) {
        manager.createNotificationChannel(NotificationChannel(CHANNEL, title, NotificationManager.IMPORTANCE_DEFAULT))
        Notification.Builder(this, CHANNEL)
    } else Notification.Builder(this)
    val open = PendingIntent.getActivity(this, JOB, Intent(this, MainActivity::class.java),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val language = resources.configuration.locales[0].language
    val message = if (test) when (language) {
        "fr" -> "Test des notifications sur cet appareil."
        "tr" -> "Bu cihazda bildirim testi."
        "uk" -> "Перевірка сповіщень на цьому пристрої."
        else -> "Notification test on this device."
    } else when (language) {
        "fr" -> "Nouvelle activité. Ouvrez l’application."
        "tr" -> "Yeni etkinlik. Uygulamayı açın."
        "uk" -> "Нова активність. Відкрийте застосунок."
        else -> "New activity. Open the app."
    }
    return try {
        manager.notify(if (test) JOB + 1 else JOB, builder.setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title).setContentText(message).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(open).setAutoCancel(true).build())
        true
    } catch (_: SecurityException) { false }
}

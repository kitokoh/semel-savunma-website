package com.semelsavunma.semel_stock

import io.flutter.embedding.android.FlutterActivity
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.app.NotificationManager
import android.content.ComponentName
import android.os.Build
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var pending: MethodChannel.Result? = null
    private var baseline = 0L

    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        val jobs = getSystemService(JobScheduler::class.java)
        val notices = getSystemService(NotificationManager::class.java)
        MethodChannel(engine.dartExecutor.binaryMessenger, CHANNEL).setMethodCallHandler { call, result ->
            when (call.method) {
                "enabled" -> result.success(jobs.getPendingJob(JOB) != null)
                "allowed" -> result.success(alertsAllowed())
                "test" -> result.success(jobs.getPendingJob(JOB) != null && notifyActivity(test = true))
                "disable" -> {
                    pending?.success(false)
                    pending = null
                    jobs.cancel(JOB)
                    getSharedPreferences(CHANNEL, MODE_PRIVATE).edit().clear().apply()
                    notices.cancel(JOB)
                    notices.cancel(JOB + 1)
                    result.success(false)
                }
                "enable" -> {
                    if (pending != null) {
                        result.success(false)
                        return@setMethodCallHandler
                    }
                    baseline = (call.arguments as Number).toLong()
                    if (Build.VERSION.SDK_INT >= 33 &&
                        checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != 0) {
                        pending = result
                        requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), JOB)
                    } else result.success(schedule())
                }
                else -> result.notImplemented()
            }
        }
    }

    private fun schedule(): Boolean {
        if (!alertsAllowed()) return false
        val job = JobInfo.Builder(JOB, ComponentName(this, ActivityJob::class.java))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(15 * 60 * 1000L).setPersisted(true).build()
        val ok = getSystemService(JobScheduler::class.java).schedule(job) == JobScheduler.RESULT_SUCCESS
        if (ok) getSharedPreferences(CHANNEL, MODE_PRIVATE).edit()
            .putLong("last", baseline).putString("generation", java.util.UUID.randomUUID().toString()).apply()
        return ok
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, grants: IntArray) {
        super.onRequestPermissionsResult(code, permissions, grants)
        if (code == JOB) {
            pending?.success(grants.firstOrNull() == 0 && schedule())
            pending = null
        }
    }
}

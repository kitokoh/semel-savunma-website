package com.semelsavunma.semel_stock

import io.flutter.embedding.android.FlutterActivity
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import java.security.MessageDigest
import android.os.Build
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var pending: MethodChannel.Result? = null
    private var baseline = 0L

    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        configureAppUpdate(engine)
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

    @Suppress("DEPRECATION")
    private fun configureAppUpdate(engine: FlutterEngine) {
        val officialUrl = when (packageName) {
            "com.semelsavunma.semel_stock" ->
                "https://semelsavunma.com.tr/api/admin/mobile/latest.apk"
            "com.semelsavunma.client" ->
                "https://semelsavunma.com.tr/api/mobile/client/latest.apk"
            else -> null
        }
        val channel = MethodChannel(engine.dartExecutor.binaryMessenger, "com.semelsavunma/app_update")
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "installed" -> {
                    try {
                        if (officialUrl == null) {
                            result.success(null)
                            return@setMethodCallHandler
                        }
                        val flags = if (Build.VERSION.SDK_INT >= 28) {
                            PackageManager.GET_SIGNING_CERTIFICATES
                        } else PackageManager.GET_SIGNATURES
                        val info = packageManager.getPackageInfo(packageName, flags)
                        val signatures = if (Build.VERSION.SDK_INT >= 28) {
                            info.signingInfo?.apkContentsSigners
                        } else info.signatures
                        val signer = signatures?.singleOrNull()
                        val hash = signer?.let {
                            MessageDigest.getInstance("SHA-256").digest(it.toByteArray())
                                .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
                        }
                        val version = if (Build.VERSION.SDK_INT >= 28) {
                            info.longVersionCode
                        } else info.versionCode.toLong()
                        result.success(mapOf("package" to packageName,
                            "versionCode" to version, "signerSha256" to hash))
                    } catch (_: Exception) {
                        result.success(null)
                    }
                }
                "openOfficialDownload" -> {
                    try {
                        if (officialUrl == null || call.arguments != null) {
                            result.success(false)
                            return@setMethodCallHandler
                        }
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(officialUrl))
                            .addCategory(Intent.CATEGORY_BROWSABLE)
                        startActivity(intent)
                        result.success(true)
                    } catch (_: Exception) {
                        result.success(false)
                    }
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

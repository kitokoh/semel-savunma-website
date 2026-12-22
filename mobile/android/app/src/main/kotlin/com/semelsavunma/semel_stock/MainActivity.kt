package com.semelsavunma.semel_stock

import io.flutter.embedding.android.FlutterActivity
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.PackageInfo
import android.provider.Settings
import androidx.core.content.FileProvider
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

    private val updateDir get() = java.io.File(cacheDir, "semel-app-update")
    private val updateFile get() = java.io.File(updateDir, "update.apk")
    private var installRequest: Pair<Long, MethodChannel.Result>? = null
    private var checkingUpdate = false

    @Suppress("DEPRECATION")
    private val signatureFlags get() = if (Build.VERSION.SDK_INT >= 28)
        PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES

    @Suppress("DEPRECATION")
    private fun PackageInfo.versionNumber(): Long =
        if (Build.VERSION.SDK_INT >= 28) longVersionCode else versionCode.toLong()

    @Suppress("DEPRECATION")
    private fun PackageInfo.signerDigest(): String? {
        val signers = if (Build.VERSION.SDK_INT >= 28) signingInfo?.apkContentsSigners else signatures
        val signer = signers?.singleOrNull() ?: return null
        return MessageDigest.getInstance("SHA-256").digest(signer.toByteArray())
            .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
    }

    private fun mayInstall() = Build.VERSION.SDK_INT < 26 || packageManager.canRequestPackageInstalls()

    private fun verifyAndInstall(version: Long, result: MethodChannel.Result) {
        checkingUpdate = true
        // PackageManager reads and verifies a large archive. Keep it off the UI thread.
        Thread {
            val valid = try {
                val current = packageManager.getPackageInfo(packageName, signatureFlags)
                val signedBy = current.signerDigest()
                val next = packageManager.getPackageArchiveInfo(updateFile.path, signatureFlags)
                next != null && next.packageName == packageName && version > current.versionNumber() &&
                    next.versionNumber() == version && signedBy != null && next.signerDigest() == signedBy
            } catch (_: Exception) { false }
            runOnUiThread {
                checkingUpdate = false
                try {
                    if (!valid || isFinishing || isDestroyed) {
                        result.success("incompatible")
                    } else if (!mayInstall()) {
                        installRequest = version to result
                        startActivityForResult(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:$packageName")), 7491)
                    } else {
                        val uri = FileProvider.getUriForFile(this, "$packageName.updates", updateFile)
                        val intent = Intent(Intent.ACTION_VIEW)
                            .setDataAndType(uri, "application/vnd.android.package-archive")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        startActivity(intent)
                        result.success("opened")
                    }
                } catch (_: Exception) {
                    installRequest = null
                    result.success("unavailable")
                }
            }
        }.start()
    }

    @Deprecated("Android activity result callback")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        val request = installRequest
        if (requestCode == 7491 && request != null) {
            installRequest = null
            // The settings screen's result code is not a permission check.
            if (mayInstall()) verifyAndInstall(request.first, request.second)
            else request.second.success("permission")
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    private fun configureAppUpdate(engine: FlutterEngine) {
        val channel = MethodChannel(engine.dartExecutor.binaryMessenger, "com.semelsavunma/app_update")
        channel.setMethodCallHandler { call, result ->
            try {
                when (call.method) {
                    "installed" -> {
                        val info = packageManager.getPackageInfo(packageName, signatureFlags)
                        result.success(mapOf("package" to packageName,
                            "versionCode" to info.versionNumber(), "signerSha256" to info.signerDigest()))
                    }
                    "updateCache" -> {
                        val ready = !checkingUpdate && installRequest == null &&
                            (updateDir.isDirectory || updateDir.mkdirs())
                        result.success(if (ready) updateFile.absolutePath else null)
                    }
                    "installVerified" -> {
                        val version = (call.arguments as? Number)?.toLong()
                        if (version == null || checkingUpdate || installRequest != null ||
                            !updateFile.isFile || updateFile.length() !in 1L..201326592L) {
                            result.success("unavailable")
                        } else verifyAndInstall(version, result)
                    }
                    else -> result.notImplemented()
                }
            } catch (_: Exception) {
                result.error("update_unavailable", null, null)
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

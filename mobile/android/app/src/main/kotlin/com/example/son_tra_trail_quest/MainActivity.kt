package com.example.son_tra_trail_quest

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "sontra/social_config")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "isFacebookConfigured" -> result.success(getString(R.string.facebook_client_token).isNotBlank())
                    else -> result.notImplemented()
                }
            }
    }
}

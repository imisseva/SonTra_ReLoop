import java.util.Properties

plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val localProperties = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.isFile) file.inputStream().use { load(it) }
}
fun oauthSetting(name: String): String? = providers.environmentVariable(name).orNull
    ?.trim()?.takeIf { it.isNotEmpty() }
    ?: localProperties.getProperty(name)?.trim()?.takeIf { it.isNotEmpty() }

val facebookAppId = oauthSetting("FACEBOOK_APP_ID") ?: "1741111640521083"
val facebookClientToken = oauthSetting("FACEBOOK_CLIENT_TOKEN").orEmpty()
val googleWebClientId = oauthSetting("GOOGLE_CLIENT_ID")
require(facebookAppId.matches(Regex("[0-9]+"))) { "FACEBOOK_APP_ID must be numeric." }
require(facebookClientToken.matches(Regex("[a-zA-Z0-9]*"))) { "Invalid FACEBOOK_CLIENT_TOKEN format." }
require(googleWebClientId == null || googleWebClientId.matches(Regex("[a-zA-Z0-9_-]+\\.apps\\.googleusercontent\\.com"))) {
    "GOOGLE_CLIENT_ID must be a single Google Web OAuth client ID."
}

android {
    namespace = "com.sontra.reloop"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        applicationId = "com.sontra.reloop"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        resValue("string", "facebook_app_id", facebookAppId)
        resValue("string", "facebook_client_token", facebookClientToken)
        resValue("string", "fb_login_protocol_scheme", "fb$facebookAppId")
        manifestPlaceholders["facebookSdkEnabled"] = facebookClientToken.isNotEmpty()
        if (googleWebClientId != null) {
            resValue("string", "default_web_client_id", googleWebClientId)
        }
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

flutter {
    source = "../.."
}

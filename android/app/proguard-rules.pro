# Keep WebView JavaScript bridge methods intact
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface

# Keep CastOptionsProvider referenced by class name in AndroidManifest.xml
-keep class fr.apaz.player.CastOptionsProvider { *; }

# Media3 / ExoPlayer and Google Cast ship their own consumer ProGuard rules.
# Do NOT broadly keep androidx.media3.** or com.google.android.gms.cast.**
# so R8 can shrink and obfuscate them to satisfy Google Play's DEX threshold.
-dontwarn androidx.media3.**
-dontwarn com.google.android.gms.cast.**

# Preserve Media3 UI resource ID fields and PlayerView internals stripped by R8
-keep class androidx.media3.ui.R$* { *; }
-keep class androidx.media3.ui.PlayerView { *; }
-keep class androidx.media3.ui.PlayerControlView { *; }

# Preserve basic line numbers for Play Console stack traces without leaking local filenames
-renamesourcefileattribute SourceFile
-keepattributes SourceFile,LineNumberTable

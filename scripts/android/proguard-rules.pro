# KumbhConnect release R8 rules (appended to android/app/proguard-rules.pro by CI).
# Only rules justified by the project's actual dependencies (Capacitor 7 + official plugins).
# Capacitor/plugin AARs ship their own consumer rules; these are narrow safety nets.

# Crash analysis: keep line numbers, hide the original file name.
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile

# Capacitor discovers plugins by class name and dispatches calls via annotations.
-keep public class * extends com.getcapacitor.Plugin
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.PluginMethod public <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
}

# JS bridge methods are called from the WebView by name.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

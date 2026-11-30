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

# --- @capacitor-firebase/authentication 7.x: optional Facebook handler -------------------------
# KumbhConnect supports ONLY Google Sign-In and Firebase Email/Password. The plugin always ships
# FacebookAuthProviderHandler, which is compiled against the Facebook Login SDK, but the SDK is
# declared `compileOnly` (rgcfaIncludeFacebook = false) and is deliberately NOT in the app. That
# handler is only instantiated when the "facebook.com" provider is configured (it is not: see
# capacitor.config.ts providers: ['google.com']), so these references can never execute.
# R8 therefore reports exactly these 8 classes as missing (incl. the nested CallbackManager$Factory). They are listed individually - no
# com.facebook.** wildcard and no global -ignorewarnings - so any OTHER missing class still fails
# the build. Do NOT add the Facebook SDK, a Facebook App ID/Client Token or manifest metadata.
-dontwarn com.facebook.AccessToken
-dontwarn com.facebook.CallbackManager
-dontwarn com.facebook.CallbackManager$Factory
-dontwarn com.facebook.FacebookCallback
-dontwarn com.facebook.FacebookException
-dontwarn com.facebook.login.LoginManager
-dontwarn com.facebook.login.LoginResult
-dontwarn com.facebook.login.widget.LoginButton

# --- Google Sign-In (v1.7.5): keep the native sign-in path intact under R8 -----------------------
# The plugin is reached via Capacitor reflection and Credential Manager loads its Play-services
# provider by name; a stripped/renamed class only fails at runtime ("Google sign-in not working").
-keep class io.capawesome.capacitorjs.plugins.firebase.authentication.** { *; }
-keep class androidx.credentials.playservices.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }

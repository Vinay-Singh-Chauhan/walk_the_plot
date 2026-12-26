package in.stubdevs.wtp;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Lets the web app keep a walk going with the screen off. See app/src/platform/pocket. */
@CapacitorPlugin(
    name = "PocketWalk",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class PocketWalkPlugin extends Plugin {

    private static final long CALL_CHECK_MS = 1000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable checkForCall = this::checkForCall;

    /** Call while the app is in front: Android allows the microphone in the background only then. */
    @PluginMethod
    public void start(PluginCall call) {
        handler.post(() -> {
            try {
                ContextCompat.startForegroundService(getContext(), serviceIntent());
            } catch (RuntimeException error) {
                call.reject("The walk service could not start");
                return;
            }
            keepPageVisible(true);
            handler.removeCallbacks(checkForCall);
            handler.postDelayed(checkForCall, CALL_CHECK_MS);
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        handler.post(() -> {
            finish();
            call.resolve();
        });
    }

    /** The walk works without this; the walker just does not see the notification. */
    @PluginMethod
    public void askForNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState("notifications") == PermissionState.GRANTED) {
            call.resolve();
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsAnswered");
    }

    @PermissionCallback
    private void notificationsAnswered(PluginCall call) {
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        finish();
    }

    private void finish() {
        handler.removeCallbacks(checkForCall);
        keepPageVisible(false);
        getContext().stopService(serviceIntent());
    }

    /** The page no longer notices a phone call by being hidden, so tell it. */
    private void checkForCall() {
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        int mode = audio.getMode();
        if (mode == AudioManager.MODE_RINGTONE || mode == AudioManager.MODE_IN_CALL) {
            notifyListeners("interrupted", new JSObject());
        }
        handler.postDelayed(checkForCall, CALL_CHECK_MS);
    }

    private void keepPageVisible(boolean keepVisible) {
        WebView webView = getBridge().getWebView();
        if (webView instanceof PocketWebView) ((PocketWebView) webView).setKeepVisible(keepVisible);
    }

    private Intent serviceIntent() {
        return new Intent(getContext(), PocketWalkService.class);
    }
}

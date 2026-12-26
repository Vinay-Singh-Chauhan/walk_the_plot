package in.stubdevs.wtp;

import android.Manifest;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.PermissionRequest;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

/**
 * Capacitor answers a microphone request through an activity result, which Android holds back until
 * the screen is on again. When the walker has already allowed the microphone, answer at once.
 */
class PocketChromeClient extends BridgeWebChromeClient {

    private final Bridge bridge;

    PocketChromeClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    @Override
    public void onPermissionRequest(PermissionRequest request) {
        String[] resources = request.getResources();
        boolean microphoneOnly = resources.length == 1 && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resources[0]);
        if (microphoneOnly && isOwnPage(request.getOrigin()) && microphoneAllowed()) {
            request.grant(resources);
            return;
        }
        super.onPermissionRequest(request);
    }

    private boolean isOwnPage(Uri origin) {
        Uri own = Uri.parse(bridge.getLocalUrl());
        return (
            origin != null &&
            own.getScheme() != null &&
            own.getScheme().equals(origin.getScheme()) &&
            own.getHost() != null &&
            own.getHost().equals(origin.getHost()) &&
            own.getPort() == origin.getPort()
        );
    }

    private boolean microphoneAllowed() {
        return (
            ContextCompat.checkSelfPermission(bridge.getContext(), Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        );
    }
}

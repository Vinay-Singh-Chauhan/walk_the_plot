package in.stubdevs.wtp;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PocketWalkPlugin.class);
        registerPlugin(GoogleSignInPlugin.class);
        super.onCreate(savedInstanceState);
        // Registers for permission results, so it must exist before the activity starts.
        if (bridge != null) {
            bridge.getWebView().setWebChromeClient(new PocketChromeClient(bridge));
        }
    }
}

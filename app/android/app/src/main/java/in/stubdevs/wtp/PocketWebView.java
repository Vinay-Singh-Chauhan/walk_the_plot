package in.stubdevs.wtp;

import android.content.Context;
import android.util.AttributeSet;
import android.view.View;
import com.getcapacitor.CapacitorWebView;

/**
 * WebView that can stay "visible" to its page while the screen is off. A hidden page gets no motion
 * events, slow timers and no microphone, so the story could not follow a walk in a pocket.
 * Used in place of Capacitor's own view through res/layout/capacitor_bridge_layout_main.xml.
 */
public class PocketWebView extends CapacitorWebView {

    private boolean keepVisible = false;

    public PocketWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    /** Call on the main thread. Turning it off tells the page at once if the window is hidden. */
    public void setKeepVisible(boolean keepVisible) {
        if (this.keepVisible == keepVisible) return;
        this.keepVisible = keepVisible;
        if (!keepVisible && getWindowVisibility() != View.VISIBLE) {
            super.onWindowVisibilityChanged(getWindowVisibility());
        }
    }

    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        if (keepVisible && visibility != View.VISIBLE) return;
        super.onWindowVisibilityChanged(visibility);
    }
}

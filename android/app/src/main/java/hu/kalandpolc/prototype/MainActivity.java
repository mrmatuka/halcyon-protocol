package hu.kalandpolc.prototype;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ReleaseUpdater.class);
        super.onCreate(savedInstanceState);
        ReleaseUpdateWorker.schedule(getApplicationContext());
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null) {
                    getBridge().getWebView().evaluateJavascript(
                        "window.dispatchEvent(new Event('kalandpolc:android-back'))",
                        null
                    );
                }
            }
        });
    }
}

package app.pdfcut.android;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The native half of the app (saving, sharing, printing and files opened from other apps)
        // lives in PdfcutNative; it has to be registered before the bridge is created.
        registerPlugin(PdfcutNative.class);
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // The bridge forwards the intent to the plugins; keeping it as the activity's current intent
        // means the same PDF is still there if the process is recreated before it has been opened.
        setIntent(intent);
    }
}

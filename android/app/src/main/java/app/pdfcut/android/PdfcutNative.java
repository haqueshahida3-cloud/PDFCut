package app.pdfcut.android;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.os.StatFs;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.activity.result.ActivityResult;
import androidx.annotation.RequiresApi;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Native half of PDFCut: saving, sharing, opening and printing results, reading the PDFs that other
 * apps hand to PDFCut, and a few device facts. The TypeScript half is src/lib/native.ts; the method
 * names and argument shapes there and here have to stay in step.
 *
 * Files cross the bridge as cache files: the web layer streams a result into pdfcut-out/, and the
 * methods below copy it to where it is going (Documents/PDFCut, a folder the user picks, another app,
 * the print spooler). Nothing is ever written outside the app's own cache except the final export.
 */
@CapacitorPlugin(name = "PdfcutNative")
public class PdfcutNative extends Plugin {

    private static final String EVENT_INCOMING = "incomingFile";
    /** Marks an intent whose file has already been taken, so it is never opened twice. */
    private static final String EXTRA_HANDLED = "app.pdfcut.android.HANDLED";
    private static final String OUT_DIR = "pdfcut-out";
    private static final String SHARE_DIR = "pdfcut-share";
    private static final String INCOMING_DIR = "pdfcut-incoming";
    private static final String DOCUMENTS_FOLDER = "PDFCut";
    private static final String PDF_MIME = "application/pdf";
    private static final int COPY_BUFFER = 64 * 1024;
    private static final long PRUNE_AGE_MS = 24L * 60 * 60 * 1000;

    /** All file work runs here so the WebView thread never waits on storage. */
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    /** Files that arrived while the web layer had no listener; consumeIncoming() hands them over. */
    private final List<JSObject> pendingIncoming = new ArrayList<>();

    @Override
    public void load() {
        super.load();
        pruneOldFiles();
        if (getActivity() != null) {
            handleIntent(getActivity().getIntent());
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handleIntent(intent);
    }

    @Override
    protected void handleOnDestroy() {
        io.shutdown();
        super.handleOnDestroy();
    }

    // ---------------------------------------------------------------- files from other apps

    /** "Open with PDFCut" (ACTION_VIEW) and "Share to PDFCut" (ACTION_SEND / ACTION_SEND_MULTIPLE). */
    private void handleIntent(Intent intent) {
        if (intent == null || intent.getAction() == null || intent.getBooleanExtra(EXTRA_HANDLED, false)) {
            return;
        }
        // The launch intent reaches the plugin twice (from load() and from BridgeActivity.onCreate),
        // and again if the activity is recreated before the file has been opened.
        intent.putExtra(EXTRA_HANDLED, true);
        switch (intent.getAction()) {
            case Intent.ACTION_VIEW:
                if (intent.getData() != null) {
                    accept(intent.getData(), intent.getType());
                }
                break;
            case Intent.ACTION_SEND:
                Uri single = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                if (single != null) {
                    accept(single, intent.getType());
                }
                break;
            case Intent.ACTION_SEND_MULTIPLE:
                ArrayList<Uri> many = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (many != null) {
                    for (Uri uri : many) {
                        if (uri != null) {
                            accept(uri, intent.getType());
                        }
                    }
                }
                break;
            default:
                break;
        }
    }

    private void accept(Uri uri, String mimeType) {
        io.execute(() -> {
            try {
                File copy = copyIncoming(uri, mimeType);
                if (copy == null) {
                    return;
                }
                JSObject file = describe(copy, PDF_MIME);
                synchronized (pendingIncoming) {
                    if (hasListeners(EVENT_INCOMING)) {
                        notifyListeners(EVENT_INCOMING, file);
                    } else {
                        // The page is still loading (or was reloaded): keep it for consumeIncoming().
                        pendingIncoming.add(file);
                    }
                }
            } catch (IOException | RuntimeException e) {
                toast(getContext().getString(R.string.incoming_failed));
            }
        });
    }

    /** Copies a PDF another app shared into the cache. Returns null for anything that is not a PDF. */
    private File copyIncoming(Uri uri, String mimeType) throws IOException {
        Context context = getContext();
        String name = displayName(context.getContentResolver(), uri, uri.getLastPathSegment());
        if (name == null || name.isEmpty()) {
            name = "document.pdf";
        }
        boolean isPdf = PDF_MIME.equalsIgnoreCase(mimeType) || name.toLowerCase().endsWith(".pdf");
        if (!isPdf) {
            toast(getContext().getString(R.string.incoming_not_pdf));
            return null;
        }
        if (!name.toLowerCase().endsWith(".pdf")) {
            name = "document.pdf";
        }
        File dir = new File(context.getCacheDir(), INCOMING_DIR);
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IOException("Could not create the incoming folder");
        }
        File target = new File(dir, safeName(name));
        try (InputStream in = context.getContentResolver().openInputStream(uri)) {
            if (in == null) {
                throw new IOException("The other app did not provide the file");
            }
            try (OutputStream out = new FileOutputStream(target, false)) {
                copy(in, out);
            }
        }
        return target;
    }

    /** PDFs handed to PDFCut since the last call, for the web layer to pick up at start-up. */
    @PluginMethod
    public void consumeIncoming(PluginCall call) {
        JSArray files = new JSArray();
        synchronized (pendingIncoming) {
            for (JSObject file : pendingIncoming) {
                files.put(file);
            }
            pendingIncoming.clear();
        }
        JSObject result = new JSObject();
        result.put("files", files);
        call.resolve(result);
    }

    // ---------------------------------------------------------------- results

    /** Streams a result into a private cache file, in base64 chunks. */
    @PluginMethod
    public void writeTemp(PluginCall call) {
        String id = call.getString("id", "");
        String data = call.getString("data", "");
        boolean append = Boolean.TRUE.equals(call.getBoolean("append", false));
        if (id == null || !id.matches("[A-Za-z0-9_-]{1,64}")) {
            call.reject("Invalid temporary file id");
            return;
        }
        try {
            File dir = new File(getContext().getCacheDir(), OUT_DIR);
            if (!dir.exists() && !dir.mkdirs()) {
                throw new IOException("Could not create the output folder");
            }
            File file = new File(dir, id + ".bin");
            if (!append && file.exists() && !file.delete()) {
                throw new IOException("Could not replace the previous file");
            }
            byte[] bytes = Base64.decode(data != null ? data : "", Base64.DEFAULT);
            try (FileOutputStream out = new FileOutputStream(file, append)) {
                out.write(bytes);
            }
            JSObject result = new JSObject();
            result.put("path", file.getAbsolutePath());
            call.resolve(result);
        } catch (IOException | IllegalArgumentException e) {
            call.reject("Could not write the temporary file: " + e.getMessage(), e);
        }
    }

    /** Saves into Documents/PDFCut. On Android 9 and older (or if MediaStore refuses) the user picks a folder. */
    @PluginMethod
    public void saveToDocuments(PluginCall call) {
        File source = sourceFile(call);
        if (source == null) {
            return;
        }
        String name = safeName(call.getString("name", "document.pdf"));
        String mimeType = call.getString("mimeType", "application/octet-stream");
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            pickFolder(call, name, mimeType);
            return;
        }
        io.execute(() -> {
            try {
                JSObject saved = saveWithMediaStore(source, name, mimeType);
                call.resolve(saved);
            } catch (IOException | RuntimeException e) {
                // A few devices refuse a Documents folder through MediaStore; the picker always works.
                pickFolder(call, name, mimeType);
            }
        });
    }

    /** Android 10 and newer: insert into MediaStore with RELATIVE_PATH Documents/PDFCut. */
    @RequiresApi(Build.VERSION_CODES.Q)
    private JSObject saveWithMediaStore(File source, String name, String mimeType) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        String folder = Environment.DIRECTORY_DOCUMENTS + "/" + DOCUMENTS_FOLDER + "/";
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, folder);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) {
            throw new IOException("The system did not create the file");
        }
        try {
            try (InputStream in = new FileInputStream(source); OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) {
                    throw new IOException("The system did not open the file");
                }
                copy(in, out);
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
        } catch (IOException | RuntimeException e) {
            resolver.delete(uri, null, null);
            throw e;
        }
        // MediaStore renames the file when one with that name already exists; report the real name.
        String finalName = displayName(resolver, uri, name);
        return saved(uri, finalName, Environment.DIRECTORY_DOCUMENTS + "/" + DOCUMENTS_FOLDER + "/" + finalName, false);
    }

    /** Opens the system "create document" picker so the user chooses the folder and the name. */
    @PluginMethod
    public void saveAs(PluginCall call) {
        if (sourceFile(call) == null) {
            return;
        }
        pickFolder(call, safeName(call.getString("name", "document.pdf")), call.getString("mimeType", "application/octet-stream"));
    }

    /** Plugin methods run on a background thread, and activity launches have to happen on the main one. */
    private void pickFolder(PluginCall call, String name, String mimeType) {
        getBridge().executeOnMainThread(() -> {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(mimeType);
            intent.putExtra(Intent.EXTRA_TITLE, name);
            try {
                startActivityForResult(call, intent, "saveAsResult");
            } catch (ActivityNotFoundException e) {
                call.reject("No file picker is available on this device", e);
            }
        });
    }

    @ActivityCallback
    public void saveAsResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        Intent data = result.getData();
        Uri target = data != null ? data.getData() : null;
        if (result.getResultCode() != Activity.RESULT_OK || target == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("cancelled", true);
            cancelled.put("uri", "");
            cancelled.put("name", call.getString("name", ""));
            cancelled.put("displayPath", "");
            call.resolve(cancelled);
            return;
        }
        File source = sourceFile(call);
        if (source == null) {
            return;
        }
        String name = call.getString("name", "document.pdf");
        io.execute(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            try (InputStream in = new FileInputStream(source); OutputStream out = resolver.openOutputStream(target)) {
                if (out == null) {
                    throw new IOException("The chosen folder did not accept the file");
                }
                copy(in, out);
            } catch (IOException | SecurityException e) {
                call.reject("Could not write the file: " + e.getMessage(), e);
                return;
            }
            String finalName = displayName(resolver, target, name);
            call.resolve(saved(target, finalName, describeLocation(target, finalName), false));
        });
    }

    /** Hands the result to another app through the system share sheet. */
    @PluginMethod
    public void share(PluginCall call) {
        File source = sourceFile(call);
        if (source == null) {
            return;
        }
        String name = safeName(call.getString("name", "document.pdf"));
        String mimeType = call.getString("mimeType", "application/octet-stream");
        String title = call.getString("title", "Share");
        io.execute(() -> {
            try {
                Uri uri = shareUri(source, name);
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType(mimeType);
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.setClipData(ClipData.newRawUri(name, uri));
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(call, Intent.createChooser(send, title), "No app is available to receive the file");
            } catch (IOException e) {
                call.reject("Could not prepare the file for sharing: " + e.getMessage(), e);
            }
        });
    }

    /** Opens the result in another app (a PDF viewer, an editor). */
    @PluginMethod
    public void open(PluginCall call) {
        File source = sourceFile(call);
        if (source == null) {
            return;
        }
        String name = safeName(call.getString("name", "document.pdf"));
        String mimeType = call.getString("mimeType", PDF_MIME);
        io.execute(() -> {
            try {
                Uri uri = shareUri(source, name);
                Intent view = new Intent(Intent.ACTION_VIEW);
                view.setDataAndType(uri, mimeType);
                view.setClipData(ClipData.newRawUri(name, uri));
                view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(call, view, "No app on this device can open the file");
            } catch (IOException e) {
                call.reject("Could not prepare the file: " + e.getMessage(), e);
            }
        });
    }

    /** Sends the result to the Android print service (which can also save it as a PDF). */
    @PluginMethod
    public void print(PluginCall call) {
        File source = sourceFile(call);
        if (source == null) {
            return;
        }
        String name = safeName(call.getString("name", "document.pdf"));
        io.execute(() -> {
            try {
                File printable = copyForSharing(source, name);
                getBridge().executeOnMainThread(() -> {
                    try {
                        PrintManager manager = (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
                        if (manager == null) {
                            call.reject("Printing is not available on this device");
                            return;
                        }
                        String jobName = name.replaceFirst("\\.[^.]+$", "");
                        manager.print(jobName, new PdfPrintAdapter(printable, name), new PrintAttributes.Builder().build());
                        call.resolve();
                    } catch (RuntimeException e) {
                        call.reject("Could not start printing: " + e.getMessage(), e);
                    }
                });
            } catch (IOException e) {
                call.reject("Could not prepare the file for printing: " + e.getMessage(), e);
            }
        });
    }

    /** Opens a link or a mailto: address in another app instead of inside the WebView. */
    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url", "");
        Uri uri = url != null ? Uri.parse(url) : null;
        String scheme = uri != null ? uri.getScheme() : null;
        if (scheme == null || !(scheme.equals("http") || scheme.equals("https") || scheme.equals("mailto"))) {
            call.reject("Unsupported link");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(call, intent, "No app on this device can open the link");
    }

    /** Memory, storage and WebView facts used to tune defaults on slower phones. */
    @PluginMethod
    public void deviceInfo(PluginCall call) {
        Context context = getContext();
        ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
        if (manager != null) {
            manager.getMemoryInfo(memory);
        }
        StatFs storage = new StatFs(context.getFilesDir().getAbsolutePath());
        long mb = 1024L * 1024L;
        JSObject info = new JSObject();
        info.put("totalMemMB", memory.totalMem / mb);
        info.put("availMemMB", memory.availMem / mb);
        info.put("lowMemory", memory.lowMemory);
        info.put("javaHeapLimitMB", Runtime.getRuntime().maxMemory() / mb);
        info.put("cpus", Runtime.getRuntime().availableProcessors());
        info.put("freeStorageMB", storage.getAvailableBytes() / mb);
        info.put("totalStorageMB", storage.getTotalBytes() / mb);
        info.put("webViewVersion", webViewVersion());
        call.resolve(info);
    }

    // ---------------------------------------------------------------- helpers

    private static String webViewVersion() {
        try {
            return WebView.getCurrentWebViewPackage() != null ? WebView.getCurrentWebViewPackage().versionName : "";
        } catch (RuntimeException e) {
            return "";
        }
    }

    /** Launches an activity from the main thread and settles the call. */
    private void startActivity(PluginCall call, Intent intent, String failure) {
        getBridge().executeOnMainThread(() -> {
            try {
                getActivity().startActivity(intent);
                call.resolve();
            } catch (ActivityNotFoundException e) {
                call.reject(failure, e);
            } catch (RuntimeException e) {
                call.reject(failure + ": " + e.getMessage(), e);
            }
        });
    }

    /** The cache file a result was written to, or null (and a rejected call) when it is missing. */
    private File sourceFile(PluginCall call) {
        String path = call.getString("path", "");
        File file = path != null && !path.isEmpty() ? new File(path) : null;
        if (file == null || !file.isFile()) {
            call.reject("The file to use is missing");
            return null;
        }
        return file;
    }

    /** Copies a result to a file with its real name, which is what other apps and the printer see. */
    private File copyForSharing(File source, String name) throws IOException {
        File dir = new File(getContext().getCacheDir(), SHARE_DIR);
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IOException("Could not create the share folder");
        }
        File target = new File(dir, name);
        if (target.exists() && !target.delete()) {
            throw new IOException("Could not replace the previous file");
        }
        try (InputStream in = new FileInputStream(source); OutputStream out = new FileOutputStream(target)) {
            copy(in, out);
        }
        return target;
    }

    private Uri shareUri(File source, String name) throws IOException {
        File shared = copyForSharing(source, name);
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", shared);
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[COPY_BUFFER];
        for (int read = in.read(buffer); read > 0; read = in.read(buffer)) {
            out.write(buffer, 0, read);
        }
        out.flush();
    }

    private static String displayName(ContentResolver resolver, Uri uri, String fallback) {
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int column = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (column >= 0 && !cursor.isNull(column)) {
                    return cursor.getString(column);
                }
            }
        } catch (RuntimeException e) {
            // Some providers do not answer this query; the caller has a name to fall back on.
        }
        return fallback;
    }

    /** A readable place for a file the user placed with the picker, when the system tells us. */
    private String describeLocation(Uri uri, String name) {
        try {
            if (DocumentsContract.isDocumentUri(getContext(), uri)) {
                String id = DocumentsContract.getDocumentId(uri);
                if (id != null && id.startsWith("primary:")) {
                    return id.substring("primary:".length());
                }
            }
        } catch (RuntimeException e) {
            // Fall through to the generic wording.
        }
        return "the folder you chose";
    }

    private static JSObject saved(Uri uri, String name, String displayPath, boolean cancelled) {
        JSObject result = new JSObject();
        result.put("uri", uri.toString());
        result.put("name", name);
        result.put("displayPath", displayPath);
        result.put("cancelled", cancelled);
        return result;
    }

    private static JSObject describe(File file, String mimeType) {
        JSObject result = new JSObject();
        result.put("path", file.getAbsolutePath());
        result.put("name", file.getName());
        result.put("size", file.length());
        result.put("mimeType", mimeType);
        return result;
    }

    /** File systems reject slashes and control characters, and an empty name is never intended. */
    private static String safeName(String name) {
        if (name == null) {
            return "document.pdf";
        }
        String cleaned = name.replaceAll("[\\\\/:*?\"<>|\\u0000-\\u001f]", "_").replaceAll("^\\.+", "").trim();
        if (cleaned.isEmpty()) {
            return "document.pdf";
        }
        return cleaned.length() > 200 ? cleaned.substring(0, 200) : cleaned;
    }

    private void toast(String message) {
        Context context = getContext();
        getBridge().executeOnMainThread(() -> Toast.makeText(context, message, Toast.LENGTH_LONG).show());
    }

    /** Cache files are only needed for a moment; drop anything left over from yesterday. */
    private void pruneOldFiles() {
        io.execute(() -> {
            long cutoff = System.currentTimeMillis() - PRUNE_AGE_MS;
            for (String folder : new String[] { OUT_DIR, SHARE_DIR, INCOMING_DIR }) {
                File[] files = new File(getContext().getCacheDir(), folder).listFiles();
                if (files == null) {
                    continue;
                }
                for (File file : files) {
                    if (file.isFile() && file.lastModified() < cutoff) {
                        //noinspection ResultOfMethodCallIgnored
                        file.delete();
                    }
                }
            }
        });
    }

    /** Feeds an existing PDF to the print service page by page. */
    private static final class PdfPrintAdapter extends PrintDocumentAdapter {

        private final File file;
        private final String name;

        PdfPrintAdapter(File file, String name) {
            this.file = file;
            this.name = name;
        }

        @Override
        public void onLayout(
            PrintAttributes oldAttributes,
            PrintAttributes newAttributes,
            CancellationSignal cancellationSignal,
            LayoutResultCallback callback,
            Bundle extras
        ) {
            if (cancellationSignal.isCanceled()) {
                callback.onLayoutCancelled();
                return;
            }
            PrintDocumentInfo info = new PrintDocumentInfo.Builder(name)
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .build();
            callback.onLayoutFinished(info, !newAttributes.equals(oldAttributes));
        }

        @Override
        public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancellationSignal, WriteResultCallback callback) {
            try (InputStream in = new FileInputStream(file); OutputStream out = new FileOutputStream(destination.getFileDescriptor())) {
                copy(in, out);
            } catch (IOException e) {
                callback.onWriteFailed(e.getMessage());
                return;
            }
            callback.onWriteFinished(new PageRange[] { PageRange.ALL_PAGES });
        }
    }
}

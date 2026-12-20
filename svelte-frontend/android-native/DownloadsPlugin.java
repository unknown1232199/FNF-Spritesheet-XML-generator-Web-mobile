package com.unknown.fnfspritesheetxml.dev;

import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.widget.Toast;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;

@CapacitorPlugin(name = "Downloads")
public class DownloadsPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType");
        String dataBase64 = call.getString("dataBase64");

        if (fileName == null || fileName.trim().isEmpty() || mimeType == null || dataBase64 == null) {
            call.reject("Missing file name, MIME type, or file data.");
            return;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Saving directly to Downloads requires Android 10 or newer.");
            return;
        }

        String safeName = fileName.replace("/", "_").replace("\\", "_");
        byte[] data;
        try {
            data = Base64.decode(dataBase64, Base64.DEFAULT);
        } catch (IllegalArgumentException error) {
            call.reject("The exported file data is invalid.", error);
            return;
        }

        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);

        Uri fileUri = null;
        try {
            fileUri = getContext().getContentResolver().insert(
                MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                values
            );
            if (fileUri == null) {
                throw new IllegalStateException("Android could not create the Downloads entry.");
            }

            try (OutputStream output = getContext().getContentResolver().openOutputStream(fileUri, "w")) {
                if (output == null) {
                    throw new IllegalStateException("Android could not open the exported file.");
                }
                output.write(data);
                output.flush();
            }

            ContentValues completed = new ContentValues();
            completed.put(MediaStore.MediaColumns.IS_PENDING, 0);
            getContext().getContentResolver().update(fileUri, completed, null, null);

            getActivity().runOnUiThread(() ->
                Toast.makeText(getContext(), "Saved to Downloads", Toast.LENGTH_SHORT).show()
            );

            JSObject result = new JSObject();
            result.put("uri", fileUri.toString());
            call.resolve(result);
        } catch (Exception error) {
            if (fileUri != null) {
                getContext().getContentResolver().delete(fileUri, null, null);
            }
            call.reject("Could not save the export to Downloads.", error);
        }
    }
}

package no.kkas18.spenn.teater;

import android.content.Context;
import android.text.TextUtils;
import android.util.Base64;
import android.util.Log;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.regex.Pattern;

/**
 * The sounds somebody has recorded for the monsters: a small file for each, in the app's own folder, and in the part of it that
 * the phone never takes with it in a backup or to a new phone. When the app is deleted, so are they.
 */
final class Voices {
    /** So large one of them can be (bytes): twice of what the game makes. */
    private static final int MOST = 220_000;
    /** klump.laugh: whose it is, and which. Nothing else has a name, and least of all one that leads somewhere else. */
    private static final Pattern NAME = Pattern.compile("[a-z]{1,12}\\.[a-z]{1,8}");

    private final File dir;

    Voices(Context c) {
        dir = new File(c.getNoBackupFilesDir(), "voices");
    }

    private File file(String name) {
        return name != null && NAME.matcher(name).matches() ? new File(dir, name) : null;
    }

    /** All there are, one a line. */
    synchronized String names() {
        String[] all = dir.list((d, n) -> NAME.matcher(n).matches());
        return all == null ? "" : TextUtils.join("\n", all);
    }

    /** What is in it, in base 64; nothing when there is no such thing, or it cannot be one of ours. */
    synchronized String read(String name) {
        File f = file(name);
        if (f == null || f.length() == 0 || f.length() > MOST) return "";
        byte[] b = new byte[(int) f.length()];
        try (DataInputStream in = new DataInputStream(new FileInputStream(f))) {
            in.readFully(b);
            return Base64.encodeToString(b, Base64.NO_WRAP);
        } catch (IOException e) {
            Log.w("Spenn", "a voice cannot be read: " + e);
            return "";
        }
    }

    /** Says whether there was room for it. The old one is there until the new one is all there. */
    synchronized boolean write(String name, String sound) {
        File f = file(name);
        if (f == null || sound == null || sound.length() > MOST * 4 / 3 + 4) return false;
        File half = new File(dir, "new");
        try {
            byte[] b = Base64.decode(sound, Base64.NO_WRAP);
            if (!dir.isDirectory() && !dir.mkdirs()) return false;
            try (FileOutputStream out = new FileOutputStream(half)) {
                out.write(b);
                out.getFD().sync();
            }
            if (half.renameTo(f)) return true;
        } catch (IOException | IllegalArgumentException e) {
            Log.w("Spenn", "a voice cannot be kept: " + e);
        }
        half.delete();
        return false;
    }

    synchronized void drop(String name) {
        File f = file(name);
        if (f != null && f.exists() && !f.delete()) Log.w("Spenn", "a voice cannot be deleted");
    }
}

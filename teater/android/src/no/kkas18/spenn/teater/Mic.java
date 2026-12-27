package no.kkas18.spenn.teater;

import android.annotation.SuppressLint;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Base64;
import android.util.Log;
import java.io.ByteArrayOutputStream;

/**
 * The microphone: on while somebody records a sound for one of the monsters, and never otherwise. What it hears stays in
 * the memory of the app until the page has taken it, and is not written down anywhere on the way.
 */
final class Mic {
    /** The one rate, and the one way, that every phone has to be able to do. */
    private static final int RATE = 44100;
    private static final int WAY = AudioFormat.CHANNEL_IN_MONO;
    private static final int KIND = AudioFormat.ENCODING_PCM_16BIT;
    /** Whatever the page does, it does not listen for longer than this (seconds). */
    private static final int MOST = 7;

    private AudioRecord rec;
    private Thread ear;
    private volatile boolean on;
    private volatile float level;
    private final ByteArrayOutputStream heard = new ByteArrayOutputStream();

    /** Begins to listen. Whoever calls has made sure that the owner of the phone has said yes. */
    @SuppressLint("MissingPermission")
    synchronized boolean start() {
        stop();
        heard.reset();
        int least = AudioRecord.getMinBufferSize(RATE, WAY, KIND);
        if (least <= 0) return false;
        AudioRecord r;
        try {
            r = new AudioRecord(MediaRecorder.AudioSource.MIC, RATE, WAY, KIND, Math.max(least, RATE / 2));
        } catch (IllegalArgumentException | SecurityException e) {
            Log.w("Spenn", "no microphone: " + e);
            return false;
        }
        try {
            if (r.getState() == AudioRecord.STATE_INITIALIZED) r.startRecording();
        } catch (IllegalStateException e) {
            Log.w("Spenn", "the microphone does not start: " + e);
        }
        if (r.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) { // somebody else has it, on the telephone for example
            r.release();
            return false;
        }
        Log.i("Spenn", "the microphone is on"); // test/phone.sh reads this, and below that it is off again
        rec = r;
        on = true;
        level = 0;
        ear = new Thread(() -> listen(r), "ear");
        ear.start();
        return true;
    }

    private void listen(AudioRecord r) {
        short[] some = new short[RATE / 50];
        byte[] raw = new byte[some.length * 2];
        for (int left = MOST * RATE; on && left > 0; ) {
            int n = r.read(some, 0, some.length);
            if (n <= 0) break;
            left -= n;
            int top = 0;
            for (int i = 0; i < n; i++) {
                top = Math.max(top, Math.abs(some[i]));
                raw[2 * i] = (byte) some[i];
                raw[2 * i + 1] = (byte) (some[i] >> 8);
            }
            level = top / 32768f;
            synchronized (heard) {
                heard.write(raw, 0, 2 * n);
            }
        }
        on = false;
        try {
            r.stop(); // (nobody has told it to: it stops all the same)
        } catch (IllegalStateException e) {
            Log.w("Spenn", "the microphone was gone: " + e);
        }
    }

    /** How loud it is right now, 0 to 1; less than nothing when it does not listen (any more). */
    float level() {
        return on ? level : -1;
    }

    /** Stops listening, and lets go of the microphone. */
    synchronized void stop() {
        on = false;
        if (rec == null) return;
        try {
            rec.stop(); // (and whoever waits for more to read gets nothing)
            ear.join(500);
        } catch (IllegalStateException e) {
            Log.w("Spenn", "the microphone does not stop: " + e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        rec.release();
        rec = null;
        ear = null;
        Log.i("Spenn", "the microphone is off");
    }

    /** What it has heard, and forgets by that: 16 bits a sample, 44 100 a second. */
    synchronized String take() {
        stop();
        synchronized (heard) {
            String s = Base64.encodeToString(heard.toByteArray(), Base64.NO_WRAP);
            heard.reset();
            return s;
        }
    }
}

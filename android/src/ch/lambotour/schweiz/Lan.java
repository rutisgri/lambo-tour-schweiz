package ch.lambotour.schweiz;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.Collections;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Verbindung zwischen Handys im gleichen WLAN. Ein Handy ist Gastgeber (TCP), die anderen finden es über
 * Rundrufe (UDP). Nachrichten sind einzelne Textzeilen. Nur Adressen aus privaten Netzen werden angenommen.
 * Ohne Android-Klassen, damit die Verbindung auch am Computer geprüft werden kann.
 */
public class Lan {
    static final int TCP = 47821, UDP = 47822, MAX_LINE = 16384, MAX_PEERS = 3;
    static final String ASK = "LTS1?", HERE = "LTS1!";
    private final ConcurrentLinkedQueue<String> in = new ConcurrentLinkedQueue<String>();
    private final AtomicInteger inCount = new AtomicInteger(), nextId = new AtomicInteger(1);
    private final ConcurrentHashMap<Integer, Peer> peers = new ConcurrentHashMap<Integer, Peer>();
    private volatile ServerSocket server;
    private volatile DatagramSocket udp;
    private volatile String title = "";
    private volatile int epoch;

    private void push(String s) {
        if (inCount.incrementAndGet() > 3000) { in.poll(); inCount.decrementAndGet(); }
        in.add(s);
    }

    /** Alle wartenden Ereignisse: "+id", "-id", "?adresse\tname", "!fehler" oder "=id\tnachricht". */
    public String poll() {
        StringBuilder b = new StringBuilder(); String s;
        while (b.length() < 400000 && (s = in.poll()) != null) { inCount.decrementAndGet(); if (b.length() > 0) b.append('\n'); b.append(s); }
        return b.toString();
    }

    public synchronized String host(String name) {
        close(); title = clean(name);
        try {
            final ServerSocket s = new ServerSocket(); s.setReuseAddress(true); s.bind(new InetSocketAddress(TCP)); server = s;
            run("lan-host", new Runnable() { public void run() {
                while (!s.isClosed()) try {
                    Socket c = s.accept();
                    if (!local(c.getInetAddress()) || peers.size() >= MAX_PEERS) { c.close(); continue; }
                    open(c, nextId.getAndIncrement());
                } catch (IOException e) { if (s.isClosed()) return; }
            } });
            radio(true); return "";
        } catch (IOException e) { close(); return "Das Spiel konnte nicht eröffnet werden: " + e.getMessage(); }
    }

    /** Sucht nach Spielen im Netz; Treffer kommen als "?adresse\tname". */
    public synchronized String scan() { if (server != null || !peers.isEmpty()) return ""; try { radio(false); return ""; } catch (IOException e) { return "Suche nicht möglich: " + e.getMessage(); } }

    public synchronized void join(final String addr) {
        close(); final int ep = epoch;
        run("lan-join", new Runnable() { public void run() {
            Socket c = new Socket();
            try {
                InetAddress a = InetAddress.getByName(addr.matches("[0-9.]{7,15}") ? addr : "0.0.0.0");
                if (!local(a)) throw new IOException("ungültige Adresse");
                c.connect(new InetSocketAddress(a, TCP), 5000);
                synchronized (Lan.this) { if (ep != epoch) { c.close(); return; } open(c, 0); }
            } catch (IOException e) { try { c.close(); } catch (IOException ignored) { } push("!Keine Verbindung zu " + addr); }
        } });
    }

    /** id -1: an alle */
    public void send(int id, String line) {
        if (line.length() > MAX_LINE || line.indexOf('\n') >= 0) return;
        if (id < 0) for (Peer p : peers.values()) p.send(line); else { Peer p = peers.get(id); if (p != null) p.send(line); }
    }

    public void kick(int id) { Peer p = peers.get(id); if (p != null) p.end(); }

    public synchronized void close() {
        epoch++; ServerSocket s = server; server = null; DatagramSocket u = udp; udp = null;
        try { if (s != null) s.close(); } catch (IOException ignored) { }
        if (u != null) u.close();
        for (Peer p : peers.values()) p.quiet();
        peers.clear(); in.clear(); inCount.set(0);
    }

    /** Eigene Adressen im lokalen Netz, durch Leerzeichen getrennt */
    public String address() {
        StringBuilder b = new StringBuilder();
        try { for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) { if (!n.isUp() || n.isLoopback()) continue; for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getAddress() instanceof Inet4Address && a.getBroadcast() != null && a.getAddress().isSiteLocalAddress()) { if (b.length() > 0) b.append(' '); b.append(a.getAddress().getHostAddress()); } } } catch (IOException ignored) { }
        return b.toString();
    }

    private void radio(final boolean hosting) throws IOException {
        DatagramSocket old = udp; if (old != null) old.close();
        final DatagramSocket u = new DatagramSocket(null); u.setReuseAddress(true); u.setBroadcast(true); u.bind(new InetSocketAddress(UDP)); udp = u;
        run("lan-rx", new Runnable() { public void run() {
            byte[] b = new byte[512];
            while (!u.isClosed()) try {
                DatagramPacket p = new DatagramPacket(b, b.length); u.receive(p); String m = new String(b, 0, p.getLength(), "UTF-8");
                if (!local(p.getAddress())) continue;
                if (hosting && m.equals(ASK)) shout(u, HERE + title, p.getAddress());
                else if (!hosting && m.startsWith(HERE)) push("?" + p.getAddress().getHostAddress() + "\t" + clean(m.substring(HERE.length())));
            } catch (IOException e) { if (u.isClosed()) return; }
        } });
        run("lan-tx", new Runnable() { public void run() {
            while (!u.isClosed()) { shout(u, hosting ? HERE + title : ASK, null); try { Thread.sleep(1200); } catch (InterruptedException e) { return; } }
        } });
    }

    private static void shout(DatagramSocket u, String m, InetAddress to) {
        try {
            byte[] b = m.getBytes("UTF-8");
            if (to != null) { u.send(new DatagramPacket(b, b.length, to, UDP)); return; }
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) { if (!n.isUp() || n.isLoopback()) continue; for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) try { u.send(new DatagramPacket(b, b.length, a.getBroadcast(), UDP)); } catch (IOException ignored) { } }
        } catch (IOException ignored) { }
    }

    private static boolean local(InetAddress a) { return a instanceof Inet4Address && !a.isAnyLocalAddress() && (a.isSiteLocalAddress() || a.isLinkLocalAddress() || a.isLoopbackAddress()); }
    private static String clean(String s) { s = s.replaceAll("[\\p{Cntrl}]", " ").trim(); return s.length() > 40 ? s.substring(0, 40) : s; }
    private static void run(String name, Runnable r) { Thread t = new Thread(r, name); t.setDaemon(true); t.start(); }

    private void open(Socket c, int id) throws IOException { c.setTcpNoDelay(true); c.setSoTimeout(9000); Peer p = new Peer(c, id); peers.put(id, p); push("+" + id); p.begin(); }

    private class Peer {
        final Socket c; final int id; final LinkedBlockingQueue<String> out = new LinkedBlockingQueue<String>(400); volatile boolean over;
        Peer(Socket c, int id) { this.c = c; this.id = id; }
        void send(String s) { if (!out.offer(s)) { out.poll(); out.offer(s); } }
        void quiet() { over = true; try { c.close(); } catch (IOException ignored) { } }
        void end() { boolean first; synchronized (this) { first = !over; over = true; } try { c.close(); } catch (IOException ignored) { } if (first && peers.remove(id, this)) push("-" + id); }
        void begin() {
            run("lan-out", new Runnable() { public void run() { // leere Zeile hält die Verbindung wach, auch während das Spiel neu lädt
                try { OutputStream o = c.getOutputStream(); while (!over) { String s = out.poll(2, TimeUnit.SECONDS); StringBuilder b = new StringBuilder(s == null ? "" : s).append('\n'); while ((s = out.poll()) != null) b.append(s).append('\n'); o.write(b.toString().getBytes("UTF-8")); o.flush(); } }
                catch (Exception e) { end(); }
            } });
            run("lan-in", new Runnable() { public void run() {
                try { InputStream i = new BufferedInputStream(c.getInputStream(), 32768); byte[] b = new byte[MAX_LINE * 3]; int n = 0, x; while (!over && (x = i.read()) >= 0) { if (x == '\n') { if (n > 0) push("=" + id + "\t" + new String(b, 0, n, "UTF-8")); n = 0; } else { if (n >= b.length) break; b[n++] = (byte) x; } } } catch (IOException ignored) { }
                end();
            } });
        }
    }
}

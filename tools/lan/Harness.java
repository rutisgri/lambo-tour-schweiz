import ch.lambotour.schweiz.Lan;
import com.sun.net.httpserver.*;
import java.net.*; import java.util.*;
/** Prüfstand: echte Lan-Klasse je Spieler, vom Testbrowser über HTTP bedient (/spieler/befehl?a=..&b=..) */
public class Harness {
  public static void main(String[] x) throws Exception {
    final Map<String, Lan> all = new HashMap<>(); HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", Integer.parseInt(x[0])), 0); s.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
    s.createContext("/", h -> { String[] p = h.getRequestURI().getPath().split("/"); String b = new String(h.getRequestBody().readAllBytes(), "UTF-8"), r = ""; Lan l; synchronized (all) { l = all.computeIfAbsent(p[1], k -> new Lan()); }
      switch (p[2]) { case "host": r = l.host(b); break; case "scan": r = l.scan(); break; case "join": l.join(b); break; case "send": { int i = b.indexOf('\n'); l.send(Integer.parseInt(b.substring(0, i)), b.substring(i + 1)); break; } case "kick": l.kick(Integer.parseInt(b)); break; case "poll": r = l.poll(); break; case "address": r = l.address(); break; case "close": l.close(); break; }
      byte[] o = r.getBytes("UTF-8"); h.getResponseHeaders().add("Access-Control-Allow-Origin", "*"); h.sendResponseHeaders(200, o.length == 0 ? -1 : o.length); if (o.length > 0) h.getResponseBody().write(o); h.close(); });
    s.start(); System.out.println("bereit");
  }
}

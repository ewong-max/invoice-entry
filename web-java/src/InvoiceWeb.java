import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.*;
import java.net.*;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.Executors;

/**
 * Invoice Entry - web version.
 * A small web server (Java built-in, no frameworks) that serves the invoice page
 * at http://localhost:8080 and stores data in text files next to the program.
 */
public class InvoiceWeb {
    static final String[] TYPES = {"Sales", "Purchase", "Expenses"};
    static final String[] MONTHS = {"Jan", "Feb", "Mar", "Apr", "May", "Jun",
                                    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
    static final int FIRST_PORT = 8080;

    static Store store;
    static HttpServer server;

    public static void main(String[] args) throws Exception {
        Path dir = dataDir();
        store = new Store(dir);

        int port = FIRST_PORT;
        // Already running? Just open the browser on the running copy.
        if (isOurAppRunning(port)) {
            openBrowser("http://localhost:" + port + "/");
            return;
        }
        server = null;
        for (int p = FIRST_PORT; p < FIRST_PORT + 20 && server == null; p++) {
            try {
                server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), p), 0);
                port = p;
            } catch (BindException busy) {
                // try next port
            }
        }
        if (server == null) throw new IOException("No free port between 8080 and 8099");

        server.createContext("/", InvoiceWeb::handle);
        server.setExecutor(Executors.newFixedThreadPool(4));
        server.start();
        String url = "http://localhost:" + port + "/";
        System.out.println("Invoice Entry running at " + url + "   (data folder: " + dir + ")");
        if (!Arrays.asList(args).contains("--no-browser")) openBrowser(url);
    }

    /** Folder of the .exe when packaged, otherwise the current folder. */
    static Path dataDir() {
        String exe = System.getProperty("jpackage.app-path");
        if (exe != null) return Paths.get(exe).toAbsolutePath().getParent();
        return Paths.get("").toAbsolutePath();
    }

    static boolean isOurAppRunning(int port) {
        try {
            HttpClient c = HttpClient.newBuilder().connectTimeout(Duration.ofMillis(500)).build();
            HttpResponse<String> r = c.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/ping"))
                    .timeout(Duration.ofSeconds(1)).build(), HttpResponse.BodyHandlers.ofString());
            return r.body().contains("invoice-entry");
        } catch (Exception e) {
            return false;
        }
    }

    static void openBrowser(String url) {
        try {
            new ProcessBuilder("rundll32", "url.dll,FileProtocolHandler", url).start();
        } catch (IOException e) {
            System.out.println("Open this address in your browser: " + url);
        }
    }

    // ------------------------------------------------------------------ routing
    static void handle(HttpExchange ex) throws IOException {
        try {
            String path = ex.getRequestURI().getPath();
            String method = ex.getRequestMethod();
            Map<String, String> q = parseForm(ex.getRequestURI().getRawQuery());
            if (method.equals("POST")) {
                q.putAll(parseForm(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8)));
            }
            switch (path) {
                case "/", "/index.html" -> sendResource(ex, "/index.html", "text/html; charset=utf-8");
                case "/api/ping" -> send(ex, 200, "application/json", "{\"app\":\"invoice-entry\"}");
                case "/api/settings" -> {
                    if (method.equals("POST")) {
                        String company = clean(q.get("company")), fy = clean(q.get("fy"));
                        if (company.isEmpty() || fy.isEmpty()) {
                            error(ex, "Please enter both Company Name and Financial Year.");
                            return;
                        }
                        store.saveSettings(company, fy);
                    }
                    send(ex, 200, "application/json", store.settingsJson());
                }
                case "/api/invoices" -> {
                    String type = q.getOrDefault("type", "");
                    if (!isType(type)) { error(ex, "Unknown invoice type."); return; }
                    if (method.equals("POST")) {
                        if (store.fy().isEmpty()) { error(ex, "Please set the Financial Year in Settings first."); return; }
                        Integer month = parseMonth(q.get("month"));
                        if (month == null) { error(ex, "Month must be a number from 1 to 12."); return; }
                        Long cents = parseAmount(q.get("amount"));
                        if (cents == null) { error(ex, "Please enter an RM amount, e.g. 1250.50"); return; }
                        store.add(type, month, cents);
                    }
                    send(ex, 200, "application/json", store.listJson(type));
                }
                case "/api/invoices/delete" -> {
                    if (!method.equals("POST")) { send(ex, 405, "text/plain", "POST only"); return; }
                    try { store.delete(Long.parseLong(q.getOrDefault("id", ""))); }
                    catch (NumberFormatException e) { error(ex, "Bad invoice id."); return; }
                    send(ex, 200, "application/json", "{\"ok\":true}");
                }
                case "/api/report" -> send(ex, 200, "application/json", store.reportJson());
                case "/api/report.csv" -> {
                    String fy = store.fy();
                    ex.getResponseHeaders().add("Content-Disposition",
                            "attachment; filename=\"Invoice Report FY" + fy.replaceAll("[^A-Za-z0-9 _-]", "_") + ".csv\"");
                    send(ex, 200, "text/csv; charset=utf-8", "﻿" + store.reportCsv());
                }
                case "/api/shutdown" -> {
                    if (!method.equals("POST")) { send(ex, 405, "text/plain", "POST only"); return; }
                    send(ex, 200, "application/json", "{\"ok\":true}");
                    new Thread(() -> { server.stop(0); System.exit(0); }).start();
                }
                default -> send(ex, 404, "text/plain", "Not found");
            }
        } catch (Exception e) {
            e.printStackTrace();
            send(ex, 500, "application/json", "{\"error\":" + js("Server error: " + e.getMessage()) + "}");
        } finally {
            ex.close();
        }
    }

    static boolean isType(String t) {
        for (String s : TYPES) if (s.equals(t)) return true;
        return false;
    }

    static Integer parseMonth(String s) {
        try {
            int m = Integer.parseInt(s == null ? "" : s.trim());
            return (m >= 1 && m <= 12) ? m : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static Long parseAmount(String s) {
        if (s == null) return null;
        String t = s.replace(",", "").replaceAll("(?i)rm", "").trim();
        try {
            long cents = new java.math.BigDecimal(t).movePointRight(2)
                    .setScale(0, java.math.RoundingMode.HALF_UP).longValueExact();
            return cents > 0 ? cents : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Remove tabs and line breaks so values fit the data file format. */
    static String clean(String s) {
        return s == null ? "" : s.replaceAll("[\\t\\r\\n]", " ").trim();
    }

    static Map<String, String> parseForm(String raw) {
        Map<String, String> m = new HashMap<>();
        if (raw == null || raw.isEmpty()) return m;
        for (String pair : raw.split("&")) {
            int i = pair.indexOf('=');
            String k = i < 0 ? pair : pair.substring(0, i);
            String v = i < 0 ? "" : pair.substring(i + 1);
            m.put(URLDecoder.decode(k, StandardCharsets.UTF_8), URLDecoder.decode(v, StandardCharsets.UTF_8));
        }
        return m;
    }

    static void sendResource(HttpExchange ex, String name, String type) throws IOException {
        try (InputStream in = InvoiceWeb.class.getResourceAsStream(name)) {
            if (in == null) { send(ex, 404, "text/plain", "Missing " + name); return; }
            byte[] b = in.readAllBytes();
            ex.getResponseHeaders().set("Content-Type", type);
            ex.getResponseHeaders().set("Cache-Control", "no-store");
            ex.sendResponseHeaders(200, b.length);
            ex.getResponseBody().write(b);
        }
    }

    static void error(HttpExchange ex, String msg) throws IOException {
        send(ex, 400, "application/json", "{\"error\":" + js(msg) + "}");
    }

    static void send(HttpExchange ex, int code, String type, String body) throws IOException {
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", type);
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(code, b.length);
        ex.getResponseBody().write(b);
    }

    /** JSON string literal. */
    static String js(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"' -> b.append("\\\"");
                case '\\' -> b.append("\\\\");
                case '\n' -> b.append("\\n");
                case '\r' -> b.append("\\r");
                case '\t' -> b.append("\\t");
                default -> {
                    if (c < 0x20 || c == '<' || c == '>' || c == '&') b.append(String.format("\\u%04x", (int) c));
                    else b.append(c);
                }
            }
        }
        return b.append('"').toString();
    }

    // -------------------------------------------------------------------- data
    record Invoice(long id, String fy, String type, int month, long cents) {}

    /**
     * settings.properties : company name and financial year
     * invoices.txt        : one invoice per line: id TAB fy TAB type TAB month TAB cents
     */
    static class Store {
        final Path settingsFile, invoiceFile;
        final Properties settings = new Properties();
        final List<Invoice> invoices = new ArrayList<>();
        long nextId = 1;

        Store(Path dir) throws IOException {
            settingsFile = dir.resolve("settings.properties");
            invoiceFile = dir.resolve("invoices.txt");
            if (Files.exists(settingsFile)) {
                try (Reader r = Files.newBufferedReader(settingsFile, StandardCharsets.UTF_8)) { settings.load(r); }
            }
            if (Files.exists(invoiceFile)) {
                for (String line : Files.readAllLines(invoiceFile, StandardCharsets.UTF_8)) {
                    String[] f = line.split("\t");
                    if (f.length != 5) continue;
                    try {
                        Invoice inv = new Invoice(Long.parseLong(f[0]), f[1], f[2], Integer.parseInt(f[3]), Long.parseLong(f[4]));
                        invoices.add(inv);
                        nextId = Math.max(nextId, inv.id() + 1);
                    } catch (NumberFormatException ignored) { }
                }
            }
        }

        synchronized String fy() { return settings.getProperty("fy", ""); }
        synchronized String company() { return settings.getProperty("company", ""); }

        synchronized void saveSettings(String company, String fy) throws IOException {
            settings.setProperty("company", company);
            settings.setProperty("fy", fy);
            Path tmp = settingsFile.resolveSibling("settings.properties.tmp");
            try (Writer w = Files.newBufferedWriter(tmp, StandardCharsets.UTF_8)) { settings.store(w, "Invoice Entry settings"); }
            Files.move(tmp, settingsFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        }

        synchronized void add(String type, int month, long cents) throws IOException {
            invoices.add(new Invoice(nextId++, fy(), type, month, cents));
            saveInvoices();
        }

        synchronized void delete(long id) throws IOException {
            if (invoices.removeIf(i -> i.id() == id)) saveInvoices();
        }

        void saveInvoices() throws IOException {
            StringBuilder b = new StringBuilder();
            for (Invoice i : invoices)
                b.append(i.id()).append('\t').append(i.fy()).append('\t').append(i.type()).append('\t')
                 .append(i.month()).append('\t').append(i.cents()).append('\n');
            Path tmp = invoiceFile.resolveSibling("invoices.txt.tmp");
            Files.writeString(tmp, b.toString(), StandardCharsets.UTF_8);
            Files.move(tmp, invoiceFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        }

        synchronized String settingsJson() {
            return "{\"company\":" + js(company()) + ",\"fy\":" + js(fy()) + "}";
        }

        synchronized String listJson(String type) {
            StringJoiner j = new StringJoiner(",", "[", "]");
            String fy = fy();
            for (Invoice i : invoices)
                if (i.fy().equals(fy) && i.type().equals(type))
                    j.add("{\"id\":" + i.id() + ",\"month\":" + i.month() + ",\"cents\":" + i.cents() + "}");
            return j.toString();
        }

        synchronized long[][] monthly() {
            long[][] t = new long[TYPES.length][12];
            String fy = fy();
            for (Invoice i : invoices) {
                if (!i.fy().equals(fy)) continue;
                for (int k = 0; k < TYPES.length; k++)
                    if (TYPES[k].equals(i.type())) t[k][i.month() - 1] += i.cents();
            }
            return t;
        }

        String reportJson() {
            long[][] t = monthly();
            StringJoiner o = new StringJoiner(",", "{", "}");
            for (int k = 0; k < TYPES.length; k++) {
                StringJoiner a = new StringJoiner(",", "[", "]");
                for (long v : t[k]) a.add(Long.toString(v));
                o.add(js(TYPES[k]) + ":" + a);
            }
            return o.toString();
        }

        String reportCsv() {
            long[][] t = monthly();
            StringBuilder b = new StringBuilder();
            b.append(csv(company())).append("\r\n").append(csv("Financial Year " + fy())).append("\r\n\r\n");
            b.append("Month,Sales (RM),Purchase (RM),Expenses (RM)\r\n");
            long[] tot = new long[TYPES.length];
            for (int m = 0; m < 12; m++) {
                b.append(MONTHS[m]);
                for (int k = 0; k < TYPES.length; k++) { b.append(',').append(rm(t[k][m])); tot[k] += t[k][m]; }
                b.append("\r\n");
            }
            b.append("Total");
            for (long v : tot) b.append(',').append(rm(v));
            return b.append("\r\n").toString();
        }

        static String rm(long cents) {
            return java.math.BigDecimal.valueOf(cents, 2).toPlainString();
        }

        static String csv(String s) {
            return "\"" + s.replace("\"", "\"\"") + "\"";
        }
    }
}

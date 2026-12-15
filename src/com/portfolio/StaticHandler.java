package com.portfolio;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;

/**
 * Serves static frontend files and supports clean SPA routes for public portfolio and private admin surfaces.
 */
public final class StaticHandler implements HttpHandler {
    private final Path publicDir;

    public StaticHandler(Path publicDir) {
        this.publicDir = publicDir.normalize();
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        String method = exchange.getRequestMethod().toUpperCase(Locale.ROOT);
        if (!"GET".equals(method) && !"HEAD".equals(method)) {
            byte[] msg = "Method Not Allowed".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(405, msg.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(msg);
            }
            return;
        }

        String rawPath = exchange.getRequestURI().getPath();
        Path target;

        if ("/".equals(rawPath) || rawPath.startsWith("/project/")) {
            target = publicDir.resolve("index.html");
        } else if ("/admin".equals(rawPath) || rawPath.startsWith("/admin/")) {
            target = publicDir.resolve("admin.html");
        } else {
            String rel = rawPath.startsWith("/") ? rawPath.substring(1) : rawPath;
            Path candidate = publicDir.resolve(rel).normalize();
            if (!candidate.startsWith(publicDir) || !Files.exists(candidate) || !Files.isRegularFile(candidate)) {
                byte[] notFound = "Not Found".getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
                exchange.sendResponseHeaders(404, notFound.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(notFound);
                }
                return;
            }
            target = candidate;
        }

        byte[] bytes = Files.readAllBytes(target);
        String mime = mimeType(target.getFileName().toString());
        exchange.getResponseHeaders().set("Content-Type", mime);
        if (mime.startsWith("text/html")) {
            exchange.getResponseHeaders().set("Cache-Control", "no-store, no-cache, must-revalidate");
        } else {
            exchange.getResponseHeaders().set("Cache-Control", "no-cache");
        }

        if ("HEAD".equals(method)) {
            exchange.sendResponseHeaders(200, -1);
            exchange.close();
            return;
        }

        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String mimeType(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }
}

package com.portfolio;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.*;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/**
 * REST API handler for public portfolio reads, PDF/image streaming, authentication, and admin mutations.
 */
public final class ApiHandler implements HttpHandler {
    private static final int MAX_BODY_BYTES = 16 * 1024 * 1024;

    private final PortfolioStore store;
    private final Auth auth;

    public ApiHandler(PortfolioStore store, Auth auth) {
        this.store = store;
        this.auth = auth;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        String method = exchange.getRequestMethod().toUpperCase(Locale.ROOT);
        String path = exchange.getRequestURI().getPath();
        String query = exchange.getRequestURI().getRawQuery();

        try {
            if ("OPTIONS".equals(method)) {
                sendBytes(exchange, 204, "text/plain", new byte[0]);
                return;
            }

            if ("GET".equals(method) && "/api/health".equals(path)) {
                Map<String, Object> res = new LinkedHashMap<>();
                res.put("status", "ok");
                sendJson(exchange, 200, res);
                return;
            }

            if ("GET".equals(method) && "/api/portfolio".equals(path)) {
                sendJson(exchange, 200, store.getSnapshot());
                return;
            }

            if ("GET".equals(method) && "/api/experience".equals(path)) {
                Map<String, Object> res = new LinkedHashMap<>();
                res.put("entries", store.getExperience());
                sendJson(exchange, 200, res);
                return;
            }

            if ("GET".equals(method) && path.startsWith("/api/projects/")) {
                String key = urlDecode(path.substring("/api/projects/".length()));
                Map<String, Object> project = store.getProjectBySlugOrId(key);
                if (project == null) {
                    sendError(exchange, 404, "Project not found");
                } else {
                    sendJson(exchange, 200, project);
                }
                return;
            }

            if ("GET".equals(method) && "/api/resume".equals(path)) {
                byte[] pdf = store.readResumeBytes();
                String filename = store.getResumeFilename().replace("\"", "");
                boolean download = query != null && (query.contains("download=1") || query.contains("disposition=attachment"));
                String disposition = (download ? "attachment" : "inline") + "; filename=\"" + filename + "\"";
                Headers h = exchange.getResponseHeaders();
                h.set("Content-Disposition", disposition);
                h.set("Cache-Control", "no-store, no-cache, must-revalidate");
                h.set("X-Content-Type-Options", "nosniff");
                sendBytes(exchange, 200, "application/pdf", pdf);
                return;
            }

            if ("GET".equals(method) && path.startsWith("/api/uploads/images/")) {
                String filename = urlDecode(path.substring("/api/uploads/images/".length()));
                Path file = store.resolveUploadedImage(filename);
                if (file == null || !Files.exists(file) || !Files.isRegularFile(file)) {
                    sendError(exchange, 404, "Image not found");
                    return;
                }
                byte[] bytes = Files.readAllBytes(file);
                exchange.getResponseHeaders().set("Cache-Control", "public, max-age=86400");
                sendBytes(exchange, 200, imageMimeType(filename), bytes);
                return;
            }

            if ("GET".equals(method) && path.startsWith("/api/uploads/pdfs/")) {
                String filename = urlDecode(path.substring("/api/uploads/pdfs/".length()));
                Path file = store.resolveUploadedPdf(filename);
                if (file == null || !Files.exists(file) || !Files.isRegularFile(file)) {
                    sendError(exchange, 404, "PDF not found");
                    return;
                }
                byte[] bytes = Files.readAllBytes(file);
                boolean download = query != null && (query.contains("download=1") || query.contains("disposition=attachment"));
                String safeName = filename.replace("\"", "");
                Headers h = exchange.getResponseHeaders();
                h.set("Content-Disposition", (download ? "attachment" : "inline") + "; filename=\"" + safeName + "\"");
                h.set("Cache-Control", "no-store, no-cache, must-revalidate");
                h.set("X-Content-Type-Options", "nosniff");
                sendBytes(exchange, 200, "application/pdf", bytes);
                return;
            }

            // Auth routes
            if ("POST".equals(method) && "/api/auth/login".equals(path)) {
                Map<String, Object> body = readJsonBody(exchange);
                String email = Json.str(body, "email");
                String password = Json.str(body, "password");
                if (!auth.authenticate(email, password)) {
                    sendError(exchange, 401, "Invalid email or password");
                    return;
                }
                String token = auth.createSessionToken();
                exchange.getResponseHeaders().add("Set-Cookie", auth.buildSetCookieHeader(token));
                Map<String, Object> res = new LinkedHashMap<>();
                res.put("authenticated", true);
                res.put("email", auth.getAdminEmail());
                sendJson(exchange, 200, res);
                return;
            }

            if ("POST".equals(method) && "/api/auth/logout".equals(path)) {
                exchange.getResponseHeaders().add("Set-Cookie", auth.buildClearCookieHeader());
                Map<String, Object> res = new LinkedHashMap<>();
                res.put("authenticated", false);
                sendJson(exchange, 200, res);
                return;
            }

            if ("GET".equals(method) && "/api/auth/me".equals(path)) {
                String adminEmail = auth.verifyRequest(exchange.getRequestHeaders());
                if (adminEmail == null) {
                    sendError(exchange, 401, "Not authenticated");
                    return;
                }
                Map<String, Object> res = new LinkedHashMap<>();
                res.put("authenticated", true);
                res.put("email", adminEmail);
                sendJson(exchange, 200, res);
                return;
            }

            // Admin routes
            if (path.startsWith("/api/admin/")) {
                String adminEmail = auth.verifyRequest(exchange.getRequestHeaders());
                if (adminEmail == null) {
                    sendError(exchange, 401, "Authentication required");
                    return;
                }
                handleAdmin(exchange, method, path);
                return;
            }

            sendError(exchange, 404, "Not found");
        } catch (IllegalArgumentException e) {
            sendError(exchange, 400, e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            sendError(exchange, 500, "Internal server error");
        }
    }

    private void handleAdmin(HttpExchange exchange, String method, String path) throws IOException {
        if ("PUT".equals(method) && "/api/admin/profile".equals(path)) {
            Map<String, Object> body = readJsonBody(exchange);
            sendJson(exchange, 200, store.updateProfile(body));
            return;
        }

        if ("PUT".equals(method) && "/api/admin/projects/reorder".equals(path)) {
            Map<String, Object> body = readJsonBody(exchange);
            List<Object> raw = Json.asList(body.get("orderedIds"));
            List<String> ids = new ArrayList<>();
            if (raw != null) {
                for (Object o : raw) ids.add(String.valueOf(o));
            }
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("projects", store.reorderProjects(ids));
            sendJson(exchange, 200, res);
            return;
        }

        if ("POST".equals(method) && "/api/admin/projects".equals(path)) {
            Map<String, Object> body = readJsonBody(exchange);
            sendJson(exchange, 201, store.addProject(body));
            return;
        }

        if (path.startsWith("/api/admin/projects/")) {
            String id = urlDecode(path.substring("/api/admin/projects/".length()));
            if ("PUT".equals(method)) {
                Map<String, Object> body = readJsonBody(exchange);
                Map<String, Object> updated = store.updateProject(id, body);
                if (updated == null) {
                    sendError(exchange, 404, "Project not found");
                } else {
                    sendJson(exchange, 200, updated);
                }
                return;
            }
            if ("DELETE".equals(method)) {
                boolean removed = store.deleteProject(id);
                if (!removed) {
                    sendError(exchange, 404, "Project not found");
                } else {
                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("deleted", true);
                    sendJson(exchange, 200, res);
                }
                return;
            }
        }

        if ("POST".equals(method) && "/api/admin/recommendations".equals(path)) {
            Map<String, Object> body = readJsonBody(exchange);
            sendJson(exchange, 201, store.addRecommendation(body));
            return;
        }

        if ("PUT".equals(method) && "/api/admin/experience/reorder".equals(path)) {
            Map<String, Object> body = readJsonBody(exchange);
            List<Object> raw = Json.asList(body.get("orderedIds"));
            List<String> ids = new ArrayList<>();
            if (raw != null) {
                for (Object o : raw) ids.add(String.valueOf(o));
            }
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("entries", store.reorderExperience(ids));
            sendJson(exchange, 200, res);
            return;
        }

        if ("POST".equals(method) && "/api/admin/experience".equals(path)) {
            Map<String, Object> body = readJsonBody(exchange);
            sendJson(exchange, 201, store.addExperience(body));
            return;
        }

        if (path.startsWith("/api/admin/experience/")) {
            String id = urlDecode(path.substring("/api/admin/experience/".length()));
            if ("PUT".equals(method)) {
                Map<String, Object> body = readJsonBody(exchange);
                Map<String, Object> updated = store.updateExperience(id, body);
                if (updated == null) {
                    sendError(exchange, 404, "Experience entry not found");
                } else {
                    sendJson(exchange, 200, updated);
                }
                return;
            }
            if ("DELETE".equals(method)) {
                boolean removed = store.deleteExperience(id);
                if (!removed) {
                    sendError(exchange, 404, "Experience entry not found");
                } else {
                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("deleted", true);
                    sendJson(exchange, 200, res);
                }
                return;
            }
        }

        if (path.startsWith("/api/admin/recommendations/")) {
            String id = urlDecode(path.substring("/api/admin/recommendations/".length()));
            if ("PUT".equals(method)) {
                Map<String, Object> body = readJsonBody(exchange);
                Map<String, Object> updated = store.updateRecommendation(id, body);
                if (updated == null) {
                    sendError(exchange, 404, "Recommendation not found");
                } else {
                    sendJson(exchange, 200, updated);
                }
                return;
            }
            if ("DELETE".equals(method)) {
                boolean removed = store.deleteRecommendation(id);
                if (!removed) {
                    sendError(exchange, 404, "Recommendation not found");
                } else {
                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("deleted", true);
                    sendJson(exchange, 200, res);
                }
                return;
            }
        }

        if ("POST".equals(method) && "/api/admin/resume".equals(path)) {
            MultipartParser.Part part = readUploadedFilePart(exchange, "file", "resume");
            if (part == null) {
                sendError(exchange, 400, "Missing PDF file in multipart upload");
                return;
            }
            Map<String, Object> meta = store.saveResume(part.filename, part.data);
            sendJson(exchange, 200, meta);
            return;
        }

        if ("POST".equals(method) && "/api/admin/upload-image".equals(path)) {
            MultipartParser.Part part = readUploadedFilePart(exchange, "file", "image");
            if (part == null) {
                sendError(exchange, 400, "Missing image file in multipart upload");
                return;
            }
            String url = store.saveUploadedImage(part.filename, part.data);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("url", url);
            sendJson(exchange, 200, res);
            return;
        }

        if ("POST".equals(method) && "/api/admin/upload-pdf".equals(path)) {
            MultipartParser.Part part = readUploadedFilePart(exchange, "file", "pdf");
            if (part == null) {
                sendError(exchange, 400, "Missing PDF file in multipart upload");
                return;
            }
            Map<String, Object> meta = store.saveUploadedPdf(part.filename, part.data);
            sendJson(exchange, 200, meta);
            return;
        }

        if ("PUT".equals(method) && "/api/admin/password".equals(path)) {
            Map<String, Object> body = readJsonBody(exchange);
            String currentPw = Json.str(body, "currentPassword");
            String newPw = Json.str(body, "newPassword");
            if (!auth.updatePassword(currentPw, newPw)) {
                sendError(exchange, 400, "Current password is incorrect");
                return;
            }
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("updated", true);
            sendJson(exchange, 200, res);
            return;
        }

        sendError(exchange, 404, "Admin endpoint not found");
    }

    private MultipartParser.Part readUploadedFilePart(HttpExchange exchange, String... preferredKeys) throws IOException {
        String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
        String boundary = MultipartParser.extractBoundary(contentType);
        if (boundary == null) {
            throw new IllegalArgumentException("Expected multipart/form-data Content-Type");
        }
        byte[] body = readBodyBytes(exchange);
        Map<String, MultipartParser.Part> parts = MultipartParser.parse(body, boundary);
        for (String key : preferredKeys) {
            if (parts.containsKey(key)) return parts.get(key);
        }
        return parts.values().stream().filter(p -> p.filename != null).findFirst().orElse(null);
    }

    private Map<String, Object> readJsonBody(HttpExchange exchange) throws IOException {
        byte[] bytes = readBodyBytes(exchange);
        String raw = new String(bytes, StandardCharsets.UTF_8);
        if (raw.trim().isEmpty()) return new LinkedHashMap<>();
        return Json.parseObject(raw);
    }

    private byte[] readBodyBytes(HttpExchange exchange) throws IOException {
        try (InputStream is = exchange.getRequestBody();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int total = 0;
            int n;
            while ((n = is.read(buf)) != -1) {
                total += n;
                if (total > MAX_BODY_BYTES) {
                    throw new IllegalArgumentException("Request payload too large");
                }
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    private static void sendJson(HttpExchange exchange, int status, Object payload) throws IOException {
        exchange.getResponseHeaders().set("Cache-Control", "no-store, no-cache, must-revalidate");
        byte[] bytes = Json.stringify(payload).getBytes(StandardCharsets.UTF_8);
        sendBytes(exchange, status, "application/json; charset=utf-8", bytes);
    }

    private static void sendError(HttpExchange exchange, int status, String message) throws IOException {
        Map<String, Object> err = new LinkedHashMap<>();
        err.put("error", message == null ? "Request failed" : message);
        sendJson(exchange, status, err);
    }

    private static void sendBytes(HttpExchange exchange, int status, String contentType, byte[] bytes) throws IOException {
        Headers h = exchange.getResponseHeaders();
        h.set("Content-Type", contentType);
        if (status == 204) {
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
            return;
        }
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String urlDecode(String s) {
        try {
            return URLDecoder.decode(s, "UTF-8");
        } catch (UnsupportedEncodingException e) {
            return s;
        }
    }

    private static String imageMimeType(String filename) {
        String lower = filename.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".gif")) return "image/gif";
        return "application/octet-stream";
    }
}

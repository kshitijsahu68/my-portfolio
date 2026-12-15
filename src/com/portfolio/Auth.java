package com.portfolio;

import com.sun.net.httpserver.Headers;

import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.*;

/**
 * Single-admin authentication manager using PBKDF2 password hashing and HMAC-SHA256 session cookies.
 */
public final class Auth {
    public static final String SESSION_COOKIE = "portfolio_session";
    private static final long SESSION_TTL_MS = 7L * 24 * 60 * 60 * 1000;
    private static final int PBKDF2_ITERATIONS = 65536;
    private static final int KEY_LENGTH = 256;

    private final Path authFile;
    private final SecureRandom random = new SecureRandom();

    private String adminEmail;
    private String passwordSaltHex;
    private String passwordHashHex;
    private byte[] sessionSecret;

    public Auth(Path authFile) throws IOException {
        this.authFile = authFile;
        loadOrInit();
    }

    private synchronized void loadOrInit() throws IOException {
        if (Files.exists(authFile)) {
            String raw = new String(Files.readAllBytes(authFile), StandardCharsets.UTF_8);
            Map<String, Object> data = Json.parseObject(raw);
            this.adminEmail = Json.str(data, "email", "kshitijsahu16@gmail.com");
            this.passwordSaltHex = Json.str(data, "salt");
            this.passwordHashHex = Json.str(data, "passwordHash");
            String secretHex = Json.str(data, "sessionSecret");
            this.sessionSecret = fromHex(secretHex);
            return;
        }

        String defaultEmail = envOrDefault("PORTFOLIO_ADMIN_EMAIL", "kshitijsahu16@gmail.com");
        String defaultPass = envOrDefault("PORTFOLIO_ADMIN_PASSWORD", "studio-portfolio-2026");

        byte[] salt = new byte[16];
        random.nextBytes(salt);
        byte[] secret = new byte[32];
        random.nextBytes(secret);

        this.adminEmail = defaultEmail;
        this.passwordSaltHex = toHex(salt);
        this.passwordHashHex = hashPassword(defaultPass, salt);
        this.sessionSecret = secret;
        save();
    }

    private static String envOrDefault(String key, String fallback) {
        String v = System.getenv(key);
        return (v != null && !v.trim().isEmpty()) ? v.trim() : fallback;
    }

    private synchronized void save() throws IOException {
        Files.createDirectories(authFile.getParent());
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("email", adminEmail);
        data.put("salt", passwordSaltHex);
        data.put("passwordHash", passwordHashHex);
        data.put("sessionSecret", toHex(sessionSecret));

        Path tmp = authFile.resolveSibling(authFile.getFileName() + ".tmp");
        Files.write(tmp, Json.stringify(data).getBytes(StandardCharsets.UTF_8));
        Files.move(tmp, authFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    public synchronized String getAdminEmail() {
        return adminEmail;
    }

    public synchronized boolean authenticate(String email, String password) {
        if (email == null || password == null) return false;
        if (!adminEmail.equalsIgnoreCase(email.trim())) return false;
        byte[] salt = fromHex(passwordSaltHex);
        String computed = hashPassword(password, salt);
        return MessageDigest.isEqual(
                computed.getBytes(StandardCharsets.UTF_8),
                passwordHashHex.getBytes(StandardCharsets.UTF_8)
        );
    }

    public synchronized boolean updatePassword(String currentPassword, String newPassword) throws IOException {
        if (!authenticate(adminEmail, currentPassword)) return false;
        if (newPassword == null || newPassword.length() < 8) {
            throw new IllegalArgumentException("New password must be at least 8 characters");
        }
        byte[] salt = new byte[16];
        random.nextBytes(salt);
        this.passwordSaltHex = toHex(salt);
        this.passwordHashHex = hashPassword(newPassword, salt);
        save();
        return true;
    }

    public synchronized String createSessionToken() {
        long expiresAt = System.currentTimeMillis() + SESSION_TTL_MS;
        String payload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString((adminEmail + "|" + expiresAt).getBytes(StandardCharsets.UTF_8));
        String sig = hmac(payload);
        return payload + "." + sig;
    }

    public synchronized String verifyRequest(Headers requestHeaders) {
        List<String> cookies = requestHeaders.get("Cookie");
        if (cookies == null) return null;
        for (String header : cookies) {
            String[] parts = header.split(";");
            for (String part : parts) {
                String trimmed = part.trim();
                int eq = trimmed.indexOf('=');
                if (eq <= 0) continue;
                String name = trimmed.substring(0, eq).trim();
                String val = trimmed.substring(eq + 1).trim();
                if (SESSION_COOKIE.equals(name)) {
                    String email = verifyToken(val);
                    if (email != null) return email;
                }
            }
        }
        return null;
    }

    private String verifyToken(String token) {
        if (token == null || token.isEmpty()) return null;
        int dot = token.indexOf('.');
        if (dot <= 0) return null;
        String payload = token.substring(0, dot);
        String sig = token.substring(dot + 1);
        String expected = hmac(payload);
        if (!MessageDigest.isEqual(sig.getBytes(StandardCharsets.UTF_8), expected.getBytes(StandardCharsets.UTF_8))) {
            return null;
        }
        try {
            String decoded = new String(Base64.getUrlDecoder().decode(payload), StandardCharsets.UTF_8);
            int sep = decoded.lastIndexOf('|');
            if (sep <= 0) return null;
            String email = decoded.substring(0, sep);
            long expiresAt = Long.parseLong(decoded.substring(sep + 1));
            if (System.currentTimeMillis() > expiresAt) return null;
            if (!adminEmail.equalsIgnoreCase(email)) return null;
            return email;
        } catch (Exception e) {
            return null;
        }
    }

    public String buildSetCookieHeader(String token) {
        long maxAgeSec = SESSION_TTL_MS / 1000L;
        return SESSION_COOKIE + "=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + maxAgeSec;
    }

    public String buildClearCookieHeader() {
        return SESSION_COOKIE + "=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
    }

    private String hmac(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(sessionSecret, "HmacSHA256"));
            byte[] out = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(out);
        } catch (Exception e) {
            throw new IllegalStateException("HMAC failure", e);
        }
    }

    private static String hashPassword(String password, byte[] salt) {
        try {
            PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, PBKDF2_ITERATIONS, KEY_LENGTH);
            SecretKeyFactory skf = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
            return toHex(skf.generateSecret(spec).getEncoded());
        } catch (Exception e) {
            throw new IllegalStateException("Password hashing failure", e);
        }
    }

    private static String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b & 0xff));
        }
        return sb.toString();
    }

    private static byte[] fromHex(String hex) {
        int len = hex.length();
        byte[] out = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            out[i / 2] = (byte) Integer.parseInt(hex.substring(i, i + 2), 16);
        }
        return out;
    }
}

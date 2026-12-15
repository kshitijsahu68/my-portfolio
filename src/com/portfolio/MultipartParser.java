package com.portfolio;

import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * Pure-Java binary-safe multipart/form-data parser.
 */
public final class MultipartParser {
    private MultipartParser() {}

    public static final class Part {
        public final String name;
        public final String filename;
        public final String contentType;
        public final byte[] data;

        public Part(String name, String filename, String contentType, byte[] data) {
            this.name = name;
            this.filename = filename;
            this.contentType = contentType;
            this.data = data;
        }
    }

    public static String extractBoundary(String contentType) {
        if (contentType == null) return null;
        for (String param : contentType.split(";")) {
            String trimmed = param.trim();
            if (trimmed.toLowerCase(Locale.ROOT).startsWith("boundary=")) {
                String b = trimmed.substring("boundary=".length()).trim();
                if (b.startsWith("\"") && b.endsWith("\"") && b.length() >= 2) {
                    b = b.substring(1, b.length() - 1);
                }
                return b;
            }
        }
        return null;
    }

    public static Map<String, Part> parse(byte[] body, String boundary) {
        Map<String, Part> parts = new LinkedHashMap<>();
        if (body == null || boundary == null || boundary.isEmpty()) return parts;

        byte[] delim = ("--" + boundary).getBytes(StandardCharsets.ISO_8859_1);
        byte[] headerSep = new byte[]{'\r', '\n', '\r', '\n'};

        int pos = indexOf(body, delim, 0);
        while (pos >= 0) {
            int afterDelim = pos + delim.length;
            if (afterDelim + 1 < body.length && body[afterDelim] == '-' && body[afterDelim + 1] == '-') {
                break; // closing boundary --boundary--
            }
            if (afterDelim + 1 < body.length && body[afterDelim] == '\r' && body[afterDelim + 1] == '\n') {
                afterDelim += 2;
            } else if (afterDelim < body.length && body[afterDelim] == '\n') {
                afterDelim += 1;
            }

            int headersEnd = indexOf(body, headerSep, afterDelim);
            if (headersEnd < 0) break;

            String headersBlock = new String(body, afterDelim, headersEnd - afterDelim, StandardCharsets.UTF_8);
            int contentStart = headersEnd + 4;

            int nextBoundary = indexOf(body, delim, contentStart);
            if (nextBoundary < 0) break;

            int contentEnd = nextBoundary;
            if (contentEnd >= 2 && body[contentEnd - 2] == '\r' && body[contentEnd - 1] == '\n') {
                contentEnd -= 2;
            } else if (contentEnd >= 1 && body[contentEnd - 1] == '\n') {
                contentEnd -= 1;
            }

            byte[] data = Arrays.copyOfRange(body, contentStart, Math.max(contentStart, contentEnd));
            Part parsed = parsePart(headersBlock, data);
            if (parsed != null && parsed.name != null) {
                parts.put(parsed.name, parsed);
            }

            pos = nextBoundary;
        }
        return parts;
    }

    private static Part parsePart(String headersBlock, byte[] data) {
        String name = null;
        String filename = null;
        String contentType = "application/octet-stream";

        for (String line : headersBlock.split("\r?\n")) {
            int colon = line.indexOf(':');
            if (colon <= 0) continue;
            String key = line.substring(0, colon).trim().toLowerCase(Locale.ROOT);
            String val = line.substring(colon + 1).trim();
            if ("content-disposition".equals(key)) {
                name = extractAttr(val, "name");
                filename = extractAttr(val, "filename");
            } else if ("content-type".equals(key)) {
                contentType = val;
            }
        }
        return new Part(name, filename, contentType, data);
    }

    private static String extractAttr(String headerVal, String attrName) {
        String needle = attrName + "=\"";
        int idx = headerVal.indexOf(needle);
        if (idx < 0) return null;
        int start = idx + needle.length();
        int end = headerVal.indexOf('"', start);
        if (end < 0) return null;
        return headerVal.substring(start, end);
    }

    private static int indexOf(byte[] haystack, byte[] needle, int from) {
        outer:
        for (int i = from; i <= haystack.length - needle.length; i++) {
            for (int j = 0; j < needle.length; j++) {
                if (haystack[i + j] != needle[j]) continue outer;
            }
            return i;
        }
        return -1;
    }
}

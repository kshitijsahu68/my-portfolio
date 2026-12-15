package com.portfolio;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * Generates a valid, well-typeset PDF 1.4 resume document with accurate xref offsets.
 */
public final class PdfGenerator {
    private PdfGenerator() {}

    public static byte[] createDefaultResumePdf() {
        StringBuilder stream = new StringBuilder();
        int y = 742;

        // Top editorial rule
        stream.append("0.72 0.33 0.18 RG 1.5 w 56 764 m 556 764 l S\n");
        stream.append("0 0 0 RG 0 0 0 rg\n");

        // Header
        y = drawText(stream, "F2", 24, 56, y, "Elena Vance");
        y -= 2;
        stream.append("0.38 0.36 0.33 rg\n");
        y = drawText(stream, "F1", 11, 56, y, "Senior Product & UI/UX Designer  |  7+ Years Experience");
        y = drawText(stream, "F1", 9.5f, 56, y - 2, "San Francisco, CA  |  elena@vance.studio  |  linkedin.com/in/elenavance");
        stream.append("0 0 0 rg\n");

        y -= 10;
        stream.append("0.85 0.83 0.80 RG 0.6 w 56 " + y + " m 556 " + y + " l S\n");
        y -= 20;

        // Summary
        y = drawSectionHeading(stream, 56, y, "PROFILE");
        y = drawText(stream, "F1", 10, 56, y, "Senior UI/UX designer specializing in calm, high-trust digital products across fintech,");
        y = drawText(stream, "F1", 10, 56, y, "clinical health, and creative tooling. Led end-to-end 0-to-1 launches and multi-platform");
        y = drawText(stream, "F1", 10, 56, y, "design systems serving 4M+ monthly active users.");

        y -= 12;
        y = drawSectionHeading(stream, 56, y, "SELECTED EXPERIENCE");

        y = drawRole(stream, 56, y, "Staff / Senior Product Designer  --  Kinetik Treasury", "2023 - Present");
        y = drawBullet(stream, 56, y, "Redesigned multi-currency treasury workflows, cutting onboarding time by 42%.");
        y = drawBullet(stream, 56, y, "Established token-driven UI architecture shared across 6 web and iOS squads.");

        y -= 8;
        y = drawRole(stream, 56, y, "Senior UI/UX Designer  --  Veridian Health", "2020 - 2023");
        y = drawBullet(stream, 56, y, "Led clinician triage workspace redesign across 18 partner hospitals.");
        y = drawBullet(stream, 56, y, "Reduced charting errors by 31% through progressive disclosure and keyboard-first UX.");

        y -= 8;
        y = drawRole(stream, 56, y, "Product Designer  --  Atelier Spatial Tools", "2018 - 2020");
        y = drawBullet(stream, 56, y, "Crafted collaborative canvas inspectors, gesture interactions, and motion specs.");
        y = drawBullet(stream, 56, y, "Partnered directly with WebGL engineers on 60fps micro-interaction timing.");

        y -= 12;
        y = drawSectionHeading(stream, 56, y, "CAPABILITIES & TOOLS");
        y = drawText(stream, "F1", 10, 56, y, "Product Strategy  /  Interaction Design  /  Design Systems  /  Prototyping  /  User Research");
        y = drawText(stream, "F1", 10, 56, y, "Figma  /  ProtoPie  /  Motion Choreography  /  HTML & CSS  /  Accessibility (WCAG AA)");

        y -= 12;
        y = drawSectionHeading(stream, 56, y, "EDUCATION");
        y = drawText(stream, "F2", 10, 56, y, "B.F.A. Communication Design  --  Rhode Island School of Design");

        byte[] contentBytes = stream.toString().getBytes(StandardCharsets.US_ASCII);

        List<String> objects = new ArrayList<>();
        objects.add("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
        objects.add("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
        objects.add("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n");
        objects.add("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");
        objects.add("5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");
        objects.add("6 0 obj\n<< /Length " + contentBytes.length + " >>\nstream\n"
                + new String(contentBytes, StandardCharsets.US_ASCII)
                + "endstream\nendobj\n");

        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            out.write("%PDF-1.4\n".getBytes(StandardCharsets.US_ASCII));
            List<Integer> offsets = new ArrayList<>();
            for (String obj : objects) {
                offsets.add(out.size());
                out.write(obj.getBytes(StandardCharsets.US_ASCII));
            }
            int xrefStart = out.size();
            StringBuilder xref = new StringBuilder();
            xref.append("xref\n0 ").append(objects.size() + 1).append("\n");
            xref.append("0000000000 65535 f \n");
            for (int off : offsets) {
                xref.append(String.format("%010d 00000 n \n", off));
            }
            xref.append("trailer\n<< /Size ").append(objects.size() + 1).append(" /Root 1 0 R >>\n");
            xref.append("startxref\n").append(xrefStart).append("\n%%EOF\n");
            out.write(xref.toString().getBytes(StandardCharsets.US_ASCII));
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to build default PDF", e);
        }
    }

    private static int drawSectionHeading(StringBuilder sb, int x, int y, String title) {
        sb.append("0.72 0.33 0.18 rg\n");
        int nextY = drawText(sb, "F2", 9, x, y, title);
        sb.append("0 0 0 rg\n");
        return nextY - 2;
    }

    private static int drawRole(StringBuilder sb, int x, int y, String title, String dates) {
        sb.append("BT /F2 10.5 Tf ").append(x).append(' ').append(y).append(" Td (")
                .append(escapePdf(title)).append(") Tj ET\n");
        sb.append("0.42 0.40 0.37 rg BT /F1 9.5 Tf 470 ").append(y).append(" Td (")
                .append(escapePdf(dates)).append(") Tj ET 0 0 0 rg\n");
        return y - 15;
    }

    private static int drawBullet(StringBuilder sb, int x, int y, String text) {
        return drawText(sb, "F1", 9.8f, x + 10, y, "- " + text);
    }

    private static int drawText(StringBuilder sb, String font, float size, int x, int y, String text) {
        sb.append("BT /").append(font).append(' ').append(size).append(" Tf ")
                .append(x).append(' ').append(y).append(" Td (")
                .append(escapePdf(text)).append(") Tj ET\n");
        return y - Math.round(size * 1.45f);
    }

    private static String escapePdf(String s) {
        return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
    }
}

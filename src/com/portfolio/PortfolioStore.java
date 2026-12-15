package com.portfolio;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Thread-safe file-backed store for portfolio content, uploaded cover images, and resume PDF.
 */
public final class PortfolioStore {
    private static final Pattern NON_SLUG = Pattern.compile("[^a-z0-9]+");

    private final Path dataDir;
    private final Path publicDir;
    private final Path portfolioFile;
    private final Path experienceFile;
    private final Path resumeFile;
    private final Path imagesDir;
    private final Path pdfsDir;

    private Map<String, Object> state;
    private List<Object> experienceEntries;

    public PortfolioStore(Path dataDir) throws IOException {
        this(dataDir, null);
    }

    public PortfolioStore(Path dataDir, Path publicDir) throws IOException {
        this.dataDir = dataDir;
        this.publicDir = publicDir;
        this.portfolioFile = dataDir.resolve("portfolio.json");
        this.experienceFile = dataDir.resolve("experience.json");
        this.resumeFile = dataDir.resolve("uploads").resolve("resume.pdf");
        this.imagesDir = dataDir.resolve("uploads").resolve("images");
        this.pdfsDir = dataDir.resolve("uploads").resolve("pdfs");
        Files.createDirectories(imagesDir);
        Files.createDirectories(pdfsDir);
        loadOrSeed();
        syncStaticExport();
    }

    private synchronized void loadOrSeed() throws IOException {
        if (Files.exists(portfolioFile)) {
            String raw = new String(Files.readAllBytes(portfolioFile), StandardCharsets.UTF_8);
            this.state = Json.parseObject(raw);
            Map<String, Object> prof = Json.asMap(this.state.get("profile"));
            if (prof != null && !prof.containsKey("phone")) {
                prof.put("phone", "+1 (415) 555-0148");
                saveState();
            }
            ensureResumeExists();
            loadOrSeedExperience();
            return;
        }

        SeedData.seedCoverImages(imagesDir);
        byte[] defaultPdf = PdfGenerator.createDefaultResumePdf();
        Files.createDirectories(resumeFile.getParent());
        Files.write(resumeFile, defaultPdf);

        this.state = SeedData.createInitialPortfolio(
                "Elena_Vance_Senior_UX_Resume.pdf",
                defaultPdf.length,
                Instant.now().toString()
        );
        saveState();
        loadOrSeedExperience();
    }

    private synchronized void loadOrSeedExperience() throws IOException {
        if (Files.exists(experienceFile)) {
            String raw = new String(Files.readAllBytes(experienceFile), StandardCharsets.UTF_8);
            Map<String, Object> doc = Json.parseObject(raw);
            List<Object> loaded = Json.asList(doc.get("entries"));
            this.experienceEntries = loaded != null ? new ArrayList<>(loaded) : new ArrayList<>();
            sortExperienceEntries();
            return;
        }
        this.experienceEntries = SeedData.createInitialExperience();
        sortExperienceEntries();
        saveExperience();
    }

    private synchronized void saveExperience() throws IOException {
        Files.createDirectories(experienceFile.getParent());
        sortExperienceEntries();
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("updatedAt", Instant.now().toString());
        doc.put("entries", experienceEntries);
        Path tmp = experienceFile.resolveSibling(experienceFile.getFileName() + ".tmp");
        Files.write(tmp, Json.stringify(doc).getBytes(StandardCharsets.UTF_8));
        Files.move(tmp, experienceFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        syncStaticExport();
    }

    private void sortExperienceEntries() {
        experienceEntries.sort(Comparator.comparingLong(o -> Json.num(Json.asMap(o), "sortOrder", 0)));
    }

    private void ensureResumeExists() throws IOException {
        if (!Files.exists(resumeFile)) {
            byte[] defaultPdf = PdfGenerator.createDefaultResumePdf();
            Files.createDirectories(resumeFile.getParent());
            Files.write(resumeFile, defaultPdf);
            Map<String, Object> resume = new LinkedHashMap<>();
            resume.put("filename", "Elena_Vance_Senior_UX_Resume.pdf");
            resume.put("sizeBytes", defaultPdf.length);
            resume.put("updatedAt", Instant.now().toString());
            state.put("resume", resume);
            saveState();
        }
    }

    private synchronized void saveState() throws IOException {
        Files.createDirectories(portfolioFile.getParent());
        state.put("updatedAt", Instant.now().toString());
        Path tmp = portfolioFile.resolveSibling(portfolioFile.getFileName() + ".tmp");
        Files.write(tmp, Json.stringify(state).getBytes(StandardCharsets.UTF_8));
        Files.move(tmp, portfolioFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        syncStaticExport();
    }

    /**
     * Mirrors portfolio JSON and uploaded assets into public/ so static hosts (e.g. Vercel) work without a backend.
     */
    public synchronized void syncStaticExport() throws IOException {
        if (publicDir == null || state == null) return;
        Path staticDataFile = publicDir.resolve("data").resolve("portfolio.json");
        Files.createDirectories(staticDataFile.getParent());

        Map<String, Object> snap = new LinkedHashMap<>(state);
        if (experienceEntries != null) {
            snap.put("experience", getExperience());
        }
        String jsonText = Json.stringify(snap).replace("\"/api/uploads/", "\"/uploads/");
        Path tmp = staticDataFile.resolveSibling("portfolio.json.tmp");
        Files.write(tmp, jsonText.getBytes(StandardCharsets.UTF_8));
        Files.move(tmp, staticDataFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);

        Path staticUploads = publicDir.resolve("uploads");
        Path staticImages = staticUploads.resolve("images");
        Path staticPdfs = staticUploads.resolve("pdfs");
        Files.createDirectories(staticImages);
        Files.createDirectories(staticPdfs);

        if (Files.exists(resumeFile)) {
            Files.copy(resumeFile, staticUploads.resolve("resume.pdf"), StandardCopyOption.REPLACE_EXISTING);
        }
        copyDirFiles(imagesDir, staticImages);
        copyDirFiles(pdfsDir, staticPdfs);
    }

    private static void copyDirFiles(Path srcDir, Path destDir) throws IOException {
        if (!Files.exists(srcDir)) return;
        try (java.util.stream.Stream<Path> stream = Files.list(srcDir)) {
            for (Path p : (Iterable<Path>) stream::iterator) {
                if (Files.isRegularFile(p)) {
                    Files.copy(p, destDir.resolve(p.getFileName()), StandardCopyOption.REPLACE_EXISTING);
                }
            }
        }
    }

    public synchronized Map<String, Object> getSnapshot() {
        Map<String, Object> snap = Json.parseObject(Json.stringifyCompact(state));
        snap.put("experience", getExperience());
        return snap;
    }

    public synchronized List<Object> getExperience() {
        sortExperienceEntries();
        Map<String, Object> wrapper = new LinkedHashMap<>();
        wrapper.put("entries", experienceEntries);
        return Json.asList(Json.parseObject(Json.stringifyCompact(wrapper)).get("entries"));
    }

    public synchronized Map<String, Object> addExperience(Map<String, Object> payload) throws IOException {
        String id = "exp-" + UUID.randomUUID().toString().substring(0, 8);
        int defaultOrder = experienceEntries.size();
        Map<String, Object> entry = normalizeExperience(id, payload, defaultOrder);
        experienceEntries.add(entry);
        saveExperience();
        return entry;
    }

    public synchronized Map<String, Object> updateExperience(String id, Map<String, Object> payload) throws IOException {
        for (int i = 0; i < experienceEntries.size(); i++) {
            Map<String, Object> existing = Json.asMap(experienceEntries.get(i));
            if (existing != null && id.equals(Json.str(existing, "id"))) {
                int currentOrder = (int) Json.num(existing, "sortOrder", i);
                Map<String, Object> updated = normalizeExperience(id, payload, currentOrder);
                experienceEntries.set(i, updated);
                saveExperience();
                return updated;
            }
        }
        return null;
    }

    public synchronized boolean deleteExperience(String id) throws IOException {
        Iterator<Object> it = experienceEntries.iterator();
        boolean removed = false;
        while (it.hasNext()) {
            Map<String, Object> item = Json.asMap(it.next());
            if (item != null && id.equals(Json.str(item, "id"))) {
                it.remove();
                removed = true;
                break;
            }
        }
        if (removed) {
            for (int i = 0; i < experienceEntries.size(); i++) {
                Map<String, Object> item = Json.asMap(experienceEntries.get(i));
                if (item != null) item.put("sortOrder", i);
            }
            saveExperience();
        }
        return removed;
    }

    public synchronized List<Object> reorderExperience(List<String> orderedIds) throws IOException {
        Map<String, Map<String, Object>> byId = new LinkedHashMap<>();
        for (Object obj : experienceEntries) {
            Map<String, Object> item = Json.asMap(obj);
            if (item != null) byId.put(Json.str(item, "id"), item);
        }

        List<Object> reordered = new ArrayList<>();
        if (orderedIds != null) {
            for (String id : orderedIds) {
                Map<String, Object> item = byId.remove(id);
                if (item != null) reordered.add(item);
            }
        }
        reordered.addAll(byId.values());

        for (int i = 0; i < reordered.size(); i++) {
            Map<String, Object> item = Json.asMap(reordered.get(i));
            if (item != null) item.put("sortOrder", i);
        }
        experienceEntries = reordered;
        saveExperience();
        return getExperience();
    }

    @SuppressWarnings("unchecked")
    public synchronized Map<String, Object> getProjectBySlugOrId(String key) {
        List<Object> projects = Json.asList(state.get("projects"));
        if (projects == null) return null;
        for (Object item : projects) {
            Map<String, Object> p = Json.asMap(item);
            if (p == null) continue;
            if (key.equals(Json.str(p, "slug")) || key.equals(Json.str(p, "id"))) {
                return Json.parseObject(Json.stringifyCompact(p));
            }
        }
        return null;
    }

    public synchronized Map<String, Object> updateProfile(Map<String, Object> payload) throws IOException {
        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("name", requireNonEmpty(Json.str(payload, "name"), "Name"));
        profile.put("role", requireNonEmpty(Json.str(payload, "role"), "Role"));
        profile.put("yearsExperience", Json.str(payload, "yearsExperience", "7+ Years").trim());
        profile.put("availability", Json.str(payload, "availability", "Available for select roles & advisory").trim());
        profile.put("heroStatement", requireNonEmpty(Json.str(payload, "heroStatement"), "Intro statement"));
        profile.put("about", Json.str(payload, "about", "").trim());
        profile.put("location", Json.str(payload, "location", "").trim());
        profile.put("email", requireNonEmpty(Json.str(payload, "email"), "Email"));
        profile.put("phone", Json.str(payload, "phone", "").trim());

        List<Object> cleanLinks = new ArrayList<>();
        List<Object> rawLinks = Json.asList(payload.get("socialLinks"));
        if (rawLinks != null) {
            for (Object item : rawLinks) {
                Map<String, Object> link = Json.asMap(item);
                if (link == null) continue;
                String label = Json.str(link, "label").trim();
                String url = Json.str(link, "url").trim();
                if (!label.isEmpty() && !url.isEmpty()) {
                    Map<String, Object> entry = new LinkedHashMap<>();
                    entry.put("label", label);
                    entry.put("url", url);
                    cleanLinks.add(entry);
                }
            }
        }
        profile.put("socialLinks", cleanLinks);

        state.put("profile", profile);
        saveState();
        return getSnapshot();
    }

    @SuppressWarnings("unchecked")
    public synchronized Map<String, Object> addProject(Map<String, Object> payload) throws IOException {
        List<Object> projects = Json.asList(state.get("projects"));
        if (projects == null) {
            projects = new ArrayList<>();
            state.put("projects", projects);
        }

        String id = "proj-" + UUID.randomUUID().toString().substring(0, 8);
        String title = requireNonEmpty(Json.str(payload, "title"), "Project title");
        String slug = uniqueSlug(title, projects, null);

        Map<String, Object> project = normalizeProject(id, slug, payload);
        projects.add(project);
        saveState();
        return project;
    }

    public synchronized Map<String, Object> updateProject(String id, Map<String, Object> payload) throws IOException {
        List<Object> projects = Json.asList(state.get("projects"));
        if (projects == null) return null;

        for (int i = 0; i < projects.size(); i++) {
            Map<String, Object> existing = Json.asMap(projects.get(i));
            if (existing != null && id.equals(Json.str(existing, "id"))) {
                String title = requireNonEmpty(Json.str(payload, "title"), "Project title");
                String requestedSlug = Json.str(payload, "slug").trim();
                String slug = requestedSlug.isEmpty()
                        ? uniqueSlug(title, projects, id)
                        : uniqueSlug(requestedSlug, projects, id);
                Map<String, Object> updated = normalizeProject(id, slug, payload);
                projects.set(i, updated);
                saveState();
                return updated;
            }
        }
        return null;
    }

    public synchronized boolean deleteProject(String id) throws IOException {
        List<Object> projects = Json.asList(state.get("projects"));
        if (projects == null) return false;
        Iterator<Object> it = projects.iterator();
        while (it.hasNext()) {
            Map<String, Object> p = Json.asMap(it.next());
            if (p != null && id.equals(Json.str(p, "id"))) {
                it.remove();
                saveState();
                return true;
            }
        }
        return false;
    }

    public synchronized List<Object> reorderProjects(List<String> orderedIds) throws IOException {
        List<Object> projects = Json.asList(state.get("projects"));
        if (projects == null) return Collections.emptyList();

        Map<String, Map<String, Object>> byId = new LinkedHashMap<>();
        for (Object item : projects) {
            Map<String, Object> p = Json.asMap(item);
            if (p != null) {
                byId.put(Json.str(p, "id"), p);
            }
        }

        List<Object> reordered = new ArrayList<>();
        if (orderedIds != null) {
            for (String id : orderedIds) {
                Map<String, Object> p = byId.remove(id);
                if (p != null) reordered.add(p);
            }
        }
        reordered.addAll(byId.values());
        state.put("projects", reordered);
        saveState();
        return reordered;
    }

    public synchronized Map<String, Object> addRecommendation(Map<String, Object> payload) throws IOException {
        List<Object> recs = Json.asList(state.get("recommendations"));
        if (recs == null) {
            recs = new ArrayList<>();
            state.put("recommendations", recs);
        }
        String id = "rec-" + UUID.randomUUID().toString().substring(0, 8);
        Map<String, Object> rec = normalizeRecommendation(id, payload);
        recs.add(rec);
        saveState();
        return rec;
    }

    public synchronized Map<String, Object> updateRecommendation(String id, Map<String, Object> payload) throws IOException {
        List<Object> recs = Json.asList(state.get("recommendations"));
        if (recs == null) return null;
        for (int i = 0; i < recs.size(); i++) {
            Map<String, Object> existing = Json.asMap(recs.get(i));
            if (existing != null && id.equals(Json.str(existing, "id"))) {
                Map<String, Object> updated = normalizeRecommendation(id, payload);
                recs.set(i, updated);
                saveState();
                return updated;
            }
        }
        return null;
    }

    public synchronized boolean deleteRecommendation(String id) throws IOException {
        List<Object> recs = Json.asList(state.get("recommendations"));
        if (recs == null) return false;
        Iterator<Object> it = recs.iterator();
        while (it.hasNext()) {
            Map<String, Object> r = Json.asMap(it.next());
            if (r != null && id.equals(Json.str(r, "id"))) {
                it.remove();
                saveState();
                return true;
            }
        }
        return false;
    }

    public synchronized Map<String, Object> saveResume(String rawFilename, byte[] pdfBytes) throws IOException {
        if (pdfBytes == null || pdfBytes.length < 5) {
            throw new IllegalArgumentException("Uploaded file is empty");
        }
        if (pdfBytes.length > 15 * 1024 * 1024) {
            throw new IllegalArgumentException("PDF exceeds 15 MB limit");
        }
        if (!(pdfBytes[0] == '%' && pdfBytes[1] == 'P' && pdfBytes[2] == 'D' && pdfBytes[3] == 'F')) {
            throw new IllegalArgumentException("File does not appear to be a valid PDF document");
        }

        String safeName = sanitizeFilename(rawFilename, "Resume.pdf");
        if (!safeName.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            safeName += ".pdf";
        }

        Files.createDirectories(resumeFile.getParent());
        Path tmp = resumeFile.resolveSibling("resume.pdf.tmp");
        Files.write(tmp, pdfBytes);
        Files.move(tmp, resumeFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);

        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("filename", safeName);
        meta.put("sizeBytes", pdfBytes.length);
        meta.put("updatedAt", Instant.now().toString());
        state.put("resume", meta);
        saveState();
        return meta;
    }

    public synchronized byte[] readResumeBytes() throws IOException {
        ensureResumeExists();
        return Files.readAllBytes(resumeFile);
    }

    public synchronized String getResumeFilename() {
        Map<String, Object> meta = Json.asMap(state.get("resume"));
        return Json.str(meta, "filename", "Resume.pdf");
    }

    public String saveUploadedImage(String rawFilename, byte[] bytes) throws IOException {
        if (bytes == null || bytes.length == 0) {
            throw new IllegalArgumentException("Image file is empty");
        }
        if (bytes.length > 10 * 1024 * 1024) {
            throw new IllegalArgumentException("Image exceeds 10 MB limit");
        }
        String safe = sanitizeFilename(rawFilename, "cover.png");
        String ext = "";
        int dot = safe.lastIndexOf('.');
        if (dot > 0) {
            ext = safe.substring(dot).toLowerCase(Locale.ROOT);
        }
        if (!Arrays.asList(".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg").contains(ext)) {
            throw new IllegalArgumentException("Unsupported image format. Use PNG, JPG, WebP, GIF, or SVG.");
        }
        String base = (dot > 0 ? safe.substring(0, dot) : safe);
        String unique = base + "-" + UUID.randomUUID().toString().substring(0, 6) + ext;
        Path dest = imagesDir.resolve(unique);
        Files.write(dest, bytes);
        syncStaticExport();
        return "/api/uploads/images/" + unique;
    }

    public Path resolveUploadedImage(String filename) {
        if (filename == null || filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            return null;
        }
        Path candidate = imagesDir.resolve(filename).normalize();
        if (!candidate.startsWith(imagesDir.normalize())) return null;
        return candidate;
    }

    public Map<String, Object> saveUploadedPdf(String rawFilename, byte[] pdfBytes) throws IOException {
        if (pdfBytes == null || pdfBytes.length < 5) {
            throw new IllegalArgumentException("Uploaded PDF file is empty");
        }
        if (pdfBytes.length > 25 * 1024 * 1024) {
            throw new IllegalArgumentException("PDF exceeds 25 MB limit");
        }
        if (!(pdfBytes[0] == '%' && pdfBytes[1] == 'P' && pdfBytes[2] == 'D' && pdfBytes[3] == 'F')) {
            throw new IllegalArgumentException("File does not appear to be a valid PDF document");
        }
        String safe = sanitizeFilename(rawFilename, "project-case-study.pdf");
        if (!safe.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            safe += ".pdf";
        }
        String base = safe.substring(0, safe.length() - 4);
        String unique = base + "-" + UUID.randomUUID().toString().substring(0, 6) + ".pdf";
        Path dest = pdfsDir.resolve(unique);
        Files.write(dest, pdfBytes);
        syncStaticExport();

        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("url", "/api/uploads/pdfs/" + unique);
        meta.put("filename", safe);
        meta.put("sizeBytes", pdfBytes.length);
        return meta;
    }

    public Path resolveUploadedPdf(String filename) {
        if (filename == null || filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            return null;
        }
        Path candidate = pdfsDir.resolve(filename).normalize();
        if (!candidate.startsWith(pdfsDir.normalize())) return null;
        return candidate;
    }

    private static Map<String, Object> normalizeProject(String id, String slug, Map<String, Object> payload) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("id", id);
        p.put("slug", slug);
        p.put("title", requireNonEmpty(Json.str(payload, "title"), "Project title"));
        p.put("role", Json.str(payload, "role", "Lead Product Designer").trim());
        p.put("year", Json.str(payload, "year", "2026").trim());
        p.put("description", requireNonEmpty(Json.str(payload, "description"), "Project description"));

        List<Object> galleryImages = new ArrayList<>();
        List<Object> rawGallery = Json.asList(payload.get("galleryImages"));
        if (rawGallery != null) {
            for (Object item : rawGallery) {
                if (item instanceof String) {
                    String u = ((String) item).trim();
                    if (!u.isEmpty()) {
                        Map<String, Object> entry = new LinkedHashMap<>();
                        entry.put("url", u);
                        entry.put("caption", "");
                        galleryImages.add(entry);
                    }
                } else {
                    Map<String, Object> g = Json.asMap(item);
                    if (g == null) continue;
                    String u = Json.str(g, "url").trim();
                    String caption = Json.str(g, "caption").trim();
                    if (!u.isEmpty()) {
                        Map<String, Object> entry = new LinkedHashMap<>();
                        entry.put("url", u);
                        entry.put("caption", caption);
                        galleryImages.add(entry);
                    }
                }
            }
        }

        String cover = Json.str(payload, "coverImage", "").trim();
        if (cover.isEmpty() && !galleryImages.isEmpty()) {
            Map<String, Object> first = Json.asMap(galleryImages.get(0));
            if (first != null) cover = Json.str(first, "url");
        }
        if (cover.isEmpty()) {
            cover = "/api/uploads/images/cover-fintech.svg";
        }
        p.put("coverImage", cover);
        p.put("galleryImages", galleryImages);

        Map<String, Object> rawPdf = Json.asMap(payload.get("caseStudyPdf"));
        if (rawPdf != null && !Json.str(rawPdf, "url").trim().isEmpty()) {
            Map<String, Object> pdfMeta = new LinkedHashMap<>();
            pdfMeta.put("url", Json.str(rawPdf, "url").trim());
            pdfMeta.put("filename", Json.str(rawPdf, "filename", "Project.pdf").trim());
            pdfMeta.put("sizeBytes", Json.num(rawPdf, "sizeBytes", 0));
            p.put("caseStudyPdf", pdfMeta);
        } else {
            p.put("caseStudyPdf", null);
        }

        p.put("caseStudy", Json.str(payload, "caseStudy", "").trim());

        List<Object> blocks = new ArrayList<>();
        List<Object> rawBlocks = Json.asList(payload.get("blocks"));
        if (rawBlocks != null) {
            for (Object item : rawBlocks) {
                Map<String, Object> b = Json.asMap(item);
                if (b == null) continue;
                String type = Json.str(b, "type").trim().toLowerCase(Locale.ROOT);
                String bid = Json.str(b, "id").trim();
                if (bid.isEmpty()) bid = "blk-" + UUID.randomUUID().toString().substring(0, 6);
                if ("text".equals(type)) {
                    String content = Json.str(b, "content", "").trim();
                    if (!content.isEmpty()) {
                        Map<String, Object> entry = new LinkedHashMap<>();
                        entry.put("id", bid);
                        entry.put("type", "text");
                        entry.put("content", content);
                        blocks.add(entry);
                    }
                } else if ("image".equals(type)) {
                    String url = Json.str(b, "url").trim();
                    String caption = Json.str(b, "caption", "").trim();
                    if (!url.isEmpty()) {
                        Map<String, Object> entry = new LinkedHashMap<>();
                        entry.put("id", bid);
                        entry.put("type", "image");
                        entry.put("url", url);
                        entry.put("caption", caption);
                        blocks.add(entry);
                    }
                }
            }
        }
        p.put("blocks", blocks);

        List<String> tags = new ArrayList<>();
        List<Object> rawTags = Json.asList(payload.get("tags"));
        if (rawTags != null) {
            for (Object t : rawTags) {
                String s = t == null ? "" : String.valueOf(t).trim();
                if (!s.isEmpty()) tags.add(s);
            }
        }
        p.put("tags", tags);

        List<Object> links = new ArrayList<>();
        List<Object> rawLinks = Json.asList(payload.get("links"));
        if (rawLinks != null) {
            for (Object item : rawLinks) {
                Map<String, Object> l = Json.asMap(item);
                if (l == null) continue;
                String label = Json.str(l, "label").trim();
                String url = Json.str(l, "url").trim();
                if (!label.isEmpty() && !url.isEmpty()) {
                    Map<String, Object> entry = new LinkedHashMap<>();
                    entry.put("label", label);
                    entry.put("url", url);
                    links.add(entry);
                }
            }
        }
        p.put("links", links);
        return p;
    }

    private static Map<String, Object> normalizeRecommendation(String id, Map<String, Object> payload) {
        Map<String, Object> rec = new LinkedHashMap<>();
        rec.put("id", id);
        rec.put("name", requireNonEmpty(Json.str(payload, "name"), "Recommender name"));
        rec.put("role", requireNonEmpty(Json.str(payload, "role"), "Recommender role"));
        rec.put("company", requireNonEmpty(Json.str(payload, "company"), "Company"));
        rec.put("comment", requireNonEmpty(Json.str(payload, "comment"), "Recommendation comment"));
        return rec;
    }

    private static Map<String, Object> normalizeExperience(String id, Map<String, Object> payload, int fallbackOrder) {
        Map<String, Object> exp = new LinkedHashMap<>();
        exp.put("id", id);
        exp.put("role", requireNonEmpty(Json.str(payload, "role"), "Role"));
        exp.put("organization", requireNonEmpty(Json.str(payload, "organization"), "Organization"));
        exp.put("dateRange", requireNonEmpty(Json.str(payload, "dateRange"), "Date range"));
        exp.put("location", Json.str(payload, "location", "").trim());
        exp.put("summary", Json.str(payload, "summary", "").trim());
        Object rawOrder = payload.get("sortOrder");
        int sortOrder = (rawOrder instanceof Number) ? ((Number) rawOrder).intValue() : fallbackOrder;
        exp.put("sortOrder", sortOrder);
        return exp;
    }

    private static String uniqueSlug(String input, List<Object> projects, String excludeId) {
        String base = NON_SLUG.matcher(input.toLowerCase(Locale.ROOT)).replaceAll("-")
                .replaceAll("^-+|-+$", "");
        if (base.isEmpty()) base = "project";

        Set<String> used = new HashSet<>();
        for (Object item : projects) {
            Map<String, Object> p = Json.asMap(item);
            if (p == null) continue;
            if (excludeId != null && excludeId.equals(Json.str(p, "id"))) continue;
            used.add(Json.str(p, "slug"));
        }

        if (!used.contains(base)) return base;
        int n = 2;
        while (used.contains(base + "-" + n)) n++;
        return base + "-" + n;
    }

    private static String requireNonEmpty(String s, String field) {
        String trimmed = s == null ? "" : s.trim();
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException(field + " is required");
        }
        return trimmed;
    }

    private static String sanitizeFilename(String raw, String fallback) {
        if (raw == null || raw.trim().isEmpty()) return fallback;
        String base = raw.replace('\\', '/');
        int slash = base.lastIndexOf('/');
        if (slash >= 0) base = base.substring(slash + 1);
        base = base.replaceAll("[^a-zA-Z0-9._-]", "_");
        return base.isEmpty() ? fallback : base;
    }
}

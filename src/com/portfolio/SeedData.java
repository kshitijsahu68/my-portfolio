package com.portfolio;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/**
 * Initial curated portfolio data and bespoke editorial SVG cover illustrations.
 */
public final class SeedData {
    private SeedData() {}

    public static Map<String, Object> createInitialPortfolio(String resumeFilename, long resumeSize, String updatedAt) {
        Map<String, Object> root = new LinkedHashMap<>();

        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("name", "Elena Vance");
        profile.put("role", "Senior Product & UI/UX Designer");
        profile.put("yearsExperience", "7+ Years");
        profile.put("availability", "Available for Q1/Q2 advisory & principal roles");
        profile.put("heroStatement", "Designing quiet, high-craft digital products where clarity feels effortless.");
        profile.put("about",
                "I'm Elena Vance, a senior UI/UX designer with over seven years of experience shaping fintech, "
                + "healthcare, and creative software from early concept to scaled design systems.\n\n"
                + "My practice sits at the intersection of editorial typography, systems thinking, and tactile "
                + "motion. Rather than decorating interfaces, I strip away cognitive noise so complex workflows "
                + "feel calm, legible, and unmistakably human.\n\n"
                + "Previously at Kinetik Treasury and Veridian Health, I've partnered closely with founders, "
                + "product leaders, and front-end engineers to ship experiences used by more than four million people.");
        profile.put("location", "San Francisco, CA (PST)");
        profile.put("email", "elena@vance.studio");
        profile.put("phone", "+1 (415) 555-0148");

        List<Object> socials = new ArrayList<>();
        socials.add(link("LinkedIn", "https://linkedin.com/in/elenavance"));
        socials.add(link("Dribbble", "https://dribbble.com/elenavance"));
        socials.add(link("Read.cv", "https://read.cv/elenavance"));
        socials.add(link("X / Twitter", "https://x.com/elenavance"));
        profile.put("socialLinks", socials);
        root.put("profile", profile);

        List<Object> projects = new ArrayList<>();
        projects.add(project(
                "proj-kinetik",
                "kinetik-treasury-os",
                "Kinetik Treasury OS",
                "Lead Product Designer",
                "2025",
                "Reimagining multi-currency cash management and automated FX approvals for modern finance teams.",
                "/api/uploads/images/cover-fintech.svg",
                Arrays.asList("Fintech", "Design System", "0-to-1 Product", "Web App"),
                Arrays.asList(
                        link("Interactive Prototype", "https://www.figma.com/community"),
                        link("Live Product", "https://kinetik.example.com")
                ),
                "## Context & Tension\n"
                + "Global finance teams were juggling five disconnected banking portals and brittle spreadsheets to move liquidity across currencies. "
                + "Existing enterprise treasury tools felt intimidating, forcing controllers into dense tables with zero confidence before executing six-figure transfers.\n\n"
                + "## Research Insights\n"
                + "Across 24 contextual inquiry sessions with CFOs and treasury analysts, three recurring pain points emerged:\n"
                + "- **Approval anxiety**: Signers lacked a clear before-and-after balance preview on the approval screen.\n"
                + "- **Fragmented FX visibility**: Spread fees and settlement windows were buried behind modal chains.\n"
                + "- **Alert fatigue**: Critical compliance holds looked identical to routine notifications.\n\n"
                + "## Design Architecture\n"
                + "We introduced a calm, editorial ledger canvas paired with a **Dual-State Transfer Drawer** that renders live post-settlement runway and FX lock timers in real time.\n\n"
                + "> \"For the first time, approving a cross-border sweep feels as transparent as sending an invoice.\"\n\n"
                + "## Measurable Impact\n"
                + "- **42% faster** new-entity onboarding from 11 days to under 6 days\n"
                + "- **3.4x increase** in self-serve FX hedging adoption within 90 days\n"
                + "- **Zero** misrouted dual-approval transfers post-launch"
        ));

        projects.add(project(
                "proj-veridian",
                "veridian-clinical-triage",
                "Veridian Clinical Triage",
                "Senior UI/UX Designer",
                "2024",
                "A distraction-free bedside & desktop workspace helping emergency clinicians review vitals and orders in seconds.",
                "/api/uploads/images/cover-healthcare.svg",
                Arrays.asList("Healthcare UX", "iPadOS & Web", "Accessibility", "User Research"),
                Arrays.asList(
                        link("Case Deck Summary", "https://read.cv/elenavance")
                ),
                "## The Challenge\n"
                + "Emergency department clinicians navigate high-stress environments where every extra click or ambiguous badge carries real clinical risk. "
                + "Our legacy EHR view buried abnormal lab trends beneath seven tabs.\n\n"
                + "## Designing for High-Stakes Legibility\n"
                + "Shadowing 14 physicians across night shifts revealed that color alone fails under glare and fatigue. "
                + "I led a ground-up information hierarchy overhaul:\n"
                + "- **Spatial Priority Bands**: Anchored critical vitals and allergies in a persistent top horizon.\n"
                + "- **Keyboard-First Command Palette**: Enabled order entry without lifting hands off the keyboard.\n"
                + "- **Accessible Contrast Tokens**: Verified WCAG AAA legibility across dark-room and bright-ward modes.\n\n"
                + "## Outcome\n"
                + "- **31% reduction** in charting and order-entry errors across 18 pilot hospitals\n"
                + "- **19 seconds saved** per patient handoff summary"
        ));

        projects.add(project(
                "proj-atelier",
                "atelier-spatial-canvas",
                "Atelier Spatial Canvas",
                "Product & Interaction Designer",
                "2023",
                "Fluid multiplayer canvas tools, adaptive inspectors, and tactile motion choreography for 3D storytellers.",
                "/api/uploads/images/cover-spatial.svg",
                Arrays.asList("Creative Tools", "Motion Design", "Multiplayer", "Prototyping"),
                Arrays.asList(
                        link("Motion Spec Library", "https://dribbble.com/elenavance")
                ),
                "## Crafting Tactile Precision\n"
                + "Spatial tools often overwhelm creators with floating panels that obscure the artwork itself. "
                + "Atelier needed a workspace that stayed nearly invisible until a creator reached for a transform.\n\n"
                + "## Key Interaction Moves\n"
                + "- **Contextual Radial Scrubber**: Replaced 14 static sliders with a single gesture-aware scrubber near the cursor.\n"
                + "- **Spring-Damped Snapping**: Tuned spring physics curves in collaboration with WebGL engineers so alignment guides feel magnetic without jitter.\n"
                + "- **Presence Without Noise**: Soft cursor trails and quiet focus rings indicate collaborator intent without blocking geometry.\n\n"
                + "## Results\n"
                + "- Featured in Apple Design Spotlight & adopted by **180,000+ studios** in year one\n"
                + "- **+28% daily session depth** among multi-user teams"
        ));

        projects.add(project(
                "proj-solstice",
                "solstice-design-system",
                "Solstice Design System",
                "Design Systems Lead",
                "2022",
                "Unifying six product surfaces under one expressive token architecture, typography scale, and accessible component library.",
                "/api/uploads/images/cover-designsystem.svg",
                Arrays.asList("Design Systems", "Tokens", "Figma", "Documentation"),
                Arrays.asList(
                        link("Token Architecture", "https://www.figma.com/community")
                ),
                "## Why Unify?\n"
                + "After three acquisitions, six engineering squads were maintaining incompatible button variants, spacing scales, and modal behaviors.\n\n"
                + "## Architecture & Governance\n"
                + "- Built a **3-tier semantic token pipeline** (Primitive -> Semantic -> Component) synced directly from Figma to CSS variables.\n"
                + "- Authored living usage guidelines focused on *when* to break rules gracefully rather than rigid policing.\n"
                + "- Paired every component with motion timing presets and keyboard navigation specs.\n\n"
                + "## Impact\n"
                + "- **54% faster** UI implementation velocity reported in quarterly engineering surveys\n"
                + "- **96% adoption** across all customer-facing web products within two quarters"
        ));
        root.put("projects", projects);

        List<Object> recommendations = new ArrayList<>();
        recommendations.add(recommendation(
                "rec-1",
                "Marcus Chen",
                "VP of Product",
                "Kinetik Treasury",
                "Elena has a rare gift for taking deeply tangled financial workflows and distilling them into interfaces that feel calm and inevitable. Her prototypes consistently aligned engineering and executive stakeholders in a single afternoon."
        ));
        recommendations.add(recommendation(
                "rec-2",
                "Dr. Priya Nair",
                "Director of Clinical Informatics",
                "Veridian Health",
                "Working alongside Elena during hospital shadowing changed how our entire product org thinks about empathy. She listens without ego, challenges assumptions with data, and sweats every micro-interaction."
        ));
        recommendations.add(recommendation(
                "rec-3",
                "Liam O'Connor",
                "Staff Frontend Engineer",
                "Atelier Spatial Tools",
                "As an engineer, Elena is a dream collaborator. She understands layout constraints, spring curves, and accessibility semantics at a systems level—her specs never leave edge cases to guesswork."
        ));
        recommendations.add(recommendation(
                "rec-4",
                "Sora Takahashi",
                "Principal Design Mentor",
                "Form & Function Studio",
                "I've mentored Elena for six years and watched her grow into one of the sharpest typographic and product thinkers in the industry. She balances restraint with unmistakable creative warmth."
        ));
        root.put("recommendations", recommendations);

        Map<String, Object> resume = new LinkedHashMap<>();
        resume.put("filename", resumeFilename);
        resume.put("sizeBytes", resumeSize);
        resume.put("updatedAt", updatedAt);
        root.put("resume", resume);

        return root;
    }

    private static Map<String, Object> link(String label, String url) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("label", label);
        m.put("url", url);
        return m;
    }

    private static Map<String, Object> project(
            String id,
            String slug,
            String title,
            String role,
            String year,
            String description,
            String coverImage,
            List<String> tags,
            List<Object> links,
            String caseStudy
    ) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("id", id);
        p.put("slug", slug);
        p.put("title", title);
        p.put("role", role);
        p.put("year", year);
        p.put("description", description);
        p.put("coverImage", coverImage);
        p.put("tags", new ArrayList<>(tags));
        p.put("links", links);
        p.put("caseStudy", caseStudy);
        return p;
    }

    private static Map<String, Object> recommendation(String id, String name, String role, String company, String comment) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", id);
        r.put("name", name);
        r.put("role", role);
        r.put("company", company);
        r.put("comment", comment);
        return r;
    }

    public static List<Object> createInitialExperience() {
        List<Object> list = new ArrayList<>();
        list.add(experience(
                "exp-kinetik",
                "Staff / Senior Product Designer",
                "Kinetik Treasury",
                "2023 — Present",
                "San Francisco, CA",
                "Leading end-to-end product design for multi-currency liquidity workflows and token-driven design systems across web and iOS squads.",
                0
        ));
        list.add(experience(
                "exp-veridian",
                "Senior UI/UX Designer",
                "Veridian Health",
                "2020 — 2023",
                "San Francisco, CA",
                "Redesigned emergency clinician triage workspaces across 18 partner hospitals, cutting order-entry errors by 31% through progressive disclosure.",
                1
        ));
        list.add(experience(
                "exp-atelier",
                "Product & Interaction Designer",
                "Atelier Spatial Tools",
                "2018 — 2020",
                "New York, NY",
                "Designed multiplayer canvas inspectors, contextual radial scrubbers, and spring-damped motion specifications with WebGL engineering teams.",
                2
        ));
        list.add(experience(
                "exp-northbound",
                "Product Designer",
                "Northbound Studio",
                "2017 — 2018",
                "Providence, RI",
                "Crafted editorial web experiences, brand identity systems, and early-stage SaaS prototypes for climate and civic-tech founders.",
                3
        ));
        return list;
    }

    private static Map<String, Object> experience(
            String id,
            String role,
            String organization,
            String dateRange,
            String location,
            String summary,
            int sortOrder
    ) {
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("id", id);
        e.put("role", role);
        e.put("organization", organization);
        e.put("dateRange", dateRange);
        e.put("location", location);
        e.put("summary", summary);
        e.put("sortOrder", sortOrder);
        return e;
    }

    public static void seedCoverImages(Path imagesDir) throws IOException {
        writeSvg(imagesDir.resolve("cover-fintech.svg"),
                "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'>"
                + "<defs><linearGradient id='g1' x1='0' y1='0' x2='1' y2='1'>"
                + "<stop offset='0%' stop-color='#F3ECE2'/><stop offset='100%' stop-color='#E5D7C6'/>"
                + "</linearGradient></defs>"
                + "<rect width='1200' height='800' fill='url(#g1)'/>"
                + "<circle cx='960' cy='180' r='220' fill='#B8532F' opacity='0.14'/>"
                + "<rect x='130' y='130' width='940' height='540' rx='22' fill='#FAF8F5' stroke='#1A1816' stroke-opacity='0.12' stroke-width='2'/>"
                + "<rect x='180' y='190' width='260' height='14' rx='7' fill='#1A1816' opacity='0.82'/>"
                + "<rect x='180' y='224' width='170' height='10' rx='5' fill='#1A1816' opacity='0.25'/>"
                + "<rect x='180' y='290' width='400' height='170' rx='14' fill='#F2EDE4' stroke='#1A1816' stroke-opacity='0.08'/>"
                + "<text x='215' y='345' font-family='Georgia, serif' font-size='22' fill='#6B665E'>EUR / USD Liquidity</text>"
                + "<text x='215' y='408' font-family='Georgia, serif' font-size='54' fill='#1A1816'>$4,820,400</text>"
                + "<rect x='620' y='290' width='390' height='310' rx='14' fill='#1A1816'/>"
                + "<text x='660' y='350' font-family='sans-serif' font-size='18' fill='#FAF8F5' opacity='0.7'>DUAL APPROVAL READY</text>"
                + "<path d='M660 470 Q740 390 810 430 T960 360' fill='none' stroke='#E07A55' stroke-width='5' stroke-linecap='round'/>"
                + "<rect x='660' y='520' width='180' height='42' rx='21' fill='#B8532F'/>"
                + "<rect x='180' y='495' width='400' height='105' rx='14' fill='#FFFFFF' stroke='#1A1816' stroke-opacity='0.08'/>"
                + "<rect x='215' y='530' width='220' height='12' rx='6' fill='#1A1816' opacity='0.65'/>"
                + "<rect x='215' y='556' width='140' height='10' rx='5' fill='#B8532F' opacity='0.7'/>"
                + "</svg>");

        writeSvg(imagesDir.resolve("cover-healthcare.svg"),
                "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'>"
                + "<defs><linearGradient id='g2' x1='0' y1='0' x2='1' y2='1'>"
                + "<stop offset='0%' stop-color='#E9EFEA'/><stop offset='100%' stop-color='#D5E2DA'/>"
                + "</linearGradient></defs>"
                + "<rect width='1200' height='800' fill='url(#g2)'/>"
                + "<rect x='120' y='110' width='960' height='580' rx='26' fill='#FCFDFC' stroke='#1D2A24' stroke-opacity='0.12' stroke-width='2'/>"
                + "<rect x='120' y='110' width='960' height='82' rx='26' fill='#1D2A24'/>"
                + "<rect x='120' y='166' width='960' height='26' fill='#1D2A24'/>"
                + "<circle cx='182' cy='151' r='16' fill='#5FA885'/>"
                + "<rect x='218' y='143' width='210' height='16' rx='8' fill='#FFFFFF' opacity='0.9'/>"
                + "<rect x='840' y='138' width='190' height='26' rx='13' fill='#B8532F'/>"
                + "<rect x='170' y='235' width='260' height='400' rx='16' fill='#F2F6F3'/>"
                + "<rect x='200' y='275' width='150' height='14' rx='7' fill='#1D2A24' opacity='0.75'/>"
                + "<text x='200' y='360' font-family='sans-serif' font-size='58' font-weight='bold' fill='#1D2A24'>98%</text>"
                + "<text x='200' y='395' font-family='sans-serif' font-size='18' fill='#52645A'>SpO2 Saturation</text>"
                + "<path d='M200 500 L240 500 L258 450 L282 545 L306 475 L326 500 L395 500' fill='none' stroke='#2E7D5B' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/>"
                + "<rect x='465' y='235' width='565' height='185' rx='16' fill='#FFFFFF' stroke='#1D2A24' stroke-opacity='0.1'/>"
                + "<rect x='500' y='275' width='220' height='14' rx='7' fill='#1D2A24' opacity='0.8'/>"
                + "<rect x='500' y='312' width='480' height='12' rx='6' fill='#1D2A24' opacity='0.2'/>"
                + "<rect x='500' y='340' width='390' height='12' rx='6' fill='#1D2A24' opacity='0.2'/>"
                + "<rect x='465' y='450' width='270' height='185' rx='16' fill='#F9F5F0' stroke='#B8532F' stroke-opacity='0.3'/>"
                + "<rect x='760' y='450' width='270' height='185' rx='16' fill='#F2F6F3'/>"
                + "</svg>");

        writeSvg(imagesDir.resolve("cover-spatial.svg"),
                "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'>"
                + "<rect width='1200' height='800' fill='#171615'/>"
                + "<circle cx='600' cy='400' r='310' fill='none' stroke='#FAF8F5' stroke-opacity='0.09' stroke-width='2'/>"
                + "<circle cx='600' cy='400' r='210' fill='none' stroke='#E07A55' stroke-opacity='0.45' stroke-width='2' stroke-dasharray='10 10'/>"
                + "<circle cx='600' cy='400' r='110' fill='#B8532F' opacity='0.22'/>"
                + "<polygon points='600,190 790,340 720,560 480,560 410,340' fill='none' stroke='#FAF8F5' stroke-width='3' opacity='0.85'/>"
                + "<line x1='600' y1='190' x2='600' y2='400' stroke='#E07A55' stroke-width='2.5'/>"
                + "<line x1='790' y1='340' x2='600' y2='400' stroke='#FAF8F5' stroke-opacity='0.4' stroke-width='2'/>"
                + "<line x1='410' y1='340' x2='600' y2='400' stroke='#FAF8F5' stroke-opacity='0.4' stroke-width='2'/>"
                + "<circle cx='600' cy='400' r='12' fill='#FAF8F5'/>"
                + "<rect x='84' y='90' width='240' height='54' rx='27' fill='#262422' stroke='#FAF8F5' stroke-opacity='0.14'/>"
                + "<circle cx='120' cy='117' r='10' fill='#E07A55'/>"
                + "<rect x='145' y='111' width='135' height='12' rx='6' fill='#FAF8F5' opacity='0.75'/>"
                + "<rect x='820' y='630' width='290' height='80' rx='18' fill='#262422' stroke='#FAF8F5' stroke-opacity='0.14'/>"
                + "<rect x='854' y='662' width='180' height='14' rx='7' fill='#FAF8F5' opacity='0.7'/>"
                + "</svg>");

        writeSvg(imagesDir.resolve("cover-designsystem.svg"),
                "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'>"
                + "<rect width='1200' height='800' fill='#F5F0E8'/>"
                + "<g stroke='#161513' stroke-opacity='0.07' stroke-width='1'>"
                + "<line x1='200' y1='0' x2='200' y2='800'/><line x1='400' y1='0' x2='400' y2='800'/>"
                + "<line x1='600' y1='0' x2='600' y2='800'/><line x1='800' y1='0' x2='800' y2='800'/>"
                + "<line x1='1000' y1='0' x2='1000' y2='800'/>"
                + "<line x1='0' y1='200' x2='1200' y2='200'/><line x1='0' y1='400' x2='1200' y2='400'/>"
                + "<line x1='0' y1='600' x2='1200' y2='600'/>"
                + "</g>"
                + "<rect x='140' y='140' width='420' height='520' rx='20' fill='#FFFFFF' stroke='#161513' stroke-opacity='0.12' stroke-width='2'/>"
                + "<text x='186' y='270' font-family='Georgia, serif' font-size='112' fill='#161513'>Aa</text>"
                + "<rect x='186' y='320' width='260' height='12' rx='6' fill='#161513' opacity='0.7'/>"
                + "<rect x='186' y='350' width='190' height='10' rx='5' fill='#6B665E' opacity='0.45'/>"
                + "<circle cx='216' cy='530' r='34' fill='#161513'/>"
                + "<circle cx='298' cy='530' r='34' fill='#B8532F'/>"
                + "<circle cx='380' cy='530' r='34' fill='#D9CFC1'/>"
                + "<circle cx='462' cy='530' r='34' fill='#3B6E5C'/>"
                + "<rect x='620' y='140' width='440' height='240' rx='20' fill='#161513'/>"
                + "<rect x='664' y='194' width='190' height='52' rx='26' fill='#B8532F'/>"
                + "<rect x='878' y='194' width='136' height='52' rx='26' fill='none' stroke='#FAF8F5' stroke-opacity='0.4' stroke-width='2'/>"
                + "<rect x='664' y='284' width='350' height='46' rx='10' fill='#2A2825'/>"
                + "<rect x='620' y='418' width='440' height='242' rx='20' fill='#FFFFFF' stroke='#161513' stroke-opacity='0.12' stroke-width='2'/>"
                + "<rect x='664' y='468' width='160' height='14' rx='7' fill='#B8532F'/>"
                + "<rect x='664' y='506' width='330' height='12' rx='6' fill='#161513' opacity='0.25'/>"
                + "<rect x='664' y='534' width='280' height='12' rx='6' fill='#161513' opacity='0.25'/>"
                + "<rect x='664' y='578' width='140' height='36' rx='18' fill='#F2EDE4'/>"
                + "</svg>");
    }

    private static void writeSvg(Path dest, String svg) throws IOException {
        Files.write(dest, svg.getBytes(StandardCharsets.UTF_8));
    }
}

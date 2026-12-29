# 06 — UI/UX Design Specification

**Status:** Approved & Locked — **Direction D v3 · Kinetic + Real Three.js 3D Source (`Wahid-Interactive-Source.zip`)**  
**Source Reference:** Inspected in scratch (`scene.js` Three.js `0.180`, `base.html`, `intro.mp3`, `build.cjs`, `demo.mjs`)  
**Last Updated:** 2026-12-29

## 1. Creative Direction Rationale
Locks the exact light studio aesthetic (`#F7F7FA` / `#F8F7F4`, `#5543E8` / `#4F46E5` violet-indigo, `#128D84` / `#0D9488` teal) paired with the **real Three.js WebGL character & props** from `Wahid-Interactive-Source.zip`:
- Articulated stylized developer bot with studio headphones, smiling visor eyes, animated waving hand, and time-synced lip/mouth cues.
- Solid 3D props: code tile (`</>`), 3-layer database cylinder stack, open laptop, and ceramic coffee mug with rising steam.
- Drag-to-rotate, zoom (`−` / `+`), reset (`↺`), keyboard triggers (`1`–`5`, `Esc`), and reduced-motion support.
- Built-in `intro.mp3` (74 KB) with `window.kineticVoice` interface (`intro()`, `stop()`, `play(clip)`) ready for a future `.NET` backend voice AI service.

### Integration & Cleanup Rules (When Moving Into `frontend/`)
1. **No giant base64 `dist/index.html`:** Move `intro.mp3` to `frontend/public/audio/intro.mp3` and load fonts normally via Vite so Cloudflare CDN caches each asset independently.
2. **React + TypeScript wrapper:** Mount the Three.js scene cleanly inside `src/scene/` using `useRef` + `useEffect` with proper resize/dispose cleanup (no global DOM leaks).
3. **Real data only:** Replace hardcoded project list, draft résumé modal, and local composer with live ASP.NET Core `/api/v1/*` + PostgreSQL endpoints (and verify project tech tags like `TinyLlama`, `Mistral`, `Phi-3`, `REBEL`, `MNLI`, `XGBoost`, `PyTorch` with Sheikh before publishing!).

## 2. Low-Fidelity Wireframe (Public + `/admin`)
```text
+-----------------------------------------------------------------------+
| [2px gradient scroll hairline]                                        |
| sheikh.  v1          ( Intro | Work | Systems | Contact )  [⌘K][M][CV]|
+-----------------------------------------------------------------------+
| Ch 01 INTRO                                 |  [Persistent R3F 3D]    |
|  (o) B.TECH CSE · FULL-STACK & AI · KASHMIR |   Stylized dev figure   |
|  Building systems that feel alive.          |   + headphones + visor  |
|  Short positioning copy (<=52ch)            |   + orbiting tech cubes |
|  [Explore Work ↓]  [View Architecture]      |   + laptop & coffee mug |
|  --- marquee: REACT • R3F • .NET • SQL ---  |                         |
+---------------------------------------------+-------------------------+
| Ch 02 WORK         [All | AI | Full-Stack]  |  (3D smoothly shifts:   |
|  [01 Multi-LLM + RAG-NLI Card]      Read -> |   keyboard + phone      |
|  [02 Hyperlocal Booking Card]       Read -> |   + clustered tech)     |
|  [03 AI Virtual Companion Card]     Read -> |                         |
|  + Archive (Dr. Crop, MERN)   View all ->   |                         |
+---------------------------------------------+-------------------------+
| Ch 03 SYSTEMS                               |  (Morphs into vertical  |
|  [Frontend & 3D]   [Modular Monolith .NET]  |   UI->API->DB->Worker   |
|  [PG + Outbox]     [Docker + CI/CD]         |   stack + server blade) |
+---------------------------------------------+-------------------------+
| Ch 04 CONTACT                               |  (Character waves back  |
|  [ Name ]  [ Email ]                        |   + paper plane trail   |
|  [ Message textarea ]                       |   + coffee mug)         |
|  [ Send Message -> ]                        |                         |
+---------------------------------------------+-------------------------+
| Footer: Sheikh Abdul Wahid · Links · Stack · Legal/Credits            |
+-----------------------------------------------------------------------+

Separate Route: /projects/:slug  -> Clean case-study reading view
Separate Route: /admin           -> Authenticated Owner Dashboard
  Sidebar: Overview | Projects | Inquiries | Tech | Site Settings | Health
```

## 3. Design System Tokens
- **Colors (Light Studio Palette):**
  - Canvas background: `#F8F7F4` (soft studio off-white)
  - Elevated card surface: `rgba(255,255,255,0.88)` + `backdrop-filter: blur(12px)`
  - Hairline borders: `#E6E4DF` (subtle), `#D8D5CD` (inputs/secondary controls)
  - Primary ink: `#121211` (near-black charcoal, > 15:1 contrast on `#F8F7F4`)
  - Secondary muted text: `#5E5D59` (> 6:1 contrast on `#F8F7F4`)
  - Primary accent: `#4F46E5` (electric indigo)
  - Secondary accent: `#0D9488` (signal teal — live status, systems, full-stack tags)
- **Typography:**
  - Display: `Plus Jakarta Sans` / `Space Grotesk` (or system `Avenir Next` fallback), tight `-0.03em` tracking, italic micro-emphasis on key word.
  - Body: `Inter`, `15px–17px`, line-height `1.65`, max measure `52ch`.
  - Mono labels/tags/telemetry: `JetBrains Mono` / `SF Mono`, `12px` minimum.
- **Spacing & Grid:** `8px` base scale; `max-w-6xl` (`1152px`) centered; strict **12-column grid** (`col-span-6` or `7` left content / reserved right gutter for 3D scene). Consistent left reading axis across all 4 chapters (no zig-zag fatigue).
- **Radii:** Cards `16px` (`rounded-2xl`), inputs `8px` (`rounded-lg`), pills/buttons/badges `9999px`.
- **UI States:** Every async area implements explicit **Loading** (skeleton/pulse), **Empty** (clear message + reset action), **Error** (actionable retry + honest fallback banner if API wakes from cold start), and **Success** feedback.

## 4. Component Inventory
- `AppShell` (`TopBar`, `ScrollProgressBar`, `ChapterRail`, `TelemetryPill`, `CommandPalette`)
- `HeroSection`, `TechMarquee`
- `WorkSection` (`CategoryFilter`, `ProjectCard`, `ArchiveDrawer`)
- `CaseStudyPage` (problem, architecture, decisions, links)
- `SystemsSection` (`ArchitectureCard`, `LiveHealthBadge`)
- `AboutExperienceEducation` (clean editorial strip/modal or section below Work)
- `ContactSection` (`ContactForm` with inline validation & 429 handling)
- `SceneCanvas` (`BackgroundDepthLayer`, `StylizedCharacter`, `TechMorphSystem`, `ChapterSubObjects`, `WebGLErrorBoundary`, `ReducedMotionFallback`)
- `AdminApp` (`AdminLogin`, `AdminOverview`, `ProjectEditor`, `InquiryInbox`, `SettingsPanel`)

## 5. Responsive Layout Plan
- **Desktop (`>= 1024px`):** Split 12-col layout; text anchored left, single persistent 3D `<Canvas>` scene active in reserved right column.
- **Tablet (`640px–1023px`):** 2-column cards, slightly dimmed background 3D centered softly behind hero/sections.
- **Mobile (`< 640px`):** Single-column stacked flow, hamburger/compact nav, simplified 3D background/hero DPR (`1.0`), no heavy tilt listeners, full usability even with 3D disabled.

## 6. Interaction, Motion & Real WebGL 3D Spec
- **Real WebGL Implementation:** Built with **React Three Fiber + Three.js + Drei** (NOT 2D Canvas in production!) using **one persistent `<Canvas>`** with `PerspectiveCamera`, PBR materials (`MeshStandardMaterial` / `MeshPhysicalMaterial`), directional key light + soft studio HDRI/environment, and contact shadows.
- **Background 3D Layer (Preserved):** Scroll-gliding dot-matrix floor plane, subtle parallax wireframe octahedra/cubes/rings, low-density depth particles.
- **Foreground Hero:** Stylized articulated developer figure (headphones + visor + subtle blink + waving + scroll-velocity banking) + morphing tech nodes (`Orbit → Clusters → UI/API/DB/Worker Stack`) + chapter-specific sub-objects (laptop, mug, keyboard, smartphone, server blade, paper plane).
- **UI Micro-Interactions:** Cursor-tracking soft indigo card spotlight + gentle 3D tilt (desktop only), click-to-ping shockwave rings, staggered scroll reveals, `⌘K` quick-jump palette, marquee pause on hover.
- **Unique Per-Object 3D Click Animations (Raycast in Production R3F):** Every interactive 3D object shows hover feedback (`pointer` cursor + subtle highlight/halo) and triggers its own distinct animation + short status feedback toast:
  - **Character:** 360° spring jump + happy visor expression + double wave (`ready to ship!`).
  - **Tech Cubes / Stack Layers:** Spring pop-out + spin/lift + color-matched pulse ring (`60fps WebGL!`, `200 OK · .NET`, `ACID locked!`, `pipeline ✓`).
  - **Laptop:** Screen flip + compile-bar sweep (`build: OK ✓`).
  - **Coffee Mug:** Tilt-hop + swirling steam puff burst (`+1 caffeine`).
  - **Mechanical Keyboard:** Left-to-right keycap ripple wave (`clack clack!`).
  - **Smartphone:** Quick spin + notification buzz wobble (`ping! 1 msg`).
  - **Server Blade:** Staggered rack-scan slide + green LED wave (`healthy · 200`).
  - **Paper Plane:** Loop-de-loop swoosh flight + dashed trail (`sent!`).
- **Accessibility & Fallback:** Respects `prefers-reduced-motion` + manual `Motion: On / Reduced` toggle. Wrapped in React `ErrorBoundary` + WebGL context-loss handler so all content, navigation, forms, and resume remain 100% functional without WebGL.

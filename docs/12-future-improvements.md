# 12 — Future Improvements & Extension Designs

**Status:** Active Backlog

- **Backend Voice AI Portfolio Companion (v2 — Out of Scope for v1):**
  - Upgrade the zero-cost client `speechSynthesis` intro pill into a full RAG voice assistant (`IVoiceAssistantService`):
    - Browser mic capture → STT (Whisper / Deepgram) → LLM grounded strictly on PostgreSQL `projects` / `profile` (using Sheikh's RAG-NLI experience!) → Streaming TTS with word/viseme timestamps → R3F blendshape/morph-target lip sync.
    - Mandatory guardrails before shipping publicly: strict per-IP rate limiting, daily token/cost cap, prompt-injection defense (read-only system prompt + no admin tool access), explicit mic permission UX + text-only fallback, and **zero** paid API keys exposed in the frontend bundle.
- Automated webhook / event dispatcher (e.g., notify email/Telegram/Discord on new contact inquiry, trigger rebuilds/logs)
- Custom domain + CDN edge caching rules
- Real-time metrics / OpenTelemetry tracing + Grafana
- Media upload pipeline via object storage (S3/R2-compatible)
- Additional project case studies & live interactive demos
- Owner content drafting (`TODO`: resume PDF, GitHub/live URLs, internship details, certifications)

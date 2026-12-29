# 10 — Mistakes & Lessons

Log of real mistakes, root causes, debugging steps, and engineering lessons encountered during Project 01.

| Date | Area | Mistake / Gap | Root Cause | Lesson Learned |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-29 | Product / Scope | Requested "all features" + uncompromised 3D + full stack on 1–2 hrs/day for 5 days | Estimating ambition without multiplying available focused hours | Always translate calendar days into focused hours and explicitly cut/phase scope before architecture |
| 2026-12-29 | Product / Security | Framed Admin panel as "only visible to me" + requested future automation upfront | Treating UI obscurity as security; designing for hypothetical future needs | Security is server-enforced auth/authz, never UI hiding; apply YAGNI to future automation (design clean hooks, don't build engines) |
| 2026-12-29 | UI/UX / 3D Art Direction | Direction D v2 relied on 2D Canvas projections, wireframe polyhedra, and floating objects behind text instead of a cohesive 3D physical world | Optimizing for quick HTML preview instead of true spatial environment design & real WebGL/GLTF prototyping | Never substitute 2D Canvas/wireframe tricks for an immersive 3D world brief; move promptly to an isolated real R3F WebGL proof of concept with verified GLB assets |

# Coding standards

## Implement

- Get the requested outcome working with the simplest maintainable solution that fits the existing system. During implementation, ask yourself: can you radically simplify the implementation without losing quality.
- Add abstractions, dependencies, configuration or infrastructure only for a concrete current requirement.
- Keep edits scoped and stage only intended paths. Treat discarding work, rewriting history and destructive Git operations as destructive actions under the global authorization boundary.

## Verify and finish

- Perform authorized verification directly. Match breadth to the change and reuse existing evidence; a tool choice alone does not prove correctness.
- Run relevant existing checks and required project checks. Add tests for meaningful uncovered behavior or regression risks. Stop when the requested behavior works, relevant checks pass and material risks are covered.
- For UI work, inspect the affected behavior and rendering using a suitable browser or native runtime.
- For persistence, payments or provider changes, verify the relevant durable state. For releases, verify the intended deployed revision and live behavior. Keep local checks, deployment and business results distinct.

## Skill scope

- Apply Figma/SwiftUI translation guidance to actual Figma-to-code or code-to-Figma work, not incidental iOS mentions.
- Apply Supabase procedures to the affected service behavior. Fetch relevant documentation and run database checks when the task warrants them; a non-database edit does not require a test query.
- Vercel browser-smoke and full-flow verification may share evidence. Starting a dev server calls for an appropriate smoke check, not automatically a full business-flow audit.

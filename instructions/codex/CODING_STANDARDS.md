# Coding standards

## Simple implementation

- Get the requested outcome working with the simplest maintainable solution that fits the existing system. During implementation, ask yourself: can you radically simplify the implementation without losing quality.
- Add abstractions, dependencies, configuration or infrastructure only for a concrete current requirement.

## Verification and completion

- Run relevant existing checks and required project checks. Add tests for meaningful uncovered behavior or regression risks. Stop when the requested behavior works, relevant checks pass and material risks are covered.
- For releases, verify the intended deployed revision and live behavior.

## Skill scope

- Apply Figma/SwiftUI translation guidance to actual Figma-to-code or code-to-Figma work, not incidental iOS mentions.
- Apply Supabase procedures to the affected service behavior. Fetch relevant documentation and run database checks when the task warrants them; a non-database edit does not require a test query.
- Vercel browser-smoke and full-flow verification may share evidence. Starting a dev server calls for an appropriate smoke check, not automatically a full business-flow audit.

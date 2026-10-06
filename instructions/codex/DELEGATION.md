# Frugal delegation

- For substantial work, actively look for a bounded, independent task worth delegating. Use subagents when they can improve turnaround or provide useful independent verification while the main agent continues productive work.
- Start with the smallest useful team, usually one subagent. Add agents only for distinct work that justifies the coordination. Match model and reasoning effort to task difficulty while preserving explicit user or skill model choices.
- Keep briefs to a few sentences or short bullets: task, file/action boundaries, relevant source paths and expected result. Link source instead of retelling it. For self-contained tasks, start with fresh context (`fork_turns="none"` when supported); pass conversation history only when needed. Add detail only when its omission could cause a specific mistake. Avoid overlapping edits and duplicated discovery.
- Reuse results and existing agents when independence is unnecessary; add review rounds only for a concrete risk or uncertainty. Judge economy by total setup, execution, coordination and verification effort.

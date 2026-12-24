# Specs

Every backlog ticket becomes a spec here before any code is written.

- Copy `_template.md` to `TASK-NNN-short-slug.md` (or run `/new-spec <idea>` in Claude Code).
- A spec is `ready` when every acceptance criterion is testable and scope "Out" is filled in.
- Status lives only in each spec's front-matter (`ready -> planned -> in_progress -> in_review -> done`);
  the SessionStart hook prints it. Keeping it out of this table avoids merge conflicts between parallel tickets.

| Ticket | Title |
| --- | --- |
| [TASK-001](TASK-001-manage-topics.md) | Add, edit and delete topics, with a starter FDE topic pack |
| [TASK-002](TASK-002-spaced-review.md) | Spaced-repetition reviews and a "Due today" queue |
| [TASK-003](TASK-003-filter-and-progress.md) | Filter, search and progress summary by category |
| [TASK-005](TASK-005-github-pages.md) | Publish the app to GitHub Pages from CI |
| [TASK-006](TASK-006-agent-design-pack.md) | Add an AI agent system design study pack |
| [TASK-007](TASK-007-topic-agent.md) | Add a topic feed that a study topic agent can grow |

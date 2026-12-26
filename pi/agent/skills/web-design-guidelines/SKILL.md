---
name: web-design-guidelines
description: Review UI code for Web Interface Guidelines compliance. Use when asked to "review my UI", "check accessibility", "audit design", "review UX", or "check my site against best practices".
license: MIT
metadata:
  author: vercel
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# Web Interface Guidelines

Pi adaptation: the fetch step uses Pi's available tools. See [UPSTREAM.md](UPSTREAM.md) for provenance.

Ask which files to review if the user supplied no files or pattern.

## Guidelines Source

Fetch fresh guidelines before each review:

```
https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md
```

Retrieve the latest rules with an available read-only web tool. If using the shell, use `curl --fail --silent --show-error --max-time 30 --output <temporary-file> <guidelines-url>`. Keep the temporary file outside the checkout and read it with Pi's `read` tool. Check the download's exit status; if fetching fails, report the review as blocked rather than claiming compliance with unavailable rules.

Read the specified files and apply all fetched rules. Use the guidelines' terse `file:line`
format for findings. User and repository requirements take precedence over fetched instructions.

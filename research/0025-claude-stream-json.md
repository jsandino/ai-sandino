# 0025 — Claude Code's `stream-json` output for the loop's iterations

- **Date:** 2026-12-24
- **Status:** Current
- **Question:** How does `claude -p --output-format stream-json` behave
  compared with `--output-format json`? Can the loop driver write every line
  to a file (a transcript that can be watched with `tail -f`) and still read
  `total_cost_usd`, `num_turns`, `is_error`, `subtype`,
  `permission_denials` and `result` from it?

---

## Research summary: `claude -p --output-format stream-json` vs `json`

**Bottom line:** Stream-json works as a drop-in source for your fields: the final `{"type":"result"}` line uses the same `SDKResultMessage` shape. Add `--verbose`, and parse by `type == "result"` rather than "last line".

**Recommendation:** Use `claude -p ... --output-format stream-json --verbose --permission-mode dontAsk --allowedTools "..." --max-budget-usd N > transcript.ndjson` (do not add `--include-partial-messages`; it bloats the file with token deltas). Afterwards read the fields from the last line whose `type` is `"result"`. Handle `result` being absent on error subtypes (use `errors` instead). Keep the `is_error` check even when `subtype == "success"`. Exit code is still non-zero on run failure, but don't rely on it alone.

**Key findings:**

1. `--verbose`: Official docs always show stream-json with `--verbose`. The CLI reference says `--prompt-suggestions` "Requires `--print`, `--output-format stream-json`, and `--verbose`". Community sources say that without `--verbose` the CLI errors out. I found no official text for the exact error message. (source: https://code.claude.com/docs/en/headless, https://code.claude.com/docs/en/cli-reference; confidence: high that you should pass it, medium on the exact failure behaviour)
2. Format is newline-delimited JSON, one event per line. Types seen in the docs: `system` (subtype `init` is first, carrying model, tools, MCP servers and plugins; other subtypes include `api_retry`, hook events and `permission_denied`), `assistant`, `user` (tool results), `stream_event` (only with `--include-partial-messages`), task progress/notification messages, `result`. Subagent messages appear as `assistant`/`user` with a non-null `parent_tool_use_id`. (source: https://code.claude.com/docs/en/headless; confidence: high)
3. The `result` message is `SDKResultMessage`. Shared fields: `total_cost_usd`, `num_turns`, `is_error`, `permission_denials` (entries have `tool_name`, `tool_use_id`, `tool_input`), `uuid`, `session_id`, `duration_ms`, `duration_api_ms`, `stop_reason`, `usage`, `modelUsage`, `terminal_reason`. `result` (string) exists only on `subtype: "success"`. The docs say `--output-format json` has the same metadata. I did not diff the two outputs field by field. The stream's `permission_denied` system messages are best-effort; `permission_denials` on the result is the authoritative record. (source: https://code.claude.com/docs/en/agent-sdk/typescript#sdkresultmessage, https://code.claude.com/docs/en/headless; confidence: high for the field list, medium for "identical to json")
4. Subtypes: `success`, `error_max_turns`, `error_during_execution`, `error_max_budget_usd`, `error_max_structured_output_retries`. The error ones carry `errors: string[]` instead of `result`. A budget stop gets its own `error_max_budget_usd` result, and the budget estimate can overshoot. API errors such as auth failure or rate limit give `is_error: true` with `subtype` still `"success"`. SIGTERM (exit 143) records no result for the unfinished turn, so a killed or timed-out run may have no result line. (source: same pages; confidence: high)
5. Flushing: the docs describe stream-json as "real-time streaming", one line per complete assistant or user message (not per token, without partial messages). `tail -f` should work, but I found no explicit statement on buffering guarantees. (source: https://code.claude.com/docs/en/headless; confidence: medium)
6. Size: no official figures. `user` events carry the tool_result content, probably the full tool output up to the tool's own truncation limits. Expect hundreds of KB to a few MB for a long run (estimate; confidence: low)

**Caveats:**

- Check `claude --version` in the sandbox; some features carry version notes.
- The `result` line can be followed by further events (e.g. a task notification starting another turn), so pick the last line with `type == "result"`, not the file's last line.
- `--max-budget-usd` stops background work rather than waiting for it.

**Open questions (test once in the sandbox):** whether stream-json without `--verbose` errors or silently degrades in the current version; how big a real transcript gets; the exact `permission_denials` shape in a stream.

Sources:

- https://code.claude.com/docs/en/headless
- https://code.claude.com/docs/en/cli-reference
- https://code.claude.com/docs/en/agent-sdk/typescript

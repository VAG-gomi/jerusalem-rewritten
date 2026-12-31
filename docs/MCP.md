# MCP

Jerusalem as an MCP server and client core, decisions in Blood:

```sh
node host/cli.mjs mcp-server   # JSON-RPC 2.0 over stdio
```

Server tools: validate, narrate, add, echo — with strict arg
schemas, notification/id/params/malformed rules, and an 8MiB
line cap, all decided in Blood; the host only frames lines.
Client core: tool-list validation, allowlist + capability
classification, positional-arg coercion, response classification
(id-steal/malformed/result-vs-error), result text extraction;
the host only spawns/frames/times out. An MCP notification can
never execute a tool — that is a tested control, not a hope.

Differential-tested against Jerusalem 0.52.0 oracle vectors and
live host client tests. See [CLI.md](CLI.md) for payload shapes.

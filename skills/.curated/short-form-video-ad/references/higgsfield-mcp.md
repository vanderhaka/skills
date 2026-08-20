# Higgsfield MCP

Use the official Higgsfield MCP server at `https://mcp.higgsfield.ai/mcp`.

Higgsfield states that the remote server uses account sign-in and the platform credit system. Generation is asynchronous. Current models and parameters can change. Use live tool discovery before each render session.

Official source: [Higgsfield MCP](https://higgsfield.ai/mcp)

## Connection Gate

1. Confirm an enabled `higgsfield` MCP server is present.
2. Confirm account authentication is complete.
3. List the available tools.
4. Find the live model-exploration or capability tool from its description.
5. Do not assume a stored model name or parameter shape is current.

If any step fails, return `render_blocked: higgsfield_mcp_unavailable_or_unauthenticated`.

## Preflight Gate

Before a billable call:

1. Confirm the approved storyboard ID and shot ID.
2. Confirm all reference assets have approved rights.
3. Check the live model schema for aspect ratio, duration, reference inputs, audio, and motion controls.
4. Show the chosen model and parameters.
5. Show the planned attempt count and maximum credit or cost budget.
6. Get explicit approval to submit.

Do not start generation during model discovery or preflight.

## Submission And Polling

1. Submit one representative shot.
2. Record the provider job ID, request time, model, parameters, and local correlation key.
3. Poll that job until it reaches a terminal state.
4. If the result is uncertain, inspect the existing job before any retry.
5. Do not retry a blocked, filtered, or failed request without a new cause-specific change.
6. Download the completed media and record its checksum when the tool provides a downloadable result.

## Acceptance Gate

Provider completion means `generated`. It does not mean `accepted`.

View the full result. Check the storyboard action, subject continuity, product shape, faces, hands, lip sync, sound, unintended text, logos, watermarks, and content-policy problems. Record `accepted`, `rejected`, or `needs_edit`.

Keep exact brand copy and the final brand card in deterministic composition.

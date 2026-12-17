# LabSpace — Campus Lab Booking

LabSpace is a separate adaptation of the original Club Events application. Students book workstation places in scheduled lab sessions; lab staff create and manage sessions and their booking lists. The interface uses a new campus-lab dashboard design.

## Run locally

Requires Node.js 22+ and a **separate PostgreSQL database**. Do not reuse the original application's production database.

1. Run `npm ci`.
2. Configure `DATABASE_URL` in your private environment; see `.env.example`.
3. Run `npm run migrate` to prepare your new database, then `npm start` (port 3000 by default).
4. Set `SEED_PASSWORD` privately and run `npm run setup -- student@example.test member` and/or `npm run setup -- staff@example.test organizer`.

The catalog starts with three sample lab sessions. Students can book and cancel their places and staff can publish, edit or remove sessions and view booking lists.

## Implementation and compatibility

The HTTP routes, services, SQL schema, authentication rules, database transactions, and MCP tool names are retained from the original implementation. Each lab session has a start time, lab location and workstation capacity. The app prevents duplicate bookings and exceeding capacity for that session. It does not allocate workstation numbers or detect overlaps between separately created sessions.

The optional Gemini feature extracts session details from a timetable/poster image; it does not recommend automatically scheduled slots. It validates extracted values, times out safely, and supports manual entry.

Configure `PUBLIC_BASE_URL` for the **new** deployment independently, and set up Google/GitHub OAuth callback URLs at `/api/auth/google/callback` and `/api/auth/github/callback`. Leave `GEMINI_API_KEY` blank if manual entry is preferred. Existing local users must explicitly link a provider with a matching verified email before using provider sign-in.

## Tests

Run `npm test` and `npm run coverage`. Set `TEST_DATABASE_URL` to a disposable database for the PostgreSQL migration test, and install Playwright and axe-core separately for the existing browser suite (`node --test browser-tests/ui.test.browser.mjs`). MCP conformance: `node mcp-server/check.mjs -- npm run --silent mcp`.

## History and evidence

All original tracked files are preserved as a baseline; old screenshots, readiness reports, review notes and usage logs document the original Club Events project, **not** a new LabSpace deployment. This adaptation is not yet deployed. Update `course.json` with its own live URL after deployment and collect new evidence.

## What is already here

| Path | What it is for |
|---|---|
| `.devcontainer/` | The workspace definition: Node 22, Python 3.12, SQLite, Docker, GitHub CLI, Gemini CLI |
| `.gemini/settings.json` | Tells Gemini CLI to read `AGENTS.md`, and where it finds your MCP servers (Exercise 1) |
| `.vscode/mcp.json` | The same for Copilot, if you use it (the key is `servers`) |
| `.github/workflows/ci.yml` | Runs your tests, the coverage gate, the MCP conformance check and the spec check on every push |
| `AGENTS.md` | Instructions your agent reads every session |
| `SPEC.md` | Your project specification (Exercise 2) |
| `AGENT_LOG.md`, `USAGE.md` | The logs you keep from Exercise 1 on |
| `mcp-server/` | Exercise 1, with `lectures.json`, `messages.jsonl` and the self-check `check.mjs` |
| `checks/` | One self-check per exercise: `node checks/ex2.mjs`, `ex3`, `ex4`, `ex5`, plus `project.mjs` before the defence |
| `docs/UI.md` | The UI checklist your project is graded against (Exercise 4) |
| `DEFENSE.md` | Your notes for the defence (Exercise 5) |
| `.env.example` | Every environment variable your app needs, with placeholder values |
| `course.json` | How to start your MCP server, and where your deployment answers |

## Fill in `course.json` first

Two facts about your copy that nobody can work out by reading the code:

```json
{
  "mcp": "npm run mcp",
  "liveUrl": "https://webdev-121220001.onrender.com"
}
```

`mcp` is the command that starts your MCP server, which the Exercise 1 check runs, so
add an `mcp` script to `package.json` and leave the default alone. `liveUrl` is filled
in at Exercise 4. The self-checks read both.

## Check yourself before you hand in

Each exercise ships a self-check you run from the repository root:

```bash
node mcp-server/check.mjs -- node mcp-server/server.js   # exercise 1
node checks/ex2.mjs                                       # exercise 2
node checks/ex3.mjs                                       # exercise 3
node checks/ex4.mjs https://your-app.onrender.com         # exercise 4, URL optional
node checks/ex5.mjs                                       # exercise 5
node checks/project.mjs                                   # the night before the defence
```

They check **structure**, not quality: they catch a missing section, an unwritten acceptance criterion or a fix committed without its test. Every check must pass before you hand in: an exercise that fails one comes back to you as incomplete. Passing them all is the minimum, not the point. What the work is worth is decided by the evidence you wrote down and by the defence at the end of the course, where you explain your own code.

## Showing your work

When an exercise is done, commit and push, so your work is on GitHub and CI has run on it. Then ask the assistant to check your work in the room. They go through the exercise page's **What the assistant checks** list with you, at your codespace, and either accept the exercise or tell you exactly what is still missing.

## Save your free quota

Stop the codespace when you finish (**Code → Codespaces → … → Stop codespace**) and delete codespaces you no longer need.

## Exercise 3 local implementation

See [implementation and verification](docs/exercise-3-evidence.md) for run commands, checks and the remaining student-review steps.

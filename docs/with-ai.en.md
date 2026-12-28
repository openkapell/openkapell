# Using it with an AI

**[한국어](with-ai.md)**

The app does not call an AI. Everything about listening works without one. When you want to **fix or make** a piece, you ask the AI agent you already use.

## Before you start
- An AI agent that can read the files in this folder and run commands (for example Claude Code, Codex or Gemini CLI). An AI that can only chat will not do.
- The app, [installed](install.en.md).
- When you open the agent in this folder, it reads `AGENTS.md` (in Korean) first. The same text in English is [AGENTS.en.md](../AGENTS.en.md). If it does not, say "Read AGENTS.en.md and start."

## Try asking
- "Look at the spots I marked in the app and fix them."
- "Make the cello in the Canon at 0:43 a little louder. I want to hear it first."
- "Pick a waltz that is out of copyright and make it for cello and piano. Ask me before you download a score."

## Which model is good?
| Task | Minimum | Recommended |
|---|---|---|
| Changing the loudness of marked spots | A small model (Claude Haiku 5.5) | A mid-size model |
| Making a short piece (30 seconds to 1 minute, 2 to 3 instruments) | A mid-size model (Claude Sonnet 5.6) | A large model (Claude Opus 5.6) |
| Long pieces, ensemble pieces | Not measured | A large model |

**How we measured (December 2026):** We gave each model only this folder and asked for the same two tasks in the same words. We had it write the melody from memory, without a score, and compared the notes with the real melody.

| Model | Fixing a mark | Melody of the Lullaby (Brahms) | Melody of the New World Symphony, 2nd movement | Also |
|---|---|---|---|---|
| Claude Haiku 5.5 | Worked both times | Different (38% alike) | Different (50%) | Tempo and loudness hardly change, so it can sound mechanical |
| Claude Sonnet 5.6 | Worked both times | Same | Same | Tempo and loudness flow |
| Claude Opus 5.6 | Worked | Same | Not tried | Best balance between instruments; checked a note reported as wrong against the passage where it repeats |

- Each was tried only once or twice. We did not measure models from other companies. We only guess that models of a similar size behave alike.
- We did not measure different levels of reasoning effort. Start with the default and raise it if the result falls short.
- **Do not have a small model write a piece from memory.** It produces wrong melodies that sound plausible. Give it a score (MIDI) whose terms you have checked.

### The model that made the included pieces
Performances marked 🐯 Maru were made by Claude Opus 5.6 (reasoning effort "extra high"). The Bach cello piece is a real performance by a person.

They were made with a person listening and asking for changes many times. You do not necessarily need this much.

## Time and cost
- In the test above, the two tasks together took 3 to 6 minutes and 120,000 to 190,000 tokens. The price depends on the AI you use.
- Listening to and fixing a long ensemble piece over and over costs much more. Try a short piece first.
- The tools take about 10 seconds to make the sound of a short piece, and 20 seconds to 1 minute to change one passage.

## Good to know
- **A person listens and decides.** Many AIs cannot hear sound and check only numbers. So did the three models we tested.
- If you do not like the result, say "undo it." What was there before stays in `backup/`.
- Through the connection address, an AI cannot delete or change your memos.
- An AI can be wrong about the terms of scores and music. **A person should check before sharing.** The final responsibility lies with whoever shares.
- Be careful when you let an AI read piece files or text from strangers. They may contain words meant to trick it.

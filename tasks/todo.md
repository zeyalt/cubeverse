# Trainer: 3x3 and 3x3 OH drills (from "Cube Targeted Practice")

Plan: ~/.claude/plans/ok-now-how-can-whimsical-bonbon.md. Decisions: new `drill_solves` table ·
isolated from PBs/badges/Analytics · import the artifact's 4 solves + targets for Zayyan.

- [x] 1. `lib/trainer/drills.ts` (pure) + tests
- [x] 2. Migration 0017, `lib/client/drillSolves.ts`, outbox queue (upserts AND deletes, so edits work offline), store, `syncNow` hook-up, queue round-trip test
- [x] 3. Split `KidTrainerTab` → puzzle switch + `CllTrainer` (2x2 unchanged)
- [x] 4. Hold timer, timer panel, stats, last-solve editor, celebration
- [x] 5. Progress chart, skill measures, cards, history + editor, CSV
- [x] 6. Apply migration + import: 0017 run by the user in the SQL Editor (2026-11-28); 4 solves + targets imported for Zayyan
- [ ] 7. Verify (tests, build, budget, Playwright phone/desktop × themes, offline), then ask before commit

### Review (before migration)
- 304 tests, tsc, eslint, `next build`, performance budget all pass.
- Playwright (mocked Supabase, seeded history), phone + desktop × dark + light: timing via hold/release/tap,
  celebration, penalties/details, PLL order, both chart views, cards, session editor save (2 upserts)
  and session delete (9 deletes), OH, 2x2 unchanged, no horizontal overflow, no console errors.
- Offline: a solve queued with the network off shows "1 solve waiting to sync" and syncs on reconnect.
- Fixed while verifying: editor scrolling off-phone inside the wide table (moved below it, dates open it);
  celebration carrying over between drills; "waiting to sync" not clearing after the automatic reconnect
  flush (new `onSyncSettled` in syncStore); drill logic leaking into first paint (types-only + lazy import).
- First paint +3.7 KB (0.3%): shared Tailwind CSS for the new screens, confetti keyframes, sync hook.

# Smart tab: still open

The finished P1 checklist and its review are in git history (commits up to 6273815).

- [ ] **Move-by-move replay animation.** The move stream is stored; this needs the 3D view plus a scrubber.
- [ ] **Isolation check on the real database.** Migration 0016 is applied. Still to confirm by hand that smart
      solves appear in the Smart tab and not in PBs, badges or Analytics.

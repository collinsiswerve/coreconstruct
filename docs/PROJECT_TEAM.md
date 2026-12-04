# Project team

Planning → Project team opens a dedicated page for the selected project. The four sections are Architect, Engineer, QS and Foreman / Builder, in that order. The same page is available in project navigation. Foreman / Builder is an explicitly inactive placeholder for the user's next specification.

Architect, Engineer and QS each have five labelled groups with touch and keyboard information buttons:

- Name: a person or firm, up to 160 characters.
- Progress: an optional percentage from 0 to 100 with one decimal place, plus a written update. An unknown percentage stays Not reported, distinct from a reported 0%.
- Timeline: free-text duration, milestones and deliverables, plus optional start/target calendar dates. The target cannot precede the start date. These dates describe the consultant's work and do not change the project programme.
- Warning: free text for matters needing attention, visibly highlighted with a text label and amber badge on the team overview. Clearing it removes the current warning. It does not trigger messages, escalations or notifications.
- Notes: free text for responsibilities, decisions and context.

The principal and assigned PM can save and review these records. Naming a person does not invite an account or change access; Manage → Team access remains the existing sign-in and assignment tool. Other roles receive no consultant-record data from the workspace response. The page requires an online connection for editing.

Records live in the existing firm-scoped workspace under projectTeam, keyed by project and consultant discipline. Existing workspaces normalize with no records and need no database migration. The project.team.update command validates text, percentages, dates and expected record version atomically. Exact operation retries are idempotent. Each successful save increments the record version, records the author/time and retains the prior values in the principal's audit history. A stale edit cannot overwrite a later save; the form keeps its text and offers to load the latest saved record. Other consultants, client intake, documents, location, programme and finance data are preserved. The existing workspace JSON/recovery export includes the records.

Verification covers all three consultant records through the actual workspace routes, reload/persistence, independent and partial edits, clearing warnings/dates/unknown progress, 0/100/decimal percentages, invalid input rejection, retries and stale edits, project/firm boundaries and assigned-PM privileges when the firm-level role differs. Browser checks use fictional data for all three forms, saving/reopening/reload, native date edits, 0/100/decimal progress, all five hints, highlighted warnings, 320/390px layouts and 200% text without page overflow. Concurrent browser edits confirm a stale save retains the local text and can load the latest saved values. Actual Android keyboard, TalkBack and touch acceptance remain part of the handset trial.

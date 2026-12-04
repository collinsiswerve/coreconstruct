# Project documents

Open a project, then choose **Planning → Project documents**. The same page is available in the project navigation. The twelve sections appear in the requested order: Client brief, Land ownership, Survey map, Land search, Contract, Construction permit, Architectural drawings, Structural drawings, MEP drawings, BoQ, NEMA compliance and NCA compliance.

## Briefs and project records

Each section supports multiple named records, notes and attachments. A record can contain typed notes alone, attachments alone, or both. Editing notes retains existing attachments and can append additional files. File metadata is resolved from private storage on the server; a browser cannot substitute a different firm's, project's or document section's attachments. Record edits check the previous update timestamp, and retries retain their operation identifier to avoid duplicate saves.

Standard attachments include PDF, Word (.doc/.docx), JPEG, PNG and WebP. Client briefs also accept audio and short MP4/WebM video, with an explicit photo capture action and optional voice recording. Recording asks for microphone permission only after the user presses Record voice note, stops after five minutes, and must stop before the record can be saved. If microphone access is unavailable, typed notes and file uploads remain available. Stored recordings can be opened for playback. BoQ also accepts Excel and CSV records; the existing measured/priced BoQ module remains separate until the user defines the new workflow.

Each file is limited to 8 MB, each record to ten attachments and each PDF to 80 readable, unencrypted pages. Add another record or split a large drawing set when needed. The pilot workspace's existing 950 KB metadata cap still applies; file bytes remain in private object storage. Office files download as attachments. File formats are inspected before storage rather than trusting their supplied MIME type. All downloads require current firm/project authorization and bypass the service-worker cache.

Previously entered project brief text stays visible. Typed brief records keep the legacy project brief in sync when adding a new brief or editing the record that supplies it. Other location, intake, programme and finance settings are preserved. Existing workspace JSON is normalized with an empty projectDocuments array, so no database migration is needed. Records and their private file references are included in the existing workspace recovery export.

## Drawing issues and revision history

Architectural, Structural and MEP sections use the existing drawing register and private file storage. Upload a PDF or image as a draft, using a consistent drawing/set reference and discipline. A multi-page PDF can represent an entire set. Add revision pre-fills and retains the reference and discipline. Revision numbering is scoped to project, discipline and reference, preventing an architectural issue from superseding an identically numbered structural drawing.

The current issue remains prominent while a newer draft is reviewed. Only the latest uploaded revision can be marked current. Issuing it supersedes the previous current issue, removes the old issue's client publication, and keeps previous files, issue dates and revision notes in expandable history. Notes can be edited for an individual revision with conflict detection. Old PDF downloads are visibly stamped SUPERSEDED; image download names carry status/reference/revision. Superseded files are inaccessible to foremen even through a previously saved link. The client portal continues to require explicit publication of the current issue using the existing drawing register.

The principal and assigned PM can manage all twelve sections. Assigned architects can manage briefs, survey maps and drawing sections. Foremen see current drawing issues and can acknowledge the exact revision. Land ownership, searches, contracts and compliance documents remain restricted to the project office. Client, finance and accounts access does not expand through this page. Opening documents requires a connection so offline reference data cannot be mistaken for a verified current issue.

## Verification

Automated checks cover real file uploads and downloads, typed notes and canonical attachment metadata, all nine record sections, Word/audio/CSV detection, repeat-upload idempotency, stale note edits, role/firm/project boundaries, mismatched file categories, independent architectural/structural revisions, current/draft transitions and superseded-download restrictions. Browser checks use fictional data for typed briefs, multiple attachment upload and reload, saved audio playback, drawing upload/issue/history and narrow phone layouts. Physical Android camera/microphone permission and device recording quality remain part of the user's handset trial.

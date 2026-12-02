# Admin interaction contract

- Session information is loaded before protected views render. Backend role checks remain authoritative.
- All data comes from existing Flask APIs; empty states contain no fabricated records.
- Loading, retryable errors, search-empty states, and result announcements are explicit.
- Search, appointment status, and pagination persist in URL parameters.
- Appointment actions use existing POST transitions. The consulted presentation derives from the backend's `confirmed` status plus `consulted` flag. Cancel requires a reason; irreversible deletion requires a dialog.
- Mutation controls disable while saving. Errors remain in the dialog; successful changes refresh records. A failed cancellation email is distinguished from a successful cancellation save.
- Product and breed creation validate required fields and preserve drafts after server errors. Leaving a dirty creation form requires discard confirmation. Uploaded breed images accept JPEG, PNG, and WebP up to 5 MB; the server validates content and dimensions.
- Catalog removal requires confirmation. No unsupported editing capability is implied.
- Urgency is keyword-based, labelled as review priority, and never represented as a clinical diagnosis.

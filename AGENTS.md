# Git component development

Use Node.js 24.12 or later and the README checks. Check the fixed workflow references, approved Git profile and host action matrix before editing. Keep schemaVersion 1 and require Aides 0.8.6 with command v1, chatSummary v1 and widgetPresentation v1. Retain the MIT notice. Keep fixtures and development files outside component/.

Only support typed Git requests on a user-selected host repository. Keep the Widget summary-only. Only the Repository View declares chat summaries for status and diff. Never add a chat write action or a second source for patch text. No shell commands, paths outside the repository, network access, background execution, implicit identity, other components or automatic retries. Review new capabilities separately. Test denied callers, unexpected input and output, stale approvals, revocation and failures in disposable repositories.

Keep English source and Simplified Chinese labels aligned for presentation 4. Check both in isolated previews and the verified ZIP in a disposable host. Check the repository still exists after removal. Document any data migration and rollback requirements before adding storage. Update contracts, tests, README and changelog with behavior changes.

Do not publish or modify catalog entries during development. Retain identical reviewed full workflow pins. Upgrade both together only when upstream publishes matching Git support. The production catalog requires a verified official release.

# Changelog

## Unreleased

### Added

- Preview Repository summary in three sizes using fictional data, without opening a repository.
- 「仓库摘要」支持三档尺寸预览，使用虚构数据，不访问仓库。

### Changed

- The Git connector now uses `connectors/git.json` and requires Aides 0.8.6 or later. Repository permissions are unchanged.

## 1.1.0

### Added

- Review staged and unstaged changes and a selected file’s patch in read-only chat cards with a local model. Large, binary and sensitive files show why their patches are withheld.

### Changed

- Requires Aides 0.8.3 or later. Staging and committing still require separate approvals on the selected repository.

## 1.0.0

### Added

- Inspect a selected local repository through typed summary, status, history and branch queries.
- Inspect a single file and request independent approval for staging and committing explicit path lists.
- Add a bilingual native repository page, a summary-only Widget and a local review Skill.

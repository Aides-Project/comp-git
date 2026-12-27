# Git for Aides

## Overview

Use Git in Aides to review changes in a repository on its host, stage selected
files and make a local commit. You can review changes in the Repository View
or discuss them with a local model in Chat. For remote pull requests and
issues, use the separate GitHub component.

## Features

- Check the current branch, HEAD, changed path count and separate **Staged**
  and **Unstaged** columns. An empty HEAD means there are no commits yet.
- Select one file to compare the working tree with the index or the index with
  HEAD. The View shows up to 500 changed paths. Binary, oversized and sensitive
  results omit patch text.
- List local branches, browse commit history and compare revisions of a file.
- Request separate approvals for staging files and committing the staged set.
- Check the repository alias, branch and changed path count in the
  **Repository summary** Widget. The Widget reads only these three fields.

In **Edit widgets**, preview **Repository summary** in three sizes. Small
shows the changed path count first. Medium (the default) and large also show
the repository alias and branch. The preview uses fictional data and never
opens a repository. The dashboard needs a separate grant for live results.

在「编辑小组件」中可预览三种尺寸的「仓库摘要」。小号优先显示改动路径数，中号（默认）和大号还显示仓库别名与分支。预览使用虚构数据，不访问仓库。仪表盘仅在获得授权后读取真实摘要。

## Getting started

1. Install Git from the signed Aides catalog and add it to the intended Area.
2. For **Local repository**, select **Choose folder…** on the intended host
   and grant the repository root. Use one repository per binding.
3. Enable **Repository**, **Repository summary** and **Review Git changes**
   separately as needed. Connect each to the same authorized repository.
4. Open **Repository** to load the summary and status. Check the host and
   branch, then select a changed file to inspect its diff.

## Examples

### Review a file in Chat

With **Review Git changes** and a local model, try “Explain the unstaged
changes to plan.md and draft a commit message.” Check the draft against
the diff. Drafting a message does not stage or commit the file.

Ask “Which changes are staged and which are unstaged?” to see the two
status columns together. Ask for the staged or unstaged diff of one file
to review its patch. Chat cards show temporary, read-only results from
authorized operations on the requesting device. A partial card can omit
paths or shorten a patch. A clean repository has no changed paths.
Open **Repository** with its own grant for a fresh review. If HEAD changes,
stop and review again before requesting either approval.

聊天中的只读卡片只在发起设备上临时显示已获准的结果。可询问“哪些改动已暂存，哪些尚未暂存？”或查看单个文件的差异。部分结果可能省略文件或截短差异。HEAD 变化后请重新核对，不能沿用旧审批。

在目标主机上选择仓库根目录，分别授权仓库页、摘要小组件和审查技能。先检查已暂存与未暂存列，选中一行查看对应差异。展开历史面板可查询本地分支、指定文件和提交区间。在本地模型聊天中可询问“解释 plan.md 的未暂存差异，起草提交说明”。暂存和本地提交必须分别确认。已有无关暂存、权限失效或审批后文件变化时停止操作。先核对回执及 Git 状态，再决定是否发起新请求。移除组件不删除仓库，也不会撤销变更。

### Compare revisions

Expand **History, branches and comparisons**. To see the last five commits
for `plan.md`, enter that repository-relative path, set the history limit
to 5 and choose **Show history**. History accepts an optional path and a
limit from 1 to 50. A range excludes **From** and includes **To**, which
defaults to HEAD. Empty repositories have no history.

For **Compare file**, use full commit IDs. Enter **To** alone to inspect
one commit, both IDs to compare revisions or neither to see unstaged changes.

### Stage and commit a reviewed change

1. Expand **Stage files or commit**. Both selection lists start empty.
   Select only `plan.md` and choose **Review staging…**. For larger changes,
   select 1–32 individual paths, check deletions and include both names for
   a rename. Never approve an incomplete or unexpected selection.
2. After approval, check the receipt and reload status. Review each staged
   diff. If unrelated work is staged, stop and handle it separately.
3. Select the complete staged set again under **Commit locally**. Enter a
   reviewed, nonblank message of at most 2048 UTF-8 bytes. Choose
   **Review commit…** and confirm separately. Git uses the repository's local identity.
4. Verify the receipt, new HEAD, history and remaining changes. If the outcome
   is unknown, check these before any new request. Never retry automatically.

## Requirements

Use Aides 0.8.6 or later on the client and host with support for chatSummary
v1, widgetPresentation v1 and the Git profile of command v1.
The repository must be on the selected host. No
service account or network access is required for local Git operations.
Chat requires a local model.

External Git directories and submodules may prevent reads. A detached HEAD,
conflicts, missing repository-local identity or repository policies can block
writes. Keep hooks, signing requirements and other security settings intact.

## Permissions

The connector reads only the granted repository through typed Git operations.
Treat repository contents as untrusted. Staging changes the index and committing
creates a local commit. Each requires approval. The component cannot reset,
check out, push or run arbitrary shell commands.

Stop on denial or revocation. Check the host, connection and grant before
refreshing. If files, selections, HEAD, identity or the commit message change,
reload and obtain a fresh review. The component has no background sync or
dataset to migrate. Removal leaves the repository and Git changes in place.
Disable the binding before reverting to a compatible earlier version.

## Development

### Local checks

Use Node.js 24.12 or later. Set `AIDES_COMPONENT_CLI` to the absolute path to
`cli/index.mts` in a reviewed components checkout with typed Git support.
Inspect capabilities before granting access. Keep both reusable workflows
pinned to the same reviewed tools revision.

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
for suite in test/fixtures/contracts*.json
do
  node "$AIDES_COMPONENT_CLI" test component "$suite" || exit 1
done
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Use verified development archives only in disposable debug workspaces with
synthetic repositories. Official installations require the signed Aides
catalog. GitHub Releases document changes and provide no installation channel.

### Native previews

English is the source and final fallback. Keep Simplified Chinese labels
complete. Test a partial third language in a disposable copy. Set
`AIDES_DESKTOP` to a disposable debug executable. Preview both surfaces
in `en` and `zh-Hans`, also trying `empty`, `error` and `denied`.

~~~sh
node "$AIDES_COMPONENT_CLI" preview component views/repository.json normal test/fixtures/preview.json en
node "$AIDES_COMPONENT_CLI" preview component widgets/summary.json normal test/fixtures/preview.json zh-Hans
~~~

### Disposable host regression

Set `AIDES_DEBUG_SERVER` to the absolute path of an isolated debug AidesServer
that implements the Git host profile. Use a clean `dist` directory and the
verified development ZIP. The test creates a temporary loopback server and
synthetic repository with a local test identity, confirms one reviewed commit,
checks unrelated changes and security denials, revokes access and removes
the temporary workspace. It uses `/usr/bin/git` and requires support for
the requested object format.

~~~sh
node test/isolated.mjs dist/git-1.1.0.zip sha1
node test/isolated.mjs dist/git-1.1.0.zip sha256
~~~

## Contributing

Follow the [contribution guide](CONTRIBUTING.md) and [development checklist](AGENTS.md). Include a synthetic regression case, document any
new permissions and compatibility requirements, and update the
[changelog](CHANGELOG.md). Keep generated archives out of Git.

## License

[MIT](LICENSE). Retain the copyright and permission notice in copies.

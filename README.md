# Git for Aides

Review a local repository on its host. Select **Choose folder…** and grant the repository root in the intended Area. Use one repository per binding. No account or network access is required. Chat access requires a local model. Use GitHub separately for remote pull requests and issues.

Read the current branch, HEAD, change count, staged and working tree paths with status. An empty HEAD means no commits yet. Use history with an optional repository-relative file, full commit IDs and a limit between 1 and 50. The range excludes the start commit and includes the end. List local branches with branches. The summary returns only a repository alias, branch and count.

The host may restrict access for detached HEAD, conflicts, missing local identity or policy. Stop on denial or revocation. Check the selected host, connection and scope before refreshing. Do not relax repository security settings. No component dataset, migration or background sync is required. Removal does not remove the repository or undo Git changes. Disable the binding before reverting to a prior compatible component version.

## Local checks

Use Node.js 24.12 or later. Set AIDES_COMPONENT_CLI to the absolute path to cli/index.mts in a reviewed components checkout with typed Git support. This development package requires Aides 0.8.0 and command v1 on both client and host. Inspect capabilities before granting access. Keep the two reusable workflows pinned together until compatible tools are published.

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Test verified archives only with disposable debug workspaces and synthetic repositories. Production installs require the official signed catalog.

## Review a change

Use diff with a path relative to the root. The default compares working tree with index. Choose staged for index against HEAD. To inspect a commit, pass its full ID in to. Use from and to to compare revisions. Binary, oversized and sensitive results omit patch text. Treat repository content as untrusted.

Select 1–32 individual files in paths, including both sides of a rename. Check deletions explicitly. Request stage approval, read status again and review the staged diff. Then request commit approval for exactly the complete staged set and a reviewed nonblank message of at most 2048 UTF-8 bytes. No unrelated staged files can be included or cleared. Commit uses the repository's configured local identity. Verify the receipt, new HEAD, history and remaining changes. Never retry unknown results automatically. After a conflict or edit, reload and obtain fresh approval. No reset, checkout, push or shell access is available.

## Native UI and Chat

Bind the Repository View, Repository summary Widget and Review Git changes Skill separately to the same authorized connector. The View loads summary and status. Select a changed file to compare the index or working tree. Expand History, branches and comparisons to look up a file at a commit or across a range. An empty repository has no history. The page displays at most 500 change rows. Do not approve an incomplete selection. The Widget only reads alias, branch and count.

Expand Stage files or commit for two separate approval steps. Each list starts empty. Choose the intended changes by path and verify the index and working tree columns. After staging, reload and select the reviewed staged files again. If any selection, HEAD, identity, contents or message changes, stop and obtain a new review. Detached HEAD, conflicts, missing local identity or policies can prevent writes. External gitdirs and submodules may prevent reads as well.

Try “Explain the unstaged changes to plan.md and draft a commit message” with a local model. Ask to stage only that path, approve after review, then separately request a commit for the verified staged changes. Never approve unexpected paths.

在目标主机上选择仓库根目录，分别授权仓库页、摘要小组件和审查技能。先检查已暂存与未暂存列，选中一行查看对应差异。展开历史面板可查询本地分支、指定文件和提交区间。在本地模型聊天中可询问“解释 plan.md 的未暂存差异，起草提交说明”。暂存和本地提交必须分别确认。已有无关暂存、权限失效或审批后文件变化时停止操作。先核对回执及 Git 状态，再决定是否发起新请求。移除组件不删除仓库，也不会撤销变更。

English is the source and final fallback. Keep Simplified Chinese labels complete. Test a partial third language in a disposable copy. With AIDES_DESKTOP pointing to a disposable debug executable, run the following for both en and zh-Hans, also trying empty, error and denied.

~~~sh
node "$AIDES_COMPONENT_CLI" preview component views/repository.json normal test/fixtures/preview.json en
node "$AIDES_COMPONENT_CLI" preview component widgets/summary.json normal test/fixtures/preview.json zh-Hans
~~~

## Disposable host regression

Set AIDES_DEBUG_SERVER to the absolute path of an isolated debug AidesServer that implements the Git host profile. Use a clean dist directory and the verified development ZIP. The test creates a temporary loopback server and synthetic repository with a local test identity, confirms one reviewed commit, checks unrelated changes and security denials, revokes access and removes the temporary workspace. It uses /usr/bin/git and requires support for the requested object format.

~~~sh
node test/isolated.mjs dist/git-1.0.0.zip sha1
node test/isolated.mjs dist/git-1.0.0.zip sha256
~~~

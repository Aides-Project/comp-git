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

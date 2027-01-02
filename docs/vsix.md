# Install a verified Dalil VSIX

Download the VSIX and its matching .sha256 file from the same [VS Code release](https://github.com/Sidox-ops/dalil/releases/tag/vscode-v0.2.5). A skill ZIP cannot be installed in VS Code. No Node.js or npm is needed. In a new folder containing just the pair, verify the filename and digest.

- macOS — `shasum -a 256 -c *.vsix.sha256`
- Linux — `sha256sum -c *.vsix.sha256`
- PowerShell

```powershell
$file = Get-Item .\*.vsix
if ($file.Count -ne 1) { throw "Expected one VSIX" }
$expected = (Get-Content -Raw ($file.FullName + '.sha256')).Trim()
if ($expected -ne "$( (Get-FileHash $file.FullName -Algorithm SHA256).Hash )  $($file.Name)") { throw "Checksum mismatch" }
```

Stop on failure. A checksum checks integrity only. Verify the source too. In VS Code Desktop run **Extensions: Install from VSIX…** and choose the verified file. Follow the [first review guide](../adapters/vscode/README.md).

## Marketplace automation

Dalil CI queues pushes to `main`. After the tests pass, it builds the VSIX, verifies the contents and uploads the package and checksum. Only a push to `Sidox-ops/dalil` on `main` can publish. Pull requests, tags and manual runs only build and test.

The runner adds the GitHub workflow run number to the patch component of the extension version. For example, base `0.2.5` and run 42 produce `0.2.47`. Skipped numbers are normal. A retry keeps its version and skips duplicates. Keep the base patch stable within a release line. Change the major or minor component to start a new line. The workflow never commits a version bump.

To enable publishing, restrict the GitHub environment `marketplace` to the branch `main`. In [Marketplace Trusted Publishing](https://marketplace.visualstudio.com/manage/publishers/sidox-ops/trustedpublishing), configure GitHub Actions with owner `Sidox-ops`, repository `dalil`, workflow `ci.yml` and environment `marketplace`. Set the repository Actions variable `MARKETPLACE_ENABLED` to `true`. Remove the variable to pause future deployments. No stored Marketplace token is required.

The publish job downloads the verified artifact and checks its SHA-256 digest, publisher, extension name and version before using `vsce publish --oidc`. Keep write access to the repository restricted to trusted maintainers. Changes to `ci.yml` on `main` can affect publisher access.

## Optional GitHub release

From a successful Dalil CI run for the approved commit, download and extract the **dalil-vsix** artifact. Check its digest as above. Install it in a fresh profile with an empty extensions directory. Open a disposable trusted folder, save a sample function and choose **Copier-coller**. Inspect the request, use a synthetic reply with the same request ID, verify the result and retry after editing to check stale responses. Record the OS, versions and result.

Create a normal GitHub release targeting that exact commit with tag `vscode-vX.Y.Z` using the extension version. Attach both files unchanged, add release notes and publish manually. Check the public downloads again. The Marketplace job uses this same artifact independently of the GitHub release.

## Verification record

VSIX 0.2.4 was installed in an empty extensions directory with a fresh profile on macOS 26.5.1, VS Code Desktop 1.150.0 arm64. The installed files ran in extension test mode against a disposable lib.rs. The Copier-coller test passed, including a simulated clipboard, mismatched request ID, successful import, cancellation and a stale buffer. No live model or Marketplace installation was involved.

For an offline build, point `DALIL_VSCE_CLI` at the trusted JavaScript entry point of an existing @vscode/vsce 4.1.1 installation. Run the normal packaging and verification commands. Leave the variable unset for CI.

The macOS test also passed with an accented folder name containing a space. To include real ticket writes in the extension test, set `DALIL_SMOKE_PROJECT` to the canonical absolute path of the disposable test folder containing only the synthetic `lib.rs`. The test creates a ticket, rejects an uppercase check, accepts the corrected reply for the same request, finishes the ticket and reopens it. This leaves a paused ticket in the temporary folder.

Version 0.2.5 passed the same installed extension test on macOS, including ticket progression. The public GitHub download matched the file submitted to Microsoft. All 35 files inside it matched the [CI build](https://github.com/Sidox-ops/dalil/actions/runs/53287052357). Use the checksum distributed with your download, as ZIP metadata can vary between builds.

The public Marketplace installation via `code --install-extension sidox-ops.dalil-mentor` installed 0.2.5 in a fresh macOS profile. The installed icon matched the repository PNG byte for byte.

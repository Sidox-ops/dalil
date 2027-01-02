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

## Maintainers

From a successful Dalil CI run for the approved commit, download and extract the **dalil-vsix** artifact. Check its digest as above. Install it in a fresh profile with an empty extensions directory. Open a disposable trusted folder, save a sample function and choose **Copier-coller**. Inspect the request, use a synthetic reply with the same request ID, verify the result and retry after editing to check stale responses. Record the OS, versions and result.

Create a normal GitHub release targeting that exact commit with tag `vscode-vX.Y.Z` using the extension version. Attach both files unchanged, add release notes and publish manually. Check the public downloads again. Publish the identical VSIX to Marketplace. The workflow has read-only permissions and never publishes.

## Verification record

VSIX 0.2.4 was installed in an empty extensions directory with a fresh profile on macOS 26.5.1, VS Code Desktop 1.150.0 arm64. The installed files ran in extension test mode against a disposable lib.rs. The Copier-coller test passed, including a simulated clipboard, mismatched request ID, successful import, cancellation and a stale buffer. No live model or Marketplace installation was involved.

For an offline build, point `DALIL_VSCE_CLI` at the trusted JavaScript entry point of an existing @vscode/vsce 4.1.1 installation. Run the normal packaging and verification commands. Leave the variable unset for CI.

The macOS test also passed with an accented folder name containing a space. To include real ticket writes in the extension test, set `DALIL_SMOKE_PROJECT` to the canonical absolute path of the disposable test folder containing only the synthetic `lib.rs`. The test creates a ticket, rejects an uppercase check, accepts the corrected reply for the same request, finishes the ticket and reopens it. This leaves a paused ticket in the temporary folder.

Version 0.2.5 passed the same installed extension test on macOS, including ticket progression. The public GitHub download matched the file submitted to Microsoft. All 35 files inside it matched the [CI build](https://github.com/Sidox-ops/dalil/actions/runs/53287052357). Use the checksum distributed with your download, as ZIP metadata can vary between builds.

The public Marketplace installation via `code --install-extension sidox-ops.dalil-mentor` installed 0.2.5 in a fresh macOS profile. The installed icon matched the repository PNG byte for byte.

# Install a verified Dalil VSIX

Download the VSIX and its matching .sha256 file from the same [VS Code release](https://github.com/Sidox-ops/dalil/releases). A skill ZIP cannot be installed in VS Code. No Node.js or npm is needed. In a new folder containing just the pair, verify the filename and digest.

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

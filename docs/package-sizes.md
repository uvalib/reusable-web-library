# npm package size baseline

The local build at `78056fd` identifies itself as `@uvalib/web-components@1.31.0`. The actual `npm pack` tarball is **5,340,935 bytes**. It contains **24,124,778 unpacked bytes** across 980 files.

Run `node scripts/package-sizes.mjs` after a normal build to measure the current checkout. The script uses `npm pack --ignore-scripts` with a temporary npm cache, so it measures existing build output without rebuilding or publishing. The group estimates gzip each member separately at level 9. The tarball compresses the entire archive together, including its headers, so those estimates do not add up to the tarball size.

| Group | Files | Unpacked bytes | Separate gzip-9 bytes |
| --- | ---: | ---: | ---: |
| CDN source maps | 115 | 6,807,927 | 1,727,907 |
| npm source maps | 216 | 1,473,206 | 310,560 |
| Manifests | 4 | 4,570,388 | 580,429 |
| Skills | 18 | 1,052,782 | 331,442 |
| npm JavaScript | 216 | 3,141,975 | 896,915 |
| CDN JavaScript | 119 | 3,537,487 | 916,606 |
| Other | 292 | 3,541,013 | 999,395 |

Manifests include the package metadata, the CDN integrity manifest and both copies of the Custom Elements Manifest. Skills include the npm copy and the CDN mirror. Other files include declarations, CSS, icons, floorplan JSON, the installer and documentation. The largest individual file is the CDN 3D slides stage map at 2,901,867 unpacked bytes. Each copy of the Custom Elements Manifest is 2,253,543 unpacked bytes.

## Packaging options

The following are actual `npm pack` measurements from temporary copies of the extracted baseline. Each copy removes the listed files and keeps the original package metadata and retained file contents. The results show gross archive savings. An implemented change would also update any source-map references, exports or integrity entries affected by the removal.

| Files removed from the npm tarball | Packed bytes | Packed bytes saved | Unpacked bytes |
| --- | ---: | ---: | ---: |
| npm source maps | 5,068,360 | 272,575 | 22,651,572 |
| CDN source maps | 3,626,511 | 1,714,424 | 17,316,851 |
| Both sets of maps | 3,371,862 | 1,969,073 | 15,843,645 |
| CDN copies of the Custom Elements Manifest and skills | 4,923,105 | 417,830 | 21,344,844 |
| Entire CDN tree | 2,200,399 | 3,140,536 | 9,935,558 |

- **npm maps** aid mapping from emitted modules back to TypeScript. The 216 maps have source paths and mappings, but the tarball omits the referenced TypeScript sources and the maps contain no `sourcesContent`. Removing the maps would also require stripping their `sourceMappingURL` comments from the npm JavaScript. Shipping embedded sources would improve debugger access at a size cost.
- **CDN maps** embed source content for the browser. Omitting them from npm while keeping them on the hosted CDN would preserve hosted debugging. An npm consumer self-hosting `dist-cdn` would lose that debugging support. Any reduced CDN tree needs a matching integrity manifest and map references. Moving maps to a separate artifact would require stable map URLs and a version-matching publication process.
- **Mirrored metadata and skills** support different paths. The npm `./custom-elements.json` export and the package `customElements` field both point to `dist/custom-elements.json`. The `./skills/*` export and CLI installer read the top-level `skills/` tree. The hosted CDN exposes its own copies for manifest consumers and direct skill downloads. Removing their npm-packaged mirrors would affect consumers who serve those CDN paths from the installed bundle and would require reconciling the integrity manifest.
- **Separate CDN distribution** would shrink npm the most. The hosted CDN release already uploads the build's `dist-cdn/` directly, independently of npm publication. Removing the CDN tree from npm would break the documented `./manifest.json` export and installs that use the raw `dist-cdn` paths for self-hosting. A split would require a supported location for that export and a migration path for consumers who need the matching assets. The usual npm JS, declarations and CSS resolve under `dist/`.

See the [usage guide](usage.md), [npm release workflow](../.github/workflows/release-npm.yml), and [CDN publishing script](../pipeline/publish-cdn.sh) for the consumer and release paths.

## Baseline verification

- Installed the actual tarball into an empty project using `npm install --offline --ignore-scripts --omit=optional` with cached runtime dependencies. Checked all 123 non-wildcard export targets and representative wildcard paths for floorplan JS and JSON, icons, and both skills. Imported the plain analytics, catalog, loan and floorplan modules in Node.
- Built a Vite page from the installed npm package and opened it in Chromium. The npm entry and component imports registered card and copy with the exported CSS loaded. A second browser fixture loaded the packaged CDN JS and CSS directly over local HTTP and registered the page, header and lazily loaded footer.
- Verified all 280 CDN integrity entries against the packed file contents and resolved 259 literal relative import references. Followed every JavaScript source-map URL to a valid map in the tarball, covering 216 npm maps and 115 CDN maps.
- Ran the installed CLI with `install-skill --skill all --dir <temporary directory>`. Both skills, their reference files and their `1.31.0` version stamps were present.

Verification covered the full baseline tarball. The reduced archives are size experiments. The browser fixture served local copies of the CDN assets, so the checks did not exercise the hosted CDN.

## Decision and final build

Keep the existing published files and export paths. The compact CDN build and component changes on this branch produced **5,298,735 packed bytes** and **23,814,634 unpacked bytes** across the same 980 files. That saves 42,200 packed bytes while preserving source maps, both element manifests and both skill locations. These package totals measure installation cost. See [page delivery](page-delivery.md) for browser transfer.

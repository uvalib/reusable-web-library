// The analyzer lists modules in the order its file walk finishes, which varies between runs.
// Sort them by path so custom-elements.json is byte-identical on every build: dist-cdn's
// manifest.json carries its Subresource Integrity hash (issue #51), and the CDN publish
// refuses to overwrite an existing file of an immutable version with different bytes.
export default {
  plugins: [
    {
      name: 'uvalib-sort-modules',
      packageLinkPhase({ customElementsManifest }) {
        customElementsManifest.modules.sort((a, b) =>
          a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
        );
      },
    },
  ],
};

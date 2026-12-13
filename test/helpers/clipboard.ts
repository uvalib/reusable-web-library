/**
 * Make `doc` say, as Chromium does in a frame without `allow="clipboard-write"`, that its
 * permissions policy blocks the clipboard (`permissionsPolicy` and `featurePolicy` both).
 * Returns a function that puts the real ones back.
 */
export function blockClipboardPolicy(doc: Document = document): () => void {
  const policy = {
    allowsFeature: (f: string) => f !== 'clipboard-write',
    features: () => ['clipboard-write', 'fullscreen'],
  };
  for (const name of ['permissionsPolicy', 'featurePolicy'])
    Object.defineProperty(doc, name, { value: policy, configurable: true });
  return () => {
    for (const name of ['permissionsPolicy', 'featurePolicy'])
      delete (doc as unknown as Record<string, unknown>)[name];
  };
}

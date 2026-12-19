/** Keep labels in screen space. Read the whole layout before writing any visibility changes.
 * Only captions are culled. Pin focus order, hit areas and the directory stay intact. */
export function placeLabels(view: HTMLElement, detailed: boolean): void {
  const bounds = view.getBoundingClientRect();
  const occupied = Array.from(
    view.parentElement!.querySelectorAll(
      '.fp-stage-top > *, .fp-zoom, .fp-pin-dot, .fp-avail-badge, .fp-route-position, .fp-stop-badge',
    ),
    (node) => node.getBoundingClientRect(),
  ).filter((rect) => rect.width);
  const candidates = Array.from(
    view.querySelectorAll<HTMLElement | SVGTextElement>('.fp-pin-caption, .fp-arch-label'),
    (label) => {
      const pin = label.parentElement!;
      const priority = pin.matches(':focus')
        ? 6
        : pin.matches('.is-selected')
          ? 5
          : pin.matches('.is-hover')
            ? 4
            : Number(label.dataset.priority ?? 2);
      return { label, priority, rect: label.getBoundingClientRect() };
    },
  );
  // Stable order breaks ties. Interactive places take precedence over architectural labels.
  candidates.sort((a, b) => b.priority - a.priority);
  for (const { label, priority, rect } of candidates) {
    const fits =
      rect.width &&
      (detailed || priority > 1) &&
      rect.left >= bounds.left &&
      rect.right <= bounds.right &&
      rect.top >= bounds.top &&
      rect.bottom <= bounds.bottom &&
      !occupied.some(
        (r) =>
          rect.left < r.right + 2 &&
          rect.right > r.left - 2 &&
          rect.top < r.bottom + 2 &&
          rect.bottom > r.top - 2,
      );
    if (fits) occupied.push(rect);
    label.style.visibility = fits ? 'visible' : 'hidden';
  }
}

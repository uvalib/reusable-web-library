# Images and maps

Use these instead of a hand-built gallery or a carousel. There is no autoplay.

- `<uvalib-lightbox>` from `uvalib-lightbox.js`: progressive enhancement over plain links. Wrap them (`<a href="full.jpg" data-caption="Page 2"><img alt="Page 2" width="1600" height="2000"></a>`), or point at links elsewhere with `selector="a.pb-image"`. Without JavaScript, and on a modified click, the link opens the image as before. A primary click opens a native `<dialog>` (`showModal()`): the caption names it, Close takes focus, focus returns to the trigger, Escape and the backdrop close it. With more than one image, Previous and Next and the arrow keys move through the set (wrapping; Left is previous in left-to-right), with a polite "3 of 13". Full size opens the original image in a new tab and says so in its accessible name. It is offered for an http(s) URL or a PNG, JPEG, GIF or WebP `data:` image, never an SVG `data:` URL. A IIIF Image API URL keeps its region and only the size becomes `!W,H` for the viewport; TIFF and JPEG2000 URLs are left as written. Full size stays the original href.
- `url-param="photo"` keeps `?photo=<id>` in sync (the id is `data-id`, else `id`, else the IIIF identifier, else the position from 1): opening pushes a history entry, stepping replaces it, Back closes. On a hash route the parameter is written inside the hash. Opening from a URL that already has it is not an analytics event. With `spa="auto"`, that opening push may count as one Matomo page view.
- Details: a child with `slot="details"` (`data-for` selects one item by id or position from 1; without it the details show for every image), or `data-details-id` on a link naming an element elsewhere (it stays in the page, slotted in shadow mode, so ids, CSS and listeners keep working; late ones are shown). It is put back when the viewer moves on or closes.
- From the page: `open(idOrIndex)` (false if unknown) and `close({ focus })` (after deleting the open item; focus your heading); `uvalib-lightbox-open` (`{ id, index, restored }`) and `uvalib-lightbox-close` (`{ id, index, reason }`) report both. Never click the dialog's own Close.
- `<uvalib-image-regions>` from `uvalib-image-regions.js`: numbered outlines on an image (people, objects, inscriptions) with a list of the same regions beside it. Write the page's own `<img width height alt>` and `<ol>` inside, each `<li data-xywh="percent:x,y,w,h">` (or pixels of the natural size, `160,120,320,240`; `image-width`/`image-height` for a IIIF derivative) holding the region's link and your own action buttons, which stay yours; or set `items` (`{ label, x, y, w, h, unit?, href?, description? }[]`). The list is the accessible route: the outlines are `aria-hidden`, not tab stops, and never the only place a name or action is; hovering or focusing an entry highlights its outline (thicker double outline and label) and back, and clicking an outline focuses its entry. `label` names the list. Listen for `uvalib-image-regions-activate` (an outline clicked, before its entry takes focus; `detail: { index, item, entry }`, `entry` the page's own `<li>`; cancelable, so the page can focus its own control in the entry, such as a "Who is this?" field) and `highlight`; never read the shadow DOM's outlines for it. Do not hand-build absolutely positioned outlines. It reports outline clicks itself (the list's label and the number, never a region's label).
- Regions in the viewer: `data-regions` on a lightbox link (a JSON array, or `percent:10,20,30,40 Person 1; percent:55,15,20,30 Sign`), or the lightbox's `regions` callback (`({ element, id, href, index }) => regions`). The open image then shows the outlines, their list and a "Show regions" toggle; `regions-label` names the list. For your own buttons in each entry, `data-regions-list="<id>"` (or the `regionsList` callback) names a hidden `<ol>` of `<li data-xywh>` in the page: it is lent to the viewer (same nodes, your listeners and CSS keep working) and put back on close; give each action a unique name ("Confirm Tim Kaine"). In React, create that `<ol>` (and a details element) outside React and make it the `createPortal` target for the entries, never render it inside a portal (README "React and other frameworks").
- Versions in the viewer: `data-versions='[{"label":"Original"},{"label":"AI colorization","href":"color.jpg","note":"The colours are an AI model’s guess."}]'` on a lightbox link (first entry = the link's image; or the `versions` callback) compares them over the photo, the comparison loaded on first use: Switch (default), Reveal (`compare="wipe"`, a divider: click the photo or the slider) or Fade; label AI versions as such and give them a `note`; a version with a different framing (AI-expanded frame, whole plate, crop) gives `"frame": "percent:x,y,w,h"` (the original's box in it; pixels need its `width`/`height`) and is drawn at the original's scale around it (a crop's frame goes past it: `percent:-25,-25,150,150`); `data-version="1"` (the `version-param` format) opens a link on that version, the original still first; `version-param` (with `url-param`) keeps `?version=wipe:40`; `uvalib-lightbox-version` reports changes.
- `<uvalib-photo-grid>` from `uvalib-photo-grid.js`: justified rows. Each direct `<a href>` or `<button>` is one photo and stays a real control. The row is about 220px, and 140px when the grid itself is under 48rem (also in a sidebar), unless `row-height` is set (a bare number is pixels). Give each image `width` and `height` so the row does not jump when it loads. An image with no visible text gets a caption from its alt, and a repeated alt is cleared (the original is kept for a lightbox). A different alt is kept. Do not set an `aria-label` that differs from the visible text; the grid will not add a caption beside one. Generated "Photo N" captions renumber when the photos change order. A `<span slot="badge">` inside the item, or `data-badge` on it (“seq”, “3 photos”), is drawn over the thumbnail and stays in the accessible name; an existing `aria-label` gains the badge text. A grid inside a lightbox opens the viewer. The grid reports no analytics.

```html snippet
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Photographs</title>
    <link
      rel="stylesheet"
      href="https://unpkg.internal.lib.virginia.edu/web-components/v1/base.css"
    />
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/site-page.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-lightbox.js"
    ></script>
    <script
      type="module"
      src="https://unpkg.internal.lib.virginia.edu/web-components/v1/uvalib-photo-grid.js"
    ></script>
  </head>
  <body>
    <site-page>
      <h1>Photographs</h1>
      <uvalib-lightbox url-param="photo">
        <uvalib-photo-grid>
          <a
            href="https://iiif.lib.virginia.edu/iiif/uva-lib:1042806/full/!1600,1600/0/default.jpg"
            data-caption="Rotunda, north front in snow, 1914"
            data-id="1042806"
          >
            <img
              src="https://iiif.lib.virginia.edu/iiif/uva-lib:1042806/full/,440/0/default.jpg"
              alt="Rotunda, north front in snow, 1914"
              width="5805"
              height="4729"
              loading="lazy"
            />
          </a>
          <a
            href="https://iiif.lib.virginia.edu/iiif/uva-lib:1049095/full/!1600,1600/0/default.jpg"
            data-caption="The Lawn"
            data-id="1049095"
          >
            <img
              src="https://iiif.lib.virginia.edu/iiif/uva-lib:1049095/full/,440/0/default.jpg"
              alt="The Lawn"
              width="5867"
              height="4668"
              loading="lazy"
            />
          </a>
        </uvalib-photo-grid>
        <p slot="details">
          Holsinger Studio Collection (MSS 9862), Albert and Shirley Small Special Collections
          Library, University of Virginia.
        </p>
      </uvalib-lightbox>
    </site-page>
  </body>
</html>
```

## Maps

A map of places (buildings, rooms, outdoor spaces, collection subjects) is one `<uvalib-map>` (`uvalib-map.js`), never a bare Leaflet map or an embedded Google map: it makes the markers keyboard links with names and counts and keeps a list of the same places beside them.

- Leaflet is the page's: load `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js` (with its integrity hash and `defer`, before the module scripts), or in a bundled app `import * as L from 'leaflet'` and set `el.leaflet = L`. The library never bundles it. Leaflet's CSS is not needed. Without Leaflet the element shows the list alone (one console warning).
- Give the places as the child list (`<ul>` of `<li><a href data-lat data-lng data-count>Name</a></li>`, which is the no-JavaScript list too) or the `items` property (`[{ id?, name, lat, lng, count?, href?, description? }]`). `label` is required; `count-label` is the noun in the markers' names (“The Rotunda, 2,702 photos”).
- It renders the skip link, the key instructions, the labelled region, 44px zoom buttons, the attribution, the tooltips and the list↔marker highlight itself; do not add your own. `select` (`detail: { item }`, cancelable) fires when a marker is chosen. Places at (nearly) the same point need nothing extra: overlapping markers become one group marker (“The Rotunda and 2 more places”, `place-label` is the noun) that zooms in or spreads them in a ring.
- Tiles default to OpenStreetMap's, which are for light use only (attribution kept, no heavy traffic): for a busy page set `tile-url` and `attribution` to a library-hosted or commercial tile source. In dark mode it inverts the tiles with a filter, or uses `dark-tile-url`.
- It reports `select` (the map's label and the place's position) and `zoom` to analytics itself, never a place: do not add your own tracking.

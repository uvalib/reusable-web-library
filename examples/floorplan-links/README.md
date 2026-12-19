# Shareable library floorplan links

From the repository root, build the package and start the example.

```sh
pnpm build:npm
pnpm exec vite --config examples/floorplan-links/vite.config.mjs --open
```

For static hosting, run `pnpm exec vite build --config examples/floorplan-links/vite.config.mjs`
and serve `examples/floorplan-links/dist/` over HTTP. Publish the example at its permanent
HTTPS address before printing a QR code. A code generated on localhost points to localhost.

| Link                  | Query parameters                                                                        |
| --------------------- | --------------------------------------------------------------------------------------- |
| Room                  | `?building=shannon&floor=second-floor&location=classroom-223`                           |
| Shelf range           | `?building=shannon&floor=fourth-floor&location=east-center-stacks`                      |
| Connector entrance QR | `?building=shannon&floor=second-floor&location=classroom-223&origin=connector-entrance` |
| Known unmapped range  | `?building=shannon&floor=fifth-floor&location=west-central-south-stacks`                |

The host maintains the public building, floor, destination and origin IDs in
[`landmarks.js`](landmarks.js). Keep the public IDs stable across map redraws and update their
mappings to the active floorplan IDs. The floor is scoped to the building and the destination
must belong to that floor. An optional origin names a known landmark in the same building
and may be on another floor. The QR preselects that landmark. The visitor can change it before
pressing **Show directions from here**. The example uses real LibCal plans, which provide floor
and wayfinding context but lack corridor data for drawn routes.

The host validates IDs against the loaded data, restores the destination with the component's
public properties, and opens a floor map with a message when a floor or pin has disappeared.
A known unmapped range opens its floor and directs the visitor to the service desk. The host
uses `pushState` for example links and reads the URL on load and `popstate`; the latest request
wins when a map is still loading. In an iframe or under `<html data-uva-embedded>`, the example
uses light DOM and leaves history to the parent. Its navigation controller can also be called
with `manageHistory: false` by another host.

The example builds canonical URLs from its allowlist. Patron search text, raw call-number
queries, booking details, unrelated query parameters and fragments are omitted from links and QR
payloads. The example installs no analytics tracker. The component's ordinary map controls
remain available for browsing; **Share this view** refers to the host-selected destination.

# Shannon Library floorplan tasks

Run from the repository root after installing dependencies.

```sh
pnpm exec vite -c vite.site.config.ts --open /examples/floorplan-tasks/
```

The four task views and general exploration share one `<uvalib-floorplan>` and the synced Shannon
Library floors and location IDs. The host filters its booking and study results, and uses the
component's availability, busyness, call-number lookup, and selection APIs. The map keeps its
orientation features visible. **Explore all floors** restores the full controls and directory on
the current floor with the current selection.

Room availability, equipment, study amenities, and occupancy are sample inputs in `data.js`.
Capacity and stack ranges come from the synced fixture. The booking link opens LibCal for current
information. The directions example uses landmarks and floor transitions because the synced
drawings do not include a verified walking route graph.

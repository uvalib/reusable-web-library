// The App bundles the floorplan and the two libraries it offers; the component imports nothing
// in an embedded view, so nothing else is in the bundle and nothing is requested.
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import '@uvalib/web-components/uvalib-floorplan.js';
import music from '@uvalib/web-components/floorplans/music.js';
import shannon from '@uvalib/web-components/floorplans/shannon.js';

const host = (window.__host = { modelContext: [], callNumber: [] });
const plan = document.querySelector('uvalib-floorplan');
plan.libraries = [shannon, music];
// Availability comes from the server (LibCal's Spaces API, by space id): here, made up.
const space = music.floors.flatMap((f) => f.locations).find((l) => l.libcal?.type === 'space');
plan.availability = { [space.libcal.id]: 'available' };
plan.addEventListener('uvalib-floorplan-select', (e) =>
  host.modelContext.push(`Place: ${e.detail.location.name}`),
);
plan.addEventListener('uvalib-floorplan-call-number', (e) => host.callNumber.push(e.detail.status));
window.__ready = true;

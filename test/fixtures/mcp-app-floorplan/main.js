// The App bundles the floorplan, the two libraries it offers and the floors' drawings it shows
// (Shannon's fifth floor, both of Music's); the component imports nothing in an embedded view,
// so nothing else is in the bundle and nothing is requested.
import '@uvalib/web-components/tokens.css';
import '@uvalib/web-components/base.css';
import '@uvalib/web-components/uvalib-floorplan.js';
import { withDrawings } from '@uvalib/web-components/floorplans/index.js';
import musicDirectory from '@uvalib/web-components/floorplans/music/directory.js';
import musicFirst from '@uvalib/web-components/floorplans/music/first-floor.js';
import musicLower from '@uvalib/web-components/floorplans/music/lower-level.js';
import shannonDirectory from '@uvalib/web-components/floorplans/shannon/directory.js';
import shannonFifth from '@uvalib/web-components/floorplans/shannon/fifth-floor.js';

const shannon = withDrawings(shannonDirectory, shannonFifth);
const music = withDrawings(musicDirectory, musicLower, musicFirst);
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

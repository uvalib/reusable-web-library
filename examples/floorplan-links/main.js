import '@uvalib/web-components/base.css';
import '@uvalib/web-components/uvalib-qr.js';
import { clemonsLink, entranceLink, roomLink, shelfLink, unmappedLink } from './landmarks.js';
import { linkUrl, mountNavigation } from './navigation.js';

// Use literal import targets so the bundler can split the data by building.
const loaders = new Map([
  ['shannon', () => import('@uvalib/web-components/floorplans/shannon.js')],
  ['clemons', () => import('@uvalib/web-components/floorplans/clemons.js')],
]);

const plan = document.querySelector('uvalib-floorplan');
const status = document.querySelector('#map-status');
const directions = document.querySelector('#directions');
const originSelect = document.querySelector('#origin');
const share = document.querySelector('#share');
const shareUrl = document.querySelector('#share-url');
const embedded =
  window.parent !== window || document.documentElement.hasAttribute('data-uva-embedded');
let current;

function updateShare() {
  const url = linkUrl(window.location.href, { ...current.link, origin: originSelect.value });
  shareUrl.href = url.href;
  shareUrl.textContent = url.href;
}

// Choose the render root before the custom element upgrades.
if (embedded) plan.setAttribute('no-shadow-dom', '');
const planReady = import('@uvalib/web-components/uvalib-floorplan.js');

const navigation = mountNavigation({
  host: window,
  manageHistory: !embedded,
  async load(building) {
    const [, { default: data }] = await Promise.all([planReady, loaders.get(building)()]);
    return data;
  },
  onLoading() {
    current = undefined;
    plan.selected = '';
    plan.hidden = true;
    directions.hidden = true;
    share.hidden = true;
    status.textContent = 'Loading the floor map…';
  },
  onError() {
    status.textContent = 'The floor map could not load. Try an example link again.';
  },
  render(state) {
    current = state;
    plan.data = state.data;
    plan.floor = state.floor.id;
    plan.selected = state.destination?.id ?? '';
    plan.view = 'floor';
    plan.hidden = false;
    status.textContent = [state.destination?.name, ...state.notes].filter(Boolean).join(' ');

    originSelect.replaceChildren(new Option('Choose a starting point', ''));
    for (const [id, place] of state.origins) {
      originSelect.add(new Option(place.name, id));
    }
    originSelect.value = state.origin;
    directions.hidden = !state.destination || !state.origins.size;
    updateShare();
    share.hidden = false;
  },
});

for (const [id, link] of [
  ['room', roomLink],
  ['shelf', shelfLink],
  ['unmapped', unmappedLink],
  ['clemons', clemonsLink],
]) {
  const anchor = document.getElementById(id);
  anchor.href = linkUrl(window.location.href, link).href;
  anchor.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    void navigation.navigate(link);
  });
}
document.querySelector('#entrance').value = linkUrl(window.location.href, entranceLink).href;

originSelect.addEventListener('change', () => {
  status.textContent = current.destination.name;
  plan.floor = current.floor.id;
  plan.selected = current.destination?.id ?? '';
  updateShare();
});
document.querySelector('#confirm-origin').addEventListener('submit', (event) => {
  event.preventDefault();
  const start = current?.origins.get(originSelect.value);
  if (!start || !current.destination) return;
  // The synced plans identify landmarks but have no verified corridor graph.
  const floor = current.data.floors.find((f) => f.locations.includes(start));
  plan.locate(current.destination.id);
  status.textContent = `Start at ${start.name} (${floor.label}). Destination: ${current.destination.name} (${current.floor.label}). Follow posted signs or ask staff for step-free directions.`;
});

void navigation.restore();

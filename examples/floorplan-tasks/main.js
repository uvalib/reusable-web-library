import '../../src/components/site-page/site-page.js';
import '../../src/components/uvalib-floorplan/uvalib-floorplan.js';
import shannon from '../../src/floorplans/shannon.js';
import {
  bookingAvailability,
  bookingMatches,
  directionDestinations,
  directionStarts,
  indexPlaces,
  levelLabels,
  roomEquipment,
  studyBusyness,
  studyMatches,
} from './data.js';

const map = document.querySelector('uvalib-floorplan');
const workspace = document.querySelector('.workspace');
const buttons = document.querySelectorAll('[data-task]');
const panels = document.querySelectorAll('[data-panel]');
const places = indexPlaces(shannon);
const byId = new Map(places.map((place) => [place.location.id, place]));
const booking = document.querySelector('#booking');
const study = document.querySelector('#study');
const shelf = document.querySelector('#shelf');
const directions = document.querySelector('#directions');

map.data = shannon;

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

const floorName = (floor) => `Floor ${floor.shortLabel}`;

function mapButton(id, text, className = '') {
  const button = element('button', text);
  button.type = 'button';
  button.className = className;
  button.addEventListener('click', () => {
    map.locate(id);
    map.closest('.map-card').focus();
  });
  return button;
}

function results(form, hits, singular, plural, describe) {
  const container = document.querySelector(`#${form.id}-results`);
  if (!hits.length) {
    container.replaceChildren(element('p', `No ${plural} match. Try changing a filter.`));
    return;
  }
  const list = document.createElement('ul');
  for (const { location, floor, ...details } of hits) {
    const row = document.createElement('li');
    const button = mapButton(location.id, location.name, 'result-button');
    button.setAttribute('aria-label', `Show ${location.name} on the map`);
    row.append(button, element('span', `${floorName(floor)} · ${describe(location, details)}`));
    list.append(row);
  }
  container.replaceChildren(
    element('p', `${hits.length} ${hits.length === 1 ? singular : plural}`),
    list,
  );
}

function findBooking() {
  const { time, people, equipment } = booking.elements;
  const available = bookingAvailability(places, time.value);
  map.availability = available;
  map.availabilityLabel = `Sample availability, ${time.selectedOptions[0].textContent}`;
  results(
    booking,
    bookingMatches(places, available, Number(people.value), equipment.value),
    'room',
    'rooms',
    (location) => [`Seats ${location.capacity}`, ...(roomEquipment[location.id] ?? [])].join(' · '),
  );
}

function findStudy() {
  const { amenity, quiet } = study.elements;
  results(
    study,
    studyMatches(places, amenity.value, quiet.checked),
    'study area',
    'study areas',
    (_, { amenities, level }) => [levelLabels[level], ...amenities].join(' · '),
  );
}

function findShelf() {
  const { callNumber, collection } = shelf.elements;
  // Use the component's lookup and event, then clear its search filter so orientation remains visible.
  map.findCallNumber(callNumber.value.trim(), { collection: collection.value });
  map.callNumber = '';
  map.callNumberCollection = '';
  map.query = '';
}

map.addEventListener('uvalib-floorplan-call-number', ({ detail }) => {
  document.querySelector('#shelf-results').textContent = detail.sentence;
});

function populate(select, ids) {
  for (const id of ids) {
    const { floor, location } = byId.get(id);
    select.add(new Option(`${location.name} · ${floorName(floor)}`, id));
  }
}

populate(directions.elements.start, directionStarts);
populate(directions.elements.destination, Object.keys(directionDestinations));

function findDirections() {
  const start = byId.get(directions.elements.start.value);
  const end = byId.get(directions.elements.destination.value);
  const landmark = byId.get(directionDestinations[end.location.id]);
  const list = document.createElement('ol');
  const origin = element('li', `Start on ${floorName(start.floor)} at `);
  origin.append(mapButton(start.location.id, start.location.name, 'text-button'), '.');
  list.append(origin);
  if (start.floor !== end.floor) {
    list.append(
      element('li', `Change floors from ${floorName(start.floor)} to ${floorName(end.floor)}.`),
    );
  }
  const arrival = element('li', `On ${floorName(end.floor)}, use `);
  arrival.append(
    mapButton(landmark.location.id, landmark.location.name, 'text-button'),
    ' as a reference point. Your destination is ',
    mapButton(end.location.id, end.location.name, 'text-button'),
    '.',
  );
  list.append(arrival);
  document
    .querySelector('#directions-results')
    .replaceChildren(
      list,
      element(
        'p',
        'Follow posted signs between landmarks. Ask library staff for step-free directions.',
      ),
    );
  map.locate(end.location.id);
}

for (const [form, action] of [
  [booking, findBooking],
  [study, findStudy],
  [shelf, findShelf],
  [directions, findDirections],
]) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    action();
  });
}

function setTask(task) {
  if (workspace.dataset.task === task) return;
  workspace.dataset.task = task;
  for (const button of buttons)
    button.setAttribute('aria-pressed', String(button.dataset.task === task));
  for (const panel of panels) panel.hidden = panel.dataset.panel !== task;

  const focused = task !== 'explore';
  map.hideSearch = focused;
  map.hideDirectory = focused;
  map.kind = 'all';
  map.query = '';
  map.availableOnly = false;
  map.quietOnly = false;
  map.quieterFirst = false;
  map.busyness = task === 'study' ? studyBusyness() : null;
  map.availability = null;
  map.availabilityLabel = '';
  map.bookHref = task === 'booking' ? 'https://cal.lib.virginia.edu/space/{id}' : '';

  if (focused) map.setView('floor');
  if (task === 'booking') findBooking();
  if (task === 'study') findStudy();
}

for (const button of buttons) button.addEventListener('click', () => setTask(button.dataset.task));
setTask('booking');

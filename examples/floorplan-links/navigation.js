import { buildings, defaultBuilding } from './landmarks.js';

const keys = ['building', 'floor', 'location', 'origin'];

function readLink(href) {
  const { searchParams } = new URL(href);
  const link = {};
  for (const key of keys) {
    const values = searchParams.getAll(key);
    // A present but malformed or repeated value is treated as a stale ID.
    if (values.length) {
      link[key] = values.length === 1 && /^[a-z0-9-]{1,64}$/.test(values[0]) ? values[0] : '';
    }
  }
  return link;
}

export function linkUrl(href, { building, floor, location, origin }) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  const entry = buildings.get(building);
  if (!entry) return url;
  url.searchParams.set('building', building);
  if (!entry.floors.has(floor)) return url;
  url.searchParams.set('floor', floor);
  if (entry.destinations.get(location)?.floor === floor) {
    url.searchParams.set('location', location);
  }
  if (entry.origins.has(origin)) url.searchParams.set('origin', origin);
  return url;
}

function findFloor(entry, data, floorId) {
  return data.floors.find((floor) => floor.id === entry.floors.get(floorId)?.id);
}

function resolve(link, building, data) {
  const entry = buildings.get(building);
  const requestedFloor = findFloor(entry, data, link.floor);
  const floor = requestedFloor ?? findFloor(entry, data, entry.defaultFloor) ?? data.floors[0];
  const notes = [];
  let destination;
  if (link.building !== undefined && link.building !== building) {
    notes.push('This link names a building we no longer show. The map shows the default library.');
  } else if (link.floor !== undefined && !requestedFloor) {
    notes.push('This link names a floor we could not find. Choose a floor on the map.');
  } else if (link.location !== undefined) {
    const target = entry.destinations.get(link.location);
    if (target?.floor === link.floor && requestedFloor) {
      destination = floor.locations.find((place) => place.id === target.id);
    }
    if (!destination) {
      const unmapped =
        requestedFloor &&
        target?.floor === link.floor &&
        data.unmatched?.find(
          (item) =>
            item.kind === 'stack' && item.id === target.unmapped && item.floorId === floor.id,
        );
      notes.push(
        unmapped
          ? `The map shows ${floor.label}, but does not mark this shelf range. Ask at the service desk.`
          : 'The destination is no longer marked on this map. Browse the floor or ask at the service desk.',
      );
    }
  }

  const origins = new Map();
  for (const [id, origin] of entry.origins) {
    const place = findFloor(entry, data, origin.floor)?.locations.find(
      (loc) => loc.id === origin.id,
    );
    if (place && place.id !== destination?.id) origins.set(id, place);
  }
  const origin = link.building === building && origins.has(link.origin) ? link.origin : '';
  if (link.origin !== undefined && !origin) {
    notes.push('This starting landmark is unavailable. Choose a starting point.');
  }

  return {
    data,
    floor,
    destination,
    origins,
    origin,
    notes,
    link: {
      building,
      floor: [...entry.floors].find(([, item]) => item.id === floor.id)?.[0],
      location: destination ? link.location : undefined,
      origin,
    },
  };
}

export function mountNavigation({ host, load, render, onLoading, onError, manageHistory = true }) {
  let revision = 0;

  async function open(href) {
    const request = ++revision;
    const link = readLink(href);
    const building = buildings.has(link.building) ? link.building : defaultBuilding;
    onLoading();
    try {
      const data = await load(building);
      if (request !== revision) return;
      if (!data.floors.length) throw new Error('This library has no maps.');
      render(resolve(link, building, data));
    } catch {
      if (request === revision) onError();
    }
  }

  const restore = () => open(host.location.href);
  if (manageHistory) host.addEventListener('popstate', restore);

  return {
    restore,
    navigate(link) {
      const url = linkUrl(host.location.href, link);
      if (manageHistory && url.href !== host.location.href) host.history.pushState(null, '', url);
      return open(url.href);
    },
  };
}

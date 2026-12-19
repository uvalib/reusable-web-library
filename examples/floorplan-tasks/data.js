// Live room, equipment, and occupancy services can replace these illustrative inputs.
export const roomEquipment = {
  'space-169211': ['Display', 'Whiteboard'],
  'space-168181': ['Display'],
  'space-168175': ['Whiteboard'],
  'space-168177': ['Display', 'Whiteboard'],
  'space-168179': ['Whiteboard'],
  'space-168182': ['Display'],
  'space-168183': ['Whiteboard'],
  'space-168185': ['Display'],
  'space-168186': ['Whiteboard'],
};

const freeRooms = {
  10: ['space-168181', 'space-168177', 'space-168175'],
  14: ['space-169211', 'space-168179', 'space-168182'],
  16: ['space-169211', 'space-168183', 'space-168185', 'space-168186'],
};

const studyAreas = {
  'hotspot-62957': { amenities: ['Carrels', 'Power outlets'], level: 'not-busy' },
  'hotspot-201810': { amenities: ['Daylight'], level: 'busy' },
  'hotspot-201809': { amenities: ['Daylight', 'Power outlets'], level: 'a-little-busy' },
  'hotspot-62985': { amenities: ['Carrels'], level: 'a-little-busy' },
  'hotspot-57978': { amenities: ['Carrels', 'Power outlets'], level: 'not-busy' },
  'hotspot-201818': { amenities: ['Daylight'], level: 'not-busy' },
};

export const levelLabels = {
  'not-busy': 'Not busy',
  'a-little-busy': 'A little busy',
  busy: 'Busy',
};

const ranks = Object.keys(levelLabels);

export function indexPlaces(data) {
  return data.floors.flatMap((floor) => floor.locations.map((location) => ({ floor, location })));
}

export function bookingAvailability(places, time) {
  return Object.fromEntries(
    places
      .filter(({ location }) => location.reservable)
      .map(({ location }) => [
        location.libcal?.id ?? location.id,
        freeRooms[time].includes(location.id) ? 'available' : 'busy',
      ]),
  );
}

export function bookingMatches(places, availability, people, equipment) {
  return places.filter(
    ({ location }) =>
      location.reservable &&
      availability[location.libcal?.id ?? location.id] === 'available' &&
      location.capacity >= people &&
      (!equipment || roomEquipment[location.id]?.includes(equipment)),
  );
}

export function studyBusyness() {
  return {
    spaces: Object.fromEntries(
      Object.entries(studyAreas).map(([id, reading]) => [id, { level: reading.level }]),
    ),
  };
}

export function studyMatches(places, amenity, quiet) {
  return places
    .flatMap((place) => {
      const reading = studyAreas[place.location.id];
      if (!reading || (amenity && !reading.amenities.includes(amenity))) return [];
      if (quiet && ranks.indexOf(reading.level) >= 2) return [];
      return [{ ...place, ...reading }];
    })
    .sort((a, b) => ranks.indexOf(a.level) - ranks.indexOf(b.level));
}

export const directionStarts = ['hotspot-62917', 'hotspot-62909', 'hotspot-62974'];
export const directionDestinations = {
  'space-168181': 'hotspot-62942',
  'hotspot-62939': 'hotspot-62941',
  'hotspot-62983': 'hotspot-62974',
  'hotspot-62915': 'hotspot-62917',
};

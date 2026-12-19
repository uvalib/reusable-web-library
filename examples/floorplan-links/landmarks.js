// Public IDs are owned by the host. Only this table knows the LibCal IDs, which
// can change when a map is redrawn. Keep published IDs when updating mappings.
export const buildings = new Map([
  [
    'shannon',
    {
      floors: new Map([
        ['second-floor', { id: 'second-floor' }],
        ['fourth-floor', { id: 'fourth-floor' }],
        ['fifth-floor', { id: 'fifth-floor' }],
      ]),
      defaultFloor: 'fourth-floor',
      destinations: new Map([
        ['classroom-223', { floor: 'second-floor', id: 'hotspot-62915' }],
        ['east-center-stacks', { floor: 'fourth-floor', id: 'stack-15816' }],
        ['west-central-south-stacks', { floor: 'fifth-floor', unmapped: '2b8b976977e8' }],
      ]),
      origins: new Map([
        ['connector-entrance', { floor: 'second-floor', id: 'hotspot-62909' }],
        ['service-desk', { floor: 'fourth-floor', id: 'hotspot-62974' }],
      ]),
    },
  ],
  [
    'clemons',
    {
      floors: new Map([['main-level', { id: 'fourth-floor-main-level' }]]),
      defaultFloor: 'main-level',
      destinations: new Map([['classroom-407', { floor: 'main-level', id: 'hotspot-58513' }]]),
      origins: new Map([['service-desk', { floor: 'main-level', id: 'hotspot-58511' }]]),
    },
  ],
]);

export const defaultBuilding = 'shannon';

export const roomLink = { building: 'shannon', floor: 'second-floor', location: 'classroom-223' };
export const shelfLink = {
  building: 'shannon',
  floor: 'fourth-floor',
  location: 'east-center-stacks',
};
export const entranceLink = { ...roomLink, origin: 'connector-entrance' };
export const unmappedLink = {
  building: 'shannon',
  floor: 'fifth-floor',
  location: 'west-central-south-stacks',
};
export const clemonsLink = { building: 'clemons', floor: 'main-level', location: 'classroom-407' };

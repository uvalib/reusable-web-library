// Demo tool results in the upstream shapes, dated around today so they always show.

/** Today in America/New_York, `YYYY-MM-DD`. */
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** LibCal's hours answer for one calendar, from `from` for `days` days. */
function libcalHours(lid, from, days) {
  const dates = {};
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i);
    const weekend = [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());
    dates[day] = weekend
      ? { status: 'open', hours: [{ from: '10:00am', to: '10:00pm' }] }
      : { status: '24hours' };
  }
  return { lid, name: 'Clemons Library', dates };
}

/** A LibCal event starting `inDays` days from now at `hour` New York time, lasting an hour. */
function event(id, title, inDays, hour) {
  const start = new Date(`${addDays(today(), inDays)}T${String(hour + 5).padStart(2, '0')}:00:00Z`);
  const end = new Date(start.getTime() + 3_600_000);
  return {
    id,
    title,
    allday: false,
    start: start.toISOString(),
    end: end.toISOString(),
    url: { public: `https://cal.lib.virginia.edu/event/${id}` },
  };
}

export function demoData() {
  const sunday = addDays(today(), -new Date(`${today()}T12:00:00Z`).getUTCDay());
  return {
    alerts: {
      version: 1,
      alerts: [
        {
          uuid: 'demo-1',
          title: 'Clemons Library',
          body: '<p>The third floor is closed for carpet work until Friday.</p>',
          severity: 'alert3',
        },
      ],
      regional: [],
    },
    hours: {
      // The library website's JSON:API answer, reduced to the fields the element reads.
      libraries: {
        data: [
          {
            id: 'clemons',
            attributes: { title: 'Clemons Library', field_slug: 'clemons', field_libcal_id: 3638 },
          },
        ],
      },
      hours: [libcalHours(3638, sunday, 14)],
    },
    events: {
      events: [
        event(1, 'Research Data Services: Intro to R', 1, 10),
        event(2, '3D Printing Training', 2, 14),
      ],
    },
    record: {
      authors: ['Smith, Richard Penn, 1799-1854'],
      author: 'Smith, Richard Penn, 1799-1854; Richard Penn Smith.',
      responsibility: 'Richard Penn Smith.',
      availability: 'On shelf',
      library: 'Clemons',
    },
    citations: [
      {
        format: 'MLA',
        html: 'Smith, Richard Penn. <i>The Actress of Padua, and Other Tales</i>. 1836.',
      },
      {
        format: 'APA',
        html: 'Smith, R. P. (1836). <i>The actress of Padua, and other tales</i>.',
      },
    ],
  };
}

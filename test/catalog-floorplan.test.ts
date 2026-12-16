import { expect, fixture, html } from '@open-wc/testing';
import { answerSentence, floorPhrase, floorplanFor } from '../src/catalog.js';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import { locateCallNumber } from '../src/components/uvalib-floorplan/call-number.js';
import type { UvalibFloorplan } from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import shannon from '../src/floorplans/shannon.js';
import shannonDirectory from '../src/floorplans/shannon/directory.js';
import brown from '../src/floorplans/brown/directory.js';
import clemons from '../src/floorplans/clemons/directory.js';
import harrisonSmall from '../src/floorplans/harrison-small/directory.js';
import type {
  FloorplanCallNumberDetail,
  FloorplanData,
} from '../src/components/uvalib-floorplan/types.js';

// floorplanFor (catalog.js, issue #95) with the synced Shannon plan: what it returns for real Virgo
// holdings finds the item where the library shelves it, never on another collection's shelf.
const lookUp = (library: string, location: string, callNumber: string) => {
  const p = floorplanFor({ library, location, callNumber })!;
  const r = locateCallNumber(shannon, p.callNumber, { collection: p.collection || undefined });
  return {
    p,
    status: r.status,
    floor: r.floor?.id,
    stack: r.match?.location.name ?? r.stack?.name,
  };
};

describe('floorplanFor with the Shannon plan', () => {
  it('finds stacks and collections on their LibCal hotspots', () => {
    expect(lookUp('Shannon', '4th Floor Stacks', 'PR6029.R8 N63 1982')).to.include({
      status: 'found',
      floor: 'fourth-floor',
      stack: 'Fourth Floor East Central North',
    });
    expect(lookUp('Shannon', '3rd Floor Graphic Novels', 'PN6790.L29 P47 1982')).to.include({
      status: 'found',
      stack: 'Graphic Novels East',
    });
    // u10112, a PR call number in Graphic Novels: its own range, not the fourth floor's PR stacks
    expect(lookUp('Shannon', '3rd Floor Graphic Novels', 'PR2819.A2 G5 1984')).to.include({
      status: 'found',
      floor: 'third-floor',
      stack: 'Graphic Novels East',
    });
    expect(lookUp('Shannon', '3rd Floor Graphic Novels', 'PN6725.T5 1977')).to.include({
      status: 'found',
      stack: 'Graphic Novels West',
    }); // u242157
    expect(lookUp('Shannon', '3rd Floor Graphic Novels - Oversize', 'PN6726.S5 1977')).to.include({
      status: 'found',
      stack: 'Graphic Novels Oversize',
    });
    expect(lookUp('Shannon', 'Tibetan Collection', 'Z3415.T5 1973')).to.include({
      status: 'found',
      floor: 'first-floor',
      stack: 'Tibetan Stacks',
    });
    expect(
      lookUp(
        'Shannon',
        '1st Floor Government Documents - United States Documents',
        'S1.1: 1939-1945',
      ),
    ).to.include({ status: 'found', stack: 'Government Documents' });
    expect(lookUp('Shannon', 'Staff Picks Shelf', 'PS3563.A842 I3')).to.include({
      status: 'found',
      stack: 'Staff Picks',
    });
  });

  it("puts the fifth floor's stacks on the fifth floor, not on a fourth-floor A–Z range", () => {
    expect(lookUp('Shannon', '5th Floor Stacks', 'PS3537.T4753 Z616 1983')).to.include({
      status: 'not-mapped',
      floor: 'fifth-floor',
    });
  });

  it('opens the given floor when there is nothing to look up (a room)', async () => {
    const p = floorplanFor({
      library: 'Shannon',
      location: '2nd Floor Weinstein Room',
      callNumber: 'BQ9399.E573 E5 1984',
    })!;
    const el = await fixture<UvalibFloorplan>(html`
      <uvalib-floorplan
        .data=${shannon}
        floor=${p.floor}
        call-number=${p.callNumber}
        call-number-collection=${p.collection}
      ></uvalib-floorplan>
    `);
    await el.updateComplete;
    expect(el.floor).to.equal('second-floor');
    expect(el.selected).to.equal('');
  });

  it('selects the stack in the element from the returned values', async () => {
    const p = floorplanFor({
      library: 'Shannon',
      location: '3rd Floor Graphic Novels',
      callNumber: 'PR2819.A2 G5 1984',
    })!;
    const el = await fixture<UvalibFloorplan>(html`
      <uvalib-floorplan
        .data=${shannon}
        floor=${p.floor}
        call-number=${p.callNumber}
        call-number-collection=${p.collection}
      ></uvalib-floorplan>
    `);
    await el.updateComplete;
    expect(el.floor).to.equal('third-floor');
    expect(el.selected).to.equal('stack-15779'); // Graphic Novels East
  });
});

// answerSentence (catalog.js, issue #98): the component's own sentence for every status, from the
// event's detail and the library's directory alone, so an App without the component says the same.
describe('answerSentence', () => {
  const ask = 'Ask at the service and information desk on the fourth floor of Shannon Library.';
  const locate = (cn: string) => {
    const r = locateCallNumber(shannonDirectory, cn);
    return {
      callNumber: r.callNumber,
      status: r.status,
      floorId: r.floor?.id,
      stack: r.match?.location.name ?? r.stack?.name,
    };
  };

  it('says each status plainly, with the short floor name and the desk the data names', () => {
    expect(answerSentence(shannonDirectory, locate('PR6029.R8 N63 1982'))).to.equal(
      'PR6029.R8 N63 1982 is on the fourth floor of Shannon Library, in Fourth Floor East Central North.',
    );
    expect(answerSentence(shannonDirectory, locate('PS3545 .I345'))).to.equal(
      "PS3545 .I345 is on the fifth floor of Shannon Library, in Fifth Floor West Central South. The floor plan doesn't mark that shelf.",
    );
    expect(answerSentence(shannonDirectory, locate('B105 .A1'))).to.equal(
      `The floor plans don't show where B105 .A1 is shelved. ${ask}`,
    );
    expect(answerSentence(shannonDirectory, locate('Ask at desk'))).to.equal(
      `“Ask at desk” isn't a call number the floor plans can look up. ${ask}`,
    );
    expect(answerSentence(shannonDirectory, { callNumber: '', status: 'invalid' })).to.equal(
      'There is no call number to look up.',
    );
    // A place.
    expect(answerSentence(clemons, { locationId: 'space-15080' })).to.match(
      /^.+ is on the second floor \(Georges Student Center\) of Clemons Library\.$/,
    );
    expect(answerSentence(clemons, { locationId: 'nowhere' })).to.equal('');
  });

  it('is the sentence the component shows and fires', async () => {
    const el = await fixture<UvalibFloorplan>(
      html`<uvalib-floorplan .data=${shannon}></uvalib-floorplan>`,
    );
    const details: FloorplanCallNumberDetail[] = [];
    el.addEventListener('uvalib-floorplan-call-number', (e) =>
      details.push((e as CustomEvent<FloorplanCallNumberDetail>).detail),
    );
    for (const cn of ['PR6029.R8 N63 1982', 'PS3545 .I345', 'B105 .A1', 'Ask at desk'])
      el.findCallNumber(cn);
    await el.updateComplete;
    expect(details.map((d) => d.status)).to.deep.equal([
      'found',
      'not-mapped',
      'not-found',
      'invalid',
    ]);
    for (const d of details) expect(d.sentence).to.equal(answerSentence(shannonDirectory, d));
  });

  it('asks at each library’s own desk', () => {
    const notFound = { callNumber: 'ZZ1', status: 'not-found' } as const;
    expect(answerSentence(brown, notFound)).to.match(
      /Ask at the service and information desk on the main floor of Brown Science & Engineering Library \(Clark Hall\)\.$/,
    );
    // Clemons' main desk, not the Robertson Media Center's (the first service location).
    expect(answerSentence(clemons, notFound)).to.match(
      /on the fourth floor \(main level\) of Clemons Library\.$/,
    );
    expect(answerSentence(harrisonSmall, notFound)).to.match(
      /on the lower level of Harrison\/Small\.$/,
    );
  });

  it('without askAt: the entrance floor’s desk, then any; with none, staff', () => {
    const desk = (id: string, name = 'Help Desk') => ({
      id,
      name,
      kind: 'service' as const,
      x: 1,
      y: 1,
    });
    const data: FloorplanData = {
      building: 'Test Library',
      floors: [
        { id: 'one', label: 'One', shortName: 'First floor', locations: [desk('d1', 'Info desk')] },
        {
          id: 'two',
          label: 'Two',
          shortName: 'Second floor',
          locations: [
            desk('d2'),
            { id: 'door', name: 'Main doors', kind: 'entrance', x: 1, y: 1, isEntrance: true },
          ],
        },
        { id: 'three', label: 'Third', locations: [desk('d3')] },
      ],
    };
    const nf = { callNumber: 'ZZ1', status: 'not-found' } as const;
    expect(answerSentence(data, nf)).to.include(
      'Ask at the Help Desk on the second floor of Test Library.',
    );
    expect(answerSentence({ ...data, defaultStartId: 'd3' }, nf)).to.include(
      'Ask at the Help Desk on Third of Test Library.',
    );
    expect(answerSentence({ ...data, askAt: 'd1' }, nf)).to.include(
      'Ask at the info desk on the first floor of Test Library.',
    );
    // An askAt that names nothing falls back.
    expect(answerSentence({ ...data, askAt: 'gone' }, nf)).to.include('on the second floor');
    const noDoor = {
      ...data,
      floors: data.floors.map((f) => ({
        ...f,
        locations: f.locations.filter((l) => l.kind !== 'entrance'),
      })),
    };
    expect(answerSentence(noDoor, nf)).to.include('Ask at the info desk on the first floor');
    expect(answerSentence({ floors: [] }, nf)).to.equal(
      "The floor plans don't show where ZZ1 is shelved. Ask library staff for help.",
    );
  });

  it('says it plainly without a building, a floor or a desk name to lower-case', () => {
    const bare: FloorplanData = {
      askAt: 'desk',
      floors: [
        {
          id: 'one',
          label: 'One',
          locations: [{ id: 'desk', name: 'Clemons Service Desk', kind: 'service', x: 1, y: 1 }],
        },
      ],
    };
    expect(
      answerSentence(bare, { callNumber: 'PR1', status: 'found', floorId: 'one', stack: 'A' }),
    ).to.equal('PR1 is on One, in A.');
    expect(answerSentence(bare, { callNumber: 'PR1', status: 'found', stack: 'A' })).to.equal(
      'PR1 is in A.',
    );
    expect(answerSentence(bare, { callNumber: 'PR1', status: 'not-mapped' })).to.equal(
      "PR1 is on these floor plans. The floor plan doesn't mark that shelf.",
    );
    // A desk's own name keeps its capitals.
    expect(answerSentence(bare, { callNumber: 'ZZ1', status: 'not-found' })).to.equal(
      "The floor plans don't show where ZZ1 is shelved. Ask at the Clemons Service Desk on One.",
    );
  });

  it('floorPhrase: a common phrase from the short name, else the name as it is', () => {
    expect(floorPhrase({ label: 'Fourth floor - Shannon', shortName: 'Fourth floor' })).to.equal(
      'the fourth floor',
    );
    expect(floorPhrase({ label: 'Mezzanine', shortName: 'Mezzanine' })).to.equal('the mezzanine');
    expect(floorPhrase({ label: 'X', shortName: 'Georges Student Center' })).to.equal(
      'Georges Student Center',
    );
    expect(floorPhrase({ label: 'First Floor' })).to.equal('First Floor');
  });
});

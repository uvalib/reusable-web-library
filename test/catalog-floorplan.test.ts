import { expect, fixture, html } from '@open-wc/testing';
import { floorplanFor } from '../src/catalog.js';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import { locateCallNumber } from '../src/components/uvalib-floorplan/call-number.js';
import type { UvalibFloorplan } from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import shannon from '../src/floorplans/shannon.js';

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

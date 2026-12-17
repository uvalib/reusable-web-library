import { expect, fixture, html } from '@open-wc/testing';
import '../src/components/uvalib-floorplan/uvalib-floorplan.js';
import {
  checkData,
  type UvalibFloorplan,
} from '../src/components/uvalib-floorplan/UvalibFloorplan.js';
import { findCallNumberLocations } from '../src/components/uvalib-floorplan/call-number.js';
import type { LibmapsLibrary } from '../src/components/uvalib-floorplan/types.js';
import { findLibrary, libraries } from '../src/floorplans/index.js';
import brown from '../src/floorplans/brown.js';
import clemons from '../src/floorplans/clemons.js';
import fineArts from '../src/floorplans/fine-arts.js';
import harrisonSmall from '../src/floorplans/harrison-small.js';
import music from '../src/floorplans/music.js';
import shannon from '../src/floorplans/shannon.js';
import shannonDirectory from '../src/floorplans/shannon/directory.js';
import shannonThird from '../src/floorplans/shannon/third-floor.js';
import { withDrawings } from '../src/floorplans/index.js';

// The floor plans synced from LibCal (src/data/libmaps, `pnpm floorplans:sync`), as the
// package entries give them, in today's <uvalib-floorplan>: it shows their floors and
// locations from the data (drawing LibCal's `svg` is the component's next step).
const ALL: LibmapsLibrary[] = [clemons, shannon, brown, fineArts, music, harrisonSmall];
const root = (el: Element): ParentNode => el.shadowRoot ?? el;

describe('floorplans/* (LibCal LibMaps data)', () => {
  it('the index lists every library module with its floors', () => {
    expect(libraries.map((l) => l.slug)).to.deep.equal(ALL.map((l) => l.slug));
    for (const lib of ALL) {
      const entry = findLibrary(lib.slug)!;
      expect(entry.name).to.equal(lib.building);
      expect(entry.floors.map((f) => f.id)).to.deep.equal(lib.floors.map((f) => f.id));
    }
    expect(findLibrary('nowhere')).to.equal(undefined);
  });

  it('floorplans/<library>.js is all in one (every drawing); the directory has none (issue #93)', () => {
    for (const lib of ALL)
      expect(
        lib.floors.every((f) => f.svg),
        lib.slug,
      ).to.equal(true);
    expect(shannonDirectory.floors.some((f) => f.svg)).to.equal(false);
    expect(shannonDirectory.floors.map((f) => f.id)).to.deep.equal(shannon.floors.map((f) => f.id));
    const third = shannon.floors.find((f) => f.id === 'third-floor')!;
    expect(third.svg).to.equal(shannonThird.svg);
    const joined = withDrawings(shannonDirectory, shannonThird);
    expect(joined.floors.find((f) => f.id === 'third-floor')!.svg).to.equal(third.svg);
    expect(joined.floors.filter((f) => f.svg).length).to.equal(1);
  });

  it('every library is valid floorplan data', () => {
    for (const lib of ALL) expect(checkData(lib), lib.slug).to.equal('');
  });

  it('each floor drawing parses as SVG with its hotspot shapes', () => {
    for (const lib of ALL)
      for (const floor of lib.floors) {
        const doc = new DOMParser().parseFromString(floor.svg!, 'image/svg+xml');
        expect(doc.querySelector('parsererror'), `${lib.slug} ${floor.id}`).to.equal(null);
        const svg = doc.documentElement;
        expect(svg.getAttribute('viewBox')).to.equal(`0 0 ${floor.width} ${floor.height}`);
        expect(
          doc.querySelectorAll('script, style, foreignObject, image, [style]').length,
        ).to.equal(0);
        for (const loc of floor.locations)
          expect(
            doc.getElementById(loc.libcal!.shape),
            `${floor.id} ${loc.libcal!.shape}`,
          ).to.not.equal(null);
      }
  });

  it('a call number finds its Shannon stack; SuDoc ranges are never matched as LC', () => {
    const [best] = findCallNumberLocations(shannon, 'PR6071 .N8 Q40 2015');
    expect(best.location.name).to.equal('Fourth Floor East Center');
    expect(best.floor.id).to.equal('fourth-floor');
    expect(best.range.scheme).to.equal('LC');
    const govDocs = shannon.floors
      .flatMap((f) => f.locations)
      .find((l) => l.name === 'Government Documents')!;
    expect(govDocs.callNumbers![0].scheme).to.equal('SuDoc');
    expect(findCallNumberLocations(shannon, 'A 1.1').some((m) => m.location === govDocs)).to.equal(
      false,
    );
  });

  for (const lib of ALL) {
    it(`<uvalib-floorplan> shows ${lib.slug}: its floors and locations`, async () => {
      const el = await fixture<UvalibFloorplan>(
        html`<uvalib-floorplan .data=${lib} label=${lib.building}></uvalib-floorplan>`,
      );
      await el.updateComplete;
      const text = root(el).textContent ?? '';
      expect(root(el).querySelector('[role="alert"]')?.textContent ?? '').to.not.match(
        /not|error/i,
      );
      // The first floor with locations is shown; its names are in the directory or the map.
      const floor = lib.floors.find((f) => f.locations.length)!;
      el.floor = floor.id;
      await el.updateComplete;
      const shown = root(el).textContent ?? '';
      expect(shown).to.include(floor.locations[0].name);
      for (const f of lib.floors) expect(text + shown).to.include(f.shortLabel ?? f.label);
    });
  }

  it('selecting a LibCal space selects it by its location id', async () => {
    const el = await fixture<UvalibFloorplan>(
      html`<uvalib-floorplan .data=${clemons}></uvalib-floorplan>`,
    );
    const space = clemons.floors
      .flatMap((f) => f.locations)
      .find((l) => l.libcal?.type === 'space')!;
    el.selected = space.id;
    await el.updateComplete;
    expect(root(el).textContent).to.include(space.name);
  });
});

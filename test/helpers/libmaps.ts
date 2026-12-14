// The Library's floor plans as the tests use them: each library's directory with all its floors'
// drawings put in (withDrawings), as an App that bundles every floor would give them.
import { withDrawings } from '../../src/floorplans/index.js';
import type { LibmapsLibrary } from '../../src/components/uvalib-floorplan/types.js';
import clemonsDirectory from '../../src/floorplans/clemons.js';
import clemonsFirstFloor from '../../src/floorplans/clemons/first-floor.js';
import clemonsGeorgesStudentCenter from '../../src/floorplans/clemons/georges-student-center.js';
import clemonsThirdFloorRmc from '../../src/floorplans/clemons/third-floor-rmc.js';
import clemonsFourthFloorMainLevel from '../../src/floorplans/clemons/fourth-floor-main-level.js';
import shannonDirectory from '../../src/floorplans/shannon.js';
import shannonFirstFloor from '../../src/floorplans/shannon/first-floor.js';
import shannonSecondFloor from '../../src/floorplans/shannon/second-floor.js';
import shannonThirdFloor from '../../src/floorplans/shannon/third-floor.js';
import shannonFourthFloor from '../../src/floorplans/shannon/fourth-floor.js';
import shannonFifthFloor from '../../src/floorplans/shannon/fifth-floor.js';
import brownDirectory from '../../src/floorplans/brown.js';
import brownGroundFloor from '../../src/floorplans/brown/ground-floor.js';
import brownIntermediateFloor from '../../src/floorplans/brown/intermediate-floor.js';
import brownMainFloor from '../../src/floorplans/brown/main-floor.js';
import fineArtsDirectory from '../../src/floorplans/fine-arts.js';
import fineArtsFirstFloor from '../../src/floorplans/fine-arts/first-floor.js';
import fineArtsMezzanine from '../../src/floorplans/fine-arts/mezzanine.js';
import fineArtsSecondFloor from '../../src/floorplans/fine-arts/second-floor.js';
import musicDirectory from '../../src/floorplans/music.js';
import musicLowerLevel from '../../src/floorplans/music/lower-level.js';
import musicFirstFloor from '../../src/floorplans/music/first-floor.js';
import harrisonSmallDirectory from '../../src/floorplans/harrison-small.js';
import harrisonSmallLowerLevel from '../../src/floorplans/harrison-small/lower-level.js';
import harrisonSmallStreetLevel from '../../src/floorplans/harrison-small/street-level.js';
import harrisonSmallUpperLevel from '../../src/floorplans/harrison-small/upper-level.js';

export const clemons: LibmapsLibrary = withDrawings(
  clemonsDirectory,
  clemonsFirstFloor,
  clemonsGeorgesStudentCenter,
  clemonsThirdFloorRmc,
  clemonsFourthFloorMainLevel,
);
export const shannon: LibmapsLibrary = withDrawings(
  shannonDirectory,
  shannonFirstFloor,
  shannonSecondFloor,
  shannonThirdFloor,
  shannonFourthFloor,
  shannonFifthFloor,
);
export const brown: LibmapsLibrary = withDrawings(
  brownDirectory,
  brownGroundFloor,
  brownIntermediateFloor,
  brownMainFloor,
);
export const fineArts: LibmapsLibrary = withDrawings(
  fineArtsDirectory,
  fineArtsFirstFloor,
  fineArtsMezzanine,
  fineArtsSecondFloor,
);
export const music: LibmapsLibrary = withDrawings(musicDirectory, musicLowerLevel, musicFirstFloor);
export const harrisonSmall: LibmapsLibrary = withDrawings(
  harrisonSmallDirectory,
  harrisonSmallLowerLevel,
  harrisonSmallStreetLevel,
  harrisonSmallUpperLevel,
);

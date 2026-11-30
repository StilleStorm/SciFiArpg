/**
 * Q1: the intermittent smoke S15 check "the closing stamp lies off the desk's drawing" (`offDesk` false, landscape 844x390).
 * `placeStamp(..., away)` only keeps the stamp's centre STAMP_CLEAR (80) units from the desk's anchor. The desk's drawing reaches
 * 52 up and its label ~87 down (world/base.ts STATION_BOX.biurko, LABEL_DY 60 + LABEL_H_PX 20 / zoom 0.75), and the stamp
 * frame is 41 tall before its random +-7 degree rotation (render/ink.ts `pen.range(-7, 7)`, which grows the drawn box to ~83 tall
 * for "SPRAWĘ ZAMKNIĘTO", 350 wide). So any spot nearer than ~94 above or ~108 below lands on the desk; whether it does
 * depends on where the eased camera stands when the stamp lands (the clamp into the free band) and on the rotation drawn.
 */
import { describe, expect, it } from 'vitest';
import { STATION_BOX, LABEL_DY, LABEL_H_PX } from '../world/base';
import { placeStamp } from './bindings';
import { stampSize } from './ink';

const DESK = { x: 450, y: 300 };
const ZOOM_LANDSCAPE = 0.75;
const { w, h } = stampSize('SPRAWĘ ZAMKNIĘTO', 17);
const ROT = (7 * Math.PI) / 180;
/** The axis-aligned box of the stamp frame at its worst rotation (what getBoundingClientRect measures). */
const drawnHalfH = (w * Math.sin(ROT) + h * Math.cos(ROT)) / 2;
const deskBox = {
  y0: DESK.y + STATION_BOX.biurko.y0,
  y1: DESK.y + LABEL_DY.biurko + LABEL_H_PX / ZOOM_LANDSCAPE,
};
/** The smoke's test: the frame's bottom above the desk's top, or its top below the desk's bottom (4 px slack). */
const offDesk = (cy: number, half: number): boolean => cy + half <= deskBox.y0 + 4 || cy - half >= deskBox.y1 - 4;

describe('Q1 closing stamp vs the desk (placeStamp)', () => {
  it('contract: with the full landscape band free, the stamp lands 140 above the desk and clears it even rotated', () => {
    const view = { x0: 0, y0: 60, x1: 693, y1: 560 };
    const at = placeStamp(DESK.x, DESK.y - 140, w, h, view, DESK);
    expect(at.y).toBeCloseTo(DESK.y - 140);
    expect(offDesk(at.y, drawnHalfH)).toBe(true);
  });

  // Q1-60 fixed part: the closing stamp now names the desk's drawing (`away` up/down/downPx, enemies/anomalia/phase3.ts) and placeStamp
  // clears it with the frame at its steepest slant. A band where the old 80 rule took a spot 84 above the desk (frame over the desk).
  it('Q1-60 with the desk box given, a spot the 80 rule accepted over the desk goes below it, clear', () => {
    const view = { x0: 0, y0: DESK.y - 105 - 12, x1: 693, y1: DESK.y + 190 + 12 };
    const old = placeStamp(DESK.x, DESK.y - 140, w, h, view, DESK);
    expect(offDesk(old.y, drawnHalfH)).toBe(false); // the old rule: centre 80+ away, frame on the desk
    const away = { ...DESK, up: -STATION_BOX.biurko.y0, down: LABEL_DY.biurko, downPx: LABEL_H_PX };
    const at = placeStamp(DESK.x, DESK.y - 140, w, h, view, away, [], ZOOM_LANDSCAPE);
    expect(offDesk(at.y, drawnHalfH)).toBe(true);
    expect(at.y + h / 2).toBeLessThanOrEqual(view.y1 - 12 + 0.01); // still inside the free band
  });

  // PARKED (Q1-builder-fix): in this band no spot inside the view clears the desk drawing + label from the slanted frame (the frame
  // would have to stand partly outside the camera's view); placeStamp then takes the spot that covers least of the desk.
  // Q1-60: placeStamp's `away` clearance (STAMP_CLEAR 80, centre to anchor, unrotated) is smaller than the desk drawing + label +
  // the rotated stamp need, so a clamped spot that passes the 80 rule still prints the closing stamp over the desk (smoke S15 offDesk).
  it.fails('Q1-60 a stamp the free band pushes toward the desk still lands off the desk drawing', () => {
    // the camera stands lower (the player below the desk): the free band's top is 100 above the desk, its bottom 130 below
    const view = { x0: 0, y0: DESK.y - 100 - 12, x1: 693, y1: DESK.y + 130 + 12 };
    const at = placeStamp(DESK.x, DESK.y - 140, w, h, view, DESK);
    expect(Math.abs(at.y - DESK.y)).toBeGreaterThanOrEqual(80); // the 80 rule is met...
    expect(offDesk(at.y, drawnHalfH)).toBe(true); // ...but the drawn frame covers the desk
  });
});

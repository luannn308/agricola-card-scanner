import { describe, expect, it } from 'vitest';
import {
  extractCardCodesFromText,
  matchCardByTitle,
  matchCardsFromOcrItems,
  normalizeManualCode,
  type OcrTextItem,
} from './cardMatcher';

describe('extractCardCodesFromText', () => {
  it('extracts standard Agricola codes accurately', () => {
    expect(extractCardCodesFromText('A110')).toEqual(['A110']);
    expect(extractCardCodesFromText('A095')).toEqual(['A095']);
    expect(extractCardCodesFromText('A086  A093')).toEqual(['A086', 'A093']);
    expect(extractCardCodesFromText('Code: A 106.')).toEqual(['A106']);
  });

  it('repairs common OCR digit confusions for known cards', () => {
    expect(extractCardCodesFromText('A09S')).toEqual(['A095']);
    expect(extractCardCodesFromText('AO86')).toEqual(['A086']);
    expect(extractCardCodesFromText('Al10')).toEqual(['A110']);
    expect(extractCardCodesFromText('4110')).toEqual(['A110']);
  });

  it('rejects English words that look superficially like codes', () => {
    expect(extractCardCodesFromText('Also Area Clay Each time you')).toEqual([]);
    expect(extractCardCodesFromText('A1st person in a Round')).toEqual([]);
    expect(extractCardCodesFromText('A000')).toEqual([]);
  });

  it('keeps clean unknown codes (e.g. A055) so real full-deck scans still work in POC', () => {
    expect(extractCardCodesFromText('A055')).toEqual(['A055']);
    expect(extractCardCodesFromText('B142')).toEqual(['B142']);
  });
});

describe('matchCardByTitle', () => {
  it('matches exact and space-collapsed titles', () => {
    expect(matchCardByTitle('Master Workman')?.card.code).toBe('A126');
    expect(matchCardByTitle('AnimalTamer')?.card.code).toBe('A086');
    expect(matchCardByTitle('Roughcaster')?.card.code).toBe('A110');
  });

  it('matches mildly misread titles with fuzzy matching', () => {
    expect(matchCardByTitle('Slury Spreader')?.card.code).toBe('A106');
    expect(matchCardByTitle('Cookery Outfiter')?.card.code).toBe('A101');
  });

  it('ignores effect description sentences', () => {
    expect(matchCardByTitle('Each time you build at least 1 Clay Room')).toBeNull();
    expect(matchCardByTitle('During scoring, you get 1 Bonus Point')).toBeNull();
  });
});

describe('matchCardsFromOcrItems', () => {
  it('merges dual-signal matches (code + title) without duplicating cards and preserves top-to-bottom order', () => {
    const mockScan: OcrTextItem[] = [
      { text: 'A110', confidence: 0.94, box: { x: 380, y: 100, width: 50, height: 22 } },
      { text: 'Roughcaster', confidence: 0.98, box: { x: 180, y: 130, width: 180, height: 34 } },
      // Simulate glare hiding A086, rescued by Title fallback!
      { text: 'Animal Tamer', confidence: 0.96, box: { x: 170, y: 360, width: 190, height: 34 } },
      // Simulate OCR reading A093 as AO93
      { text: 'AO93', confidence: 0.85, box: { x: 380, y: 550, width: 50, height: 22 } },
      // Simulate unknown real-deck card A055
      { text: 'A055', confidence: 0.92, box: { x: 380, y: 780, width: 50, height: 22 } },
    ];

    const matched = matchCardsFromOcrItems(mockScan);
    expect(matched.map((m) => m.code)).toEqual(['A110', 'A086', 'A093', 'A055']);
    expect(matched[0].matchedBy).toBe('both');
    expect(matched[1].matchedBy).toBe('title');
    expect(matched[2].matchedBy).toBe('code');
    expect(matched[3].isPlaceholder).toBe(true);
  });
});

describe('normalizeManualCode', () => {
  it('pads digits and applies default deck', () => {
    expect(normalizeManualCode('95')).toBe('A095');
    expect(normalizeManualCode('14')).toBe('A014');
    expect(normalizeManualCode('b42')).toBe('B042');
    expect(normalizeManualCode('A110')).toBe('A110');
    expect(normalizeManualCode('0')).toBeNull();
  });
});

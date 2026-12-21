import test from 'node:test';
import assert from 'node:assert/strict';
import { getMistakeUi, localizeMistake } from '../data/mistakeI18n';
import { VocalMistake } from '../types/vocal';

const raagaMistake: VocalMistake = {
  id: 'm1',
  category: 'raaga',
  severity: 'major',
  timestamp: 2.6,
  endTime: 3.7,
  lyric: 're',
  targetValue: 'dha (C5)',
  sungValue: 'Pa (B4)',
  deviationText: '-95¢ flat · out of raaga',
  correctionTip:
    'Keep dha strictly within Raga Bhairav (Ga Ma dha dha Pa · Ma Ga re Sa); raise pitch by 95 cents.',
};

const rhythmMistake: VocalMistake = {
  id: 'm2',
  category: 'rhythm',
  severity: 'major',
  timestamp: 3.8,
  endTime: 4.8,
  lyric: 'pra',
  targetValue: 'Onset @ 3.80s',
  sungValue: 'Entered @ 4.24s',
  deviationText: '+440 ms late',
  correctionTip:
    'Anticipate the breath 1 beat before "pra" so the consonant lands cleanly on the pulse.',
};

test('localizeMistake translates raaga mistake and tip into Telugu', () => {
  const res = localizeMistake(raagaMistake, 'te');
  assert.ok(res.deviationText.includes('తక్కువ'));
  assert.ok(res.deviationText.includes('రాగం వెలుపల'));
  assert.ok(res.correctionTip.includes('పెంచండి'));
  assert.equal(getMistakeUi('te').categories.raaga, 'రాగం / శృతి');
});

test('localizeMistake translates rhythm mistake and tip into Hindi', () => {
  const res = localizeMistake(rhythmMistake, 'hi');
  assert.ok(res.deviationText.includes('देरी'));
  assert.ok(res.correctionTip.includes('श्वास लें'));
  assert.equal(getMistakeUi('hi').kpiOverall, 'कुल स्कोर');
});

test('localizeMistake keeps English intact when language is en', () => {
  const res = localizeMistake(raagaMistake, 'en');
  assert.equal(res.deviationText, raagaMistake.deviationText);
  assert.equal(res.correctionTip, raagaMistake.correctionTip);
});

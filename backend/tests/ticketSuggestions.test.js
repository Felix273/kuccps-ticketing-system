const test = require('node:test');
const assert = require('node:assert/strict');
const { tokenize, toSteps, stripEmailNoise } = require('../src/services/ticketSuggestionService');

test('synonyms collapse to one concept', () => {
  assert.ok(tokenize('The beamer is broken').includes('#projector'));
  assert.ok(tokenize('Projector broken').includes('#projector'));
  assert.ok(tokenize('wireless keeps dropping').includes('#wifi'));
  assert.ok(tokenize('Wi-Fi keeps dropping').includes('#wifi'));
  assert.ok(tokenize('I cannot log in').includes('#login'));
});

test('phrases become concepts and do not leave fragments behind', () => {
  const tokens = tokenize('Screen shows no signal');
  assert.ok(tokens.includes('#nodisplay'));
  assert.ok(!tokens.includes('signal'));
});

test('ticket references, ids and filler words are ignored', () => {
  const tokens = tokenize('Re: [Ticket #TICK-20261127-0060] Hello team, kindly help 4f206 abc123def');
  assert.deepEqual(tokens, []);
});

test('quoted email history is not matched', () => {
  const text = 'Printer still offline\n\nOn Mon, 1 Dec 2026 IT Support wrote:\n> Your projector ticket was resolved';
  assert.equal(stripEmailNoise(text).trim(), 'Printer still offline');
});

test('a short sign-off line ends the message but a sentence starting with thanks does not', () => {
  assert.equal(stripEmailNoise('Printer offline\nRegards,\nJane').trim(), 'Printer offline');
  assert.match(stripEmailNoise('Thanks to the power cut the printer is now offline and needs a reset'), /printer/);
});

test('resolutions split into steps', () => {
  assert.deepEqual(toSteps('1. Replaced the HDMI adapter\n2. Set input to HDMI 1'), ['Replaced the HDMI adapter', 'Set input to HDMI 1']);
  assert.deepEqual(toSteps('Cleared the queue. Restarted the spooler.'), ['Cleared the queue.', 'Restarted the spooler.']);
  assert.deepEqual(toSteps(''), []);
});

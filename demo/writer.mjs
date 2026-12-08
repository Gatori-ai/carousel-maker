#!/usr/bin/env node
// A stand-in writer for the demo. It reads the prompt and prints a canned
// carousel, so the page can be tried with no model and no account.
let prompt = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => (prompt += d));
process.stdin.on('end', () => {
  const idea = (prompt.match(/^The idea: (.+)$/m) || [])[1] || '';
  const rewrite = prompt.startsWith('Rewrite this carousel');
  const carousel = {
    topic: idea || 'Three breaths before a hard conversation',
    arc: 'step-by-step',
    slides: [
      { type: 'hook', headline: rewrite ? 'Two minutes in **the hallway** can steady a hard conversation.' : 'Three breaths can steady you before a hard conversation.', body: '' },
      { type: 'context', headline: 'People wait until the talk has started.', body: 'By then your heart is already racing. The breathing works best in the minute before you walk in.' },
      { type: 'step', headline: 'One physiological sigh', body: 'Two short breaths in through the nose, then one long breath out through the mouth. It takes **about ten seconds**.' },
      { type: 'step', headline: 'One box breath', body: 'In for four, hold for four, out for four, hold for four. Count on your fingers under the table.' },
      { type: 'step', headline: 'One long exhale', body: 'In for four, out for eight. Then open the door.' },
      { type: 'proof', headline: 'My own first try', body: 'I did all three in my car before I asked my first client to pay me. I said the number **without rushing it**.' },
      { type: 'cta', headline: 'Want the free five-day breath challenge?', body: 'Comment the word below and I will send it to you.' },
    ],
    caption:
      'A nurse in my last challenge asked whether she needed a quiet room to practice.\n\nShe does her three breaths in the supply cupboard between patients. Door shut, lights on, ninety seconds.\n\nComment EXHALE and I will send you the five-day challenge.',
    hashtags: ['breathwork', 'boxbreathing', 'nervoussystem'],
  };
  process.stdout.write(JSON.stringify(carousel, null, 2));
});

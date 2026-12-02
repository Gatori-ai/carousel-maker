#!/usr/bin/env node
// The command line. One case per command.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as store from '../src/store.mjs';

const HELP = `Carousel Maker. Brought to you by Gatori.ai

  carousel demo [--open]                 The page with a sample person and a canned writer
  carousel serve [--port 4748] [--open]  The page for your own studio folder; --open opens it in your browser
  carousel init --name "Your Name" --handle yourhandle
                                         Create the studio folder
  carousel brand [--theme night|paper|color] [--accent #rrggbb] [--photo file]
               [--keyword WORD] [--promise "what they get"] [--hashtags 5]
                                         Show or change the look and the call to action
  carousel new --topic "..." [--arc id]  Write one carousel and make its images
  carousel list                          Every carousel, newest first
  carousel show <id>                     One carousel as JSON
  carousel check <id>                    The findings for one carousel
  carousel render <id>                   Make slide-01.png ... from carousel.json
  carousel revise <id> --note "..." [--remember]
                                         Rewrite from a note; --remember keeps the note for every carousel
  carousel approve <id>                  Mark a carousel as posted or ready to post
  carousel remember "..."                Add a standing preference to studio/notes.md
  carousel arcs                          The arcs a carousel can follow
  carousel status                        Where things stand, as JSON

Arcs: problem-solution, step-by-step, belief-shift, story-lesson. Leave --arc out and one is picked.
Your files live in studio/ (or the folder named by CAROUSEL_HOME).`;

function args(list) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.startsWith('--')) {
      const next = list[i + 1];
      if (next === undefined || next.startsWith('--')) flags[a.slice(2)] = true;
      else flags[a.slice(2)] = list[++i];
    } else rest.push(a);
  }
  return { flags, rest };
}

const print = (v) => console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2));
const where = (i) => (i.slide === null ? 'Whole carousel' : i.slide === 'caption' ? 'Caption' : `Slide ${i.slide}`);
function findings(issues) {
  if (!issues.length) return print('No findings.');
  for (const i of issues) print(`${where(i)}: ${i.message}`);
}
function made(r) {
  print(`${r.carousel.id}: ${r.carousel.slides.length} slides`);
  print(r.rendered ? `Images and caption.txt are in ${r.dir}` : `Saved to ${r.dir}${r.renderError ? `\n${r.renderError}` : ''}`);
  findings(r.issues);
}

const [command, ...tail] = process.argv.slice(2);
const { flags, rest } = args(tail);

// Commands that work on one carousel say so plainly when the id is missing.
const NEEDS_ID = ['show', 'check', 'render', 'revise', 'approve'];
if (NEEDS_ID.includes(command) && !rest[0]) {
  const recent = store.listCarousels().slice(0, 3).map((c) => `  ${c.id}`);
  console.error(`Name the carousel: node bin/carousel.mjs ${command} <id>${recent.length ? `\nRecent carousels:\n${recent.join('\n')}` : '\nThere are no carousels yet. Make one with: node bin/carousel.mjs new --topic "..."'}`);
  process.exit(1);
}

try {
  switch (command) {
    case 'demo': {
      // A copy of the sample studio in a temporary folder, with a writer that needs no model.
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carousel-demo-'));
      fs.cpSync(path.join(store.REPO, 'demo', 'studio'), dir, { recursive: true });
      process.env.CAROUSEL_HOME = dir;
      const brand = store.loadBrand();
      brand.writer = { provider: 'command', model: '', command: `"${process.execPath}" "${path.join(store.REPO, 'demo', 'writer.mjs')}"` };
      store.saveBrand(brand);
      const { serve } = await import('../src/server.mjs');
      const { findChrome, render } = await import('../src/render.mjs');
      if (findChrome()) for (const c of store.listCarousels()) await render(c.id);
      serve({ port: flags.port || 4749, open: Boolean(flags.open) });
      break;
    }
    case 'serve': {
      const { serve } = await import('../src/server.mjs');
      serve({ port: flags.port, open: Boolean(flags.open) });
      break;
    }
    case 'init': {
      const brand = store.init({ name: flags.name === true ? '' : flags.name, handle: flags.handle === true ? '' : flags.handle });
      print(`Studio folder: ${store.home()}`);
      print(brand.name ? `Set up for ${brand.name}${brand.handle ? ` (${brand.handle})` : ''}.` : 'Add your name with: carousel init --name "Your Name"');
      break;
    }
    case 'brand': {
      store.init();
      const brand = store.loadBrand();
      const val = (k) => (typeof flags[k] === 'string' ? flags[k].trim() : undefined);
      if (val('theme') !== undefined) {
        if (!store.themes().includes(val('theme'))) throw new Error(`--theme is one of: ${store.themes().join(', ')}.`);
        brand.theme = val('theme');
      }
      if (val('accent') !== undefined) {
        const hex = val('accent').startsWith('#') ? val('accent') : `#${val('accent')}`;
        if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('--accent is a color written as #rrggbb, such as #1f5f4a.');
        brand.accent = hex.toLowerCase();
      }
      if (val('photo') !== undefined) {
        const file = val('photo');
        if (file && !fs.existsSync(path.join(store.home(), file))) throw new Error(`Put the photo in ${store.home()} first, then name the file: --photo ${path.basename(file)}`);
        brand.photo = file;
      }
      if (val('keyword') !== undefined) brand.cta.keyword = val('keyword').replace(/\s+/g, '').toUpperCase().slice(0, 40);
      if (val('promise') !== undefined) brand.cta.promise = val('promise').slice(0, 200);
      if (val('hashtags') !== undefined) {
        const max = Number(val('hashtags'));
        if (!Number.isInteger(max) || max < 0 || max > 30) throw new Error('--hashtags is a whole number from 0 to 30.');
        brand.hashtags.max = max;
      }
      store.saveBrand(brand);
      const { check } = await import('../src/check.mjs');
      print({ name: brand.name, handle: brand.handle, theme: brand.theme, accent: brand.accent, photo: brand.photo, cta: brand.cta, hashtags: brand.hashtags });
      for (const i of check({ slides: [], caption: 'x' }, { brand }).filter((x) => x.rule === 'brand')) print(i.message);
      break;
    }
    case 'new': {
      const { make } = await import('../src/engine.mjs');
      made(await make({ topic: flags.topic === true ? '' : flags.topic, arc: flags.arc === true ? '' : flags.arc }));
      break;
    }
    case 'revise': {
      const { revise } = await import('../src/engine.mjs');
      made(await revise({ id: rest[0], note: flags.note === true ? '' : flags.note, remember: Boolean(flags.remember) }));
      break;
    }
    case 'list':
      for (const c of store.listCarousels()) print(`${c.id}  ${c.status}  ${c.slides} slides  ${c.rendered ? 'images' : 'no images'}  ${c.hook.slice(0, 60)}`);
      break;
    case 'show':
      print(store.loadCarousel(rest[0]));
      break;
    case 'check': {
      const { report } = await import('../src/engine.mjs');
      const issues = report(rest[0]);
      findings(issues);
      if (issues.length) process.exitCode = 1;
      break;
    }
    case 'render': {
      const { render } = await import('../src/render.mjs');
      const { fitIssues } = await import('../src/check.mjs');
      // Saving first writes caption.txt beside the images, also for a hand-written carousel.json.
      store.saveCarousel(store.loadCarousel(rest[0]));
      const out = await render(rest[0]);
      print(`${out.files.length} images in ${out.dir}`);
      print(`All slides on one image: ${out.preview}`);
      const fit = fitIssues(out.fit);
      if (fit.length) findings(fit);
      else print('Every slide fits at full size.');
      break;
    }
    case 'approve': {
      const { approve } = await import('../src/engine.mjs');
      print(`${approve(rest[0]).id} is approved.`);
      break;
    }
    case 'remember': {
      const line = rest.join(' ').trim();
      if (!line) throw new Error('Say the preference: node bin/carousel.mjs remember "Never use the word journey"');
      store.init();
      store.remember(line);
      print(`Added to ${store.p.notes()}`);
      break;
    }
    case 'arcs':
      for (const a of store.arcs()) print(`${a.id} (${a.slides} slides)\n  ${a.flow.join('\n  ')}`);
      break;
    case 'status': {
      const { status } = await import('../src/engine.mjs');
      print(status());
      break;
    }
    default:
      print(HELP);
      if (command && !['help', '--help', '-h'].includes(command)) process.exitCode = 1;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}

import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import { normalizeTheme, resolveTheme, activeNavigation, isCurrentImportPreview } from '../src/lib/portal-experience.ts';

test('dark is default and system tracks both appearance preferences', () => {
  assert.equal(normalizeTheme(null), 'dark');
  assert.equal(normalizeTheme('bad'), 'dark');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
});
test('navigation selects only the most specific matching route', () => {
  const links = ['/admin', '/admin/questions', '/admin/questions/new', '/admin/syllabus', '/admin/syllabus/mappings'];
  assert.equal(activeNavigation('/admin/questions/new', links, '/admin'), '/admin/questions/new');
  assert.equal(activeNavigation('/admin/questions/q1/edit', links, '/admin'), '/admin/questions');
  assert.equal(activeNavigation('/admin/syllabus/mappings', links, '/admin'), '/admin/syllabus/mappings');
  assert.equal(activeNavigation('/admin/unknown', links, '/admin'), undefined);
});
test('changing file or mapping invalidates import preview', () => {
  const preview = { content: 'original', mapping: 'first' };
  assert.equal(isCurrentImportPreview(preview, 'original', 'first'), true);
  assert.equal(isCurrentImportPreview(preview, 'changed', 'first'), false);
  assert.equal(isCurrentImportPreview(preview, 'original', 'changed'), false);
  assert.equal(isCurrentImportPreview(null, 'original', 'first'), false);
});


test('semantic text, muted, feedback, and action colors meet 4.5:1 against their intended surfaces', () => {
  const css = readFileSync('src/app/globals.css', 'utf8');
  const themeBlock = (selector) => {
    const matches = [...css.matchAll(/:root(?:\[data-theme="light"\])?\s*\{([^}]+)\}/g)];
    const block = matches.filter(m => m[0].startsWith(selector + ' ') && m[1].includes('--ui-surface')).at(-1)?.[1];
    assert.ok(block, selector);
    return Object.fromEntries([...block.matchAll(/--ui-([\w-]+):\s*(#[\da-f]{6})/gi)].map(m => [m[1],m[2]]));
  };
  const lum = hex => {
    const parts = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(c => c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    return parts[0]*.2126+parts[1]*.7152+parts[2]*.0722;
  };
  const ratio = (a,b) => (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
  for (const selector of [':root',':root[data-theme="light"]']) {
    const t=themeBlock(selector);
    for(const foreground of ['text','muted','accent','success','warning','danger']){
      for(const background of ['canvas','surface','raised']) assert.ok(ratio(t[foreground],t[background])>=4.5, selector+' '+foreground+'/'+background);
    }
    assert.ok(ratio('#ffffff',t.action)>=4.5, selector+' action');
  }
});

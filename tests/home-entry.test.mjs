import {after, before, test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {createServer} from 'vite';
import {locales} from '../apps/web/src/localization/locales.ts';

let vite, Home, messages, copy;
before(async () => {
  vite = await createServer({root:new URL('../apps/web/', import.meta.url).pathname,
    configFile:false, appType:'custom', optimizeDeps:{noDiscovery:true,include:[]}, server:{middlewareMode:true,watch:null,ws:false}});
  ({Home} = await vite.ssrLoadModule('/src/pages/Home.tsx'));
  ({messages} = await vite.ssrLoadModule('/src/localization/messages.ts'));
});
after(async () => { await vite?.close(); });
const render = (locale, draftsAvailable) => renderToStaticMarkup(createElement(MemoryRouter,null,
  createElement(Home,{locale,draftsAvailable,session:{state:'off'},companiesAvailable:false,t:key=>messages[locale][key]})));

test('Home offers a private creation path and keeps discovery separate', () => {
  const html=render('en',true);
  assert.match(html, /href="\/drafts\/new"[^>]*aria-label="Start a private draft"|aria-label="Start a private draft"[^>]*href="\/drafts\/new"/);
  assert.match(html, /href="\/explore"[^>]*>.*Opportunities/);
  assert.match(html, /href="\/drafts"[^>]*>.*ORIGIN/);
  assert.match(html,/For You/);
  assert.doesNotMatch(html,/Ideas deserve opportunities|Alex Morgan/);
  assert.match(html, /A private draft is not published or registered as ORIGIN evidence/);
});

test('Home offers no write action when hosted sign-in is unavailable', () => {
  const html=render('en',false);
  assert.doesNotMatch(html,/href="\/drafts/);
  assert.match(html,/href="\/explore"/);
  assert.match(html,/Private drafts are not enabled in this environment/);
});

test('Every shipped locale provides the privacy and registration distinction', async () => {
  ({homeJourneyCopy:copy} = await vite.ssrLoadModule('/src/pages/homeJourneyCopy.ts'));
  for(const id of Object.keys(locales)){
    assert.ok(copy[id]?.intro.length > 20,id);
    assert.ok(copy[id]?.privateNote.includes('ORIGIN'),id);
    if(id!=='en') assert.notEqual(copy[id]?.action,copy.en.action,id);
  }
  assert.match(render('ar',true),/ابدأ مسودة خاصة/);
  assert.match(render('fa',true),/یک پیش‌نویس خصوصی شروع کنید/);
});

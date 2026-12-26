import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceFrom, rememberAttribution } from '../src/lib/attribution.ts';
import { growthDestination } from '../src/lib/growth-link.ts';
for (const [host, name] of [['google.com','Google'],['bing.com','Bing'],['yahoo.com','Yahoo'],['ecosia.org','Ecosia'],['duckduckgo.com','DuckDuckGo'],['search.brave.com','Brave']]) {
  test(`${name} source`, () => assert.equal(sourceFrom(new URL('https://www.shiftlyx.com/'),`https://${host}/`).source,name));
}
test('email and own referrers are not search', () => {
  assert.equal(sourceFrom(new URL('https://www.shiftlyx.com/'),'https://mail.google.com/').medium,'email');
  assert.equal(sourceFrom(new URL('https://www.shiftlyx.com/'),'https://www.shiftlyx.com/'),null);
  assert.equal(sourceFrom(new URL('https://www.shiftlyx.com/'),'https://foo.vercel.app/'),null);
});
test('first source and page survive two pages', () => {
  const map = new Map(); const storage = { getItem: k => map.get(k) || null, setItem: (k,v) => map.set(k,v) };
  rememberAttribution(storage,new URL('https://www.shiftlyx.com/features'),'https://tiktok.com/abc',()=> 'visitor');
  const two=rememberAttribution(storage,new URL('https://www.shiftlyx.com/download'),'https://www.shiftlyx.com/features',()=> 'new');
  assert.equal(two.first.source,'TikTok'); assert.equal(two.last.source,'TikTok'); assert.equal(two.firstPage,'/features');
});
test('go routes valid and invalid codes by device', () => {
  const code='sx-my3nklc0-game-tile';
  assert.equal(growthDestination('sx-bad','iPhone'),null);
  assert.equal(new URL(growthDestination(code,'iPhone').url).searchParams.get('ct'),code);
  assert.match(new URL(growthDestination(code,'Android').url).searchParams.get('referrer'),/utm_campaign=sx-my3nklc0-game-tile/);
  assert.match(growthDestination(code,'Desktop').url,/^\/download\?/);
});

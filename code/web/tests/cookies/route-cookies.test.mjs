/*
 * AI-ASSISTED
 * Tool: ChatGPT (OpenAI)
 * Model: GPT-6.2
 * Contribution: Drafted cookie unit tests and a mock cookie store.
 */

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as cookies from '../../src/lib/route-cookies.mjs';

const FAVORITES = 'mbta_favorite_routes';
const RECENTS = 'mbta_recent_routes';
const DEFAULT = 'mbta_default_route';

const A = ['A', 'B'];
const B = ['B', 'C'];

const route = stops => ({
  origin: stops[0],
  destination: stops.at(-1),
  stops,
});

let jar, writes, originalDocument;

// Simulate cookie reads, writes and deletion without a browser.
beforeEach(() => {
  jar = new Map();
  writes = [];

  originalDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    'document'
  );

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      get cookie() {
        return [...jar]
          .map(([key, value]) => `${key}=${value}`)
          .join('; ');
      },

      set cookie(value) {
        writes.push(value);

        const [pair, ...attributes] = value.split('; ');
        const index = pair.indexOf('=');
        const key = pair.slice(0, index);

        if (attributes.includes('Max-Age=0')) {
          jar.delete(key);
        } else {
          jar.set(key, pair.slice(index + 1));
        }
      },
    },
  });
});

afterEach(() => {
  if (originalDocument) {
    Object.defineProperty(
      globalThis,
      'document',
      originalDocument
    );
  } else {
    delete globalThis.document;
  }
});

const seed = (key, value) =>
  jar.set(key, encodeURIComponent(JSON.stringify(value)));


// Favorites

test('favorites start empty', () => {
  assert.deepEqual(cookies.getFavoriteRoutes(), []);
});

test('favorite is saved and read back', () => {
  assert.deepEqual(cookies.addFavoriteRoute(A), {
    success: true,
    routes: [route(A)],
  });

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(A)]
  );
});

test('duplicate favorite is rejected regardless of case', () => {
  cookies.addFavoriteRoute(A);

  assert.deepEqual(cookies.addFavoriteRoute(['a', 'b']), {
    success: false,
    reason: 'duplicate',
  });

  assert.equal(cookies.getFavoriteRoutes().length, 1);
});

test('favorites reject an eleventh route', () => {
  for (let i = 0; i < 10; i++) {
    assert.equal(
      cookies.addFavoriteRoute(['A', `S${i}`]).success,
      true
    );
  }

  assert.deepEqual(
    cookies.addFavoriteRoute(['A', 'Extra']),
    {
      success: false,
      reason: 'limit',
    }
  );

  assert.equal(cookies.getFavoriteRoutes().length, 10);
});

test('removing a favorite preserves other favorites', () => {
  cookies.addFavoriteRoute(A);
  cookies.addFavoriteRoute(B);

  assert.deepEqual(
    cookies.removeFavoriteRoute(A),
    [route(B)]
  );

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(B)]
  );
});

test('clearing favorites also clears the default', () => {
  cookies.addFavoriteRoute(A);
  cookies.setDefaultRoute(A);

  assert.deepEqual(cookies.clearFavoriteRoutes(), []);
  assert.deepEqual(cookies.getFavoriteRoutes(), []);
  assert.equal(cookies.getDefaultRoute(), null);
  assert.equal(jar.has(DEFAULT), false);
});


// Recent routes

test('recent routes start empty and persist after adding', () => {
  assert.deepEqual(cookies.getRecentRoutes(), []);

  cookies.addRecentRoute(A);

  assert.deepEqual(
    cookies.getRecentRoutes(),
    [route(A)]
  );
});

test('recent routes move duplicates to the front', () => {
  cookies.addRecentRoute(A);
  cookies.addRecentRoute(B);
  cookies.addRecentRoute(A);

  assert.deepEqual(
    cookies.getRecentRoutes(),
    [route(A), route(B)]
  );
});

test('recent routes retain only the newest ten', () => {
  for (let i = 0; i < 11; i++) {
    cookies.addRecentRoute(['A', `S${i}`]);
  }

  assert.deepEqual(
    cookies.getRecentRoutes(),
    Array.from(
      { length: 10 },
      (_, i) => route(['A', `S${10 - i}`])
    )
  );
});

test('removing a recent route preserves other entries', () => {
  cookies.addRecentRoute(A);
  cookies.addRecentRoute(B);

  assert.deepEqual(
    cookies.removeRecentRoute(A),
    [route(B)]
  );

  assert.deepEqual(
    cookies.getRecentRoutes(),
    [route(B)]
  );
});

test('clearing recents does not affect favorites or default', () => {
  cookies.addFavoriteRoute(A);
  cookies.setDefaultRoute(A);
  cookies.addRecentRoute(A);

  assert.deepEqual(cookies.clearRecentRoutes(), []);
  assert.deepEqual(cookies.getRecentRoutes(), []);

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(A)]
  );

  assert.deepEqual(
    cookies.getDefaultRoute(),
    route(A)
  );
});


// Default route

test('only a favorite can become the default', () => {
  assert.deepEqual(cookies.setDefaultRoute(A), {
    success: false,
    reason: 'not-favorite',
  });

  assert.equal(cookies.getDefaultRoute(), null);
});

test('default route is saved and read back', () => {
  cookies.addFavoriteRoute(A);

  assert.deepEqual(cookies.setDefaultRoute(A), {
    success: true,
    route: route(A),
  });

  assert.deepEqual(
    cookies.getDefaultRoute(),
    route(A)
  );
});

test('setting a new default replaces the previous default', () => {
  cookies.addFavoriteRoute(A);
  cookies.addFavoriteRoute(B);

  cookies.setDefaultRoute(A);
  cookies.setDefaultRoute(B);

  assert.deepEqual(
    cookies.getDefaultRoute(),
    route(B)
  );
});

test('clearing default preserves favorites', () => {
  cookies.addFavoriteRoute(A);
  cookies.setDefaultRoute(A);

  assert.equal(cookies.clearDefaultRoute(), null);
  assert.equal(jar.has(DEFAULT), false);

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(A)]
  );
});

test('removing the default favorite clears the default cookie', () => {
  cookies.addFavoriteRoute(A);
  cookies.addFavoriteRoute(B);
  cookies.setDefaultRoute(A);

  cookies.removeFavoriteRoute(A);

  assert.equal(cookies.getDefaultRoute(), null);
  assert.equal(jar.has(DEFAULT), false);

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(B)]
  );
});

test('renewal refreshes both favorite and default cookie lifetimes', () => {
  assert.equal(cookies.renewDefaultRoute(), false);

  cookies.addFavoriteRoute(A);
  cookies.setDefaultRoute(A);

  writes.length = 0;

  assert.equal(cookies.renewDefaultRoute(), true);
  assert.equal(writes.length, 2);

  for (const key of [FAVORITES, DEFAULT]) {
    assert.ok(
      writes.some(
        value =>
          value.startsWith(`${key}=`) &&
          value.includes('Max-Age=7776000')
      )
    );
  }

  assert.deepEqual(
    cookies.getDefaultRoute(),
    route(A)
  );
});


// Multi-stop routes

test('five-stop routes preserve order in favorites, recents and default', () => {
  const stops = ['A', 'B', 'C', 'D', 'E'];

  cookies.addFavoriteRoute(stops);
  cookies.addRecentRoute(stops);
  cookies.setDefaultRoute(stops);

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(stops)]
  );

  assert.deepEqual(
    cookies.getRecentRoutes(),
    [route(stops)]
  );

  assert.deepEqual(
    cookies.getDefaultRoute(),
    route(stops)
  );
});

test('reversed routes and different intermediate stops are distinct', () => {
  const routes = [
    ['A', 'B', 'C'],
    ['C', 'B', 'A'],
    ['A', 'D', 'C'],
  ];

  for (const stops of routes) {
    assert.equal(
      cookies.addFavoriteRoute(stops).success,
      true
    );
  }

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    routes.map(route)
  );
});

test('invalid stop sequences are rejected without writing cookies', () => {
  const invalidRoutes = [
    [],
    ['A'],
    ['A', 'B', 'C', 'D', 'E', 'F'],
    ['A', 'a'],
    ['A', ' '],
    ['A', null],
  ];

  for (const stops of invalidRoutes) {
    assert.deepEqual(cookies.addFavoriteRoute(stops), {
      success: false,
      reason: 'invalid',
    });

    assert.deepEqual(cookies.setDefaultRoute(stops), {
      success: false,
      reason: 'invalid',
    });

    assert.deepEqual(
      cookies.addRecentRoute(stops),
      []
    );
  }

  assert.equal(writes.length, 0);
});


// Legacy compatibility

test('legacy origin and destination cookies are normalized', () => {
  const legacy = {
    origin: 'A',
    destination: 'B',
  };

  seed(FAVORITES, [legacy]);
  seed(RECENTS, [legacy]);
  seed(DEFAULT, legacy);

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(A)]
  );

  assert.deepEqual(
    cookies.getRecentRoutes(),
    [route(A)]
  );

  assert.deepEqual(
    cookies.getDefaultRoute(),
    route(A)
  );
});

test('two-argument route calls remain supported and trim whitespace', () => {
  cookies.addFavoriteRoute(' A ', ' B ');
  cookies.addRecentRoute('A', 'B');
  cookies.setDefaultRoute('A', 'B');

  assert.deepEqual(
    cookies.getFavoriteRoutes(),
    [route(A)]
  );

  assert.deepEqual(
    cookies.getRecentRoutes(),
    [route(A)]
  );

  assert.deepEqual(
    cookies.getDefaultRoute(),
    route(A)
  );
});


// Cookie configuration

test('favorites and default use 90 days; recents use 30 days', () => {
  cookies.addFavoriteRoute(A);
  cookies.addRecentRoute(A);
  cookies.setDefaultRoute(A);

  const expirationSettings = [
    [FAVORITES, 7776000],
    [RECENTS, 2592000],
    [DEFAULT, 7776000],
  ];

  for (const [key, age] of expirationSettings) {
    assert.ok(
      writes.some(
        value =>
          value.startsWith(`${key}=`) &&
          value.includes(`Max-Age=${age};`)
      )
    );
  }
});

test('cookie writes and deletion use site-wide path and SameSite=Lax', () => {
  cookies.addFavoriteRoute(A);
  cookies.addRecentRoute(A);
  cookies.setDefaultRoute(A);
  cookies.clearDefaultRoute();

  assert.equal(writes.length, 4);

  for (const value of writes) {
    assert.match(
      value,
      /; Path=\/; SameSite=Lax$/
    );
  }

  assert.match(writes.at(-1), /Max-Age=0;/);
});


// Edge cases

test('malformed cookies and inconsistent stored routes are ignored', () => {
  jar.set(FAVORITES, '%broken');

  seed(RECENTS, [
    {
      origin: 'X',
      destination: 'B',
      stops: A,
    },
    route(B),
  ]);

  assert.deepEqual(cookies.getFavoriteRoutes(), []);

  assert.deepEqual(
    cookies.getRecentRoutes(),
    [route(B)]
  );
});

test('a stored default without a matching favorite is discarded', () => {
  seed(DEFAULT, route(A));

  assert.equal(cookies.getDefaultRoute(), null);
  assert.equal(jar.has(DEFAULT), false);
});
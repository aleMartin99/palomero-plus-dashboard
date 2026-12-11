// src/lib/marketplace.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_LINK_HOST, DELIVERY_NOTE_MAX, clearAddressPatch, storeFormToPatch, mergePlacePatch, slugify, itemShareUrl, orderMethodSummary, placeToStorePatch, storeShareUrl,
  countByStatus, formatUsd, imageExtension, itemPhotoPath, logoPath, movePhoto, nextOrderStatuses,
  storagePathFromPublicUrl, validateItemDraft, videoExtension, type ItemDraft,
} from './marketplace.ts';

const draft = (over: Partial<ItemDraft> = {}): ItemDraft => ({
  title: 'Bebedero', categoryId: 'c1', description: '', priceUsd: 12.5, photos: ['a'], status: 'draft', isAvailable: true, ...over,
});

describe('validateItemDraft', () => {
  it('accepts a valid draft', () => assert.deepEqual(validateItemDraft(draft()), []));
  it('collects every problem', () => {
    assert.deepEqual(
      validateItemDraft(draft({ title: '  ', categoryId: null, priceUsd: 0, description: 'x'.repeat(1001), photos: ['1', '2', '3', '4', '5', '6'] })),
      ['titleRequired', 'categoryRequired', 'priceInvalid', 'descriptionTooLong', 'tooManyPhotos'],
    );
    assert.deepEqual(validateItemDraft(draft({ title: 'x'.repeat(81) })), ['titleTooLong']);
    assert.deepEqual(validateItemDraft(draft({ priceUsd: null })), ['priceInvalid']);
  });
  it('needs a photo only to publish', () => {
    assert.deepEqual(validateItemDraft(draft({ photos: [] })), []);
    assert.deepEqual(validateItemDraft(draft({ photos: [], status: 'published' })), ['photoRequiredToPublish']);
  });
});

describe('photos and paths', () => {
  it('moves photos without mutating', () => {
    const src = ['a', 'b', 'c'];
    assert.deepEqual(movePhoto(src, 2, 0), ['c', 'a', 'b']);
    assert.deepEqual(movePhoto(src, 0, 5), ['a', 'b', 'c']);
    assert.deepEqual(src, ['a', 'b', 'c']);
  });
  it('builds storage paths inside the merchant folder', () => {
    assert.equal(itemPhotoPath('m1', 'i1', 'Foto.JPEG', 42), 'm1/items/i1/42.jpg');
    assert.equal(logoPath('m1', 'logo.png', 7), 'm1/logo/7.png');
    assert.equal(imageExtension('x.gif'), 'jpg');
    assert.equal(imageExtension('x.webp'), 'webp');
  });
  it('extracts the object path from a public URL', () => {
    assert.equal(
      storagePathFromPublicUrl('https://p.supabase.co/storage/v1/object/public/marketplace-items/m1/items/i1/42.jpg'),
      'm1/items/i1/42.jpg',
    );
    assert.equal(storagePathFromPublicUrl('https://other.com/x.jpg'), null);
  });
  it('accepts only mp4/mov videos', () => {
    assert.equal(videoExtension({ name: 'a.MP4', type: '' }), 'mp4');
    assert.equal(videoExtension({ name: 'clip', type: 'video/quicktime' }), 'mov');
    assert.equal(videoExtension({ name: 'a.avi', type: 'video/x-msvideo' }), null);
  });
});

describe('orders', () => {
  it('allows only the spec transitions', () => {
    assert.deepEqual(nextOrderStatuses('new'), ['contacted', 'cancelled']);
    assert.deepEqual(nextOrderStatuses('contacted'), ['completed', 'cancelled']);
    assert.deepEqual(nextOrderStatuses('completed'), []);
    assert.deepEqual(nextOrderStatuses('cancelled'), []);
  });
  it('counts by status', () => {
    assert.deepEqual(countByStatus([{ status: 'new' }, { status: 'new' }, { status: 'completed' }]),
      { new: 2, contacted: 0, completed: 1, cancelled: 0 });
  });
  it('formats USD', () => {
    assert.equal(formatUsd('12.5'), '$12.50');
    assert.equal(formatUsd(1234), '$1,234.00');
  });
});

describe('share urls', () => {
  it('builds store and item links on the app host', () => {
    assert.equal(APP_LINK_HOST, 'https://palomero-plus.web.app');
    assert.equal(storeShareUrl('m1'), 'https://palomero-plus.web.app/marketplace/stores/m1');
    assert.equal(itemShareUrl('i1'), 'https://palomero-plus.web.app/marketplace/items/i1');
  });
});

describe('orderMethodSummary', () => {
  it('summarizes the fulfillment of the lines', () => {
    assert.equal(orderMethodSummary([{ fulfillment: 'pickup' }, { fulfillment: 'pickup' }]), 'pickup');
    assert.equal(orderMethodSummary([{ fulfillment: 'delivery' }]), 'delivery');
    assert.equal(orderMethodSummary([{ fulfillment: 'pickup' }, { fulfillment: 'delivery' }]), 'mixed');
    assert.equal(orderMethodSummary([{ fulfillment: null }, { fulfillment: null }]), null);
    assert.equal(orderMethodSummary([]), null);
  });
});

describe('placeToStorePatch', () => {
  const miami = {
    formatted_address: '123 Biscayne Blvd, Miami, FL 33132, USA',
    geometry: { location: { lat: () => 25.77, lng: () => -80.19 } },
    place_id: 'abc',
    address_components: [
      { long_name: 'Miami-Dade County', types: ['administrative_area_level_2', 'political'] },
      { long_name: 'Miami', types: ['locality', 'political'] },
    ],
  };
  it('extracts address, coordinates, place id and locality', () => {
    assert.deepEqual(placeToStorePatch(miami), {
      address: '123 Biscayne Blvd, Miami, FL 33132, USA', lat: 25.77, lng: -80.19, place_id: 'abc', city: 'Miami',
    });
  });
  it('falls back to postal_town then administrative_area_level_2', () => {
    const comps = (types: string[]) => ({ address_components: [{ long_name: 'X', types }] });
    assert.equal(placeToStorePatch(comps(['postal_town'])).city, 'X');
    assert.equal(placeToStorePatch(comps(['administrative_area_level_2'])).city, 'X');
  });
  it('truncates long addresses', () => {
    const out = placeToStorePatch({ formatted_address: 'a'.repeat(300) });
    assert.equal(out.address?.length, 200);
    assert.equal(DELIVERY_NOTE_MAX, 200);
  });
});

describe('mergePlacePatch', () => {
  const base = { address: 'A', lat: 1, lng: 2, place_id: 'p' };
  it('keeps the existing city when the place has none', () => {
    assert.equal(mergePlacePatch({ city: 'Tampa' }, { ...base, city: null }).city, 'Tampa');
  });
  it('uses the picked city when present', () => {
    assert.equal(mergePlacePatch({ city: 'Tampa' }, { ...base, city: 'Miami' }).city, 'Miami');
  });
});

describe('clearAddressPatch', () => {
  it('clears the location fields and does not touch city', () => {
    assert.deepEqual(clearAddressPatch(), { address: null, lat: null, lng: null, place_id: null });
  });
});

describe('slugify', () => {
  it('lowercases, strips accents and symbols', () => assert.equal(slugify('  Palomar Ñandú & Co.! '), 'palomar-nandu-co'));
  it('falls back when empty', () => assert.equal(slugify('!!!'), 'tienda'));
});

describe('storeFormToPatch', () => {
  const loc = { address: 'A', lat: 1, lng: 2, place_id: 'p' };
  it('inverts the city-only switch into show_exact_address', () => {
    assert.equal(storeFormToPatch({ city_only: true }, loc).show_exact_address, false);
    assert.equal(storeFormToPatch({ city_only: false }, loc).show_exact_address, true);
    assert.equal(storeFormToPatch({}, loc).show_exact_address, true);
  });
  it('trims, nulls blanks and carries the location', () => {
    const p = storeFormToPatch({ store_name: ' Shop ', city: '  ', delivery_note: ' hi ' }, loc);
    assert.equal(p.store_name, 'Shop');
    assert.equal(p.city, null);
    assert.equal(p.delivery_note, 'hi');
    assert.equal(p.lat, 1);
  });
});

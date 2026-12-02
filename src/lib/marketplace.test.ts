// src/lib/marketplace.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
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

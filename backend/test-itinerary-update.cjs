const test = require('node:test');
const assert = require('node:assert/strict');
const { Writable } = require('node:stream');
const express = require('express');
const Itinerary = require('./src/models/Itinerary');
const cloudinary = require('./src/config/cloudinary');
const parseImages = require('./src/middleware/itineraryImages')();
const { updateItinerary } = require('./src/controllers/itineraryController');

const day = (dayNumber, dayTitle) => ({
  dayNumber, dayTitle, description: `<p>${dayTitle} description</p>`, transferType: 'PRIVATE',
  meal: 'Breakfast, Dinner', remarks: '<p>Notes</p>', images: [`https://example.com/${dayNumber}.png`],
});

test('master update handles form payloads, deletions, uploads and atomic conflicts', async () => {
  const originalFind = Itinerary.findById;
  const originalUpdate = Itinerary.findOneAndUpdate;
  const originalConfig = cloudinary.config;
  const originalUpload = cloudinary.uploader.upload_stream;
  const originalDestroy = cloudinary.uploader.destroy;
  const destroyed = [];
  let uploads = 0;
  let race = false;
  let stored = { _id: '507f1f77bcf86cd799439011', __v: 0, itineraryName: 'Trip', destination: 'Tokyo',
    tourDescription: '<p>Tour</p>', inclusions: '<p>Meals</p>', exclusions: '', importantPoints: '',
    totalDays: 3, days: [day(1, 'First'), day(2, 'Second'), day(3, 'Third')] };
  Itinerary.findById = () => ({ lean: async () => structuredClone(stored) });
  Itinerary.findOneAndUpdate = async (filter, update) => {
    if (race) { stored.__v++; race = false; }
    if (filter._id !== stored._id || filter.__v !== stored.__v) return null;
    stored = { ...stored, ...structuredClone(update.$set), __v: stored.__v + update.$inc.__v };
    return structuredClone(stored);
  };
  cloudinary.config = () => ({ cloud_name: 'test', api_key: 'test', api_secret: 'test' });
  cloudinary.uploader.upload_stream = (_options, callback) => new Writable({
    write(_chunk, _encoding, done) { done(); },
    final(done) { uploads++; callback(null, { secure_url: `https://example.com/new${uploads}.png`, public_id: `upload${uploads}` }); done(); },
  });
  cloudinary.uploader.destroy = async (id) => { destroyed.push(id); };
  const app = express();
  app.use(express.json());
  app.patch('/itineraries/:id', parseImages, updateItinerary);
  const server = await new Promise((resolve) => { const instance = app.listen(0, () => resolve(instance)); });
  const url = `http://127.0.0.1:${server.address().port}/itineraries/${stored._id}`;
  const patch = (payload) => fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  try {
    // The day table sends only references for the remaining days.
    let response = await patch({ __v: 0, days: [{ previousDayNumber: 1 }, { previousDayNumber: 3 }] });
    assert.equal(response.status, 200);
    let result = (await response.json()).data;
    assert.equal(result.__v, 1);
    assert.equal(result.totalDays, 2);
    assert.deepEqual(result.days, [day(1, 'First'), { ...day(3, 'Third'), dayNumber: 2 }]);
    assert.equal(result.inclusions, '<p>Meals</p>');

    // Match the form's multipart body, including existing URLs and a new upload.
    const form = new FormData();
    form.append('__v', '1');
    form.append('itineraryName', 'Updated trip');
    form.append('destination', 'Tokyo');
    form.append('days', JSON.stringify([
      { ...result.days[0], previousDayNumber: 1, dayTitle: 'Updated first' },
      { ...result.days[1], previousDayNumber: 2 },
    ]));
    form.append('days[2][images]', new Blob(['image'], { type: 'image/png' }), 'image.png');
    response = await fetch(url, { method: 'PATCH', body: form });
    assert.equal(response.status, 200);
    result = (await response.json()).data;
    assert.equal(result.__v, 2);
    assert.equal(result.itineraryName, 'Updated trip');
    assert.equal(result.days[0].dayTitle, 'Updated first');
    assert.deepEqual(result.days[1].images, ['https://example.com/3.png', 'https://example.com/new1.png']);
    assert.equal(result.days[1].description, '<p>Third description</p>');

    response = await patch({ __v: 1, days: [] });
    assert.equal(response.status, 409);
    assert.equal(stored.totalDays, 2);
    response = await patch({ days: [] });
    assert.equal(response.status, 400);
    response = await patch({ __v: 2, days: [{ previousDayNumber: 1 }, { previousDayNumber: 1 }] });
    assert.equal(response.status, 400);
    assert.equal(stored.__v, 2);

    // A concurrent write between the read and update must not overwrite it or leak uploaded assets.
    const racingForm = new FormData();
    racingForm.append('__v', '2');
    racingForm.append('days', JSON.stringify([{ previousDayNumber: 1 }, { previousDayNumber: 2 }]));
    racingForm.append('days[1][images]', new Blob(['image'], { type: 'image/png' }), 'image.png');
    race = true;
    response = await fetch(url, { method: 'PATCH', body: racingForm });
    assert.equal(response.status, 409);
    assert.deepEqual(destroyed, ['upload2']);
    assert.equal(stored.days[0].dayTitle, 'Updated first');
    assert.equal(stored.__v, 3);

    response = await patch({ __v: 3, days: [] });
    assert.equal(response.status, 200);
    result = (await response.json()).data;
    assert.equal(result.totalDays, 0);
    assert.deepEqual(result.days, []);
    assert.equal(result.__v, 4);

    response = await patch({ __v: 4, days: [{ ...day(8, 'New first') }, { ...day(9, 'New second') }] });
    assert.equal(response.status, 200);
    result = (await response.json()).data;
    assert.deepEqual(result.days.map(({ dayNumber }) => dayNumber), [1, 2]);
    assert.equal(result.totalDays, 2);
    response = await patch({ __v: 5, itineraryName: 'Renamed' });
    assert.equal(response.status, 200);
    result = (await response.json()).data;
    assert.equal(result.totalDays, 2);
    assert.equal(result.days[1].dayTitle, 'New second');
    assert.deepEqual(result.days[1].images, ['https://example.com/9.png']);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    Itinerary.findById = originalFind;
    Itinerary.findOneAndUpdate = originalUpdate;
    cloudinary.config = originalConfig;
    cloudinary.uploader.upload_stream = originalUpload;
    cloudinary.uploader.destroy = originalDestroy;
  }
});

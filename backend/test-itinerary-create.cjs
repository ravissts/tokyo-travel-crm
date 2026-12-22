const test = require('node:test');
const assert = require('node:assert/strict');
const { Writable } = require('node:stream');
const express = require('express');
const Itinerary = require('./src/models/Itinerary');
const cloudinary = require('./src/config/cloudinary');
const parseImages = require('./src/middleware/itineraryImages')();
const { createItinerary, getItineraryById, getAllItineraries } = require('./src/controllers/itineraryController');

test('create accepts form JSON and multipart, preserves day fields, and validates required fields', async () => {
  const { createServer } = await import('../frontend/node_modules/vite/dist/node/index.js');
  const vite = await createServer({ root: require('node:path').resolve(__dirname, '../frontend'), server: { middlewareMode: true } });
  const api = (await vite.ssrLoadModule('/src/services/api.js')).default;
  const service = await vite.ssrLoadModule('/src/services/itineraryService.js');
  const { loadItineraryDays, countItinerariesOnPage, itineraryRows } = await vite.ssrLoadModule('/src/pages/admin/ItineraryList.jsx');
  const { DayDetails } = await vite.ssrLoadModule('/src/pages/admin/ItineraryDetails.jsx');
  const React = require('../frontend/node_modules/react');
  const { renderToStaticMarkup } = require('../frontend/node_modules/react-dom/server');
  api.interceptors.request.clear();
  const originalSave = Itinerary.prototype.save;
  const originalFind = Itinerary.find;
  const originalFindById = Itinerary.findById;
  const originalCount = Itinerary.countDocuments;
  const originalConfig = cloudinary.config;
  const originalUpload = cloudinary.uploader.upload_stream;
  let saved;
  Itinerary.prototype.save = async function () { saved = this.toObject(); return this; };
  cloudinary.config = () => ({ cloud_name: 'test', api_key: 'test', api_secret: 'test' });
  cloudinary.uploader.upload_stream = (options, callback) => new Writable({
    write(chunk, encoding, done) { done(); },
    final(done) { callback(null, { secure_url: 'https://example.com/day.png', public_id: 'day' }); done(); },
  });
  const app = express();
  app.use(express.json());
  app.post('/itineraries', parseImages, createItinerary);
  app.get('/itineraries', getAllItineraries);
  app.get('/itineraries/:id', getItineraryById);
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const url = `http://127.0.0.1:${server.address().port}/itineraries`;
  api.defaults.baseURL = url.replace('/itineraries', '');
  const days = [
    { dayTitle: 'Arrival', description: '<p>Explore</p>', transferType: 'PUBLIC', meal: 'Breakfast, Lunch', remarks: '<p>Welcome</p>', images: [] },
    { dayTitle: 'Tour', description: '<p>Visit</p>', transferType: 'PRIVATE', meal: 'Dinner', remarks: '<p>Enjoy</p>', images: ['https://example.com/existing.png'] },
  ];
  const details = { itineraryName: 'Trip', destination: 'Tokyo', tourDescription: '<p>Tour</p>', inclusions: '<p>Meals</p>', exclusions: '<p>Flights</p>', importantPoints: '<p>Notes</p>' };
  try {
    let result = await service.createItinerary({ ...details, days });
    assert.equal(result.success, true);
    assert.equal(saved.itineraryName, 'Trip');
    assert.equal(saved.destination, 'Tokyo');
    assert.equal(saved.totalDays, 2);
    assert.equal(saved.inclusions, details.inclusions);
    assert.equal(saved.exclusions, details.exclusions);
    assert.equal(saved.importantPoints, details.importantPoints);
    assert.deepEqual(saved.days, days.map((day, index) => ({ ...day, dayNumber: index + 1 })));
    const form = new FormData();
    Object.entries(details).forEach(([key, value]) => form.append(key, value));
    form.append('days', JSON.stringify(days));
    form.append('days[1][images]', new Blob(['first'], { type: 'image/png' }), 'first.png');
    form.append('days[2][images]', new Blob(['second'], { type: 'image/png' }), 'second.png');
    result = await service.createItinerary(form);
    assert.equal(result.success, true);
    assert.equal(saved.totalDays, 2);
    assert.deepEqual(saved.days[0].images, ['https://example.com/day.png']);
    assert.deepEqual(saved.days[1].images, ['https://example.com/existing.png', 'https://example.com/day.png']);
    assert.equal(saved.days[0].meal, days[0].meal);
    assert.equal(saved.days[1].transferType, days[1].transferType);
    assert.equal(saved.importantPoints, details.importantPoints);
    Itinerary.findById = async () => saved;
    const fetched = await service.getItineraryById(String(saved._id));
    assert.deepEqual(fetched.data.days, saved.days);
    for (const day of fetched.data.days) {
      const html = renderToStaticMarkup(React.createElement(DayDetails, { day }));
      for (const value of [day.dayTitle, 'Day Description', day.transferType, day.meal, 'Remarks', ...day.images]) {
        assert.ok(html.includes(value), `Missing ${value} in day details`);
      }
    }
    const records = Array.from({ length: 101 }, (_, index) => ({ _id: String(index), days: index === 100 ? saved.days : [] }));
    Itinerary.countDocuments = async () => records.length;
    Itinerary.find = () => ({ sort(order) {
      assert.equal(order._id, -1);
      return { skip(offset) { return { limit(count) { return records.slice(offset, offset + count); } }; } };
    } });
    const listed = await loadItineraryDays();
    assert.equal(listed.length, 101);
    assert.deepEqual(listed[100].days, saved.days);
    const rows = [{ itineraryId: 'a' }, { itineraryId: 'a' }, { itineraryId: 'b' }, { itineraryId: 'c' }];
    assert.equal(countItinerariesOnPage(rows, 0, 2), 1);
    assert.equal(countItinerariesOnPage(rows, 1, 2), 2);
    assert.equal(countItinerariesOnPage(rows, 4, 2), 0);
    const mixed = itineraryRows([
      ...Array.from({ length: 7 }, (_, index) => ({ _id: 'empty' + index, itineraryName: 'Empty ' + index, days: [] })),
      { _id: 'with-days', itineraryName: 'Tokyo', days: [{ dayNumber: 1, dayTitle: 'Arrival' }, { dayNumber: 2, dayTitle: 'Tour' }] },
      { _id: 'last', itineraryName: 'Osaka', days: [] },
    ]);
    assert.equal(mixed.length, 10);
    assert.equal(countItinerariesOnPage(mixed, 0, 10), 9);
    assert.equal(mixed.filter((row) => row.index === null).length, 8);
    assert.equal(countItinerariesOnPage(mixed, 0, 5), 5);
    assert.equal(countItinerariesOnPage(mixed, 5, 5), 4);
    assert.equal(countItinerariesOnPage(mixed.filter((row) => row.packageName === 'Tokyo'), 0, 10), 1);
    let response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itineraryName: 'Trip', days: [] }) });
    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /destination/);
    response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...details, days: '[]' }) });
    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /days must be an array/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await vite.close();
    Itinerary.prototype.save = originalSave;
    Itinerary.find = originalFind;
    Itinerary.findById = originalFindById;
    Itinerary.countDocuments = originalCount;
    cloudinary.config = originalConfig;
    cloudinary.uploader.upload_stream = originalUpload;
  }
});


const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('./src/models/User');
const PackageDetails = require('./src/models/PackageDetails');
const app = require('./src/app');

test('mounted package details API protects route and handles populated, empty and error responses', async () => {
  const originalUser = User.findById;
  const originalFind = PackageDetails.find;
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'temporary-package-test-secret';
  User.findById = async () => ({ role: 'ADMIN' });
  let data = [{ _id: '507f1f77bcf86cd799439011', inclusions: '<p>Meals</p>', exclusions: '', importantPoints: '' }];
  let fails = false;
  PackageDetails.find = () => ({ sort: () => ({ lean: async () => { if (fails) throw new Error('test database error'); return data; } }) });
  const server = await new Promise((resolve) => { const instance = app.listen(0, () => resolve(instance)); });
  const url = `http://127.0.0.1:${server.address().port}/api/package-details`;
  const token = jwt.sign({ id: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET);
  try {
    let response = await fetch(url);
    assert.equal(response.status, 401);
    response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, data);
    data = [];
    response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, []);
    fails = true;
    response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(response.status, 500);
    assert.equal((await response.json()).message, 'Failed to fetch package details.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    User.findById = originalUser;
    PackageDetails.find = originalFind;
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
  }
});

test('assigned editor uses its override or copied package fields and initially shows loading when absent', async () => {
  const { createServer } = await import('../frontend/node_modules/vite/dist/node/index.js');
  const vite = await createServer({ root: require('node:path').resolve(__dirname, '../frontend'), server: { middlewareMode: true } });
  try {
    const { assignedPackageDetails } = await vite.ssrLoadModule('/src/pages/admin/CreateItinerary.jsx');
    const PackageComponent = (await vite.ssrLoadModule('/src/pages/admin/PackageDetails.jsx')).default;
    const React = require('../frontend/node_modules/react');
    const { renderToStaticMarkup } = require('../frontend/node_modules/react-dom/server');
    const { MemoryRouter } = require('../frontend/node_modules/react-router-dom');
    const copied = { inclusions: '<p>Tour meals</p>', exclusions: '', importantPoints: '' };
    const override = { inclusions: '<p>Custom meals</p>', exclusions: '', importantPoints: '' };
    assert.equal(assignedPackageDetails(copied), copied);
    assert.equal(assignedPackageDetails({ ...copied, customPackageDetails: override }), override);
    assert.equal(assignedPackageDetails({ inclusions: '', exclusions: '', importantPoints: '' }), undefined);
    const render = (customDetails) => renderToStaticMarkup(React.createElement(MemoryRouter, null,
      React.createElement(PackageComponent, { customDetails, onSaveAssigned: () => {} })));
    assert.match(render(undefined), /Loading package details/);
    const html = render(copied);
    assert.match(html, /Inclusions/);
    assert.doesNotMatch(html, /Loading package details/);
  } finally { await vite.close(); }
});


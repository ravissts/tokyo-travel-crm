const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const Client = require('./src/models/Client');
const ClientCounter = require('./src/models/ClientCounter');
const User = require('./src/models/User');
const ClientAssignedItinerary = require('./src/models/ClientAssignedItinerary');
const { createClient, checkClientContacts, updateClient } = require('./src/controllers/clientController');
const { registerUser } = require('./src/controllers/userController');

test('client precheck and create validate fields and normalized duplicate contacts', async () => {
  const original = { aggregate: Client.aggregate, transaction: Client.db.transaction, save: Client.prototype.save,
    counter: ClientCounter.findOneAndUpdate, agent: User.findById, clientFind: Client.findOne, assignmentFind: ClientAssignedItinerary.find };
  const editId = '507f1f77bcf86cd799439012';
  const editRecord = { _id: editId, email: 'edit@example.com', mobileNumber: '5551234568', alternateNumber: '5551234569' };
  const records = [{ email: '  Existing@Example.COM ', mobileNumber: '(987) 654-3210', alternateNumber: '(987) 654-3211' }, editRecord];
  let saved;
  Client.aggregate = (pipeline) => {
    const projected = pipeline[0].$project;
    const excluded = pipeline.find((stage) => stage.$match?._id)?.$match._id.$ne;
    const otherRecords = records.filter((record) => !excluded || record._id !== String(excluded));
    const phoneExists = (number) => otherRecords.some((record) => [record.mobileNumber, record.alternateNumber]
      .some((phone) => phone?.replace(/\D/g, '') === number));
    const duplicates = {
      email: otherRecords.some((record) => record.email.trim().toLowerCase() === projected.email?.$eq[1].$literal),
      mobileNumber: Boolean(projected.mobileNumber && phoneExists(projected.mobileNumber.$in[0])),
      alternateNumber: Boolean(projected.alternateNumber && phoneExists(projected.alternateNumber.$in[0])),
    };
    const result = Object.values(duplicates).some(Boolean) ? [duplicates] : [];
    return { session: async () => result, then: (resolve, reject) => Promise.resolve(result).then(resolve, reject) };
  };
  Client.db.transaction = async (callback) => callback({});
  ClientCounter.findOneAndUpdate = async () => ({ sequence: 123 });
  User.findById = async () => ({ _id: '507f1f77bcf86cd799439011' });
  Client.prototype.save = async function () { saved = this.toObject(); return this; };
  Client.findOne = () => ({ session: async () => new Client(editRecord) });
  ClientAssignedItinerary.find = () => ({ select: () => ({ sort: () => ({ lean: async () => [] }) }) });
  const app = express();
  app.use(express.json());
  app.post('/clients/check-contacts', checkClientContacts);
  app.post('/clients', createClient);
  app.patch('/clients/:id', updateClient);
  const server = await new Promise((resolve) => { const instance = app.listen(0, () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}/clients`;
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const patch = (body) => fetch(base + '/' + editId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const valid = { fullName: 'Test User', email: ' New@Example.com ', mobileNumber: ' 5551234567 ',
    numberOfAdults: 1, numberOfChildren: 0, numberOfInfants: 0, assignedAgent: '507f1f77bcf86cd799439011' };
  try {
    let response = await post('/check-contacts', { email: ' EXISTING@example.com ', mobileNumber: '9876543210' });
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors).sort(), ['email', 'mobileNumber']);
    response = await post('', { ...valid, email: ' EXISTING@example.com ' });
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors), ['email']);
    response = await post('', { ...valid, mobileNumber: '9876543210' });
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors), ['mobileNumber']);
    for (const endpoint of ['', '/check-contacts']) {
      response = await post(endpoint, { ...valid, mobileNumber: '9876543211', alternateNumber: '9876543210' });
      assert.equal(response.status, 409);
      assert.deepEqual(Object.keys((await response.json()).errors).sort(), ['alternateNumber', 'mobileNumber']);
    }
    response = await patch({ email: ' EXISTING@example.COM ', mobileNumber: '9876543211', alternateNumber: '9876543210' });
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors).sort(), ['alternateNumber', 'email', 'mobileNumber']);
    response = await patch({ email: ' EDIT@example.COM ', mobileNumber: editRecord.mobileNumber, alternateNumber: editRecord.alternateNumber });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).client.email, editRecord.email);
    response = await patch({ alternateNumber: editRecord.mobileNumber });
    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /must be different/);
    response = await patch({ email: 'invalid@address' });
    assert.equal(response.status, 400);
    for (const invalid of [{ fullName: '   ' }, { email: 'invalid' }, { mobileNumber: '---' },
      { numberOfAdults: '' }, { numberOfChildren: -1 }, { numberOfInfants: 0.5 }, { assignedAgent: '' }]) {
      response = await post('', { ...valid, ...invalid });
      assert.equal(response.status, 400, JSON.stringify(invalid));
    }
    response = await post('/check-contacts', valid);
    assert.equal(response.status, 200);
    response = await post('', valid);
    assert.equal(response.status, 201);
    assert.equal(saved.email, 'new@example.com');
    assert.equal(saved.mobileNumber, '5551234567');
    // Recheck inside the create transaction catches a duplicate arising after the frontend precheck.
    records.push({ email: saved.email, mobileNumber: saved.mobileNumber });
    response = await post('', valid);
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors).sort(), ['email', 'mobileNumber']);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    Client.aggregate = original.aggregate;
    Client.db.transaction = original.transaction;
    Client.prototype.save = original.save;
    ClientCounter.findOneAndUpdate = original.counter;
    User.findById = original.agent;
    Client.findOne = original.clientFind;
    ClientAssignedItinerary.find = original.assignmentFind;
  }
});

test('form reports all invalid existing required fields together', async () => {
  const { createServer } = await import('../frontend/node_modules/vite/dist/node/index.js');
  const vite = await createServer({
    root: require('node:path').resolve(__dirname, '../frontend'),
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { invalidClientFields } = await vite.ssrLoadModule('/src/pages/admin/AddClient.jsx');
    const invalid = new Set(['email', 'numberOfChildren']);
    const form = { elements: { namedItem: (name) => ({ checkValidity: () => !invalid.has(name) }) } };
    assert.deepEqual(invalidClientFields(form, { fullName: '  ', mobileNumber: '---' }),
      ['Full Name', 'Email Address', 'Mobile Number', 'Number of Children']);
    assert.deepEqual(invalidClientFields({ elements: { namedItem: () => ({ checkValidity: () => true }) } },
      { fullName: 'Client', mobileNumber: '1234567890' }), []);
    invalid.clear();
    const valid = { fullName: 'Client', mobileNumber: '0123456789', alternateNumber: '' };
    for (const number of ['123456789', '12345678901', '12345678901'.repeat(20), '12345 67890']) {
      assert.deepEqual(invalidClientFields(form, { ...valid, mobileNumber: number }), ['Mobile Number']);
      assert.deepEqual(invalidClientFields(form, { ...valid, alternateNumber: number }), ['Alternate Mobile Number']);
    }
    assert.deepEqual(invalidClientFields(form, { ...valid, mobileNumber: '' }), ['Mobile Number']);
    assert.deepEqual(invalidClientFields(form, valid), []);
    assert.deepEqual(invalidClientFields(form, { ...valid, alternateNumber: ' 0987654321 ' }), []);
  } finally { await vite.close(); }
});

test('registration validates and normalizes account email before checking duplicates', async (t) => {
  const findUser = t.mock.method(User, 'findOne', async () => null);
  const createUser = t.mock.method(User, 'create', async () => {
    throw Object.assign(new Error('Duplicate email'), { code: 11000, keyPattern: { email: 1 } });
  });
  const response = { status(code) { this.statusCode = code; return this; }, json() { return this; } };
  const registration = { name: 'Test User', password: 'test-password' };

  await registerUser({ body: { ...registration, email: 'bad@address' } }, response);
  assert.equal(response.statusCode, 400);
  assert.equal(findUser.mock.callCount(), 0);

  await registerUser({ body: { ...registration, email: ' Test@Example.COM ' } }, response);
  assert.equal(response.statusCode, 409);
  assert.deepEqual(findUser.mock.calls[0].arguments, [{ email: 'test@example.com' }]);
  assert.equal(createUser.mock.calls[0].arguments[0].email, 'test@example.com');
});

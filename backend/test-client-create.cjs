const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const Client = require('./src/models/Client');
const ClientCounter = require('./src/models/ClientCounter');
const User = require('./src/models/User');
const { createClient, checkClientContacts } = require('./src/controllers/clientController');

test('client precheck and create validate fields and normalized duplicate contacts', async () => {
  const original = { aggregate: Client.aggregate, transaction: Client.db.transaction, save: Client.prototype.save,
    counter: ClientCounter.findOneAndUpdate, agent: User.findById };
  const records = [{ email: '  Existing@Example.COM ', mobileNumber: '+91 (987) 654-3210' }];
  let saved;
  Client.aggregate = (pipeline) => {
    const projected = pipeline[0].$project;
    const email = projected.email.$eq[1].$literal;
    const mobile = projected.mobileNumber.$eq[1];
    const duplicates = { email: records.some((record) => record.email.trim().toLowerCase() === email),
      mobileNumber: records.some((record) => record.mobileNumber.replace(/\D/g, '') === mobile) };
    const result = duplicates.email || duplicates.mobileNumber ? [duplicates] : [];
    return { session: async () => result, then: (resolve, reject) => Promise.resolve(result).then(resolve, reject) };
  };
  Client.db.transaction = async (callback) => callback({});
  ClientCounter.findOneAndUpdate = async () => ({ sequence: 123 });
  User.findById = async () => ({ _id: '507f1f77bcf86cd799439011' });
  Client.prototype.save = async function () { saved = this.toObject(); return this; };
  const app = express();
  app.use(express.json());
  app.post('/clients/check-contacts', checkClientContacts);
  app.post('/clients', createClient);
  const server = await new Promise((resolve) => { const instance = app.listen(0, () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}/clients`;
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const valid = { fullName: 'Test User', email: ' New@Example.com ', mobileNumber: ' +1 (555) 123-4567 ',
    numberOfAdults: 1, numberOfChildren: 0, numberOfInfants: 0, assignedAgent: '507f1f77bcf86cd799439011' };
  try {
    let response = await post('/check-contacts', { email: ' EXISTING@example.com ', mobileNumber: '+91 987-654-3210' });
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors).sort(), ['email', 'mobileNumber']);
    response = await post('', { ...valid, email: ' EXISTING@example.com ' });
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors), ['email']);
    response = await post('', { ...valid, mobileNumber: '+91 987 654 3210' });
    assert.equal(response.status, 409);
    assert.deepEqual(Object.keys((await response.json()).errors), ['mobileNumber']);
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
    assert.equal(saved.mobileNumber, '+1 (555) 123-4567');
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
  }
});

test('form reports all invalid existing required fields together', async () => {
  const { createServer } = await import('../frontend/node_modules/vite/dist/node/index.js');
  const vite = await createServer({ root: require('node:path').resolve(__dirname, '../frontend'), server: { middlewareMode: true } });
  try {
    const { invalidClientFields } = await vite.ssrLoadModule('/src/pages/admin/AddClient.jsx');
    const invalid = new Set(['email', 'numberOfChildren']);
    const form = { elements: { namedItem: (name) => ({ checkValidity: () => !invalid.has(name) }) } };
    assert.deepEqual(invalidClientFields(form, { fullName: '  ', mobileNumber: '---' }),
      ['Full Name', 'Email Address', 'Mobile Number', 'Number of Children']);
    assert.deepEqual(invalidClientFields({ elements: { namedItem: () => ({ checkValidity: () => true }) } },
      { fullName: 'Client', mobileNumber: '123' }), []);
  } finally { await vite.close(); }
});

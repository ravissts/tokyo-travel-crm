const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const Client = require('./src/models/Client');
const ClientAssignedItinerary = require('./src/models/ClientAssignedItinerary');
const Counter = require('./src/models/ClientCounter');
const User = require('./src/models/User');
const Hotel = require('./src/models/Hotel');
const Transportation = require('./src/models/Transportation');
const Voucher = require('./src/models/Voucher');
const client = require('./src/controllers/clientController');
const hotel = require('./src/controllers/hotelController');
const transport = require('./src/controllers/transportationController');
const voucher = require('./src/controllers/voucherController');
const backend = require('./src/utils/phoneNumber');

const id = '507f1f77bcf86cd799439011';
const clientData = { fullName: 'Client', email: 'test@example.com', mobileNumber: '1234567890', alternateNumber: '',
  numberOfAdults: 1, numberOfChildren: 0, numberOfInfants: 0, assignedAgent: id };
const hotelData = { hotelName: 'Hotel', address: 'Address', contactNumber: '', images: [] };
const transportData = { transportationName: 'Transfer', transportationType: 'Bus', vehicleType: 'Bus', seatingCapacity: 1, defaultPrice: 0, supplierContact: '' };
const voucherData = { hotelName: 'Hotel', hotelAddress: 'Address', hotelPhone: '1234567890', hotelEmail: '', bookingReference: 'AB', leadGuest: 'Guest',
  checkIn: '2026-01-01', checkOut: '2026-01-02', adults: 1, children: 0, infants: 0,
  guests: [{ id: 1, fullName: 'Guest', type: 'adult' }], rooms: [{ guestIds: [1], category: 'Standard', mealType: 'Breakfast' }] };

test('frontend and backend apply the same required and optional phone rule', async () => {
  const frontend = await import('../frontend/src/utils/phoneNumber.js');
  for (const value of ['123456789', '12345678901', '12345678901234567890', '123 4567890', '+1234567890', '123456789a']) {
    assert.equal(frontend.isValidPhoneNumber(value, true), false, value);
    assert.equal(backend.isValidPhoneNumber(value, true), false, value);
  }
  for (const value of ['1234567890', ' 1234567890 ']) {
    assert.equal(frontend.isValidPhoneNumber(value, true), true);
    assert.equal(backend.isValidPhoneNumber(value, true), true);
  }
  assert.equal(frontend.isValidPhoneNumber('', false), true);
  assert.equal(backend.isValidPhoneNumber('', false), true);
  assert.equal(frontend.isValidPhoneNumber('   ', false), true);
  assert.equal(backend.isValidPhoneNumber('   ', false), true);
  assert.equal(frontend.isValidPhoneNumber('', true), false);
  assert.equal(backend.isValidPhoneNumber('', true), false);
});

test('hotel phone validation accepts Japanese formats on both frontend and backend', async () => {
  const frontend = await import('../frontend/src/utils/phoneNumber.js');
  for (const validator of [frontend.isValidHotelPhoneNumber, backend.isValidHotelPhoneNumber]) {
    for (const number of ['03-1234-5678', '+81 3 1234 5678', '09012345678', '+81 90 1234 5678', '0120-123-456', '0800-123-4567', '050-1234-5678', '1234567890']) {
      assert.equal(validator(number, true), true, number);
    }
    for (const number of ['+81 03-1234-5678', '+81 90 1234 567', '+82 90 1234 5678', '090-1234-abcd']) {
      assert.equal(validator(number), false, number);
    }
    assert.equal(validator(''), true);
    assert.equal(validator('', true), false);
  }
});

test('phone input rejects extra digits and formatted edits without committing a partial value', async () => {
  const { phoneInputProps, phoneNumberMessage } = await import('../frontend/src/utils/phoneNumber.js');
  let value = '';
  let validationMessage = '';
  let reportedMessage = '';
  const input = {
    setCustomValidity: (message) => { validationMessage = message; },
    reportValidity: () => { reportedMessage = validationMessage; },
  };
  const { onChange } = phoneInputProps(({ currentTarget }) => { value = currentTarget.value; });
  const change = (next) => {
    input.value = next;
    onChange({ currentTarget: input });
  };

  change('012345678901');
  assert.equal(value, '');
  assert.equal(reportedMessage, phoneNumberMessage);
  change('012345678');
  assert.equal(value, '012345678');
  assert.equal(validationMessage, '');
  change('0123456789');
  assert.equal(value, '0123456789');
  for (const invalid of ['01234567890', '01234567890123456789', '01234 56789', '012345678a']) {
    change(invalid);
    assert.equal(value, '0123456789');
    assert.equal(validationMessage, phoneNumberMessage);
  }
  change('');
  assert.equal(value, '');
  assert.equal(validationMessage, '');
});

test('client, hotel, transportation and voucher create and update APIs reject invalid numbers', async () => {
  const original = { transaction: Client.db.transaction, aggregate: Client.aggregate, clientSave: Client.prototype.save, clientFind: Client.findOne,
    assignmentFind: ClientAssignedItinerary.find,
    counter: Counter.findOneAndUpdate, user: User.findById, hotelSave: Hotel.prototype.save, hotelFind: Hotel.findOne,
    transportCreate: Transportation.create, transportFind: Transportation.findById, voucherCreate: Voucher.create, voucherFind: Voucher.findById };
  Client.db.transaction = async callback => callback({});
  Client.aggregate = () => ({ session: async () => [], then: (resolve, reject) => Promise.resolve([]).then(resolve, reject) });
  Client.findOne = () => ({ session: async () => new Client(clientData) });
  ClientAssignedItinerary.find = () => ({ select: () => ({ sort: () => ({ lean: async () => [] }) }) });
  Client.prototype.save = async function () { return this; };
  Counter.findOneAndUpdate = async () => ({ sequence: 1 });
  User.findById = async () => ({});
  Hotel.prototype.save = async function () { return this; };
  Hotel.findOne = async () => new Hotel(hotelData);
  Transportation.create = async fields => fields;
  Transportation.findById = async () => ({ ...transportData, vehicleImages: [], save: async () => {} });
  Voucher.create = async fields => ({ toObject: () => fields });
  Voucher.findById = async () => { let state = { ...voucherData, hotelPhone: '(123) 456-7890', __v: 0 }; return {
    get __v() { return state.__v; }, toObject: () => state, set: data => { state = { ...state, ...data }; }, save: async () => {},
  }; };
  const app = express(); app.use(express.json());
  app.use((req, _res, next) => { req.user = { _id: id }; next(); });
  app.post('/clients/check', client.checkClientContacts); app.post('/clients', client.createClient); app.patch('/clients/:id', client.updateClient);
  app.post('/hotels', hotel.createHotel); app.patch('/hotels/:id', hotel.updateHotel);
  app.post('/transport', transport.createTransportation); app.patch('/transport/:id', transport.updateTransportation);
  app.post('/vouchers', voucher.createVoucher); app.patch('/vouchers/:id', voucher.updateVoucher);
  const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = (method, url, body) => fetch(base + url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const endpoints = [
      ['POST', '/clients', clientData, 'mobileNumber'], ['POST', '/clients', clientData, 'alternateNumber'],
      ['PATCH', '/clients/' + id, {}, 'mobileNumber'], ['PATCH', '/clients/' + id, {}, 'alternateNumber'],
      ['POST', '/hotels', hotelData, 'contactNumber'], ['PATCH', '/hotels/' + id, {}, 'contactNumber'],
      ['POST', '/transport', transportData, 'supplierContact'], ['PATCH', '/transport/' + id, {}, 'supplierContact'],
      ['POST', '/vouchers', voucherData, 'hotelPhone'], ['PATCH', '/vouchers/' + id, { __v: 0 }, 'hotelPhone'],
    ];
    for (const [method, url, baseBody, field] of endpoints) {
      for (const number of ['123456789', '12345678901', '12345678901234567890', '123 4567890', '123456789a']) {
        const response = await send(method, url, { ...baseBody, [field]: number });
        assert.equal(response.status, 400, `${method} ${url} ${field} ${number}`);
        assert.match((await response.json()).message, /10 digits/);
      }
    }
    for (const method of ['POST', 'PATCH']) {
      const url = '/transport' + (method === 'PATCH' ? '/' + id : '');
      for (const details of [{ driverContactNumber: '12345678901' }, JSON.stringify({ driverContactNumber: '123456789' })]) {
        const response = await send(method, url, { ...transportData, details });
        assert.equal(response.status, 400); assert.match((await response.json()).message, /Driver Contact Number/);
      }
    }
    let response = await send('POST', '/clients', clientData); assert.equal(response.status, 201);
    response = await send('POST', '/clients', { ...clientData, alternateNumber: '0987654321' }); assert.equal(response.status, 201);
    response = await send('POST', '/hotels', { ...hotelData, contactNumber: ' 1234567890 ' }); assert.equal(response.status, 201);
    response = await send('POST', '/hotels', hotelData); assert.equal(response.status, 201);
    response = await send('POST', '/transport', transportData); assert.equal(response.status, 201);
    response = await send('POST', '/transport', { ...transportData, supplierContact: '1234567890', details: { driverContactNumber: '0987654321' } }); assert.equal(response.status, 201);
    response = await send('POST', '/vouchers', voucherData); assert.equal(response.status, 201);
    for (const number of ['03-1234-5678', '+81 90 1234 5678']) {
      response = await send('POST', '/hotels', { ...hotelData, contactNumber: number });
      assert.equal(response.status, 201);
      assert.equal((await response.json()).hotel.contactNumber, number);
      response = await send('PATCH', '/hotels/' + id, { contactNumber: number });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).hotel.contactNumber, number);
      response = await send('POST', '/vouchers', { ...voucherData, hotelPhone: number });
      assert.equal(response.status, 201);
      assert.equal((await response.json()).voucher.hotelPhone, number);
      response = await send('PATCH', '/vouchers/' + id, { __v: 0, hotelPhone: number });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).voucher.hotelPhone, number);
    }
    response = await send('PATCH', '/vouchers/' + id, { __v: 0, hotelPhone: '1234567890' }); assert.equal(response.status, 200);
    response = await send('PATCH', '/vouchers/' + id, { __v: 0, leadGuest: 'Updated Guest' });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).voucher.hotelPhone, '(123) 456-7890');
    for (const number of ['', '0987654321']) {
      response = await send('PATCH', '/hotels/' + id, { contactNumber: number }); assert.equal(response.status, 200);
      response = await send('PATCH', '/transport/' + id, { supplierContact: number }); assert.equal(response.status, 200);
      response = await send('PATCH', '/clients/' + id, { alternateNumber: number }); assert.equal(response.status, 200);
      assert.equal((await response.json()).client.alternateNumber, number);
    }
    response = await send('PATCH', '/clients/' + id, { mobileNumber: ' 0123456789 ' }); assert.equal(response.status, 200);
    assert.equal((await response.json()).client.mobileNumber, '0123456789');
    response = await send('PATCH', '/clients/' + id, { mobileNumber: '' }); assert.equal(response.status, 400);
    for (const [method, url, body] of [
      ['POST', '/hotels', { ...hotelData, email: 'invalid@address' }],
      ['PATCH', '/hotels/' + id, { email: 'first..last@example.com' }],
      ['POST', '/vouchers', { ...voucherData, hotelEmail: 'invalid@address' }],
      ['PATCH', '/vouchers/' + id, { __v: 0, hotelEmail: 'first..last@example.com' }],
    ]) {
      response = await send(method, url, body);
      assert.equal(response.status, 400);
      assert.match((await response.json()).message, /email/i);
    }
    response = await send('POST', '/hotels', { ...hotelData, contactNumber: '1234567890', email: 'hotel@example.com' });
    assert.equal(response.status, 201);
    response = await send('POST', '/vouchers', { ...voucherData, hotelEmail: 'hotel@example.com' });
    assert.equal(response.status, 201);
    response = await send('POST', '/clients/check', { email: clientData.email, mobileNumber: '1234567890' }); assert.equal(response.status, 200);
    response = await send('POST', '/clients/check', { email: clientData.email, mobileNumber: '12345678901' }); assert.equal(response.status, 400);
  } finally {
    await new Promise(resolve => server.close(resolve));
    Client.db.transaction = original.transaction; Client.aggregate = original.aggregate; Client.prototype.save = original.clientSave; Client.findOne = original.clientFind;
    ClientAssignedItinerary.find = original.assignmentFind;
    Counter.findOneAndUpdate = original.counter; User.findById = original.user; Hotel.prototype.save = original.hotelSave; Hotel.findOne = original.hotelFind;
    Transportation.create = original.transportCreate; Transportation.findById = original.transportFind;
    Voucher.create = original.voucherCreate; Voucher.findById = original.voucherFind;
  }
});

test('multipart client, hotel and transportation routes reject invalid phones before saving or uploading', async () => {
  const jwt = require('jsonwebtoken');
  const originalUser = User.findById;
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'temporary-phone-test-secret';
  User.findById = async () => ({ role: 'ADMIN' });
  const app = require('./src/app');
  const server = await new Promise(resolve => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { Authorization: 'Bearer ' + jwt.sign({ id }, process.env.JWT_SECRET) };
  try {
    const clientForm = new FormData();
    clientForm.append('clientData', JSON.stringify({ mobileNumber: '12345678901' }));
    clientForm.append('heroImage', new Blob(['image'], { type: 'image/png' }), 'hero.png');
    let response = await fetch(base + '/api/clients/' + id, { method: 'PATCH', headers, body: clientForm });
    assert.equal(response.status, 400); assert.match((await response.json()).message, /10 digits/);
    const hotelForm = new FormData();
    hotelForm.append('hotelName', 'Hotel'); hotelForm.append('address', 'Address'); hotelForm.append('contactNumber', '123456789');
    response = await fetch(base + '/api/hotels', { method: 'POST', headers, body: hotelForm });
    assert.equal(response.status, 400); assert.match((await response.json()).message, /10 digits/);
    const transportForm = new FormData();
    transportForm.append('details', JSON.stringify({ driverContactNumber: '12345678901' }));
    response = await fetch(base + '/api/transportations', { method: 'POST', headers, body: transportForm });
    assert.equal(response.status, 400); assert.match((await response.json()).message, /10 digits/);
  } finally {
    await new Promise(resolve => server.close(resolve));
    User.findById = originalUser;
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
  }
});

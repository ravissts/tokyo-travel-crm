const assert = require("node:assert/strict");
const test = require("node:test");
const { Types } = require("mongoose");
const Client = require("./src/models/Client");
const ClientAssignedItinerary = require("./src/models/ClientAssignedItinerary");
const Itinerary = require("./src/models/Itinerary");
const { getClientReport, getPublicClientReport } = require("./src/controllers/clientShareController");

function setup(t, masterStatuses) {
  const client = { _id: new Types.ObjectId(), clientId: "CL-00004" };
  const assignments = masterStatuses.map((_, index) => ({
    _id: new Types.ObjectId(),
    clientId: client._id,
    masterItineraryId: new Types.ObjectId(),
    itineraryName: "Client itinerary " + (index + 1),
    days: [{ dayNumber: 1, dayTitle: "Client-specific day" }],
    revision: 2,
  }));

  t.mock.method(Client.collection, "findOne", async () => ({ ...client }));
  t.mock.method(ClientAssignedItinerary.collection, "find", (filter, { projection }) => {
    assert.deepEqual(filter, { clientId: client._id });
    return {
      toArray: async () => assignments.map((assignment) =>
        Object.fromEntries(Object.entries(assignment).filter(([field]) => projection[field] !== 0))),
    };
  });
  const findMasters = t.mock.method(Itinerary.collection, "find", (filter, { projection }) => {
    assert.deepEqual(filter, {
      _id: { $in: assignments.map(({ masterItineraryId }) => masterItineraryId) },
      isDeleted: { $ne: true },
    });
    assert.deepEqual(projection, { _id: 1 });
    return {
      toArray: async () => assignments.flatMap(({ masterItineraryId }, index) =>
        masterStatuses[index] === "existing" ? [{ _id: masterItineraryId }] : []),
    };
  });

  const res = {
    set() {},
    json(payload) { return payload; },
  };
  return {
    assignments,
    findMasters,
    loadPublic: () => getPublicClientReport({ params: { clientCode: client.clientId } }, res),
    loadAdmin: () => getClientReport({ params: { id: client._id.toString() } }, res),
  };
}

test("public report keeps the snapshot when its master exists", async (t) => {
  const { assignments, findMasters, loadPublic } = setup(t, ["existing"]);
  const result = await loadPublic();
  const { _id, itineraryName, days } = assignments[0];
  assert.equal(result.success, true);
  assert.deepEqual(result.data.itineraries, [{ _id, itineraryName, days }]);
  assert.equal(findMasters.mock.callCount(), 1);
});

test("public report excludes the snapshot when its master was deleted", async (t) => {
  const { findMasters, loadPublic } = setup(t, ["missing"]);
  const result = await loadPublic();
  assert.equal(result.success, true);
  assert.deepEqual(result.data.itineraries, []);
  assert.equal(findMasters.mock.callCount(), 1);
});

test("public report checks all masters in one query and keeps valid assignments in order", async (t) => {
  const { assignments, findMasters, loadPublic } = setup(t, ["existing", "missing", "deleted", "existing"]);
  const { data } = await loadPublic();
  assert.deepEqual(data.itineraries.map(({ _id }) => _id), [assignments[0]._id, assignments[3]._id]);
  assert.equal(findMasters.mock.callCount(), 1);
});

test("public report returns the client and an empty list when no assignments are valid", async (t) => {
  const { loadPublic } = setup(t, ["missing", "deleted"]);
  const { success, data } = await loadPublic();
  assert.equal(success, true);
  assert.equal(data.client.clientId, "CL-00004");
  assert.deepEqual(data.itineraries, []);
});

test("public report skips the master lookup when the client has no assignments", async (t) => {
  const { findMasters, loadPublic } = setup(t, []);
  const { data } = await loadPublic();
  assert.deepEqual(data.itineraries, []);
  assert.equal(findMasters.mock.callCount(), 0);
});

test("admin client report still returns saved snapshots without a master lookup", async (t) => {
  const { assignments, findMasters, loadAdmin } = setup(t, ["missing"]);
  const { data } = await loadAdmin();
  const { _id, itineraryName, days } = assignments[0];
  assert.deepEqual(data.itineraries, [{ _id, itineraryName, days }]);
  assert.equal(findMasters.mock.callCount(), 0);
});

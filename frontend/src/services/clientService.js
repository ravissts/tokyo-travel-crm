


import api from "./api";

export const checkClientContacts = async (contacts) => {
  const { data } = await api.post("/clients/check-contacts", contacts);
  return data;
};

// Create Client
export const createClient = async (clientData) => {
  const { data } = await api.post("/clients", clientData);
  return data;
};

// Get All Clients
export const getClients = async (params = {}) => {
  const { data } = await api.get("/clients", { params });
  return data;
};

// Get Single Client
export const getClientById = async (id) => {
  const { data } = await api.get(`/clients/${id}`);
  return data;
};

export const getClientReport = async (id) =>
  (await api.get(`/clients/${encodeURIComponent(id)}/report`)).data.data;

export const createClientShare = async (id) =>
  (await api.post(`/clients/${encodeURIComponent(id)}/share`)).data.token;

export const getSharedClient = async (token, signal) =>
  (await api.get("/client-share", { headers: { "X-Client-Share-Token": token }, signal })).data.data;

// Update Client
export const updateClient = async (id, clientData) => {
  const config = clientData instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined;
  const { data } = await api.patch(`/clients/${id}`, clientData, config);
  return data;
};

export const assignClientItinerary = async (id, itineraryId) => {
  const { data } = await api.post(`/clients/${encodeURIComponent(id)}/itineraries`, { itineraryId });
  return data;
};

export const prepareLegacyItineraryForEdit = async (clientId, masterId) => {
  let itineraries;
  try {
    ({ itineraries } = await assignClientItinerary(clientId, masterId));
  } catch (error) {
    if (error.response?.status !== 409) throw error;
    const { client } = await getClientById(clientId);
    itineraries = client.itineraries;
  }
  const assignment = itineraries.find((item) => item.masterItineraryId === masterId && item.assignmentId);
  if (!assignment) throw new Error("Unable to open the assigned itinerary.");
  return { assignment, itineraries };
};

const assignedItineraryPath = (clientId, assignmentId) =>
  `/clients/${encodeURIComponent(clientId)}/itineraries/${encodeURIComponent(assignmentId)}`;

export const getClientItinerary = async (clientId, assignmentId, params) => {
  const { data } = await api.get(assignedItineraryPath(clientId, assignmentId), { params });
  return data;
};

export const updateClientItinerary = async (clientId, assignmentId, body) => {
  const config = body instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined;
  const { data } = await api.patch(assignedItineraryPath(clientId, assignmentId), body, config);
  return data;
};

// Delete Client
export const deleteClient = async (id) => {
  const { data } = await api.delete(`/clients/${id}`);
  return data;
};

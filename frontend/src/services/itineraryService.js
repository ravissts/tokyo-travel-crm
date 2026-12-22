
import api from "./api";

// Create Itinerary
export const createItinerary = async (itineraryData) => {
  const config = itineraryData instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined;
  const { data } = await api.post("/itineraries", itineraryData, config);
  return data;
};

// Get All Itineraries
export const getItineraries = async (params = {}) => {
  const { data } = await api.get("/itineraries", { params });
  return data;
};

// Get Single Itinerary
export const getItineraryById = async (id) => {
  const { data } = await api.get(`/itineraries/${id}`);
  return data;
};

// Update Itinerary
export const updateItinerary = async (id, itineraryData) => {
  const config = itineraryData instanceof FormData ? { headers: { "Content-Type": undefined } } : undefined;
  const { data } = await api.patch(`/itineraries/${id}`, itineraryData, config);
  return data;
};

// Delete Itinerary
export const deleteItinerary = async (id) => {
  const { data } = await api.delete(`/itineraries/${id}`);
  return data;
};

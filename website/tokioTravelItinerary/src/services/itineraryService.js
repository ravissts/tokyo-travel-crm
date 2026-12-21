
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5001/api" : "/api");

export const fetchSharedClient = async (clientCode) => {
  const response = await axios.get(
    `${API_URL}/clients/public/${encodeURIComponent(clientCode)}`
  );

  return response.data;
};

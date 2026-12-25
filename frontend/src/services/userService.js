
import api from "./api";

// Get All Admin Users
export const getAllAdmins = async () => {
  const { data } = await api.get("/users/admins");
  return data;
};

export const changePassword = async ({ currentPassword, newPassword }) => {
  const { data } = await api.patch("/users/change-password", { currentPassword, newPassword });
  return data;
};

export const createAdmin = async ({ name, email, password }) => {
  const { data } = await api.post("/users/admins", { name, email, password });
  return data;
};

export const updateAdmin = async (id, { name, email, password }) => {
  const { data } = await api.patch(`/users/admins/${id}`, { name, email, password });
  return data;
};

export const deleteAdmin = async (id) => {
  const { data } = await api.delete(`/users/admins/${id}`);
  return data;
};


import { BrowserRouter, Routes, Route, Navigate, Outlet, useMatch } from "react-router-dom";
import WhatsAppWidget from "./components/layout/WhatsAppWidget";

import AdminLogin from "./pages/auth/AdminLogin";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Settings, { AdminManagement, UpdatePassword } from "./pages/admin/Settings";
import Clients from "./pages/admin/Clients";
import AddClient from "./pages/admin/AddClient";
import ClientDetails from "./pages/admin/ClientDetails";
import EditClient from "./pages/admin/EditClient";
import ItineraryList from "./pages/admin/ItineraryList";
import CreateItinerary from "./pages/admin/CreateItinerary";
import ItineraryDetails from "./pages/admin/ItineraryDetails";
import Hotels from "./pages/admin/Hotels";
import AddHotel from "./pages/admin/AddHotel";
import EditHotel from "./pages/admin/EditHotel";
import HotelDetails from "./pages/admin/HotelDetails";
import MealPlans from "./pages/admin/MealPlans";
import AddMealPlan from "./pages/admin/AddMealPlan";
import EditMealPlan from "./pages/admin/EditMealPlan";
import Transportations from "./pages/admin/Transportations";
import AddTransportation from "./pages/admin/AddTransportation";
import EditTransportation from "./pages/admin/EditTransportation";
import TransportationDetails from "./pages/admin/TransportationDetails";
import Vouchers from "./pages/admin/vouchers/Vouchers";
import VoucherForm from "./pages/admin/vouchers/VoucherForm";
import VoucherDetails from "./pages/admin/vouchers/VoucherDetails";

function AdminItineraryRoutes() {
  const token = sessionStorage.getItem("token");
  try {
    const user = JSON.parse(sessionStorage.getItem("user") ?? "null");
    if (token && user?.role === "ADMIN") return <Outlet />;
  } catch {
    // A malformed session requires signing in again.
  }
  return <Navigate to="/admin/login" replace />;
}

function GlobalWhatsAppWidget() {
  return useMatch("/share/client") ? null : <WhatsAppWidget />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/admin/login" replace />} />

        <Route path="/admin/login" element={<AdminLogin />} />

        <Route path="/admin/dashboard" element={<AdminDashboard />} />

        <Route path="/admin/clients" element={<Clients />} />

        <Route path="/admin/clients/add" element={<AddClient />} />

        <Route path="/admin/clients/:id" element={<ClientDetails />} />
        <Route path="/share/client" element={<ClientDetails shared />} />

        <Route path="/admin/clients/:id/edit" element={<EditClient />} />

        <Route element={<AdminItineraryRoutes />}>
          <Route path="/admin/settings" element={<Settings />}>
            <Route index element={<Navigate to="admin-management" replace />} />
            <Route path="admin-management" element={<AdminManagement />} />
            <Route path="update-password" element={<UpdatePassword />} />
          </Route>
          <Route path="/admin/itineraries" element={<ItineraryList />} />
          <Route path="/admin/itineraries/create" element={<CreateItinerary />} />
          <Route path="/admin/itineraries/:id/edit" element={<CreateItinerary />} />
          <Route path="/admin/itineraries/:id" element={<ItineraryDetails />} />
          <Route path="/admin/clients/:clientId/itineraries/:assignmentId/edit" element={<CreateItinerary />} />
          <Route path="/admin/e-vouchers" element={<Vouchers />} />
          <Route path="/admin/e-vouchers/add" element={<VoucherForm />} />
          <Route path="/admin/e-vouchers/:id" element={<VoucherDetails />} />
          <Route path="/admin/e-vouchers/:id/edit" element={<VoucherForm />} />
        </Route>

        <Route path="/admin/hotels" element={<Hotels />} />
        <Route path="/admin/hotels/add" element={<AddHotel />} />
        <Route path="/admin/hotels/:id" element={<HotelDetails />} />
        <Route path="/admin/hotels/:id/edit" element={<EditHotel />} />

        <Route path="/admin/meal-plans" element={<MealPlans />} />
        <Route path="/admin/meal-plans/add" element={<AddMealPlan />} />
        <Route path="/admin/meal-plans/:id/edit" element={<EditMealPlan />} />

        <Route path="/admin/transportations" element={<Transportations />} />
        <Route path="/admin/transportations/add" element={<AddTransportation />} />
        <Route path="/admin/transportations/:id" element={<TransportationDetails />} />
        <Route path="/admin/transportations/:id/edit" element={<EditTransportation />} />
      </Routes>
      <GlobalWhatsAppWidget />
    </BrowserRouter>
  );
}

export default App;


import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Users,
  CalendarDays,
  FileText,
} from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";
import { getClientById, getSharedClient } from "../../services/clientService";
import ClientAssignedItineraries from "./itinerary/ClientAssignedItineraries";

const contentClass =
  "mx-auto! grid w-full max-w-5xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!";
const cardClass =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!";
const backClass =
  "inline-flex min-h-11 w-fit items-center gap-2 rounded-lg text-sm font-semibold text-[#063d54] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#063d54]";
const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#063d54] px-4! py-2.5! text-sm font-semibold text-white transition-colors hover:bg-[#0d546a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54]";

function ClientDetails({ shared = false }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const { hash } = useLocation();
  const key = shared ? hash.slice(1) : id;

  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const request = shared
      ? key ? getSharedClient(key, controller.signal) : Promise.reject(new Error("This share link is invalid or expired."))
      : getClientById(key);
    request.then((response) => {
      const clientData = response.client || response.data?.client || response.data;
      if (!clientData) {
        throw new Error("Client details not found.");
      }
      if (!controller.signal.aborted) setResult({ key, client: clientData, itineraries: response.itineraries });
    }).catch((err) => {
      if (!controller.signal.aborted) {
        setResult({ key, error: err.response?.data?.message || err.message || "Failed to load client details." });
      }
    });
    return () => controller.abort();
  }, [key, shared, retry]);

  const current = result?.key === key ? result : null;
  const client = current?.client;
  const error = current?.error;
  const fetchClientDetails = () => {
    setResult(null);
    setRetry((value) => value + 1);
  };

  const statusLabels = {
    NEW_ENQUIRY: "New Enquiry",
    INTERESTED: "Interested",
    QUOTED: "Quoted",
    CONFIRMED: "Confirmed",
    CANCELLED: "Cancelled",
  };

  const statusColors = {
    NEW_ENQUIRY: "bg-blue-50 text-blue-700",
    INTERESTED: "bg-purple-50 text-purple-700",
    QUOTED: "bg-orange-50 text-orange-700",
    CONFIRMED: "bg-green-50 text-green-700",
    CANCELLED: "bg-red-50 text-red-700",
  };

  const infoItem = (label, value, icon) => (
    <div className="flex min-w-0 items-start gap-2.5">
      <div aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#E9F6F9] text-[#063d54]">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-600">{label}</p>

        <p className="mt-1! wrap-anywhere text-sm font-semibold leading-5 text-slate-800">
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );

  const formatDate = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Loading
  if (!current) {
    return (
      <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
        {!shared && <AdminSidebar dashboard />}

        <div className="min-w-0 flex-1">
          {!shared && <AdminHeader dashboard />}

          <main className={contentClass}>
            <p role="status" className={`${cardClass} py-10! text-center text-sm text-slate-600`}>
              Loading client details...
            </p>
          </main>
        </div>
      </div>
    );
  }

  // Error
  if (error || !client) {
    return (
      <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
        {!shared && <AdminSidebar dashboard />}

        <div className="min-w-0 flex-1">
          {!shared && <AdminHeader dashboard />}

          <main className={contentClass}>
            {!shared && <button
              onClick={() => navigate("/admin/clients")}
              className={backClass}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Clients
            </button>}

            <div className="rounded-2xl border border-red-200 bg-white px-4! py-8! text-center shadow-sm">
              <p role="alert" className="wrap-anywhere text-sm font-medium text-red-700">
                {error || "Client not found."}
              </p>

              <button
                onClick={fetchClientDetails}
                className={`${actionClass} mt-4!`}
              >
                Try Again
              </button>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const status = client.status || "NEW_ENQUIRY";

  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      {!shared && <AdminSidebar dashboard />}

      <div className="min-w-0 flex-1">
        {!shared && <AdminHeader dashboard />}

        <main className={contentClass}>
          {/* Header */}
          <div className="grid min-w-0 justify-items-start gap-3">
            {!shared && <button
              onClick={() => navigate("/admin/clients")}
              className={backClass}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Clients
            </button>}

            <div className="grid w-full min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6!">
              <div>
                <p className="wrap-anywhere text-sm text-slate-600">
                  {client.clientId}
                </p>

                <h2 className="mt-1! wrap-anywhere text-2xl font-bold tracking-tight text-[#063d54] sm:text-3xl">
                  {client.fullName}
                </h2>

                <p className="mt-1! text-sm leading-6 text-slate-600">
                  Client profile and travel information
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:max-w-56 sm:justify-end">
                <span
                  className={`max-w-full wrap-anywhere rounded-full px-3! py-1.5! text-xs font-semibold ${
                    statusColors[status] || "bg-gray-100 text-gray-700"
                  }`}
                >
                  {statusLabels[status] || status}
                </span>

              </div>
            </div>
          </div>

          {/* Personal Information */}
          <section className={cardClass}>
            <div className="mb-4! flex items-center gap-2.5 border-b border-slate-200 pb-3! sm:mb-5!">
              <User className="shrink-0 text-[#063d54]" size={21} aria-hidden="true" />

              <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                Personal Information
              </h3>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
              {infoItem("Full Name", client.fullName, <User size={18} />)}

              {infoItem("Email Address", client.email, <Mail size={18} />)}

              {infoItem(
                "Mobile Number",
                client.mobileNumber,
                <Phone size={18} />
              )}

              {infoItem(
                "Alternate Number",
                client.alternateNumber,
                <Phone size={18} />
              )}

              {infoItem("City", client.city, <MapPin size={18} />)}

              {infoItem("Address", client.address, <MapPin size={18} />)}
            </div>
          </section>

          {/* Travel Information */}
          <section className={cardClass}>
            <div className="mb-4! flex items-center gap-2.5 border-b border-slate-200 pb-3! sm:mb-5!">
              <Users className="shrink-0 text-[#063d54]" size={21} aria-hidden="true" />

              <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                Travel Information
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {[
                ["Adults", client.numberOfAdults],
                ["Children", client.numberOfChildren],
                ["Infants", client.numberOfInfants],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-xl bg-[#E9F6F9] p-2.5! sm:p-4!">
                  <p className="wrap-anywhere text-sm text-slate-600">{label}</p>

                  <p className="mt-1! wrap-anywhere text-xl font-bold text-[#063d54] tabular-nums sm:text-2xl">
                    {value ?? 0}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Assignment Information */}
          <section className={cardClass}>
            <h3 className="mb-4! border-b border-slate-200 pb-3! text-lg font-semibold tracking-tight text-[#063d54]">
              Assignment Information
            </h3>

            <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
              {infoItem(
                "Assigned Admin",
                client.assignedAgent?.name || "Not assigned",
                <User size={18} />
              )}

              {infoItem(
                "Created Date",
                formatDate(client.createdAt),
                <CalendarDays size={18} />
              )}
            </div>
          </section>

          {/* Special Requirements */}
          <section className={cardClass}>
            <div className="mb-4! flex items-center gap-2.5">
              <FileText className="shrink-0 text-[#063d54]" size={21} aria-hidden="true" />

              <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                Special Requirements
              </h3>
            </div>

            <p className="wrap-anywhere rounded-xl bg-slate-50 p-3! text-sm leading-6 whitespace-pre-wrap text-slate-700 sm:p-4!">
              {client.specialRequirements ||
                "No special requirements added."}
            </p>
          </section>

          {(shared || client._id === id) && <ClientAssignedItineraries key={client._id} clientId={client._id}
            client={client} providedItineraries={shared ? current.itineraries ?? [] : undefined}
            focusedHash={shared ? undefined : hash} />}
        </main>
      </div>
    </div>
  );
}

export default ClientDetails;

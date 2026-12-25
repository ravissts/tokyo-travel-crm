
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Eye,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
} from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader, { readAdminRange } from "../../components/layout/AdminHeader";
import {
  getClients,
  deleteClient,
  assignClientItinerary,
  getClientById,
  getClientItinerary,
} from "../../services/clientService";
import { getItineraries } from "../../services/itineraryService";
import { ItineraryForm } from "./CreateItinerary";
import ClientReportActions from "./ClientReportActions";

const itineraryName = (itinerary) => itinerary.itineraryName || itinerary.title || "Untitled itinerary";

function AssignedItineraryDialog({ client, assignmentId, onClose, onSaved }) {
  const dialog = useRef(null);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const clientId = client._id;
  const titleId = "edit-assigned-itinerary-" + assignmentId;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    let active = true;
    getClientItinerary(clientId, assignmentId).then(({ data }) => {
      if (active) setResult({ record: data });
    }).catch((error) => {
      if (active) setResult({ error: error.response?.data?.message || "Unable to load the assigned itinerary." });
    });
    return () => { active = false; };
  }, [clientId, assignmentId, retry]);

  const close = () => {
    dialog.current.close();
    onClose();
  };

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); close(); }}
      className="fixed inset-0 m-auto! max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-2xl bg-[#F5F7FA] p-4! shadow-xl backdrop:bg-slate-900/50 sm:p-6!">
      <header className="mb-4! flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="text-xl font-bold text-[#063d54]">Edit Assigned Itinerary</h2>
          <p className="wrap-anywhere text-sm text-slate-600">{client.fullName}</p>
        </div>
        <button type="button" aria-label="Close editor" onClick={close}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-[#063d54] hover:bg-slate-200">
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      {!result ? <p role="status">Loading itinerary details...</p> : result.error ? (
        <div className="grid gap-2">
          <p role="alert" className="text-sm text-red-700">{result.error}</p>
          <button type="button" className="w-fit text-sm font-semibold text-[#063d54] underline"
            onClick={() => { setResult(null); setRetry((value) => value + 1); }}>Try Again</button>
        </div>
      ) : (
        <ItineraryForm initial={result.record} clientId={clientId} assignmentId={assignmentId}
          includePackageDetails={false} showDateRange showAccommodation onSaved={onSaved} />
      )}
    </dialog>
  );
}

function ClientItineraries({ client, onAssigned, onUpdated }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState(null);
  const [selected, setSelected] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getItineraries().then(({ data }) => {
      if (active) setOptions(data ?? []);
    }).catch((requestError) => {
      if (!active) return;
      setOptions([]);
      setError(requestError.response?.data?.message || "Unable to load itineraries.");
    });
    return () => { active = false; };
  }, [open]);

  const assigned = client.itineraries ?? [];
  const assignedIds = new Set(assigned.map(({ masterItineraryId, _id }) => masterItineraryId ?? _id));
  const pickerId = "client-itinerary-" + client._id;
  const toggle = () => {
    setSelected("");
    setOptions(null);
    setError("");
    setNotice("");
    setOpen((value) => !value);
  };

  const assign = async () => {
    if (!selected || saving || assignedIds.has(selected)) return;
    setSaving(true);
    setError("");
    try {
      const { itineraries } = await assignClientItinerary(client._id, selected);
      onAssigned(client._id, itineraries);
      setOpen(false);
      setNotice("Itinerary assigned.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to assign the itinerary.");
    } finally {
      setSaving(false);
    }
  };

  const edit = async (itinerary) => {
    if (itinerary.assignmentId) {
      setEditingId(itinerary.assignmentId);
      return;
    }

    setOpening(true);
    setError("");
    const masterId = itinerary.masterItineraryId;
    try {
      let itineraries;
      try {
        ({ itineraries } = await assignClientItinerary(client._id, masterId));
      } catch (requestError) {
        if (requestError.response?.status !== 409) throw requestError;
        const { client: updatedClient } = await getClientById(client._id);
        itineraries = updatedClient.itineraries;
      }
      const assignment = itineraries.find((item) => item.masterItineraryId === masterId && item.assignmentId);
      if (!assignment) throw new Error("Unable to open the assigned itinerary.");
      onAssigned(client._id, itineraries);
      setEditingId(assignment.assignmentId);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to open the assigned itinerary.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="grid min-w-36 gap-2">
      {assigned.length > 0 && (
        <ul className="max-w-56 space-y-1 text-sm text-slate-700">
          {assigned.map((itinerary) => (
            <li key={itinerary._id} className="flex items-center gap-2">
              <span className="min-w-0 wrap-anywhere">{itineraryName(itinerary)}</span>
              {(itinerary.assignmentId || (itinerary.masterItineraryId && !itinerary.unavailable)) && (
                <button type="button" title="Edit Assigned Itinerary"
                  aria-label={"Edit " + itineraryName(itinerary) + " for " + client.fullName}
                  disabled={saving || opening} onClick={() => edit(itinerary)}
                  className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 disabled:opacity-50">
                  <Pencil size={14} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <button type="button" aria-expanded={open} aria-controls={open ? pickerId : undefined} disabled={saving}
        onClick={toggle} className="inline-flex min-h-9 w-fit items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cce3e9] bg-[#E9F6F9] px-2.5! text-xs font-semibold text-[#063d54] hover:bg-[#dceff4] disabled:opacity-50">
        <Plus size={15} aria-hidden="true" /> Add Itinerary
      </button>
      {open && (
        <div id={pickerId} className="grid max-w-56 gap-2">
          {options === null ? <p role="status" className="text-xs">Loading itineraries...</p> : options.length > 0 ? (
            <>
              <select aria-label={"Itinerary for " + client.fullName} value={selected} disabled={saving}
                onChange={(event) => { setSelected(event.target.value); setError(""); }}
                className="min-h-9 min-w-0 rounded-lg border border-slate-300 bg-white px-2! text-sm text-slate-800">
                <option value="">Select an itinerary</option>
                {options.map((itinerary) => (
                  <option key={itinerary._id} value={itinerary._id} disabled={assignedIds.has(itinerary._id)}>
                    {itineraryName(itinerary)}{assignedIds.has(itinerary._id) ? " (already assigned)" : ""}
                  </option>
                ))}
              </select>
              <button type="button" onClick={assign} disabled={!selected || saving || opening || assignedIds.has(selected)}
                className="min-h-9 w-fit rounded-lg bg-[#063d54] px-3! text-xs font-semibold text-white disabled:opacity-50">
                {saving ? "Assigning..." : "Assign"}
              </button>
            </>
          ) : !error && <p role="status" className="text-xs">No itineraries available.</p>}
        </div>
      )}
      {error && <p role="alert" className="max-w-56 text-xs text-red-700">{error}</p>}
      {notice && <p role="status" className="text-xs text-emerald-700">{notice}</p>}
      {editingId && (
        <AssignedItineraryDialog key={editingId} client={client} assignmentId={editingId}
          onClose={() => setEditingId(null)} onSaved={(record) => onUpdated(client._id, record)} />
      )}
    </div>
  );
}

function Clients() {
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [{ startDate, endDate }, setRange] = useState(readAdminRange);
  const latestRequest = useRef(0);
  const hasRange = startDate && endDate && startDate <= endDate;


  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const [totalPages, setTotalPages] = useState(1);

  const [stats, setStats] = useState({
    totalClients: 0,
    newEnquiries: 0,
    interested: 0,
    confirmed: 0,
  });

  const itemsPerPage = 5;

  const applyItineraries = (clientId, itineraries) => {
    setClients((current) => current.map((client) => client._id === clientId ? { ...client, itineraries } : client));
  };

  const applyItineraryUpdate = (clientId, record) => {
    setClients((current) => current.map((client) => client._id === clientId ? {
      ...client,
      itineraries: client.itineraries.map((itinerary) => itinerary.assignmentId === record._id
        ? { ...itinerary, itineraryName: record.itineraryName }
        : itinerary),
    } : client));
  };

  // Fetch Clients from Backend
  const fetchClients = useCallback(async (page = currentPage) => {
    const request = ++latestRequest.current;
    try {
      setLoading(true);
      setError("");

      const dates = {};
      if (hasRange) {
        const before = new Date(endDate + "T00:00:00");
        before.setDate(before.getDate() + 1);
        dates.createdFrom = new Date(startDate + "T00:00:00").toISOString();
        dates.createdBefore = before.toISOString();
      }

      const response = await getClients({
        ...dates,
        page,
        limit: itemsPerPage,
        search: search.trim(),
        status: statusFilter === "ALL" ? "" : statusFilter,
      });

      if (request !== latestRequest.current) return;
      setClients(response.clients || []);
      setTotalRecords(response.total || 0);
      setTotalPages(Math.max(1, response.totalPages || 1));

      // Dashboard Statistics
      if (response.stats) {
        setStats({
          totalClients: response.stats.totalClients || 0,
          newEnquiries: response.stats.newEnquiries || 0,
          interested: response.stats.interested || 0,
          confirmed: response.stats.confirmed || 0,
        });
      }
    } catch (err) {
      if (request !== latestRequest.current) return;
      console.error("Get Clients Error:", err);

      setError(
        err.response?.data?.message || "Failed to fetch clients."
      );
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [currentPage, search, statusFilter, hasRange, startDate, endDate]);

  // Fetch whenever the page or filters change
  useEffect(() => {
    fetchClients(currentPage);
  }, [fetchClients, currentPage]);

  // Delete Client
  const handleDeleteClient = async (client) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete ${client.fullName}?`
    );

    if (!confirmDelete) return;

    try {
      setDeletingId(client._id);

      await deleteClient(client._id);

      alert("Client deleted successfully!");

      // If the last client on this page is deleted,
      // move to the previous page.
      const nextPage =
        clients.length === 1 && currentPage > 1
          ? currentPage - 1
          : currentPage;

      setCurrentPage(nextPage);

      // Refresh immediately if page does not change.
      if (nextPage === currentPage) {
        await fetchClients(nextPage);
      }
    } catch (err) {
      console.error("Delete Client Error:", err);

      alert(
        err.response?.data?.message ||
          "Failed to delete client. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  };

  // Search Handler
  const handleSearchChange = (value) => {
    setSearch(value);
    setCurrentPage(1);
  };

  // Status Filter Handler
  const handleStatusChange = (value) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  // Status Style
  const getStatusStyle = (status) => {
    const styles = {
      NEW_ENQUIRY: "bg-blue-50 text-blue-700",
      INTERESTED: "bg-orange-50 text-orange-700",
      QUOTED: "bg-purple-50 text-purple-700",
      CONFIRMED: "bg-green-50 text-green-700",
      CANCELLED: "bg-red-50 text-red-700",
    };

    return styles[status] || "bg-gray-100 text-gray-600";
  };

  // Format Status
  const formatStatus = (status = "") => {
    return status.replace("_", " ");
  };

  // Format Date
  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const filteredTotal = loading ? "…" : error ? "Unavailable" : totalRecords;

  // Pagination Display
  const startItem =
    totalRecords === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;

  const endItem = Math.min(
    currentPage * itemsPerPage,
    totalRecords
  );

  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      <AdminSidebar dashboard />

      <div className="min-w-0 flex-1">
        <AdminHeader dashboard onRangeChange={(range) => {
          setRange(range);
          setCurrentPage(1);
        }} />

        <main className="mx-auto! grid w-full max-w-7xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!">

          {/* Page Heading */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#063d54]">
                Client Management
              </h2>

              <p className="mt-1! text-sm leading-6 text-slate-600">
                Manage your clients and their travel information.
              </p>
            </div>

            <button
              onClick={() => navigate("/admin/clients/add")}
              className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#063d54] px-5! py-3! text-sm font-semibold text-white transition hover:bg-[#0d546a]"
            >
              <UserPlus size={18} />
              Add New Client
            </button>
          </div>

          {/* Statistics Cards */}
          <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${hasRange ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>

            {[
              {
                title: "Total Clients",
                value: hasRange ? filteredTotal : stats.totalClients,
                description: hasRange ? "Matching clients" : "All registered clients",
                icon: Users,
                style: "bg-blue-50 text-blue-600",
              },
              {
                title: "New Enquiries",
                value: stats.newEnquiries,
                description: "Recently added clients",
                icon: UserPlus,
                style: "bg-orange-50 text-[#F47721]",
              },
              {
                title: "Interested",
                value: stats.interested,
                description: "Potential customers",
                icon: Users,
                style: "bg-purple-50 text-purple-600",
              },
              {
                title: "Confirmed",
                value: stats.confirmed,
                description: "Confirmed clients",
                icon: Users,
                style: "bg-green-50 text-green-600",
              },
              ...(hasRange ? [{
                title: "Clients Created in Selected Date Range",
                value: filteredTotal,
                description: `${formatDate(startDate + "T00:00:00")} – ${formatDate(endDate + "T00:00:00")}`,
                icon: UserPlus,
                style: "bg-blue-50 text-blue-600",
              }] : []),
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3! shadow-sm sm:p-5!"
                >
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <p className="text-sm text-slate-600">
                        {item.title}
                      </p>

                      <h3 className="mt-2! text-2xl font-bold tracking-tight text-[#063d54]">
                        {item.value}
                      </h3>
                    </div>

                    <div className={`grid size-8 shrink-0 place-items-center rounded-lg sm:size-11 ${item.style}`}>
                      <Icon size={18} aria-hidden="true" />
                    </div>
                  </div>

                  <p className="mt-2! text-xs leading-5 text-slate-600">
                    {item.description}
                  </p>
                </div>
              );
            })}

          </div>

          {/* Client Listing */}
          <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

            <div className="border-b border-slate-100 px-4! py-4! sm:px-6!">
              <h3 className="text-lg font-bold text-[#063d54]">
                All Clients
              </h3>

              <p className="mt-1! text-sm leading-6 text-slate-600">
                View and manage all your registered clients.
              </p>
            </div>

            {/* Search and Filter */}
            <div className="grid gap-3 px-4! py-4! sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-6!">

              <div className="relative w-full sm:max-w-md">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  type="text" aria-label="Search clients"
                  placeholder="Name, email, mobile or ID"
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white py-2.5! pl-10! pr-3! text-base sm:text-sm outline-none transition focus:border-[#063d54] focus:ring-2 focus:ring-[#063d54]/10"
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter size={18} className="text-gray-500" />

                <select
                  aria-label="Filter by client status" value={statusFilter}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3! py-2.5! text-base sm:w-auto sm:text-sm text-gray-600 outline-none focus:border-[#063d54]"
                >
                  <option value="ALL">All Status</option>
                  <option value="NEW_ENQUIRY">New Enquiry</option>
                  <option value="INTERESTED">Interested</option>
                  <option value="QUOTED">Quoted</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

            </div>

            {/* Table */}
            <div className="min-w-0 overflow-x-auto">
              <table aria-label="Client records" role="table" className="w-full min-w-[56rem] text-left">

                <thead role="rowgroup" className="bg-[#E9F6F9]">
                  <tr role="row" className="text-xs uppercase tracking-wide text-gray-500">
                    <th scope="col" role="columnheader" className="px-3! py-3! font-semibold">Client</th>
                    <th scope="col" role="columnheader" className="px-3! py-3! font-semibold">Contact</th>
                    <th scope="col" role="columnheader" className="px-3! py-3! font-semibold">Itineraries</th>
                    <th scope="col" role="columnheader" className="px-3! py-3! font-semibold">Assigned Agent</th>
                    <th scope="col" role="columnheader" className="px-3! py-3! font-semibold">Status</th>
                    <th scope="col" role="columnheader" className="px-3! py-3! font-semibold">Created Date</th>
                    <th scope="col" role="columnheader" className="px-3! py-3! text-center font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody role="rowgroup" className="divide-y divide-slate-100 bg-white">

                  {loading ? (
                    <tr role="row">
                      <td
                        colSpan="7"
                        role="cell" className="px-4! py-9! text-center text-sm text-slate-600"
                      >
                        Loading clients...
                      </td>
                    </tr>
                  ) : error ? (
                    <tr role="row">
                      <td colSpan="7" role="cell" className="px-4! py-9! text-center">
                        <p className="text-sm text-red-500">{error}</p>

                        <button
                          onClick={() => fetchClients(currentPage)}
                          className="mt-3! text-sm font-semibold text-[#063d54] underline"
                        >
                          Try Again
                        </button>
                      </td>
                    </tr>
                  ) : clients.length > 0 ? (
                    clients.map((client) => (
                      <tr
                        key={client._id}
                        role="row" className="hover:bg-slate-50"
                      >
                        <td role="cell" className="px-3! py-3! align-middle">
                          <p className="max-w-48 wrap-anywhere font-semibold text-[#063d54]">
                            {client.fullName}
                          </p>

                          <p className="mt-1! text-xs text-slate-600">
                            {client.clientId}
                          </p>
                        </td>

                        <td role="cell" className="px-3! py-3! align-middle">
                          <p className="max-w-52 wrap-anywhere text-sm text-gray-700">
                            {client.email}
                          </p>

                          <p className="mt-1! text-xs text-slate-600">
                            {client.mobileNumber}
                          </p>
                        </td>

                        <td role="cell" className="px-3! py-3! align-middle text-sm text-gray-600">
                          <ClientItineraries client={client} onAssigned={applyItineraries} onUpdated={applyItineraryUpdate} />
                        </td>

                        <td role="cell" className="px-3! py-3! align-middle text-sm text-gray-600">
                          {client.assignedAgent?.name || "Admin"}
                        </td>

                        <td role="cell" className="px-3! py-3! align-middle">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5! py-1! text-xs font-semibold ${getStatusStyle(client.status)}`}
                          >
                            {formatStatus(client.status)}
                          </span>
                        </td>

                        <td role="cell" className="px-3! py-3! align-middle text-sm text-slate-600">
                          <div className="grid grid-cols-[max-content_max-content] items-center gap-x-2">
                            <span className="whitespace-nowrap">{formatDate(client.createdAt)}</span>
                            <ClientReportActions clientId={client._id} name={client.fullName} />
                          </div>
                        </td>

                        <td role="cell" className="px-3! py-3!">
                          <div className="flex items-center justify-center gap-1">

                            {/* View */}
                            <button
                              type="button"
                              title="View Client"
                              onClick={() =>
                                navigate(`/admin/clients/${client._id}`)
                              }
                              className="grid size-11 place-items-center rounded-lg bg-blue-50 text-blue-700 2xl:size-9 transition hover:bg-blue-100"
                            >
                              <Eye size={17} />
                            </button>

                            {/* Edit */}
                            <button
                              type="button"
                              title="Edit Client"
                              onClick={() =>
                                navigate(`/admin/clients/${client._id}/edit`)
                              }
                              className="grid size-11 place-items-center rounded-lg bg-amber-50 text-amber-800 2xl:size-9 transition hover:bg-amber-100"
                            >
                              <Pencil size={17} />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              title="Delete Client"
                              disabled={deletingId === client._id}
                              onClick={() => handleDeleteClient(client)}
                              className="grid size-11 place-items-center rounded-lg bg-red-50 text-red-700 2xl:size-9 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {deletingId === client._id ? (
                                <span className="text-xs">...</span>
                              ) : (
                                <Trash2 size={17} />
                              )}
                            </button>

                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr role="row">
                      <td
                        colSpan="7"
                        role="cell" className="px-4! py-9! text-center text-sm text-slate-600"
                      >
                        {hasRange ? "No clients match the selected date range and filters." : "No clients found."}
                      </td>
                    </tr>
                  )}

                </tbody>
              </table>
            </div>

            {/* Backend Pagination */}
            {!loading && !error && (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4! py-4! sm:px-6! sm:flex-row">

                <p className="text-sm text-slate-600">
                  Showing{" "}
                  {startItem}
                  {" - "}
                  {endItem}
                  {" of "}
                  {totalRecords} clients
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous page" disabled={currentPage === 1}
                    onClick={() => setCurrentPage((prev) => prev - 1)}
                    className="grid size-11 place-items-center rounded-lg border border-slate-300 text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <span className="px-2! text-sm font-medium text-[#063d54]">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    aria-label="Next page" disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((prev) => prev + 1)}
                    className="grid size-11 place-items-center rounded-lg border border-slate-300 text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>

              </div>
            )}

          </div>
        </main>
      </div>
    </div>
  );
}

export default Clients;

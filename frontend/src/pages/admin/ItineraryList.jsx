
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Map, Plus, Users } from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader, { readAdminRange } from "../../components/layout/AdminHeader";
import { deleteItinerary, getItineraries } from "../../services/itineraryService";

const contentClass =
  "mx-auto! grid w-full max-w-7xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!";

const cardClass =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-5!";

const columns = [
  ["name", "ITINERARY NAME"], ["destination", "DESTINATION"], ["totalDays", "TOTAL DAYS"], ["photo", "PHOTO"],
  [null, "EDIT"], [null, "DELETE"], [null, "VIEW"],
];
const tableCell = "border-b border-r border-[#e7e7e7] px-3! py-2.5! last:border-r-0";
const tableAction = "inline-flex min-h-9 items-center gap-1.5 rounded border border-[#aaa] bg-white px-2.5! text-sm font-medium text-[#55596d] hover:bg-slate-100 disabled:opacity-50";
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const dayText = (number) => "Day " + String(number).padStart(2, "0");
const firstPhoto = (day) => [
  ...(day.images ?? []), day.coverImage, ...(day.galleryImages ?? []).map((image) => image?.url),
].find((url) => typeof url === "string" && /^https?:\/\//i.test(url) && URL.canParse(url));

async function loadItineraries() {
  const first = await getItineraries({ page: 1, limit: 100 });
  const records = [...(first.data ?? [])];
  for (let page = 2; page <= first.totalPages; page++) {
    const result = await getItineraries({ page, limit: 100 });
    records.push(...(result.data ?? []));
  }
  return records;
}

const creationDate = ({ createdAt, _id }) => {
  const timestamp = Date.parse(createdAt);
  if (Number.isFinite(timestamp)) return new Date(timestamp).toISOString().slice(0, 10);
  // The master itinerary schema does not add timestamps.
  return /^[\da-f]{24}$/i.test(_id)
    ? new Date(parseInt(_id.slice(0, 8), 16) * 1000).toISOString().slice(0, 10)
    : "";
};

export const itineraryRows = (records) => records.map((itinerary) => {
  const days = itinerary.days ?? [];
  return {
    id: itinerary._id,
    name: itinerary.itineraryName ?? itinerary.title ?? "",
    destination: itinerary.destination ?? "",
    totalDays: itinerary.totalDays ?? days.length,
    photo: days.map(firstPhoto).find(Boolean),
    createdDate: creationDate(itinerary),
    dayTerms: days.map((day, index) => [day.dayTitle ?? day.title, dayText(day.dayNumber ?? index + 1)].join(" ")),
  };
});

function ItineraryTable({ range, page, setPage, onItineraryDeleted, onPageCountChange }) {
  const [records, setRecords] = useState([]);
  const [loadedRevision, setLoadedRevision] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [entries, setEntries] = useState(10);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "name", descending: false });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    loadItineraries().then((data) => {
      if (!active) return;
      setRecords(data ?? []);
      setLoadError("");
      setLoadedRevision(retry);
    }).catch((error) => {
      if (!active) return;
      setLoadError(error.response?.data?.message || "Unable to load itineraries.");
      setLoadedRevision(retry);
    });
    return () => { active = false; };
  }, [retry]);

  const rows = itineraryRows(records);
  const { startDate, endDate } = range;
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = rows.filter((row) => {
    if (startDate || endDate) {
      if (!row.createdDate || (startDate && row.createdDate < startDate) || (endDate && row.createdDate > endDate)) return false;
    }
    const details = [row.name, row.destination].join(" ").toLowerCase();
    return terms.every((term) => details.includes(term)) ||
      row.dayTerms.some((day) => terms.every((term) => (details + " " + day.toLowerCase()).includes(term)));
  }).sort((a, b) => {
    const comparison = collator.compare(String(a[sort.key] ?? ""), String(b[sort.key] ?? ""));
    return sort.descending ? -comparison : comparison;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / entries));
  const currentPage = Math.min(page, pages);
  const offset = (currentPage - 1) * entries;
  const visibleRows = filtered.slice(offset, offset + entries);
  const pageItineraryCount = visibleRows.length;

  useEffect(() => {
    onPageCountChange(loadedRevision === retry && !loadError ? pageItineraryCount : null);
  }, [onPageCountChange, loadedRevision, retry, loadError, pageItineraryCount]);

  const removeItinerary = async (row) => {
    if (deleting || !window.confirm("Delete " + (row.name || "this itinerary") + " and all of its days?")) return;
    setActionError("");
    setDeleting(row.id);
    try {
      await deleteItinerary(row.id);
      setRecords((current) => current.filter((item) => item._id !== row.id));
      onItineraryDeleted();
    } catch (error) {
      if ([404, 409].includes(error.response?.status)) {
        setRetry((value) => value + 1);
        onItineraryDeleted();
      }
      setActionError(error.response?.data?.message || "Unable to delete this itinerary.");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section aria-labelledby="all-itineraries" className="min-w-0 overflow-hidden border border-[#e7e7e7] bg-white shadow-sm">
      <h2 id="all-itineraries" className="px-5! pt-4! text-lg font-semibold text-[#063d54]">Itineraries</h2>
      <div className="flex flex-wrap justify-between gap-3 px-5! py-4! text-[#333]">
        <label className="flex flex-wrap items-center gap-1.5">
          Show <select aria-label="Itineraries per page" className="h-10 rounded border border-[#aaa] bg-white px-2! text-[#626678]"
            value={entries} onChange={(event) => { setEntries(Number(event.target.value)); setPage(1); }}>
            {[10, 25, 50, 100].map((count) => <option key={count}>{count}</option>)}
          </select> entries
        </label>
        <label className="flex flex-wrap items-center gap-2">
          Search: <input type="search" aria-label="Search itineraries" className="h-10 w-52 max-w-full rounded border border-[#aaa] px-2!"
            value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        </label>
      </div>
      {actionError && <p role="alert" className="px-5! pb-3! text-sm text-red-700">{actionError}</p>}
      {loadedRevision !== retry ? <p role="status" className="px-5! pb-4!">Loading itineraries...</p> : loadError ? (
        <div className="px-5! pb-4!">
          <p role="alert" className="text-red-700">{loadError}</p>
          <button type="button" className={tableAction} onClick={() => setRetry((value) => value + 1)}>Try Again</button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto border-t border-black" tabIndex={0} role="region" aria-label="Itinerary table">
            <table className="w-full min-w-[850px] border-collapse text-left text-[#757d91]">
              <thead className="bg-[#E9F6F9] text-sm tracking-wide text-[#626678]">
                <tr>{columns.map(([key, label]) => (
                  <th key={label} scope="col" className={tableCell + " whitespace-nowrap"}
                    aria-sort={sort.key === key ? (sort.descending ? "descending" : "ascending") : undefined}>
                    {key ? (
                      <button type="button" className="w-full text-left font-semibold"
                        onClick={() => { setSort({ key, descending: sort.key === key && !sort.descending }); setPage(1); }}>
                        {label}
                      </button>
                    ) : label}
                  </th>
                ))}</tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const parent = "/admin/itineraries/" + encodeURIComponent(row.id);
                  const label = row.name || "itinerary";
                  return (
                    <tr key={row.id} className="odd:bg-[#f6f6f6] even:bg-white">
                      <td className={tableCell + " min-w-56"}>{row.name || "—"}</td>
                      <td className={tableCell + " min-w-40"}>{row.destination || "—"}</td>
                      <td className={tableCell}>{row.totalDays}</td>
                      <td className={tableCell}>{row.photo ? <img loading="lazy" src={row.photo} alt="" className="size-10 object-cover" /> : "—"}</td>
                      <td className={tableCell}><Link to={parent + "/edit"} className={tableAction}
                        aria-label={"Edit " + label}>Edit</Link></td>
                      <td className={tableCell}><button type="button" className={tableAction + " text-red-700"} onClick={() => removeItinerary(row)} disabled={Boolean(deleting)}
                        aria-label={"Delete " + label}>{deleting === row.id ? "Deleting..." : "Delete"}</button></td>
                      <td className={tableCell}><Link to={parent} className={tableAction}
                        aria-label={"View " + label}>View</Link></td>
                    </tr>
                  );
                })}
                {!filtered.length && <tr><td colSpan={columns.length} className={tableCell + " text-center"}>No itineraries found.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5! py-4! text-sm text-[#55596d]">
            <p>Showing {filtered.length ? offset + 1 : 0} to {Math.min(offset + entries, filtered.length)} of {filtered.length} entries
              {filtered.length !== rows.length && ` (filtered from ${rows.length} total entries)`}</p>
            <nav aria-label="Itinerary table pagination" className="flex flex-wrap items-center gap-1">
              <button type="button" className={tableAction} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
              <span aria-current="page" className="rounded border border-[#aaa] bg-[#f6f6f6] px-3! py-2!">{currentPage}</span>
              <button type="button" className={tableAction} disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next</button>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}

function ItineraryList() {
  const navigate = useNavigate();
  const [totalRecords, setTotalRecords] = useState(null);
  const [itineraryCount, setItineraryCount] = useState(null);
  const [range, setRange] = useState(readAdminRange);
  const [page, setPage] = useState(1);

  const fetchItineraries = useCallback(async () => {
    try {
      const response = await getItineraries({ page: 1, limit: 5 });
      setTotalRecords(response.total ?? null);
    } catch (error) {
      setTotalRecords(null);
      console.error("Itinerary count fetch error:", error);
    }
  }, []);

  useEffect(() => {
    fetchItineraries();
  }, [fetchItineraries]);

  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      <AdminSidebar dashboard />

      <div className="min-w-0 flex-1">
        <AdminHeader dashboard rangeLabel="Itinerary creation dates" onRangeChange={(nextRange) => {
          setRange(nextRange);
          setPage(1);
        }} />

        <main className={contentClass}>
          {/* Page Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#063d54] sm:text-3xl">
                Itinerary Management
              </h1>

              <p className="mt-1! text-sm leading-6 text-slate-600">
                Create and manage travel itineraries.
              </p>
            </div>

            <button
              onClick={() => navigate("/admin/itineraries/create")}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#063d54] px-4! py-2.5! text-sm font-semibold text-white transition-colors hover:bg-[#0d546a]"
            >
              <Plus size={18} />
              Add Itinerary
            </button>
          </div>

          {/* Total Itineraries */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={cardClass}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">
                    Total Itineraries
                  </p>

                  <p className="mt-2! text-3xl font-bold text-[#063d54]">
                    {totalRecords ?? "—"}
                  </p>
                </div>

                <div className="grid size-12 place-items-center rounded-xl bg-[#E9F6F9] text-[#063d54]">
                  <Map size={24} />
                </div>
              </div>
            </div>

            <div className={cardClass}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">
                    Itineraries on This Page
                  </p>

                  <p className="mt-2! text-3xl font-bold text-[#063d54]">
                    {itineraryCount ?? "—"}
                  </p>
                </div>

                <div className="grid size-12 place-items-center rounded-xl bg-orange-50 text-[#F47721]">
                  <Users size={24} />
                </div>
              </div>
            </div>
          </div>

          <ItineraryTable range={range} page={page} setPage={setPage}
            onItineraryDeleted={fetchItineraries} onPageCountChange={setItineraryCount} />
        </main>
      </div>
    </div>
  );
}

export default ItineraryList;

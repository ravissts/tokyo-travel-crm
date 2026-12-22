
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Map, Plus, Users } from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";
import {
  getItineraries,
  getItineraryById,
  updateItinerary,
} from "../../services/itineraryService";

const contentClass =
  "mx-auto! grid w-full max-w-7xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!";

const cardClass =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-5!";

const dayColumns = [
  ["name", "NAME"], ["day", "DAY"], ["photo", "PHOTO"], ["packageName", "PACKAGE NAME"],
  [null, "EDIT"], [null, "DELETE"], [null, "VIEW"],
];
const dayCell = "border-b border-r border-[#e7e7e7] px-3! py-2.5! last:border-r-0";
const dayAction = "inline-flex min-h-9 items-center gap-1.5 rounded border border-[#aaa] bg-white px-2.5! text-sm font-medium text-[#55596d] hover:bg-slate-100 disabled:opacity-50";
const dayCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const dayText = (number) => "Day " + String(number).padStart(2, "0");
const firstPhoto = (day) => [
  ...(day.images ?? []), day.coverImage, ...(day.galleryImages ?? []).map((image) => image?.url),
].find((url) => typeof url === "string" && /^https?:\/\//i.test(url) && URL.canParse(url));

export async function loadItineraryDays() {
  const first = await getItineraries({ page: 1, limit: 100 });
  const records = [...(first.data ?? [])];
  for (let page = 2; page <= first.totalPages; page++) {
    const result = await getItineraries({ page, limit: 100 });
    records.push(...(result.data ?? []));
  }
  return records;
}

export const countItinerariesOnPage = (rows, offset, entries) =>
  new Set(rows.slice(offset, offset + entries).map((row) => row.itineraryId)).size;

export const itineraryRows = (records) => records.flatMap((itinerary) => {
  const days = itinerary.days ?? [];
  const common = { itineraryId: itinerary._id, version: itinerary.__v, packageName: itinerary.itineraryName ?? itinerary.title ?? "" };
  if (!days.length) return [{ ...common, id: itinerary._id + ":empty", index: null, name: "No days", day: null }];
  return days.map((day, index) => ({
    ...common, id: itinerary._id + ":" + index, index,
    name: day.dayTitle ?? day.title ?? "", day: day.dayNumber ?? index + 1, photo: firstPhoto(day),
  }));
});

function ItineraryDaysTable({ onDayDeleted, onPageCountChange }) {
  const [records, setRecords] = useState([]);
  const [loadedRevision, setLoadedRevision] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [entries, setEntries] = useState(10);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "name", descending: false });
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    loadItineraryDays().then((data) => {
      if (!active) return;
      setRecords(data ?? []);
      setLoadError("");
      setLoadedRevision(retry);
    }).catch((error) => {
      if (!active) return;
      setLoadError(error.response?.data?.message || "Unable to load itinerary days.");
      setLoadedRevision(retry);
    });
    return () => { active = false; };
  }, [retry]);

  const rows = itineraryRows(records);
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = rows.filter((row) => {
    const value = [row.name, row.day == null ? "" : dayText(row.day), row.packageName].join(" ").toLowerCase();
    return terms.every((term) => value.includes(term));
  }).sort((a, b) => {
    const comparison = dayCollator.compare(String(a[sort.key] ?? ""), String(b[sort.key] ?? ""));
    return sort.descending ? -comparison : comparison;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / entries));
  const currentPage = Math.min(page, pages);
  const offset = (currentPage - 1) * entries;
  const pageItineraryCount = countItinerariesOnPage(filtered, offset, entries);

  useEffect(() => {
    onPageCountChange(loadedRevision === retry && !loadError ? pageItineraryCount : null);
  }, [onPageCountChange, loadedRevision, retry, loadError, pageItineraryCount]);

  const removeDay = async (row) => {
    if (deleting || !window.confirm("Delete " + dayText(row.day) + " from " + (row.packageName || "this itinerary") + "?")) return;
    setActionError("");
    setDeleting(row.id);
    try {
      const { data: latest } = await getItineraryById(row.itineraryId);
      if (latest.__v !== row.version || !latest.days?.[row.index]) {
        setRecords((current) => current.map((item) => item._id === latest._id ? latest : item));
        setActionError("This itinerary changed. Review the refreshed days before deleting.");
        return;
      }
      const days = latest.days.flatMap((_, index) => index === row.index ? [] : [{ previousDayNumber: index + 1 }]);
      const { data } = await updateItinerary(row.itineraryId, { days, __v: latest.__v });
      setRecords((current) => current.map((item) => item._id === data._id ? data : item));
      onDayDeleted();
    } catch (error) {
      if ([404, 409].includes(error.response?.status)) setRetry((value) => value + 1);
      setActionError(error.response?.data?.message || "Unable to delete this day.");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section aria-labelledby="all-itinerary-days" className="min-w-0 overflow-hidden border border-[#e7e7e7] bg-white shadow-sm">
      <h2 id="all-itinerary-days" className="px-5! pt-4! text-lg font-semibold text-[#063d54]">Day-wise Itinerary Details</h2>
      <div className="flex flex-wrap justify-between gap-3 px-5! py-4! text-[#333]">
        <label className="flex flex-wrap items-center gap-1.5">
          Show <select aria-label="Day entries per page" className="h-10 rounded border border-[#aaa] bg-white px-2! text-[#626678]"
            value={entries} onChange={(event) => { setEntries(Number(event.target.value)); setPage(1); }}>
            {[10, 25, 50, 100].map((count) => <option key={count}>{count}</option>)}
          </select> entries
        </label>
        <label className="flex flex-wrap items-center gap-2">
          Search: <input type="search" aria-label="Search itinerary days" className="h-10 w-52 max-w-full rounded border border-[#aaa] px-2!"
            value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        </label>
      </div>
      {actionError && <p role="alert" className="px-5! pb-3! text-sm text-red-700">{actionError}</p>}
      {loadedRevision !== retry ? <p role="status" className="px-5! pb-4!">Loading itinerary days...</p> : loadError ? (
        <div className="px-5! pb-4!">
          <p role="alert" className="text-red-700">{loadError}</p>
          <button type="button" className={dayAction} onClick={() => setRetry((value) => value + 1)}>Try Again</button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto border-t border-black" tabIndex={0} role="region" aria-label="Day-wise itinerary table">
            <table className="w-full min-w-[850px] border-collapse text-left text-[#757d91]">
              <thead className="bg-[#E9F6F9] text-sm tracking-wide text-[#626678]">
                <tr>{dayColumns.map(([key, label]) => (
                  <th key={label} scope="col" className={dayCell + " whitespace-nowrap"}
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
                {filtered.slice(offset, offset + entries).map((row) => {
                  const parent = "/admin/itineraries/" + encodeURIComponent(row.itineraryId);
                  const selectedDay = row.index == null ? undefined : { position: row.index + 1, version: row.version };
                  const label = selectedDay ? dayText(row.day) + " in " + row.packageName : row.packageName;
                  return (
                    <tr key={row.id} className="odd:bg-[#f6f6f6] even:bg-white">
                      <td className={dayCell + " min-w-56"}>{row.name || "—"}</td>
                      <td className={dayCell + " whitespace-nowrap"}>{row.day == null ? "—" : dayText(row.day)}</td>
                      <td className={dayCell}>{row.photo ? <img loading="lazy" src={row.photo} alt="" className="size-10 object-cover" /> : "—"}</td>
                      <td className={dayCell + " min-w-40"}>{row.packageName || "—"}</td>
                      <td className={dayCell}><Link to={parent + "/edit"} state={{ selectedDay }} className={dayAction}
                        aria-label={"Edit " + label}>Edit</Link></td>
                      <td className={dayCell}>{selectedDay ? <button type="button" className={dayAction + " text-red-700"} onClick={() => removeDay(row)} disabled={Boolean(deleting)}
                        aria-label={"Delete " + label}>{deleting === row.id ? "Deleting..." : "Delete"}</button> : "—"}</td>
                      <td className={dayCell}><Link to={parent} state={{ selectedDay }} className={dayAction}
                        aria-label={"View " + label}>View</Link></td>
                    </tr>
                  );
                })}
                {!filtered.length && <tr><td colSpan={7} className={dayCell + " text-center"}>No itinerary days found.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5! py-4! text-sm text-[#55596d]">
            <p>Showing {filtered.length ? offset + 1 : 0} to {Math.min(offset + entries, filtered.length)} of {filtered.length} entries
              {filtered.length !== rows.length && ` (filtered from ${rows.length} total entries)`}</p>
            <nav aria-label="Day table pagination" className="flex flex-wrap items-center gap-1">
              <button type="button" className={dayAction} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
              <span aria-current="page" className="rounded border border-[#aaa] bg-[#f6f6f6] px-3! py-2!">{currentPage}</span>
              <button type="button" className={dayAction} disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next</button>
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
        <AdminHeader dashboard />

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

          <ItineraryDaysTable onDayDeleted={fetchItineraries} onPageCountChange={setItineraryCount} />
        </main>
      </div>
    </div>
  );
}

export default ItineraryList;

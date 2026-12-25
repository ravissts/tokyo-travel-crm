import { useState } from "react";
import { Bell, CalendarDays, ChevronDown, Search } from "lucide-react";

const iconButtonClass =
  "relative size-11 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-[#E9F6F9] hover:text-[#063d54] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54]";

export function readAdminRange() {
  return {
    startDate: sessionStorage.getItem("adminRangeStart") || "",
    endDate: sessionStorage.getItem("adminRangeEnd") || "",
  };
}

function AdminHeader({ dashboard = false, onRangeChange, rangeLabel }) {
  const [{ startDate, endDate }, setRange] = useState(readAdminRange);

  function updateRange(start, end) {
    const range = { startDate: start, endDate: end };
    setRange(range);
    sessionStorage.setItem("adminRangeStart", start);
    sessionStorage.setItem("adminRangeEnd", end);
    onRangeChange?.(range);
  }

  const [showNotifications, setShowNotifications] = useState(false);

  const user = JSON.parse(sessionStorage.getItem("user") || "null");

  return (
    <header
      className={`top-0 z-40 flex min-h-16 min-w-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4! py-2.5! sm:min-h-[4.5rem] sm:gap-4 sm:px-6! lg:px-8! ${dashboard ? "relative lg:sticky" : "sticky"}`}
    >
      <div className="min-w-0">
        <h1 className="text-base leading-tight font-bold tracking-tight text-[#063d54] sm:text-xl">
          {dashboard ? "Admin workspace" : "Dashboard"}
        </h1>
        {!dashboard && (
          <p className="mt-1! hidden text-sm leading-5 text-slate-600 lg:block">
            Welcome back! Here's your travel overview.
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <button type="button" className={`${iconButtonClass} hidden sm:flex`} aria-label="Search">
          <Search size={19} aria-hidden="true" />
        </button>

        <button
          type="button"
          popoverTarget="admin-date-range"
          aria-label="Date Range"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3! text-sm font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-[#E9F6F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54]"
        >
          <CalendarDays size={17} aria-hidden="true" />
          <span className="hidden md:inline">Date Range</span>
        </button>

        <div id="admin-date-range" popover="auto"
          className="fixed inset-auto! top-20! right-6! rounded-xl border border-slate-200 bg-white p-4! text-sm text-slate-700 shadow-xl">
          <p className="font-semibold">{rangeLabel ?? (onRangeChange ? "Client creation dates" : "Date Range")}</p>
          <label className="mt-3! block">Start date
            <input type="date" value={startDate} max={endDate || undefined}
              onChange={(event) => updateRange(event.target.value, endDate)}
              className="block w-full rounded-lg border border-slate-300 p-2!" />
          </label>
          <label className="mt-3! block">End date
            <input type="date" value={endDate} min={startDate || undefined}
              onChange={(event) => updateRange(startDate, event.target.value)}
              className="block w-full rounded-lg border border-slate-300 p-2!" />
          </label>
          {startDate && endDate && startDate > endDate && <p role="alert">End date must be on or after start date.</p>}
          <button type="button" className="mt-3! font-semibold text-[#063d54]"
            onClick={() => updateRange("", "")}>Clear dates</button>
        </div>

        <div className="sm:relative">
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className={`${iconButtonClass} flex aria-expanded:bg-[#E9F6F9] aria-expanded:text-[#063d54]`}
            aria-label="Notifications"
            aria-expanded={showNotifications}
            aria-controls={showNotifications ? "admin-header-notifications" : undefined}
          >
            <Bell size={20} aria-hidden="true" />
            <span aria-hidden="true" className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[#FFB539] ring-2 ring-white" />
          </button>

          {showNotifications && (
            <section
              id="admin-header-notifications"
              aria-labelledby="admin-header-notifications-title"
              className="absolute top-full right-4 left-4 z-50 mt-2! rounded-2xl border border-slate-200 bg-white p-4! shadow-xl shadow-[#063d54]/10 sm:right-0 sm:left-auto sm:w-72"
            >
              <h2 id="admin-header-notifications-title" className="text-base font-bold tracking-tight text-[#063d54]">
                Notifications
              </h2>

              <ul className="mt-3! divide-y divide-slate-100 text-sm leading-5 text-slate-600">
                <li className="pb-3!">
                  <p className="font-semibold text-slate-800">Upcoming Tour</p>
                  <p className="mt-0.5!">Japan Family Tour is approaching.</p>
                </li>
                <li className="pt-3!">
                  <p className="font-semibold text-slate-800">Pending Approval</p>
                  <p className="mt-0.5!">Customer approval is pending.</p>
                </li>
              </ul>
            </section>
          )}
        </div>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-2! sm:gap-2.5 sm:pl-3!">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#063d54] text-sm font-bold text-white sm:size-10">
            {user?.name?.charAt(0)?.toUpperCase() || "A"}
          </div>

          <div className="sr-only sm:not-sr-only">
            <p className="max-w-24 truncate text-sm leading-5 font-semibold text-slate-900 xl:max-w-40">
              {user?.name || "Admin"}
            </p>
            <p className="text-xs leading-4 text-slate-600">Administrator</p>
          </div>

          <ChevronDown size={15} aria-hidden="true" className="hidden shrink-0 text-slate-500 sm:block" />
        </div>
      </div>
    </header>
  );
}

export default AdminHeader;

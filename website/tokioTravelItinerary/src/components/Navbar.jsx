
import { useState } from "react";
import { Menu, X, Download } from "lucide-react";
import logo from "../assets/images/tokyo-travel-bureau-logo.png";

function Navbar({ sections = {}, onDownloadPDF }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { label: "Itinerary", id: "itinerary", show: sections.itinerary },
    { label: "Stay", id: "stay", show: sections.stay },
    {
      label: "Arrivals & Departures",
      id: "arrivals",
      show: sections.arrivals,
    },
    {
      label: "Package Details",
      id: "package",
      show: sections.package,
    },
  ].filter((item) => item.show);

  const handleNavigation = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    setMenuOpen(false);
  };

  const pdfButtonStyles =
    "items-center justify-center gap-2 rounded-xl bg-travel-navy px-4 py-2.5 type-label font-semibold text-white shadow-sm transition-[background-color,color,box-shadow] duration-200 hover:bg-[#0b506b] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54] motion-reduce:transition-none";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 shadow-travel-card backdrop-blur-sm print:static print:shadow-none">
      <div className="travel-shell flex min-h-16 items-center justify-between gap-2 lg:min-h-17">

        {/* Logo */}
        <a href="#" className="shrink-0">
          <img
            src={logo}
            alt="Tokio Travel Bureau"
            className="block h-auto w-50 max-w-[60vw] object-contain sm:w-54 lg:w-58"
          />
        </a>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-2 lg:flex xl:gap-4">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNavigation(item.id)}
              className="min-h-11 whitespace-nowrap rounded-lg px-2 type-label font-medium text-slate-700 decoration-[#063d54]/40 underline-offset-8 transition-colors duration-200 hover:bg-travel-mist hover:text-travel-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54] motion-reduce:transition-none"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Desktop PDF Button */}
        <button
          onClick={onDownloadPDF}
          className={`hidden shrink-0 whitespace-nowrap lg:inline-flex ${pdfButtonStyles}`}
        >
          <Download size={17} />
          Download PDF
        </button>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#063d54] transition-colors duration-200 hover:bg-[#E9F6F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54] motion-reduce:transition-none lg:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Navigation */}
      {menuOpen && (
        <div className="border-t border-slate-200/80 bg-white px-4 pb-3 pt-2 sm:px-6 lg:hidden print:hidden">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavigation(item.id)}
                className="min-h-11 rounded-lg px-3 py-2 text-left type-label font-medium tracking-wide text-slate-700 transition-colors duration-200 hover:bg-[#E9F6F9] hover:text-[#063d54] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54] motion-reduce:transition-none"
              >
                {item.label}
              </button>
            ))}

            <button
              onClick={() => {
                setMenuOpen(false);
                onDownloadPDF?.();
              }}
              className={`mt-2 flex ${pdfButtonStyles}`}
            >
              <Download size={17} />
              Download PDF
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}

export default Navbar;

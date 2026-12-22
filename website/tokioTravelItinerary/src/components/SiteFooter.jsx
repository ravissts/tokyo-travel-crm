import { Mail, MapPin } from "lucide-react";
import logo from "../assets/images/tokyo-travel-bureau-logo.png";
import phoneIcon from "../assets/images/phone.svg";

const officeAddress = "903, 9th Floor Narain Manzil Barakhamba Road Connaught Place New Delhi-110001";
const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(officeAddress)}`;
const focusStyles = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const linkStyles = `${focusStyles} rounded-sm underline-offset-4 hover:underline`;
const headingStyles = "type-heading text-travel-subtitle";
const iconStyles = "mt-0.5 size-[18px] shrink-0";
const socialStyles = `${focusStyles} inline-flex size-11 items-center justify-center rounded-full border border-white/40 transition-colors hover:bg-white/15 motion-reduce:transition-none`;

export default function SiteFooter() {
  return (
    <footer className="itinerary-site-footer border-t border-travel-navy/15 bg-travel-navy text-white print:break-inside-avoid">
      <div className="travel-shell grid gap-5 pt-5 pb-18 sm:grid-cols-2 sm:gap-x-7 sm:pt-6 lg:grid-cols-[1.15fr_1.15fr_0.7fr] lg:gap-8 lg:pt-7 lg:pb-10 print:grid-cols-[1fr_1.35fr_0.65fr] print:gap-3 print:p-3!">
        <div>
          <div className="inline-block max-w-full rounded-lg bg-white px-2 py-1 align-top">
            <img src={logo} alt="Tokio Travel Bureau" className="block h-auto w-50 max-w-full" />
          </div>
          <p className="mt-2 max-w-xs type-copy">
            Speak to a Japan specialist to start planning your tailor-made tour.
          </p>
        </div>

        <div className="min-w-0">
          <h2 className={headingStyles}>Contact Information</h2>
          <address className="mt-2.5 type-copy not-italic">
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <span aria-hidden="true" className={`${iconStyles} travel-icon-mask`} style={{ maskImage: `url("${phoneIcon}")` }} />
                <a href="tel:+919818601809" className={linkStyles}>+91-9818601809</a>
              </li>
              <li className="flex items-start gap-2">
                <Mail aria-hidden="true" className={iconStyles} />
                <a href="mailto:sales@tokyotravelbureau.com" className={`${linkStyles} min-w-0 wrap-anywhere`}>
                  sales@tokyotravelbureau.com
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin aria-hidden="true" className={iconStyles} />
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${linkStyles} max-w-xs`}>
                  {officeAddress}
                </a>
              </li>
            </ul>
          </address>
        </div>

        <div>
          <h2 className={headingStyles}>Follow Us</h2>
          <div className="mt-2.5 flex flex-wrap gap-3">
            <a
              href="https://www.facebook.com/people/Tokyo-Travel-Bureau/100085346291855/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Tokio Travel Bureau on Facebook (opens in a new tab)"
              className={socialStyles}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                <path d="M14 21v-8h2.7l.4-3H14V8.1c0-.9.3-1.6 1.6-1.6h1.7V3.8c-.8-.1-1.6-.2-2.4-.2-2.4 0-4.1 1.5-4.1 4.2V10H8v3h2.8v8H14Z" />
              </svg>
            </a>
            <a
              href="https://www.instagram.com/tokyotravelbureau/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Tokio Travel Bureau on Instagram (opens in a new tab)"
              className={socialStyles}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

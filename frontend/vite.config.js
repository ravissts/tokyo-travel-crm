
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const publicItineraryOrigin = "http://localhost:5174";

export default defineConfig({
  optimizeDeps: {
    // PDF exporters load on demand, so prepare jsPDF before the first export.
    include: ["jspdf"],
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "public-itinerary-dev-redirect",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.method !== "GET" && req.method !== "HEAD") return next();

          const url = new URL(req.url ?? "/", publicItineraryOrigin);
          if (!/^\/tokiotravel\/[^/]+\/[^/]+\/?$/.test(url.pathname)) return next();

          res.writeHead(307, { Location: `${publicItineraryOrigin}${url.pathname}${url.search}` });
          res.end();
        });
      },
    },
  ],
});

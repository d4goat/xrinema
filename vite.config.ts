import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  ssr: {
    noExternal: ["gsap", "@gsap/react"],
  },
  optimizeDeps: {
    include: [
      "gsap",
      "gsap/ScrollTrigger",
      "gsap/SplitText",
      "@gsap/react",
      "lenis",
      "vaul",
      "embla-carousel-react",
      "embla-carousel-autoplay",
      "moment",
      "lodash",
    ],
  },
  server: {
    proxy: {
      '/api/tmdb': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});

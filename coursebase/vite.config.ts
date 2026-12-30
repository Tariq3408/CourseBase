import { cloudflare } from "@cloudflare/vite-plugin";
import tailwind from "@tailwindcss/vite";
export default ({ mode }: { mode: string }) => ({
  plugins: [
    cloudflare({
      persistState: mode === "catalog" ? { path: ".wrangler/catalog" } : true,
    }),
    tailwind(),
  ],
});

import { cloudflare } from "@cloudflare/vite-plugin";
import tailwind from "@tailwindcss/vite";
export default { plugins: [cloudflare(), tailwind()] };

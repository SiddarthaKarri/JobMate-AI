import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  server: {
    allowedHosts: true,
    watch: {
      ignored: [
        "**/backend/backend.db",
        "**/backend/backend.db-journal",
        "**/backend/backend.db-shm",
        "**/backend/backend.db-wal",
        "**/backend/faiss.index",
        "**/backend/faiss_meta.pkl",
        "**/.venv/**",
        "**/.git/**",
        "**/backend/.git/**",
        "**/__pycache__/**"
      ]
    }
  }
});

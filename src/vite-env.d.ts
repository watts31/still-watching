/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** TMDB "API Read Access Token". Set as the TMDB_TOKEN secret on GitHub, or in .env.local for local runs. */
  readonly VITE_TMDB_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

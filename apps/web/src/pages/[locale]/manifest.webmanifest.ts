// The web app manifest in each language (Phase 16, SPEC §16, ADR-0061): the
// installed app opens in the language it was installed from, with its
// description and shortcuts translated. Every language shares one `id`, so
// installing from /de/ or /fr/ is the same app. No offline mode (ADR-0014):
// nothing here asks for a service worker.
import { getRelativeLocaleUrl } from "astro:i18n";

import { BACKGROUND_COLOR, THEME_COLOR } from "@/features/pwa/app-colors";
import { getT } from "@/i18n/i18n";
import { LOCALE_INFO, LOCALES, type Locale } from "@/i18n/locales";

import type { APIRoute, GetStaticPaths } from "astro";

export const getStaticPaths = (() =>
  LOCALES.map((locale) => ({ params: { locale } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const locale = params.locale as Locale;
  const t = getT(locale);
  const home = getRelativeLocaleUrl(locale, "/");
  const icon = { src: "/icon-192.png", sizes: "192x192", type: "image/png" };
  const manifest = {
    id: "/",
    name: "kefche",
    short_name: "kefche",
    description: t("common:meta.description"),
    lang: LOCALE_INFO[locale].bcp47,
    dir: LOCALE_INFO[locale].dir,
    start_url: home,
    scope: "/",
    display: "standalone",
    background_color: BACKGROUND_COLOR.light,
    theme_color: THEME_COLOR.light,
    categories: ["games", "entertainment"],
    icons: [
      icon,
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: t("games:daily.title"), url: `${home}#daily`, icons: [icon] },
      { name: t("common:continue.title"), url: `${home}#continue`, icons: [icon] },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
};

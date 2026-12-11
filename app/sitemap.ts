import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE.url,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE.url}/collections`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE.url}/tutoriel`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];
}

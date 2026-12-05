import type {MetadataRoute} from 'next';
import {summaries} from '@/lib/catalog';
import {SITE_URL} from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const latestOverall = summaries
    .map(book => book.latestAt || '')
    .filter(Boolean)
    .sort()
    .at(-1);
  const baseDate = latestOverall ? new Date(latestOverall) : new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {url: `${SITE_URL}/`, lastModified: baseDate, changeFrequency: 'daily', priority: 1},
    {url: `${SITE_URL}/catalog`, lastModified: baseDate, changeFrequency: 'daily', priority: 0.9},
    {url: `${SITE_URL}/updates`, lastModified: baseDate, changeFrequency: 'daily', priority: 0.85},
    {url: `${SITE_URL}/about`, lastModified: baseDate, changeFrequency: 'monthly', priority: 0.7},
  ];

  const novelRoutes: MetadataRoute.Sitemap = summaries.flatMap(book => {
    const mod = book.latestAt ? new Date(book.latestAt) : baseDate;
    const entries: MetadataRoute.Sitemap = [
      {
        url: `${SITE_URL}/novel/${book.id}`,
        lastModified: mod,
        changeFrequency: book.translationStatus === 'Завершён' ? 'monthly' : 'weekly',
        priority: 0.9,
      },
    ];
    if (book.firstChapter?.readable) {
      entries.push({
        url: `${SITE_URL}/read/${book.id}/${book.firstChapter.id}`,
        lastModified: mod,
        changeFrequency: 'monthly',
        priority: 0.7,
      });
    }
    return entries;
  });

  return [...staticRoutes, ...novelRoutes];
}

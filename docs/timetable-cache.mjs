import { validateTimetable } from "./timetable-utils.mjs";

const CACHE_KEY = "timetable-snapshot-v1";

export function readSavedTimetable(storage) {
  try {
    const data = validateTimetable(JSON.parse((storage ?? globalThis.localStorage).getItem(CACHE_KEY)));
    if (data.group.id !== "653" || !Number.isFinite(Date.parse(data.published_at))) return null;
    // Older snapshots used 85 minutes for PE. Keep the source's local UTC offset.
    for (const week of data.weeks) {
      for (const day of week.days) {
        for (const event of day.classes) {
          if (!/^Физическая\s+культура(?!\p{L})/iu.test(event.subject)) continue;
          if (Date.parse(event.ends_at) - Date.parse(event.starts_at) !== 85 * 60000) continue;
          const localStart = Date.parse(event.starts_at.slice(0, 19) + "Z");
          const end = new Date(localStart + 50 * 60000).toISOString();
          event.end_time = end.slice(11, 16);
          event.ends_at = end.slice(0, 19) + event.starts_at.slice(19);
        }
      }
    }
    return data;
  } catch {
    return null;
  }
}

export function saveTimetable(data, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Storage can be unavailable or full. The current timetable still works.
  }
}

export function newestTimetable(saved, bundled) {
  if (!saved) return bundled;
  if (!bundled) return saved;
  const savedUpdated = Date.parse(saved.source_updated_at) || 0;
  const bundledUpdated = Date.parse(bundled.source_updated_at) || 0;
  if (savedUpdated !== bundledUpdated) return savedUpdated > bundledUpdated ? saved : bundled;
  return Date.parse(saved.published_at) > Date.parse(bundled.published_at) ? saved : bundled;
}

export function timetableChanged(before, after) {
  if (!before) return true;
  return JSON.stringify([before.source_updated_at, before.group, before.weeks])
    !== JSON.stringify([after.source_updated_at, after.group, after.weeks]);
}

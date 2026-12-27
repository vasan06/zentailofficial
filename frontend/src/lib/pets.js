export const groups = {
  dog: ["Dogs", "Dog", "#ffe3b8"],
  cat: ["Cats", "Cat", "#dcdcf9"],
  bird: ["Birds", "Bird", "#d6efdf"],
  rabbit: ["Rabbits", "Rabbit", "#ffdcd7"],
  fish: ["Fish", "Fish", "#d8edff"],
  "small-mammal": ["Small pets", "Small mammal", "#ffedb9"],
  reptile: ["Reptiles", "Reptile", "#e3efd0"],
  horse: ["Horses", "Horse", "#f1def2"],
};

export function matches(entry, query) {
  const { name, city, address, summary, merchant, species } = entry;
  return [
    name,
    city,
    address,
    summary,
    merchant,
    ...(groups[species] || []).slice(0, 2),
  ]
    .join(" ")
    .toLocaleLowerCase("en")
    .includes(query.trim().toLocaleLowerCase("en"));
}

export function nearby(entries, origin) {
  const rad = Math.PI / 180;
  if (!origin) return entries;
  return entries
    .map((clinic) => {
      if (clinic.lat == null || clinic.lng == null) return clinic;
      const dLat = rad * (origin.latitude - clinic.lat);
      const dLon = rad * (origin.longitude - clinic.lng);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(origin.latitude * rad) *
          Math.cos(clinic.lat * rad) *
          Math.sin(dLon / 2) ** 2;
      return { ...clinic, km: 12742 * Math.asin(Math.sqrt(Math.min(a, 1))) };
    })
    .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
}

// Accept only the small set of internal post-login destinations we generate.
export function destination(value) {
  return /^\/(?:account|book-slot(?:\?clinic=[\da-f-]{36})?)$/.test(value)
    ? value
    : "";
}

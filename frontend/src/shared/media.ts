export const categories = [
  {
    name: "Music & festivals",
    filter: "Music",
    image: "concert",
    color: "lavender",
    alt: "Musician performing under stage lights",
  },
  {
    name: "Comedy",
    filter: "Comedy",
    image: "comedy",
    color: "yellow",
    alt: "Microphone ready for a live performance",
  },
  {
    name: "Art & culture",
    filter: "Culture",
    image: "culture",
    color: "blue",
    alt: "Artwork on display",
  },
  {
    name: "Sports",
    filter: "Sports",
    image: "sports",
    color: "peach",
    alt: "Athletes competing in a sporting event",
  },
  {
    name: "Technology",
    filter: "Technology",
    image: "technology",
    color: "blue",
    alt: "People working together at a table",
  },
  {
    name: "Workshops",
    filter: "Workshops",
    image: "workshops",
    color: "lavender",
    alt: "Artist working with colorful materials",
  },
] as const;

export function eventImage(category: string) {
  const normalized = category.toLowerCase();
  return (
    categories.find(({ filter }) => normalized.includes(filter.toLowerCase()))
      ?.image ??
    (normalized.includes("art")
      ? "culture"
      : normalized.includes("festival")
        ? "concert"
        : "festival")
  );
}
export const photo = (name: string) => "/images/" + name + ".webp";

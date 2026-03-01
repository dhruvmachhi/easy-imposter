export const CATEGORIES = {
  Animals: [
    "Tiger",
    "Penguin",
    "Elephant",
    "Dolphin",
    "Giraffe",
    "Kangaroo",
    "Octopus",
    "Panda"
  ],
  Food: [
    "Pizza",
    "Sushi",
    "Burger",
    "Taco",
    "Pasta",
    "Ramen",
    "Pancakes",
    "Ice Cream"
  ],
  Movies: [
    "Titanic",
    "Inception",
    "Avatar",
    "Gladiator",
    "Interstellar",
    "Jaws",
    "Frozen",
    "Coco"
  ],
  Places: [
    "Beach",
    "Airport",
    "Library",
    "Museum",
    "Mountain",
    "Desert",
    "Stadium",
    "Zoo"
  ],
  Jobs: [
    "Doctor",
    "Chef",
    "Teacher",
    "Pilot",
    "Engineer",
    "Firefighter",
    "Lawyer",
    "Musician"
  ],
  Sports: [
    "Soccer",
    "Basketball",
    "Tennis",
    "Baseball",
    "Cricket",
    "Volleyball",
    "Golf",
    "Rugby"
  ]
};

export function listCategoryNames() {
  return Object.keys(CATEGORIES);
}

export function pickWordFromCategories(selectedCategories) {
  const validCategories = selectedCategories.filter((name) => CATEGORIES[name]?.length);
  if (!validCategories.length) {
    throw new Error("No valid categories selected.");
  }

  const category = validCategories[Math.floor(Math.random() * validCategories.length)];
  const words = CATEGORIES[category];
  const word = words[Math.floor(Math.random() * words.length)];
  return { category, word };
}

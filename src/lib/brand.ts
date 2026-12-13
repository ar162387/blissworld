export const storefrontMotto = "Carry what makes you feel like you.";
const previousMotto = "A little more bliss, every day.";

export function currentStoreDescription(description: string): string {
  return description.trim() === previousMotto ? storefrontMotto : description;
}

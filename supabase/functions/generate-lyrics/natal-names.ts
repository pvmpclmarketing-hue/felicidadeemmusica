export function parseFamilyNames(value: string) {
  return [...new Set(value.split(/[,;\n]/u).map((name) => name.trim().replace(/\s+/gu, " ")).filter(Boolean))];
}

export function validFamilyNames(names: string[]) {
  return names.length >= 1 && names.length <= 8 && names.every((name) => name.length <= 40 && /\p{L}/u.test(name));
}

function nameWords(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function missingFamilyNames(lyrics: string, names: string[]) {
  const words = " " + nameWords(lyrics.replace(/^\s*\[.*?\]\s*$/gmu, "")) + " ";
  return names.filter((name) => !words.includes(" " + nameWords(name) + " "));
}

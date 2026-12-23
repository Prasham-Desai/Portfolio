/** Lets camel-case titles such as ShooterGameUI wrap between words, never inside one. */
export const breakable = (title) => title.replace(/([a-z])([A-Z])/g, '$1\u200B$2');

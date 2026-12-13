export function getSafeExternalUrl(
  value: string
): string | null {
  try {
    const url = new URL(value);

    if (url.protocol !== 'https:') {
      return null;
    }

    if (url.username || url.password) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}
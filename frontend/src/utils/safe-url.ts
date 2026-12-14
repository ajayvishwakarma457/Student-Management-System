
export function getSafeExternalUrl(
  value: string | null | undefined
): string | null {
  if (!value?.trim()) {
    return null;
  }

  try {
    const url = new URL(value.trim());

    // Allow only HTTPS URLs.
    if (url.protocol !== 'https:') {
      return null;
    }

    // Reject URLs containing credentials.
    if (url.username || url.password) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

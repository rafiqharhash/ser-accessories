/**
 * In-memory registry of customer photos for the current page session.
 *
 * Files cannot be serialised into localStorage, so the cart only stores a
 * `photoId`. After a reload the registry is empty and affected cart lines are
 * flagged as "photo lost" so the UI can warn the customer.
 *
 * Object URLs are revoked as soon as a photo is neither referenced by a cart
 * line nor pinned by an on-screen draft (prevents memory leaks).
 */
interface PhotoEntry {
  file: File;
  url: string;
}

const photos = new Map<string, PhotoEntry>();
const draftPins = new Map<string, Set<string>>();
let cartRefs = new Set<string>();

function collectGarbage(): void {
  const keep = new Set<string>(cartRefs);
  draftPins.forEach((ids) => ids.forEach((id) => keep.add(id)));
  photos.forEach((entry, id) => {
    if (!keep.has(id)) {
      URL.revokeObjectURL(entry.url);
      photos.delete(id);
    }
  });
}

export function addPhoto(file: File): string {
  const id = crypto.randomUUID();
  photos.set(id, { file, url: URL.createObjectURL(file) });
  return id;
}

export function getPhotoUrl(id: string | undefined): string | undefined {
  return id ? photos.get(id)?.url : undefined;
}

export function getPhotoFile(id: string | undefined): File | undefined {
  return id ? photos.get(id)?.file : undefined;
}

/** Declare which photos an on-screen editor still needs. Pass [] on unmount. */
export function setDraftPins(owner: string, ids: string[]): void {
  if (ids.length === 0) draftPins.delete(owner);
  else draftPins.set(owner, new Set(ids));
  collectGarbage();
}

/** Called by the cart store whenever the cart changes. */
export function syncCartPhotos(ids: string[]): void {
  cartRefs = new Set(ids);
  collectGarbage();
}

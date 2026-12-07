/** Whether the user has read a book; null when they have not said. */
export type ReadingStatus = 'to_read' | 'reading' | 'read';

/** What the interface shows for each status, in the order it offers them. */
export const READING_STATUSES: readonly { value: ReadingStatus; label: string; icon: string }[] = [
  { value: 'to_read', label: 'Pendiente', icon: 'bookmark' },
  { value: 'reading', label: 'Leyendo', icon: 'auto_stories' },
  { value: 'read', label: 'Leído', icon: 'task_alt' },
];

/** A user's copy of a book (see docs/api/user-books.md in the backend). */
export interface UserBook {
  id: string;
  /** IDs of the libraries that contain this book. */
  libraries: string[];
  bookId: string;
  bookTitle: string;
  bookAuthors: string[];
  bookCoverUrl: string | null;
  bookIsbn13: string;
  bookIsbn10: string | null;
  /** The user's rating, from 1 to 10. */
  rating: number | null;
  notes: string | null;
  readingStatus: ReadingStatus | null;
  /** The year the book was finished. Only a read book may have it, and it may not. */
  finishedYear: number | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

/** The rating that someone gave to a book, shown next to their name. */
export interface PersonRating {
  /** Name of the person, or «Tú» for the user. */
  name: string;
  /** It is the rating of the user. */
  own: boolean;
  /** From 1 to 10, or null if they have not rated the book. */
  value: number | null;
}

/** What the cards and the table need from a book, be it of the user or of a shared library. */
export interface ListedBook extends Pick<
  UserBook,
  'id' | 'bookTitle' | 'bookAuthors' | 'bookCoverUrl' | 'bookIsbn13' | 'bookIsbn10'
> {
  /** The rating of the user, in their own lists. */
  rating?: number | null;
  /** The reading status of the user, in their own lists. */
  readingStatus?: ReadingStatus | null;
  /** The ratings of several people, in the shared libraries. */
  ratings?: readonly PersonRating[];
  /** IDs of the libraries of the user that contain the book, in their own lists. */
  libraries?: readonly string[];
}

/** The backend requires the four fields on every update. */
export type UpdateUserBook = Pick<UserBook, 'rating' | 'notes' | 'readingStatus' | 'finishedYear'>;

/** The oldest year a book can be finished in, the same one the backend accepts. */
export const FIRST_READ_YEAR = 2000;

/**
 * The years a book can be finished in, newest first: from the current one back to the first one,
 * and the selected one if it is out of that range, so it can still be shown.
 */
export function readYears(currentYear: number, selected: number | null = null): number[] {
  const newest = Math.max(currentYear, selected ?? currentYear);
  const oldest = Math.min(FIRST_READ_YEAR, selected ?? FIRST_READ_YEAR);
  return Array.from({ length: newest - oldest + 1 }, (_, index) => newest - index);
}

/** Validation limits defined by the backend (see docs/api/user-books.md). */
export const USER_BOOK_RATINGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const USER_BOOK_NOTES_MAX_LENGTH = 150;

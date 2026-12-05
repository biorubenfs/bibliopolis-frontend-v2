import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { BookLibraries } from '../../user-books/book-libraries/book-libraries';
import { RatingInput } from '../../user-books/rating-input/rating-input';
import { ReadingStatusInput } from '../../user-books/reading-status-input/reading-status-input';
import { USER_BOOK_NOTES_MAX_LENGTH, UserBook, readYears } from '../../user-books/user-book.model';
import { UserBooksService } from '../../user-books/user-books.service';
import {
  ADD_TO_LIBRARIES_DIALOG_SIZE,
  AddToLibrariesDialog,
  AddedLibrary,
  BookToAdd,
  addLibraryIds,
  toBookToAdd,
} from '../add-to-libraries-dialog/add-to-libraries-dialog';
import { RemoveBookDialog, RemoveBookDialogData } from '../remove-book-dialog/remove-book-dialog';

export interface BookDetailDialogData {
  /** The library the book is being viewed from. Without it the book cannot be removed. */
  libraryId?: string;
  book: UserBook;
}

/** The saved book, `'removed'` if it left the library, or nothing if no change was made. */
export type BookDetailDialogResult = UserBook | 'removed';

const REMOVE_DIALOG_SIZE = { width: '520px', maxWidth: 'calc(100vw - 32px)' };

/**
 * Shows a book, with the libraries that contain it, and lets the user edit its rating, notes and
 * reading status, which are only persisted when saving. It adds the book to other libraries right
 * away, telling the page through `librariesAdded`. When opened from a library, it also lets the user
 * remove the book from that library.
 */
@Component({
  selector: 'app-book-detail-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    BookLibraries,
    RatingInput,
    ReadingStatusInput,
  ],
  templateUrl: './book-detail-dialog.html',
  styleUrl: './book-detail-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookDetailDialog {
  private readonly dialog = inject(MatDialog);
  private readonly userBooks = inject(UserBooksService);
  private readonly dialogRef =
    inject<MatDialogRef<BookDetailDialog, BookDetailDialogResult>>(MatDialogRef);
  private readonly data = inject<BookDetailDialogData>(MAT_DIALOG_DATA);

  protected readonly book = this.data.book;
  protected readonly libraryId = this.data.libraryId;
  /** The libraries that contain the book, including those it is added to from here. */
  protected readonly libraryIds = signal<readonly string[]>(this.book.libraries);

  /** The book was added to these libraries, without waiting for the dialog to close. */
  readonly librariesAdded = output<AddedLibrary[]>();
  protected readonly authors = this.book.bookAuthors.join(', ') || 'Autor desconocido';

  protected readonly notesMaxLength = USER_BOOK_NOTES_MAX_LENGTH;

  /** The year of the user: the one suggested when marking a book as read, and the newest offered. */
  protected readonly currentYear = new Date().getFullYear();
  protected readonly years = readYears(this.currentYear, this.book.finishedYear);

  protected readonly form = inject(NonNullableFormBuilder).group({
    rating: [this.book.rating],
    notes: [this.book.notes ?? '', Validators.maxLength(USER_BOOK_NOTES_MAX_LENGTH)],
    readingStatus: [this.book.readingStatus],
    finishedYear: [this.book.finishedYear],
  });

  /** Only a read book has a finish year: the field is only shown then. */
  protected readonly readingStatus = toSignal(this.form.controls.readingStatus.valueChanges, {
    initialValue: this.book.readingStatus,
  });

  constructor() {
    this.form.controls.readingStatus.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((status) => this.updateFinishedYear(status));
  }

  /** Covers come from external services, so a URL may stop working: show the placeholder then. */
  protected readonly coverFailed = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.form.pristine) {
      this.dialogRef.close();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);
    this.userBooks
      .update(this.book.id, {
        rating: this.form.controls.rating.value,
        // The backend expects null, not an empty text, for a book without notes
        notes: this.form.controls.notes.value.trim() || null,
        readingStatus: this.form.controls.readingStatus.value,
        finishedYear: this.finishedYearToSave(),
      })
      .subscribe({
        next: (book) => this.dialogRef.close(book),
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('No se han podido guardar los cambios. Inténtalo de nuevo.');
        },
      });
  }

  /**
   * Marking a book as read suggests the current year as its finish year. If it was already read
   * when the dialog opened, it gets back its year instead, so undoing a mistake before saving loses
   * nothing. Any other status has no finish year.
   */
  private updateFinishedYear(status: UserBook['readingStatus']): void {
    const finishedYear = this.form.controls.finishedYear;
    if (status !== 'read') {
      finishedYear.setValue(null);
    } else if (this.book.readingStatus === 'read') {
      finishedYear.setValue(this.book.finishedYear);
    } else {
      finishedYear.setValue(this.currentYear);
    }
  }

  /** Only a read book may have a finish year, and it may not: null then. */
  private finishedYearToSave(): number | null {
    if (this.form.controls.readingStatus.value !== 'read') {
      return null;
    }
    return this.form.controls.finishedYear.value;
  }

  /** Following a link to a library leaves the dialog behind, so it closes without changes. */
  protected closeOnNavigation(): void {
    this.dialogRef.close();
  }

  protected openAddToLibrariesDialog(): void {
    this.dialog
      .open<AddToLibrariesDialog, BookToAdd, AddedLibrary[]>(AddToLibrariesDialog, {
        ...ADD_TO_LIBRARIES_DIALOG_SIZE,
        data: toBookToAdd(this.book),
      })
      .afterClosed()
      .subscribe((libraries) => {
        if (libraries) {
          this.libraryIds.update((ids) => addLibraryIds(ids, libraries));
          this.librariesAdded.emit(libraries);
        }
      });
  }

  protected openRemoveDialog(libraryId: string): void {
    this.dialog
      .open<RemoveBookDialog, RemoveBookDialogData, boolean>(RemoveBookDialog, {
        ...REMOVE_DIALOG_SIZE,
        data: { libraryId, book: this.book },
      })
      .afterClosed()
      .subscribe((removed) => {
        if (removed) {
          this.dialogRef.close('removed');
        }
      });
  }
}

import { ChangeDetectionStrategy, Component, input, numberAttribute } from '@angular/core';

/**
 * Indeterminate loading indicator: an open book turning its pages.
 * Drop-in replacement for `<mat-spinner>`: same `diameter` input (the book's width in px);
 * `aria-label` / `aria-hidden` go on the host element as usual.
 */
@Component({
  selector: 'app-book-loader',
  templateUrl: './book-loader.html',
  styleUrl: './book-loader.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'progressbar',
    '[style.--book-loader-size.px]': 'diameter()',
  },
})
export class BookLoader {
  readonly diameter = input(40, { transform: numberAttribute });

  // Three sheets turning one after another, a third of the cycle apart
  protected readonly sheets = [0, 1, 2];
}

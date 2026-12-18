import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from './api.service';
import { Book } from './models';

@Component({
  selector: 'app-book-list',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h2>Catalogue</h2>
    <input type="search" placeholder="Search by title or author" [ngModel]="query()" (ngModelChange)="search($event)" />
    @if (message()) { <p class="msg" [class.error]="isError()">{{ message() }}</p> }
    <table>
      <thead><tr><th>Title</th><th>Author</th><th>Available</th><th></th></tr></thead>
      <tbody>
        @for (b of books(); track b.id) {
          <tr>
            <td>{{ b.title }}</td>
            <td>{{ b.author }}</td>
            <td>{{ b.availableCopies }} / {{ b.totalCopies }}</td>
            <td>
              <button [disabled]="b.availableCopies === 0 || busy()" (click)="borrow(b)">
                {{ b.availableCopies === 0 ? 'Unavailable' : 'Borrow' }}
              </button>
            </td>
          </tr>
        } @empty { <tr><td colspan="4">No books found.</td></tr> }
      </tbody>
    </table>
  `,
})
export class BookListComponent implements OnInit {
  private api = inject(ApiService);
  books = signal<Book[]>([]);
  query = signal('');
  message = signal('');
  isError = signal(false);
  busy = signal(false);

  ngOnInit() { this.load(); }

  search(q: string) { this.query.set(q); this.load(); }

  load() {
    this.api.books(this.query()).subscribe({
      next: (b) => this.books.set(b),
      error: (e) => this.show(errorMessage(e), true),
    });
  }

  borrow(book: Book) {
    this.busy.set(true);
    this.api.borrow(book.id).subscribe({
      next: (loan) => {
        this.busy.set(false);
        this.show(`Borrowed "${book.title}". Due ${new Date(loan.dueAt).toLocaleDateString()}.`, false);
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.show(errorMessage(e), true);
        this.load(); // availability may have changed under us
      },
    });
  }

  private show(text: string, error: boolean) { this.message.set(text); this.isError.set(error); }
}

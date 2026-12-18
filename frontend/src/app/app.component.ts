import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService, errorMessage } from './api.service';
import { SessionService } from './session.service';
import { User } from './models';
import { BookListComponent } from './book-list.component';
import { LoansPageComponent } from './loans-page.component';

type Tab = 'books' | 'loans';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [BookListComponent, LoansPageComponent],
  template: `
    <header>
      <h1>Neighbourhood Library</h1>
      <label>
        Acting as
        <select (change)="pick($any($event.target).value)">
          <option value="" [selected]="!session.user()">Select a user…</option>
          @for (u of users(); track u.id) {
            <option [value]="u.id">{{ u.name }} ({{ u.role }})</option>
          }
        </select>
      </label>
    </header>

    @if (loadError()) { <p class="msg error">{{ loadError() }}</p> }

    <main>
      @if (session.user(); as user) {
        @if (user.role === 'member') {
          <nav>
            <button [class.active]="tab() === 'books'" (click)="tab.set('books')">Browse books</button>
            <button [class.active]="tab() === 'loans'" (click)="tab.set('loans')">My borrowed books</button>
          </nav>
          <!-- @for over a single key forces a fresh component (and reload) per user and tab -->
          @for (k of [user.id + tab()]; track k) {
            @if (tab() === 'books') { <app-book-list /> } @else { <app-loans-page /> }
          }
        } @else {
          @for (k of [user.id]; track k) { <app-loans-page [librarian]="true" /> }
        }
      } @else {
        <p>Pick a user from the dropdown to begin.</p>
      }
    </main>
  `,
})
export class AppComponent implements OnInit {
  private api = inject(ApiService);
  session = inject(SessionService);
  users = signal<User[]>([]);
  tab = signal<Tab>('books');
  loadError = signal('');

  ngOnInit() {
    this.api.users().subscribe({
      next: (u) => this.users.set(u),
      error: (e) => this.loadError.set(errorMessage(e)),
    });
  }

  pick(id: string) {
    this.session.user.set(this.users().find((u) => u.id === Number(id)) ?? null);
    this.tab.set('books');
  }
}

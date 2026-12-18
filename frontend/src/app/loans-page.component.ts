import { Component, OnInit, inject, input, signal } from '@angular/core';
import { ApiService, errorMessage } from './api.service';
import { Loan } from './models';
import { LoanTableComponent } from './loan-table.component';

/** Member: "My borrowed books". Librarian: all active loans. */
@Component({
  selector: 'app-loans-page',
  standalone: true,
  imports: [LoanTableComponent],
  template: `
    <h2>{{ librarian() ? 'All active loans' : 'My borrowed books' }}</h2>
    @if (error()) { <p class="msg error">{{ error() }}</p> }
    <app-loan-table [loans]="loans()" [showMember]="librarian()" (returned)="returnLoan($event)" />
  `,
})
export class LoansPageComponent implements OnInit {
  private api = inject(ApiService);
  librarian = input(false);
  loans = signal<Loan[]>([]);
  error = signal('');

  ngOnInit() { this.load(); }

  load() {
    const req = this.librarian() ? this.api.allLoans() : this.api.myLoans();
    req.subscribe({
      next: (l) => this.loans.set(l),
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  returnLoan(loan: Loan) {
    this.error.set('');
    this.api.returnLoan(loan.id).subscribe({
      next: () => this.load(),
      error: (e) => { this.error.set(errorMessage(e)); this.load(); },
    });
  }
}

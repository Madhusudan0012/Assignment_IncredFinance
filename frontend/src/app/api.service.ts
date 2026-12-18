import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Book, Loan, User } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  users() { return this.http.get<User[]>('/api/users'); }
  books(q = '') { return this.http.get<Book[]>('/api/books', { params: { q } }); }
  borrow(bookId: number) { return this.http.post<Loan>(`/api/books/${bookId}/borrow`, {}); }
  myLoans() { return this.http.get<Loan[]>('/api/loans/mine'); }
  allLoans() { return this.http.get<Loan[]>('/api/loans'); }
  returnLoan(loanId: number) { return this.http.post<void>(`/api/loans/${loanId}/return`, {}); }
}

/** Turns a failed HTTP call into a message the UI can show. */
export function errorMessage(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    return e.error?.message ?? 'Could not reach the server. Is the backend running?';
  }
  return 'Unexpected error.';
}

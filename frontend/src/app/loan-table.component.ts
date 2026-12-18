import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Loan } from './models';

/** Shared table for "My borrowed books" and the librarian's "All active loans". */
@Component({
  selector: 'app-loan-table',
  standalone: true,
  imports: [DatePipe],
  template: `
    <table>
      <thead>
        <tr>
          @if (showMember()) { <th>Member</th> }
          <th>Book</th><th>Due date</th><th>Status</th><th></th>
        </tr>
      </thead>
      <tbody>
        @for (l of loans(); track l.id) {
          <tr [class.overdue]="l.overdue">
            @if (showMember()) { <td>{{ l.memberName }}</td> }
            <td>{{ l.title }} <small>by {{ l.author }}</small></td>
            <td>{{ l.dueAt | date: 'mediumDate' }}</td>
            <td>
              @if (l.overdue) { <span class="badge">OVERDUE</span> } @else { On time }
            </td>
            <td><button (click)="returned.emit(l)">{{ showMember() ? 'Mark returned' : 'Return' }}</button></td>
          </tr>
        } @empty {
          <tr><td [attr.colspan]="showMember() ? 5 : 4">No active loans.</td></tr>
        }
      </tbody>
    </table>
  `,
})
export class LoanTableComponent {
  loans = input.required<Loan[]>();
  showMember = input(false);
  returned = output<Loan>();
}

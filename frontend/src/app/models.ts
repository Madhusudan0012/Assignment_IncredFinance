export type Role = 'member' | 'librarian';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface Book {
  id: number;
  title: string;
  author: string;
  totalCopies: number;
  availableCopies: number;
}

export interface Loan {
  id: number;
  bookId: number;
  title: string;
  author: string;
  userId: number;
  memberName: string;
  borrowedAt: string;
  dueAt: string;
  overdue: boolean;
}

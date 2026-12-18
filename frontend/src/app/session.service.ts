import { Injectable, signal } from '@angular/core';
import { User } from './models';

/** Holds the currently selected mock user. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly user = signal<User | null>(null);
}

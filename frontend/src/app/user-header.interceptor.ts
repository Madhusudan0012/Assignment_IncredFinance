import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SessionService } from './session.service';

/** Sends the selected mock user's id with every API call. */
export const userHeaderInterceptor: HttpInterceptorFn = (req, next) => {
  const user = inject(SessionService).user();
  return next(user ? req.clone({ setHeaders: { 'X-User-Id': String(user.id) } }) : req);
};

import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';

export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

/** Wraps successful responses in a consistent envelope. Lists carry `meta`. */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data) => {
        if (
          data &&
          typeof data === 'object' &&
          'items' in (data as object) &&
          'total' in (data as object)
        ) {
          const d = data as { items: unknown[]; total: number; page: number; pageSize: number };
          return {
            data: d.items as T,
            meta: { total: d.total, page: d.page, pageSize: d.pageSize },
          };
        }
        return { data: data as T };
      }),
    );
  }
}

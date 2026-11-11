import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PaginationDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 20;

  /** Qidiruv matni */
  @IsOptional()
  @IsString()
  search?: string;
}

export function paginate(dto: PaginationDto) {
  const page = dto.page ?? 1;
  const limit = dto.limit ?? 20;
  return { skip: (page - 1) * limit, take: limit, page, limit };
}

export function paged<T>(
  items: T[],
  total: number,
  p: { page: number; limit: number },
) {
  return { items, total, page: p.page, limit: p.limit };
}

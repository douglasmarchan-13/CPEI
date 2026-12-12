import { IsInt, IsOptional, Max, Min } from 'class-validator'

/** Cantidades por talla: { "4": 2, "8": 5 } (solo las tallas que se mandan) */
export class PorTallaDto {
  @IsOptional() @IsInt() @Min(0) @Max(100_000) '4'?: number
  @IsOptional() @IsInt() @Min(0) @Max(100_000) '6'?: number
  @IsOptional() @IsInt() @Min(0) @Max(100_000) '8'?: number
  @IsOptional() @IsInt() @Min(0) @Max(100_000) '10'?: number
  @IsOptional() @IsInt() @Min(0) @Max(100_000) '12'?: number
  @IsOptional() @IsInt() @Min(0) @Max(100_000) '14'?: number
}

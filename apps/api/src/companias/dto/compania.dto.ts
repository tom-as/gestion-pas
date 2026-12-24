import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PeriodicidadRefacturacion } from '@gestion-pas/types';
import { VacioAUndefined } from '../../common/vacio-a-undefined.decorator';
import { Texto } from '../../common/validaciones';

export class CreateCompaniaDto {
  @ApiProperty({ example: 'La Equitativa' })
  @Texto(200)
  nombre: string;

  @ApiPropertyOptional({ example: 5, description: 'Días de gracia ante rechazo de pago' })
  @IsInt()
  @Min(0)
  @Max(999)
  @IsOptional()
  periodoDGraciaDias?: number;

  @ApiPropertyOptional({ enum: PeriodicidadRefacturacion })
  @IsEnum(PeriodicidadRefacturacion)
  @IsOptional()
  @VacioAUndefined()
  periodicidadRefacturacion?: PeriodicidadRefacturacion;

  @ApiPropertyOptional({ example: 'portal', description: 'portal | email | ninguno' })
  @Texto(200)
  @IsOptional()
  mecanismoNotificacion?: string;
}

export class UpdateCompaniaDto {
  @ApiPropertyOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  @IsOptional()
  periodoDGraciaDias?: number;

  @ApiPropertyOptional({ enum: PeriodicidadRefacturacion })
  @IsEnum(PeriodicidadRefacturacion)
  @IsOptional()
  @VacioAUndefined()
  periodicidadRefacturacion?: PeriodicidadRefacturacion;

  @ApiPropertyOptional()
  @Texto(200)
  @IsOptional()
  mecanismoNotificacion?: string;

  // nombre es inmutable una vez creada la compañía
}

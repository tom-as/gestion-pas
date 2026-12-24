import { IsDateString, IsEmail, IsOptional, IsUUID, MaxLength, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { VacioAUndefined } from '../../common/vacio-a-undefined.decorator';
import { FechaNoFutura, Texto } from '../../common/validaciones';

export class UpdateAseguradoDto {
  @ApiPropertyOptional()
  @Texto(200)
  @IsOptional()
  nombre?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @FechaNoFutura()
  @IsOptional()
  @VacioAUndefined()
  fechaNacimiento?: string;

  @ApiPropertyOptional()
  @Texto(300)
  @IsOptional()
  direccion?: string;

  @ApiPropertyOptional()
  @Texto(10)
  @IsOptional()
  codigoPostal?: string;

  @ApiPropertyOptional()
  @Texto(30)
  @IsOptional()
  telefono?: string;

  @ApiPropertyOptional()
  @ValidateIf((o: UpdateAseguradoDto) => o.email !== '') // '' borra el email
  @IsEmail()
  @MaxLength(200, { message: '$property no puede superar los $constraint1 caracteres' })
  @IsOptional()
  email?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productorId?: string;

  // dniCuil es inmutable — no se incluye en el DTO de actualización
}

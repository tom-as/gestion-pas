import { IsDateString, IsEmail, IsOptional, IsString, IsUUID, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { VacioAUndefined } from '../../common/vacio-a-undefined.decorator';

export class UpdateAseguradoDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  nombre?: string;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  @VacioAUndefined()
  fechaNacimiento?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  direccion?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  codigoPostal?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  telefono?: string;

  @ApiPropertyOptional()
  @ValidateIf((o: UpdateAseguradoDto) => o.email !== '') // '' borra el email
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productorId?: string;

  // dniCuil es inmutable — no se incluye en el DTO de actualización
}

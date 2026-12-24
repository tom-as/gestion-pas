import { IsDateString, IsEmail, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VacioAUndefined } from '../../common/vacio-a-undefined.decorator';
import { FechaNoFutura, Texto } from '../../common/validaciones';

export class CreateAseguradoDto {
  @ApiProperty({ example: 'Carlos Martínez' })
  @Texto(200)
  nombre: string;

  @ApiProperty({ example: '20123456789', description: 'DNI o CUIL — debe ser único en el sistema' })
  @IsString()
  @Length(7, 20)
  dniCuil: string;

  @ApiPropertyOptional({ example: '1985-04-12' })
  @IsDateString()
  @FechaNoFutura()
  @IsOptional()
  @VacioAUndefined()
  fechaNacimiento?: string;

  @ApiPropertyOptional({ example: 'Av. Mitre 1234' })
  @Texto(300)
  @IsOptional()
  direccion?: string;

  @ApiPropertyOptional({ example: '1650' })
  @Texto(10)
  @IsOptional()
  codigoPostal?: string;

  @ApiPropertyOptional({ example: '+5491166661111' })
  @Texto(30)
  @IsOptional()
  telefono?: string;

  @ApiPropertyOptional({ example: 'carlos@email.com' })
  @IsEmail()
  @MaxLength(200, { message: '$property no puede superar los $constraint1 caracteres' })
  @IsOptional()
  @VacioAUndefined()
  email?: string;

  @ApiProperty({ description: 'UUID del productor asignado' })
  @IsUUID()
  productorId: string;
}

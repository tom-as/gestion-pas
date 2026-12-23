import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { NormalizarEmail } from './normalizar-email';

export class LoginDto {
  @ApiProperty({ example: 'leandro@gestionpas.com.ar' })
  @NormalizarEmail()
  @IsEmail()
  identificadorAcceso: string;

  @ApiProperty({ example: 'password123' })
  @IsString()
  @MinLength(6)
  password: string;
}

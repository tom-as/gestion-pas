import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RestablecerContrasenaDto {
  @ApiProperty({ example: 'provisoria123', minLength: 6 })
  @IsString()
  @MinLength(6)
  @MaxLength(72) // bcrypt ignora lo que sigue
  nueva: string;
}

export class CambiarContrasenaDto extends RestablecerContrasenaDto {
  @ApiProperty({ example: 'password123' })
  @IsString()
  actual: string;
}

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserRole, UserStatus } from '@gestion-pas/types';
import { Organizador } from './organizador.entity';
import { Productor } from './productor.entity';
import { Asegurado } from './asegurado.entity';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200, unique: true })
  identificadorAcceso: string;

  // con select false no sale en ninguna consulta
  @Column({ type: 'varchar', length: 200, select: false })
  credencial: string;

  @Column({ type: 'enum', enum: UserRole })
  perfil: UserRole;

  @Column({
    type: 'enum',
    enum: UserStatus,
    default: UserStatus.ACTIVO,
  })
  estado: UserStatus;

  @Column({ type: 'timestamptz', nullable: true })
  ultimaSesion: Date | null;

  // solo uno de los tres viene cargado

  @ManyToOne(() => Organizador, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organizador_id' })
  organizador: Organizador | null;

  @ManyToOne(() => Productor, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'productor_id' })
  productor: Productor | null;

  @ManyToOne(() => Asegurado, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asegurado_id' })
  asegurado: Asegurado | null;
}

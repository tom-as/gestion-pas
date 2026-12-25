import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from './usuario.entity';

export type TipoNotificacion =
  | 'comentario_reclamo'
  | 'estado_reclamo'
  | 'comentario_siniestro'
  | 'estado_siniestro'
  | 'cuota_por_vencer'
  | 'cuota_impaga'
  | 'fin_gracia'
  | 'poliza_por_vencer'
  | 'poliza_vencida';

@Entity('notificaciones')
export class Notificacion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50 })
  tipo: TipoNotificacion;

  @Column({ type: 'varchar', length: 300 })
  titulo: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  subtitulo: string | null;

  // a donde lleva al tocarla
  @Column({ type: 'varchar', length: 300 })
  href: string;

  @Column({ type: 'boolean', default: false })
  leida: boolean;

  @CreateDateColumn()
  creadaEn: Date;

  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'destinatario_id' })
  destinatario: Usuario;
}

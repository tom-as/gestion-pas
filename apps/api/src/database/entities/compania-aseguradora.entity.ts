import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { PeriodicidadRefacturacion } from '@gestion-pas/types';
import { Poliza } from './poliza.entity';
import { Siniestro } from './siniestro.entity';
import { Reclamo } from './reclamo.entity';

@Entity('companias_aseguradoras')
export class CompaniaAseguradora {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200, unique: true })
  nombre: string;

  // dias de gracia si rechazan el pago, cambia segun la compañia
  @Column({ type: 'int', nullable: true })
  periodoDGraciaDias: number | null;

  @Column({
    type: 'enum',
    enum: PeriodicidadRefacturacion,
    nullable: true,
  })
  periodicidadRefacturacion: PeriodicidadRefacturacion | null;

  // como avisa la compañia: portal, email, etc
  @Column({ type: 'varchar', length: 200, nullable: true })
  mecanismoNotificacion: string | null;

  @OneToMany(() => Poliza, (p) => p.compania)
  polizas: Poliza[];

  @OneToMany(() => Siniestro, (s) => s.compania)
  siniestros: Siniestro[];

  @OneToMany(() => Reclamo, (r) => r.compania)
  reclamos: Reclamo[];
}

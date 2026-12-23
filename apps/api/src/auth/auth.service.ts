import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Usuario } from '../database/entities/usuario.entity';
import { Organizador } from '../database/entities/organizador.entity';
import { Productor } from '../database/entities/productor.entity';
import { Asegurado } from '../database/entities/asegurado.entity';
import { UserRole, UserStatus } from '@gestion-pas/types';
import { LoginDto } from './dto/login.dto';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { CambiarContrasenaDto } from './dto/contrasena.dto';
import { JwtPayload } from './strategies/jwt.strategy';

export interface TokenResponse {
  accessToken: string;
  perfil: string;
  id: string;
  nombre: string;
  /** Poblado solo cuando perfil === ASEGURADO */
  aseguradoId: string | null;
  /** Poblado solo cuando perfil === ORGANIZADOR */
  organizadorId: string | null;
  /** Poblado solo cuando perfil === PRODUCTOR */
  productorId: string | null;
}

/** Lo que se muestra de un usuario: nunca la contraseña, ni siquiera cifrada */
export type UsuarioResumen = Pick<Usuario, 'id' | 'identificadorAcceso' | 'perfil' | 'estado' | 'ultimaSesion'> & {
  /** Productor, asegurado u organizador al que pertenece */
  entidadId: string | null;
};

const resumen = (u: Usuario): UsuarioResumen => ({
  id: u.id,
  identificadorAcceso: u.identificadorAcceso,
  perfil: u.perfil,
  estado: u.estado,
  ultimaSesion: u.ultimaSesion ?? null,
  entidadId: (u.asegurado ?? u.productor ?? u.organizador)?.id ?? null,
});

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
    @InjectRepository(Organizador)
    private readonly organizadorRepo: Repository<Organizador>,
    @InjectRepository(Productor)
    private readonly productorRepo: Repository<Productor>,
    @InjectRepository(Asegurado)
    private readonly aseguradoRepo: Repository<Asegurado>,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<TokenResponse> {
    // Carga todas las relaciones necesarias en una única query
    const user = await this.usuarioRepo.findOne({
      where: { identificadorAcceso: dto.identificadorAcceso },
      relations: ['asegurado', 'organizador', 'productor'],
    });

    if (!user || !(await this.contrasenaCorrecta(user.id, dto.password))) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    if (user.estado === UserStatus.INACTIVO) {
      throw new UnauthorizedException('Usuario inactivo');
    }

    // Actualizar última sesión (fire-and-forget — no bloquea la respuesta)
    void this.usuarioRepo.update(user.id, { ultimaSesion: new Date() });

    const payload: JwtPayload = { sub: user.id, role: user.perfil };
    const nombre =
      user.asegurado?.nombre ??
      user.organizador?.nombre ??
      user.productor?.nombre ??
      user.identificadorAcceso;

    return {
      accessToken: this.jwtService.sign(payload),
      perfil: user.perfil,
      id: user.id,
      nombre,
      aseguradoId: user.asegurado?.id ?? null,
      organizadorId: user.organizador?.id ?? null,
      productorId: user.productor?.id ?? null,
    };
  }

  async createUsuario(dto: CreateUsuarioDto, creador: Usuario): Promise<UsuarioResumen> {
    // Solo el organizador puede crear usuarios
    if (creador.perfil !== UserRole.ORGANIZADOR) {
      throw new ForbiddenException('Solo los organizadores pueden crear usuarios');
    }

    const exists = await this.usuarioRepo.findOne({
      where: { identificadorAcceso: dto.identificadorAcceso },
    });
    if (exists) {
      throw new ConflictException(`El email ${dto.identificadorAcceso} ya lo usa otro usuario`);
    }

    const usuario = this.usuarioRepo.create({
      identificadorAcceso: dto.identificadorAcceso,
      credencial: await bcrypt.hash(dto.password, 10),
      perfil: dto.perfil,
      estado: UserStatus.ACTIVO,
    });
    await this.linkEntidad(usuario, dto.perfil, dto.entidadId);

    return resumen(await this.usuarioRepo.save(usuario));
  }

  /** Usuarios de productores y asegurados, o solo el de una entidad */
  async findUsuarios(entidadId?: string): Promise<UsuarioResumen[]> {
    const usuarios = await this.usuarioRepo.find({
      where: entidadId
        ? [{ productor: { id: entidadId } }, { asegurado: { id: entidadId } }]
        : { perfil: In([UserRole.PRODUCTOR, UserRole.ASEGURADO]) },
      relations: ['productor', 'asegurado'],
      order: { identificadorAcceso: 'ASC' },
    });
    return usuarios.map(resumen);
  }

  async updateStatus(id: string, estado: UserStatus, solicitante: Usuario): Promise<UsuarioResumen> {
    if (solicitante.perfil !== UserRole.ORGANIZADOR) {
      throw new ForbiddenException('Solo los organizadores pueden modificar el estado de usuarios');
    }
    if (id === solicitante.id) {
      throw new BadRequestException('No podés cambiar el estado de tu propio usuario');
    }

    const usuario = await this.findUsuario(id);
    await this.usuarioRepo.update(id, { estado });
    return resumen({ ...usuario, estado });
  }

  async cambiarContrasena({ actual, nueva }: CambiarContrasenaDto, usuario: Usuario): Promise<void> {
    // 400 y no 401: la sesión es válida, las apps cierran la sesión ante un 401
    if (!(await this.contrasenaCorrecta(usuario.id, actual))) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }
    if (nueva === actual) {
      throw new BadRequestException('La contraseña nueva tiene que ser distinta de la actual');
    }
    await this.guardarContrasena(usuario.id, nueva);
  }

  async restablecerContrasena(id: string, nueva: string): Promise<void> {
    const usuario = await this.findUsuario(id);
    if (usuario.perfil === UserRole.ORGANIZADOR) {
      throw new ForbiddenException('Cada organizador cambia su propia contraseña');
    }
    await this.guardarContrasena(id, nueva);
  }

  // ── helpers ────────────────────────────────────────────────────────

  private async findUsuario(id: string): Promise<Usuario> {
    const usuario = await this.usuarioRepo.findOne({ where: { id }, relations: ['productor', 'asegurado'] });
    if (!usuario) throw new NotFoundException(`Usuario ${id} no encontrado`);
    return usuario;
  }

  private async contrasenaCorrecta(id: string, password: string): Promise<boolean> {
    const usuario = await this.usuarioRepo.findOne({ where: { id }, select: ['id', 'credencial'] });
    return !!usuario && bcrypt.compare(password, usuario.credencial);
  }

  private async guardarContrasena(id: string, nueva: string): Promise<void> {
    await this.usuarioRepo.update(id, { credencial: await bcrypt.hash(nueva, 10) });
  }

  private async linkEntidad(
    usuario: Usuario,
    perfil: UserRole,
    entidadId: string,
  ): Promise<void> {
    if (perfil === UserRole.ORGANIZADOR) {
      const org = await this.organizadorRepo.findOne({ where: { id: entidadId } });
      if (!org) throw new NotFoundException(`Organizador ${entidadId} no encontrado`);
      usuario.organizador = org;
    } else if (perfil === UserRole.PRODUCTOR) {
      const prod = await this.productorRepo.findOne({ where: { id: entidadId } });
      if (!prod) throw new NotFoundException(`Productor ${entidadId} no encontrado`);
      await this.verificarSinUsuario({ productor: { id: entidadId } });
      usuario.productor = prod;
    } else if (perfil === UserRole.ASEGURADO) {
      const aseg = await this.aseguradoRepo.findOne({ where: { id: entidadId } });
      if (!aseg) throw new NotFoundException(`Asegurado ${entidadId} no encontrado`);
      await this.verificarSinUsuario({ asegurado: { id: entidadId } });
      usuario.asegurado = aseg;
    }
  }

  private async verificarSinUsuario(where: FindOptionsWhere<Usuario>): Promise<void> {
    if (await this.usuarioRepo.findOne({ where })) {
      throw new ConflictException('Esa persona ya tiene un usuario');
    }
  }
}

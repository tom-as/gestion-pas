import React from 'react';
import type { TextInputProps } from 'react-native';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Campo, Chips, Entrada, EntradaFecha, Selector, type Opcion } from './Formulario';

interface Base<T extends FieldValues> { control: Control<T>; name: Path<T>; label: string }

export function CampoTexto<T extends FieldValues>({ control, name, label, ...input }: Base<T> & Omit<TextInputProps, 'value' | 'onChangeText' | 'onBlur'>) {
  return (
    <Controller control={control} name={name} render={({ field, fieldState: { error } }) => (
      <Campo label={label} error={error?.message}>
        <Entrada {...input} accessibilityLabel={label} conError={!!error} value={field.value ?? ''} onChangeText={field.onChange} onBlur={field.onBlur} />
      </Campo>
    )} />
  );
}

export function CampoFecha<T extends FieldValues>({ control, name, label }: Base<T>) {
  return (
    <Controller control={control} name={name} render={({ field, fieldState: { error } }) => (
      <Campo label={label} error={error?.message}><EntradaFecha accessibilityLabel={label} conError={!!error} value={field.value} onChange={field.onChange} /></Campo>
    )} />
  );
}

export function CampoSelector<T extends FieldValues>({ control, name, label, titulo, opciones, vacio, opcional, alElegir }: Base<T> & {
  /** Título de la lista que se abre */
  titulo: string; opciones: Opcion[]; vacio?: string; opcional?: boolean; alElegir?: (id: string) => void;
}) {
  return (
    <Controller control={control} name={name} render={({ field, fieldState: { error } }) => (
      <Campo label={label} error={error?.message}>
        <Selector titulo={titulo} opciones={opciones} vacio={vacio} opcional={opcional} conError={!!error} value={field.value}
          onChange={(id) => { field.onChange(id); alElegir?.(id); }} />
      </Campo>
    )} />
  );
}

export function CampoChips<T extends FieldValues>({ control, name, label, opciones }: Base<T> & { opciones: Opcion[] }) {
  return (
    <Controller control={control} name={name} render={({ field, fieldState: { error } }) => (
      <Campo label={label} error={error?.message}><Chips opciones={opciones} value={field.value} onChange={field.onChange} /></Campo>
    )} />
  );
}

import { AgeGroup, Animal, AnimalStatus, RequestStatus, RequestType, Sex, Size, Species } from './models';

export const SPECIES_LABEL: Record<Species, string> = { dog: 'Perro', cat: 'Gato' };
export const SIZE_LABEL: Record<Size, string> = { small: 'Pequeño', medium: 'Mediano', large: 'Grande' };
export const AGE_LABEL: Record<AgeGroup, string> = { puppy: 'Cachorro', adult: 'Adulto', senior: 'Sénior' };
export const STATUS_LABEL: Record<AnimalStatus, string> = { available: 'En adopción', reserved: 'Reservado', adopted: 'Adoptado' };
export const REQUEST_TYPE_LABEL: Record<RequestType, string> = { adoption: 'Adopción', sponsorship: 'Apadrinamiento', volunteer: 'Voluntariado' };
export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = { new: 'Nueva', contacted: 'Contactada', approved: 'Aprobada', rejected: 'Descartada' };

export function sexLabel(sex: Sex, species: Species): string {
  if (species === 'cat') return sex === 'male' ? 'Gato' : 'Gata';
  return sex === 'male' ? 'Macho' : 'Hembra';
}

/** «Se lleva bien con…» en frases cortas, solo con lo que se sabe. */
export function compatibility(a: Animal): string[] {
  const out: string[] = [];
  const add = (v: boolean | null, yes: string, no: string) => {
    if (v === true) out.push(yes);
    if (v === false) out.push(no);
  };
  add(a.goodWithDogs, 'Se lleva bien con perros', 'Mejor sin otros perros');
  add(a.goodWithCats, 'Se lleva bien con gatos', 'Mejor sin gatos');
  add(a.goodWithKids, 'Bien con niños', 'Mejor sin niños pequeños');
  return out;
}

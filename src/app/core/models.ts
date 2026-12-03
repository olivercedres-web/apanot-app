export type Species = 'dog' | 'cat';
export type Sex = 'male' | 'female';
export type Size = 'small' | 'medium' | 'large';
export type AgeGroup = 'puppy' | 'adult' | 'senior';
export type AnimalStatus = 'available' | 'reserved' | 'adopted';
export type RequestType = 'adoption' | 'sponsorship' | 'volunteer';
export type RequestStatus = 'new' | 'contacted' | 'approved' | 'rejected';

export interface Animal {
  id: number;
  name: string;
  species: Species;
  sex: Sex;
  size: Size;
  ageGroup: AgeGroup;
  ageText: string;
  description: string;
  goodWithDogs: boolean | null;
  goodWithCats: boolean | null;
  goodWithKids: boolean | null;
  status: AnimalStatus;
  urgent: boolean;
  photoUrl: string | null;
  arrivedAt: string | null;
  updatedAt: string;
}

/** Datos que se envían al crear o editar un animal. */
export type AnimalInput = Omit<Animal, 'id' | 'photoUrl' | 'updatedAt'>;

export interface AnimalFilters {
  species?: Species | '';
  size?: Size | '';
  age?: AgeGroup | '';
}

export interface NewRequest {
  type: RequestType;
  animalId?: number | null;
  name: string;
  email: string;
  phone: string;
  message: string;
  answers: Record<string, string | boolean>;
  consent: boolean;
  website?: string; // campo trampa contra bots: debe ir vacío
}

export interface AdoptionRequest {
  id: number;
  animalId: number | null;
  animalName: string | null;
  type: RequestType;
  name: string;
  email: string;
  phone: string;
  message: string;
  answers: Record<string, string | boolean>;
  status: RequestStatus;
  createdAt: string;
}

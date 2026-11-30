export const REGISTERED_SEX_VALUES = ['female', 'male', 'intersex', 'unknown'] as const;
export type RegisteredSex = (typeof REGISTERED_SEX_VALUES)[number];

export const BIRTH_ROUTE_VALUES = ['vaginal', 'cesarean', 'unknown'] as const;
export type BirthRoute = (typeof BIRTH_ROUTE_VALUES)[number];

export const TRI_STATE_VALUES = ['yes', 'no', 'unknown'] as const;
export type TriState = (typeof TRI_STATE_VALUES)[number];

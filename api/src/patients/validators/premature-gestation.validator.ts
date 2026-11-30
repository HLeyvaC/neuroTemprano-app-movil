import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/** Restricción técnica del prototipo: valida conjuntamente semanas (22–36) y días (0–6). */
@ValidatorConstraint({ name: 'prematureGestation', async: false })
export class PrematureGestationValidator implements ValidatorConstraintInterface {
  validate(weeks: number, args: ValidationArguments): boolean {
    const days = (args.object as { gestationalAgeDays?: number }).gestationalAgeDays;
    return (
      Number.isInteger(weeks) &&
      weeks >= 22 &&
      weeks <= 36 &&
      (days === undefined || (Number.isInteger(days) && days >= 0 && days <= 6))
    );
  }

  defaultMessage(): string {
    return 'La edad gestacional debe representar prematuridad técnica: 22 a 36 semanas y 0 a 6 días.';
  }
}

export function IsPrematureGestation(options?: ValidationOptions): PropertyDecorator {
  return (object: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'prematureGestation',
      target: object.constructor,
      propertyName: propertyName.toString(),
      options,
      validator: PrematureGestationValidator,
    });
  };
}

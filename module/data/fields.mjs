const fields = foundry.data.fields;

export const requiredInteger = { required: true, nullable: false, integer: true };
export const requiredPositiveInteger = { ...requiredInteger, min: 0 };

export function track(initialMax, initialValue = 0) {
  return new fields.SchemaField({
    value: new fields.NumberField({ ...requiredPositiveInteger, initial: initialValue }),
    max: new fields.NumberField({ ...requiredPositiveInteger, initial: initialMax }),
  });
}

export function clockList() {
  return new fields.ArrayField(
    new fields.SchemaField({
      name: new fields.StringField(),
      value: new fields.NumberField({ ...requiredPositiveInteger, initial: 0 }),
      max: new fields.NumberField({ ...requiredPositiveInteger, min: 1, initial: 4 }),
      notes: new fields.StringField(),
    }),
  );
}

export function clampTrack(t) {
  if (t.value > t.max) t.value = t.max;
  if (t.value < 0) t.value = 0;
}

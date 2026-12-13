import { z } from 'zod';

const phoneSchema = z.string()
  .trim()
  .regex(
    /^\+?[1-9]\d{7,14}$/,
    'Enter a valid phone number'
  );

export const studentProfileSchema = z.object({
  dateOfBirth: z.iso.date()
    .refine(
      (value) => {
        const today = new Intl.DateTimeFormat(
          'en-CA',
          {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }
        ).format(new Date());

        return value <= today;
      },
      'Date of birth cannot be in the future'
    ),

  gender: z.enum([
    'MALE',
    'FEMALE',
    'OTHER',
    'UNDISCLOSED',
  ]),

  phone: phoneSchema,

  address: z.string().trim().min(5).max(500),

  guardianName: z.string().trim().min(2).max(100),

  guardianPhone: phoneSchema,
});

export type StudentProfileFormValues =
  z.infer<typeof studentProfileSchema>;
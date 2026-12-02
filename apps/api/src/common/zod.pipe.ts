import { type ArgumentMetadata, Injectable, type PipeTransform } from '@nestjs/common';
import { ZodError, type ZodType, type ZodTypeDef } from 'zod';
import { ApiError } from './api-error';

/**
 * Validation par zod — 00-fondations.md §4.
 *
 * « Les schémas de validation vivent dans packages/shared et sont la SOURCE
 * UNIQUE : types inférés, validation API, validation formulaires. »
 *
 * D'où l'absence de class-validator : deux bibliothèques de validation, ce sont
 * deux définitions de la même règle, qui finissent par diverger. Le schéma zod
 * qui valide ce corps de requête est le même que celui du formulaire React.
 *
 * Les erreurs sortent au format attendu par T4 §3 :
 * `400 VALIDATION_FAILED` avec `details.fields: [{ path, code }]`.
 */
/**
 * `instanceof ZodError` NE SUFFIT PAS — et son échec transforme une erreur de saisie en `500`.
 *
 * `zod` 3.25 livre deux constructions (CommonJS et ES module) qui ne partagent pas leurs classes. Les schémas de
 * `@app/shared` sont chargés par une construction, ce fichier par l'autre, selon la façon dont l'API est lancée
 * (`node dist/main.js` contre les tests). Une `ZodError` levée par un schéma partagé n'est alors PAS une instance de
 * la `ZodError` importée ici : `instanceof` répond faux, l'erreur est relancée telle quelle, et l'API répond
 * `500 INTERNAL_ERROR` à tout corps invalide au lieu de `400 VALIDATION_FAILED`. Mesuré sur l'API compilée :
 * `POST /v1/auth/otp/request` avec un corps vide → 500. On reconnaît donc l'erreur à sa forme.
 */
function estErreurZod(error: unknown): error is ZodError {
  if (error instanceof ZodError) return true;
  if (typeof error !== 'object' || error === null) return false;
  const candidat = error as { name?: unknown; issues?: unknown };
  return candidat.name === 'ZodError' && Array.isArray(candidat.issues);
}

/**
 * Deux paramètres de type, et non un seul : un schéma qui transforme — coercion
 * d'un nombre, `"true"` vers un booléen, date ISO vers `Date` — a un type
 * d'entrée différent de son type de sortie. Les confondre interdit justement les
 * schémas qui servent le plus dans une query string.
 */
@Injectable()
export class ZodValidationPipe<Output, Input = unknown>
  implements PipeTransform<unknown, Output>
{
  constructor(private readonly schema: ZodType<Output, ZodTypeDef, Input>) {}

  transform(value: unknown, _metadata: ArgumentMetadata): Output {
    try {
      return this.schema.parse(value);
    } catch (error) {
      if (estErreurZod(error)) {
        throw ApiError.validation(
          error.issues.map((issue) => ({
            path: issue.path.join('.'),
            // Le code zod est stable et exploitable par le front ; le message,
            // lui, reste en français côté interface (§5.2).
            code: issue.code.toUpperCase(),
            /**
             * Le message n'accompagne QUE les refus `custom`, et c'est tout
             * l'enjeu.
             *
             * Un `.refine()` rend toujours le code `custom` : il ne dit rien, et
             * seul le message écrit par l'auteur du schéma explique le refus. Sans
             * lui, le membre lisait « Certaines informations sont incomplètes ou
             * mal remplies » sur un refus qui a précisément besoin d'être
             * expliqué — le mot « certifié » dans une fiche professionnelle, par
             * exemple — et il ne pouvait que tâtonner. Trouvé au `curl` en
             * livrant l'annuaire pro, pas en relisant.
             *
             * Pour les codes INTÉGRÉS (`too_small`, `invalid_string`…), le message
             * reste exclu : il est en anglais, généré par zod, et le front a le
             * code — qui lui suffit à écrire sa propre phrase en français.
             */
            ...(issue.code === 'custom' ? { message: issue.message } : {}),
          })),
        );
      }
      throw error;
    }
  }
}

/** Sucre : `@Query(zodPipe(schema))`. */
export function zodPipe<Output, Input>(
  schema: ZodType<Output, ZodTypeDef, Input>,
): ZodValidationPipe<Output, Input> {
  return new ZodValidationPipe(schema);
}

import { z } from 'zod';
import { calculateDesign } from '../client/src/lib/bre470-calc';

// Conservative automated intake envelope, aligned with Android PR #14.
// These are software screening limits, not an engineering approval.
const positive = z.number().finite().min(0.01);
const common = {
  phiPlatform: z.number().finite().min(35).max(45),
  gammaPlatform: z.number().finite().min(1).max(30),
  W: positive, L1: positive, L2: positive, q1k: positive, q2k: positive,
  useReinforcement: z.boolean(), Tult: positive.optional(),
};
const schema = z.discriminatedUnion('subgradeType', [
  z.object({...common, subgradeType: z.literal('cohesive'), cu: z.number().finite().min(20).max(80)}),
  z.object({...common, subgradeType: z.literal('granular'), phiSubgrade: z.number().finite().min(25).max(45), gammaSubgrade: z.number().finite().min(1).max(30), waterTableNear: z.boolean()}),
]).superRefine((v, ctx) => {
  if (v.W > v.L1 || v.W > v.L2) ctx.addIssue({code:'custom', message:'Track width exceeds effective loaded length'});
  if (v.useReinforcement && v.Tult === undefined) ctx.addIssue({code:'custom', message:'Reinforcement strength required'});
});
export function validateAndCalculate(raw: unknown) {
  const inputs = schema.parse(raw);
  const result = calculateDesign(inputs);
  if (result.status !== 'pass' || !result.platformMaterialAdequate || result.steps.some(s => s.status === 'fail') ||
      ![result.designThickness, result.designThicknessMm, result.unreinforcedThickness, ...(result.reinforcedThickness === undefined ? [] : [result.reinforcedThickness])].every(n => Number.isFinite(n) && n >= 0) ||
      result.designThicknessMm >= 3000 || (result.platformRequired && result.designThicknessMm <= 0)) {
    throw new Error('Outside automated design intake scope; specialist engineering assessment required.');
  }
  return { inputs, result };
}

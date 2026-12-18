/**
 * WHO Child Growth Standards (2006) for 0-60 months & WHO 2007 Reference (61-72 months)
 * LMS parameters (L = Box-Cox power, M = median, S = generalized coefficient of variation).
 *
 * IMPORTANT CLINICAL NOTICE:
 * Z-scores produced here are anthropometric screening indicators based on WHO LMS tables,
 * NOT standalone medical diagnoses. Any child flagged outside [-2 SD, +2 SD] should be
 * referred for comprehensive clinical evaluation by qualified healthcare personnel.
 */

export interface LmsPoint {
  x: number; // age in months or length/height in cm
  L: number;
  M: number;
  S: number;
}

// Weight-for-Age (kg) Boys 0-72 months (WHO 2006 0-60m, WHO 2007 61-72m)
const WFA_BOYS: LmsPoint[] = [
  { x: 0, L: 0.3487, M: 3.3464, S: 0.14602 },
  { x: 3, L: 0.1738, M: 6.3762, S: 0.11727 },
  { x: 6, L: 0.1970, M: 7.9340, S: 0.10958 },
  { x: 9, L: 0.1942, M: 8.9029, S: 0.10790 },
  { x: 12, L: 0.1730, M: 9.6479, S: 0.10788 },
  { x: 18, L: 0.1137, M: 10.9355, S: 0.10884 },
  { x: 24, L: 0.0480, M: 12.1515, S: 0.11033 },
  { x: 30, L: -0.0145, M: 13.3082, S: 0.11258 },
  { x: 36, L: -0.0680, M: 14.3429, S: 0.11548 },
  { x: 42, L: -0.1142, M: 15.3292, S: 0.11874 },
  { x: 48, L: -0.1558, M: 16.3489, S: 0.12202 },
  { x: 54, L: -0.1945, M: 17.3401, S: 0.12516 },
  { x: 60, L: -0.2286, M: 18.3366, S: 0.12824 },
  { x: 66, L: -0.2580, M: 19.3500, S: 0.13180 },
  { x: 72, L: -0.2810, M: 20.5100, S: 0.13550 },
];

// Weight-for-Age (kg) Girls 0-72 months
const WFA_GIRLS: LmsPoint[] = [
  { x: 0, L: 0.3809, M: 3.2322, S: 0.14171 },
  { x: 3, L: 0.1051, M: 5.8458, S: 0.12046 },
  { x: 6, L: 0.0480, M: 7.2970, S: 0.11675 },
  { x: 9, L: 0.0175, M: 8.2102, S: 0.11621 },
  { x: 12, L: -0.0082, M: 8.9481, S: 0.11665 },
  { x: 18, L: -0.0562, M: 10.2254, S: 0.11820 },
  { x: 24, L: -0.1056, M: 11.4775, S: 0.11991 },
  { x: 30, L: -0.1510, M: 12.6902, S: 0.12194 },
  { x: 36, L: -0.1892, M: 13.8503, S: 0.12437 },
  { x: 42, L: -0.2211, M: 14.9628, S: 0.12714 },
  { x: 48, L: -0.2491, M: 16.0697, S: 0.13018 },
  { x: 54, L: -0.2738, M: 17.1520, S: 0.13339 },
  { x: 60, L: -0.2966, M: 18.2193, S: 0.13672 },
  { x: 66, L: -0.3150, M: 19.2200, S: 0.14040 },
  { x: 72, L: -0.3320, M: 20.2200, S: 0.14420 },
];

// Length/Height-for-Age (cm) Boys 0-72 months
// Note: 0-23m is recumbent length; >=24m is standing height (WHO 2006 transition is 0.7 cm)
const HFA_BOYS: LmsPoint[] = [
  { x: 0, L: 1, M: 49.8842, S: 0.03795 },
  { x: 3, L: 1, M: 61.4292, S: 0.03328 },
  { x: 6, L: 1, M: 67.6236, S: 0.03165 },
  { x: 9, L: 1, M: 72.0235, S: 0.03105 },
  { x: 12, L: 1, M: 75.7488, S: 0.03116 },
  { x: 18, L: 1, M: 82.2587, S: 0.03227 },
  { x: 24, L: 1, M: 87.1161, S: 0.03417 }, // standing height baseline at 24m (length 87.816 - 0.7)
  { x: 30, L: 1, M: 91.9301, S: 0.03618 },
  { x: 36, L: 1, M: 96.0835, S: 0.03816 },
  { x: 42, L: 1, M: 99.8548, S: 0.03981 },
  { x: 48, L: 1, M: 103.3273, S: 0.04109 },
  { x: 54, L: 1, M: 106.6634, S: 0.04207 },
  { x: 60, L: 1, M: 109.9970, S: 0.04279 },
  { x: 66, L: 1, M: 113.0200, S: 0.04340 },
  { x: 72, L: 1, M: 116.0100, S: 0.04400 },
];

// Length/Height-for-Age (cm) Girls 0-72 months
const HFA_GIRLS: LmsPoint[] = [
  { x: 0, L: 1, M: 49.1477, S: 0.03790 },
  { x: 3, L: 1, M: 59.8029, S: 0.03429 },
  { x: 6, L: 1, M: 65.7311, S: 0.03348 },
  { x: 9, L: 1, M: 70.1435, S: 0.03329 },
  { x: 12, L: 1, M: 74.0150, S: 0.03363 },
  { x: 18, L: 1, M: 80.7079, S: 0.03477 },
  { x: 24, L: 1, M: 85.7153, S: 0.03651 }, // standing height baseline at 24m (length 86.415 - 0.7)
  { x: 30, L: 1, M: 90.7429, S: 0.03824 },
  { x: 36, L: 1, M: 95.0515, S: 0.03984 },
  { x: 42, L: 1, M: 98.9721, S: 0.04114 },
  { x: 48, L: 1, M: 102.7104, S: 0.04217 },
  { x: 54, L: 1, M: 106.1652, S: 0.04298 },
  { x: 60, L: 1, M: 109.4375, S: 0.04365 },
  { x: 66, L: 1, M: 112.3100, S: 0.04420 },
  { x: 72, L: 1, M: 115.1100, S: 0.04470 },
];

// Weight-for-Height (kg) Boys 65-120 cm (and Length 45-65 cm)
const WFH_BOYS: LmsPoint[] = [
  { x: 45, L: -0.3521, M: 2.4410, S: 0.09182 },
  { x: 50, L: -0.3521, M: 3.3207, S: 0.08843 },
  { x: 55, L: -0.3521, M: 4.5396, S: 0.08531 },
  { x: 60, L: -0.3521, M: 5.9522, S: 0.08275 },
  { x: 65, L: -0.3521, M: 7.2690, S: 0.08126 },
  { x: 70, L: -0.3521, M: 8.4310, S: 0.08024 },
  { x: 75, L: -0.3521, M: 9.4833, S: 0.07960 },
  { x: 80, L: -0.3521, M: 10.4316, S: 0.07938 },
  { x: 85, L: -0.3521, M: 11.4979, S: 0.07958 },
  { x: 90, L: -0.3521, M: 12.7128, S: 0.08020 },
  { x: 95, L: -0.3521, M: 13.9498, S: 0.08116 },
  { x: 100, L: -0.3521, M: 15.2740, S: 0.08253 },
  { x: 105, L: -0.3521, M: 16.7279, S: 0.08448 },
  { x: 110, L: -0.3521, M: 18.3086, S: 0.08702 },
  { x: 115, L: -0.3521, M: 20.0680, S: 0.09018 },
  { x: 120, L: -0.3521, M: 22.0753, S: 0.09386 },
];

// Weight-for-Height (kg) Girls 45-120 cm
const WFH_GIRLS: LmsPoint[] = [
  { x: 45, L: -0.3833, M: 2.4607, S: 0.09029 },
  { x: 50, L: -0.3833, M: 3.3688, S: 0.08749 },
  { x: 55, L: -0.3833, M: 4.5137, S: 0.08505 },
  { x: 60, L: -0.3833, M: 5.8058, S: 0.08304 },
  { x: 65, L: -0.3833, M: 7.0434, S: 0.08180 },
  { x: 70, L: -0.3833, M: 8.1743, S: 0.08106 },
  { x: 75, L: -0.3833, M: 9.1886, S: 0.08064 },
  { x: 80, L: -0.3833, M: 10.1387, S: 0.08051 },
  { x: 85, L: -0.3833, M: 11.1997, S: 0.08068 },
  { x: 90, L: -0.3833, M: 12.4357, S: 0.08119 },
  { x: 95, L: -0.3833, M: 13.7024, S: 0.08212 },
  { x: 100, L: -0.3833, M: 15.0522, S: 0.08359 },
  { x: 105, L: -0.3833, M: 16.5194, S: 0.08575 },
  { x: 110, L: -0.3833, M: 18.1489, S: 0.08866 },
  { x: 115, L: -0.3833, M: 19.9927, S: 0.09234 },
  { x: 120, L: -0.3833, M: 22.1045, S: 0.09677 },
];

// BMI-for-Age Boys 0-72 months
const BMI_BOYS: LmsPoint[] = [
  { x: 0, L: -0.0631, M: 13.4069, S: 0.09555 },
  { x: 6, L: -0.1597, M: 17.3422, S: 0.08088 },
  { x: 12, L: -0.1455, M: 16.8266, S: 0.07932 },
  { x: 24, L: -0.2219, M: 16.0170, S: 0.07977 },
  { x: 36, L: -0.2602, M: 15.5656, S: 0.08110 },
  { x: 48, L: -0.2896, M: 15.3204, S: 0.08312 },
  { x: 60, L: -0.3264, M: 15.1715, S: 0.08586 },
  { x: 72, L: -0.3710, M: 15.2700, S: 0.08890 },
];

// BMI-for-Age Girls 0-72 months
const BMI_GIRLS: LmsPoint[] = [
  { x: 0, L: -0.0631, M: 13.3363, S: 0.09280 },
  { x: 6, L: -0.3125, M: 16.8794, S: 0.08469 },
  { x: 12, L: -0.3653, M: 16.3607, S: 0.08253 },
  { x: 24, L: -0.3770, M: 15.6500, S: 0.08232 },
  { x: 36, L: -0.3688, M: 15.3519, S: 0.08370 },
  { x: 48, L: -0.3765, M: 15.2179, S: 0.08615 },
  { x: 60, L: -0.4090, M: 15.1667, S: 0.08976 },
  { x: 72, L: -0.4510, M: 15.2400, S: 0.09390 },
];

function interpolateLms(table: LmsPoint[], x: number): LmsPoint | null {
  if (x < table[0].x || x > table[table.length - 1].x) {
    return null;
  }
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i];
    const b = table[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x);
      return {
        x,
        L: a.L + t * (b.L - a.L),
        M: a.M + t * (b.M - a.M),
        S: a.S + t * (b.S - a.S),
      };
    }
  }
  return table[table.length - 1];
}

/**
 * WHO Z-score calculation with standard WHO tail restriction beyond ±3 SD
 */
function calculateWhoZScore(y: number, lms: LmsPoint | null): number | null {
  if (!lms || y <= 0 || lms.M <= 0 || lms.S <= 0) return null;
  const { L, M, S } = lms;
  let z: number;
  if (Math.abs(L) < 1e-6) {
    z = Math.log(y / M) / S;
  } else {
    z = (Math.pow(y / M, L) - 1) / (L * S);
  }

  // Apply WHO standard SD23 restriction for extreme tails (|z| > 3)
  if (z > 3) {
    const sd3pos = M * Math.pow(1 + L * S * 3, 1 / L);
    const sd2pos = M * Math.pow(1 + L * S * 2, 1 / L);
    const sd23pos = sd3pos - sd2pos;
    if (sd23pos > 0) {
      z = 3 + (y - sd3pos) / sd23pos;
    }
  } else if (z < -3) {
    const sd3neg = M * Math.pow(1 + L * S * -3, 1 / L);
    const sd2neg = M * Math.pow(1 + L * S * -2, 1 / L);
    const sd23neg = sd2neg - sd3neg;
    if (sd23neg > 0) {
      z = -3 + (y - sd3neg) / sd23neg;
    }
  }

  return Math.round(z * 100) / 100;
}

export function calculateAgeMonths(dobIso: string, measurementDateIso: string): number {
  const dob = new Date(dobIso + 'T00:00:00Z');
  const meas = new Date(measurementDateIso + 'T00:00:00Z');
  const diffDays = (meas.getTime() - dob.getTime()) / (1000 * 60 * 60 * 24);
  return Math.max(0, Math.round((diffDays / 30.4375) * 10) / 10);
}

export interface GrowthEvaluationResult {
  age_months: number;
  adjusted_height_cm: number;
  bmi: number;
  wfa_zscore: number | null;
  hfa_zscore: number | null;
  wfh_zscore: number | null;
  bmi_zscore: number | null;
  wfa_status: string;
  hfa_status: string;
  wfh_status: string;
  screening_summary: string;
  reference_standard_note: string;
  requires_follow_up: boolean;
}

function classifyWfa(z: number | null): { label: string; flag: boolean } {
  if (z === null) return { label: 'Reference unavailable for age range', flag: false };
  if (z < -3) return { label: 'Severe Underweight Screening Flag (< -3 SD)', flag: true };
  if (z < -2) return { label: 'Moderate Underweight Screening Flag (-3 to -2 SD)', flag: true };
  if (z <= 2) return { label: 'Within Expected Weight-for-Age Range', flag: false };
  return { label: 'Above Expected Weight-for-Age Range (> +2 SD)', flag: true };
}

function classifyHfa(z: number | null): { label: string; flag: boolean } {
  if (z === null) return { label: 'Reference unavailable for age range', flag: false };
  if (z < -3) return { label: 'Severe Stunting Screening Flag (< -3 SD)', flag: true };
  if (z < -2) return { label: 'Moderate Stunting Screening Flag (-3 to -2 SD)', flag: true };
  return { label: 'Within Expected Height-for-Age Range', flag: false };
}

function classifyWfh(z: number | null): { label: string; flag: boolean } {
  if (z === null) return { label: 'WHO WFH reference only defined for 45–120 cm', flag: false };
  if (z < -3) return { label: 'Severe Wasting Screening Flag (< -3 SD)', flag: true };
  if (z < -2) return { label: 'Moderate Wasting Screening Flag (-3 to -2 SD)', flag: true };
  if (z <= 2) return { label: 'Within Expected Weight-for-Height Range', flag: false };
  if (z <= 3) return { label: 'Overweight Screening Flag (> +2 SD)', flag: true };
  return { label: 'Obesity Screening Flag (> +3 SD)', flag: true };
}

export function evaluateGrowth(params: {
  gender: 'male' | 'female';
  dob: string;
  measurementDate: string;
  weightKg: number;
  heightCm: number;
  measurementMethod: 'recumbent_length' | 'standing_height';
}): GrowthEvaluationResult {
  const ageMonths = calculateAgeMonths(params.dob, params.measurementDate);

  // WHO standard 0.7 cm conversion between recumbent length and standing height:
  // For < 24 months, WHO HFA reference is recumbent length; for >= 24 months, standing height.
  let hfaNormalizedHeight = params.heightCm;
  if (ageMonths < 24 && params.measurementMethod === 'standing_height') {
    hfaNormalizedHeight = params.heightCm + 0.7;
  } else if (ageMonths >= 24 && params.measurementMethod === 'recumbent_length') {
    hfaNormalizedHeight = params.heightCm - 0.7;
  }

  const heightMeters = params.heightCm / 100;
  const bmi = Math.round((params.weightKg / (heightMeters * heightMeters)) * 10) / 10;

  const isMale = params.gender === 'male';

  const wfaLms = ageMonths <= 72 ? interpolateLms(isMale ? WFA_BOYS : WFA_GIRLS, ageMonths) : null;
  const hfaLms = ageMonths <= 72 ? interpolateLms(isMale ? HFA_BOYS : HFA_GIRLS, ageMonths) : null;
  const bmiLms = ageMonths <= 72 ? interpolateLms(isMale ? BMI_BOYS : BMI_GIRLS, ageMonths) : null;
  const wfhLms =
    params.heightCm >= 45 && params.heightCm <= 120
      ? interpolateLms(isMale ? WFH_BOYS : WFH_GIRLS, params.heightCm)
      : null;

  const wfaZ = calculateWhoZScore(params.weightKg, wfaLms);
  const hfaZ = calculateWhoZScore(hfaNormalizedHeight, hfaLms);
  const wfhZ = calculateWhoZScore(params.weightKg, wfhLms);
  const bmiZ = calculateWhoZScore(bmi, bmiLms);

  const wfa = classifyWfa(wfaZ);
  const hfa = classifyHfa(hfaZ);
  const wfh = classifyWfh(wfhZ);

  const requiresFollowUp = wfa.flag || hfa.flag || wfh.flag;

  let summary = 'Screening indicators fall within expected WHO reference intervals (-2 SD to +2 SD). Continue routine monthly monitoring.';
  if (ageMonths > 72) {
    summary =
      'Child age exceeds the 0–72 month Anganwadi screening reference dataset loaded here. Raw measurements recorded without clinical classification.';
  } else if (requiresFollowUp) {
    const flags: string[] = [];
    if (wfa.flag) flags.push(wfa.label);
    if (hfa.flag) flags.push(hfa.label);
    if (wfh.flag) flags.push(wfh.label);
    summary = `Screening alert: ${flags.join('; ')}. Refer for confirmatory assessment by qualified medical personnel (PHC/ANM).`;
  }

  return {
    age_months: ageMonths,
    adjusted_height_cm: Math.round(hfaNormalizedHeight * 10) / 10,
    bmi,
    wfa_zscore: wfaZ,
    hfa_zscore: hfaZ,
    wfh_zscore: wfhZ,
    bmi_zscore: bmiZ,
    wfa_status: wfa.label,
    hfa_status: hfa.label,
    wfh_status: wfh.label,
    screening_summary: summary,
    reference_standard_note:
      'WHO Child Growth Standards (2006, 0–60 months) & WHO Growth Reference (2007, 61–72 months). Anthropometric screening indicator only — not a medical diagnosis.',
    requires_follow_up: requiresFollowUp,
  };
}

export function getWhoMedianSeries(gender: 'male' | 'female', metric: 'wfa' | 'hfa') {
  const table =
    metric === 'wfa'
      ? gender === 'male'
        ? WFA_BOYS
        : WFA_GIRLS
      : gender === 'male'
      ? HFA_BOYS
      : HFA_GIRLS;
  return table.map((pt) => {
    const sdNeg2 =
      Math.abs(pt.L) < 1e-6
        ? pt.M * Math.exp(-2 * pt.S)
        : pt.M * Math.pow(1 + pt.L * pt.S * -2, 1 / pt.L);
    const sdPos2 =
      Math.abs(pt.L) < 1e-6
        ? pt.M * Math.exp(2 * pt.S)
        : pt.M * Math.pow(1 + pt.L * pt.S * 2, 1 / pt.L);
    return {
      age_months: pt.x,
      median: Math.round(pt.M * 10) / 10,
      minus_2sd: Math.round(sdNeg2 * 10) / 10,
      plus_2sd: Math.round(sdPos2 * 10) / 10,
    };
  });
}

export type SmsEncoding = 'GSM-7' | 'UCS-2';

export interface SmsEstimate {
  encoding: SmsEncoding;
  characterCount: number;
  segmentCount: number;
}

const gsmBasic =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const gsmExtension = '^{}\\[~]|€\f';

export function estimateSms(text: string): SmsEstimate {
  let septets = 0;
  let isGsm7 = true;

  for (const character of text) {
    if (gsmBasic.includes(character)) {
      septets += 1;
    } else if (gsmExtension.includes(character)) {
      septets += 2;
    } else {
      isGsm7 = false;
      break;
    }
  }

  const characterCount = [...text].length;
  if (!characterCount) {
    return { encoding: 'GSM-7', characterCount: 0, segmentCount: 0 };
  }

  if (isGsm7) {
    return {
      encoding: 'GSM-7',
      characterCount,
      segmentCount: septets <= 160 ? 1 : Math.ceil(septets / 153),
    };
  }

  return {
    encoding: 'UCS-2',
    characterCount,
    segmentCount: text.length <= 70 ? 1 : Math.ceil(text.length / 67),
  };
}

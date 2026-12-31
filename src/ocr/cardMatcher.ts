import Fuse from 'fuse.js';
import { AGRICOLA_CARDS, CARD_BY_CODE, type AgricolaCard } from '../data/agricolaCards';

export interface OcrBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrTextItem {
  text: string;
  confidence: number;
  box: OcrBox;
}

export type MatchSource = 'code' | 'title' | 'both';

export interface MatchedCardItem {
  code: string;
  card: AgricolaCard;
  isPlaceholder: boolean;
  matchedBy: MatchSource;
  confidence: number;
  rawMatchedText: string[];
  box: OcrBox;
}

const VALID_DECK_PREFIXES = new Set(['A', 'B', 'C', 'D', 'E']);

const DIGIT_CONFUSION_MAP: Record<string, string> = {
  O: '0',
  o: '0',
  D: '0',
  Q: '0',
  I: '1',
  l: '1',
  i: '1',
  '|': '1',
  '!': '1',
  Z: '2',
  z: '2',
  S: '5',
  s: '5',
  b: '6',
  G: '6',
  B: '8',
  g: '9',
  q: '9',
};

const PREFIX_CONFUSION_MAP: Record<string, string> = {
  '4': 'A',
  '^': 'A',
  '8': 'B',
};

function normalizeTitle(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactTitle(input: string): string {
  return normalizeTitle(input).replace(/\s+/g, '');
}

interface SearchEntry {
  code: string;
  nameEn: string;
  normalized: string;
  compact: string;
}

const TITLE_SEARCH_ENTRIES: SearchEntry[] = AGRICOLA_CARDS.map((card) => ({
  code: card.code,
  nameEn: card.nameEn,
  normalized: normalizeTitle(card.nameEn),
  compact: compactTitle(card.nameEn),
}));

const EXACT_TITLE_MAP = new Map<string, AgricolaCard>();
for (const card of AGRICOLA_CARDS) {
  EXACT_TITLE_MAP.set(normalizeTitle(card.nameEn), card);
  EXACT_TITLE_MAP.set(compactTitle(card.nameEn), card);
}

const TITLE_FUSE = new Fuse(TITLE_SEARCH_ENTRIES, {
  keys: ['normalized', 'compact'],
  threshold: 0.24,
  ignoreLocation: true,
  includeScore: true,
  minMatchCharLength: 4,
});

/**
 * Chuẩn hóa một mã nhập tay hoặc chuỗi thô thành dạng `A095`.
 * Ví dụ: "95" -> "A095", "a14" -> "A014", "A095" -> "A095".
 */
export function normalizeManualCode(input: string, defaultDeck: 'A' | 'B' | 'C' | 'D' = 'A'): string | null {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return null;

  const fullMatch = /^([A-E])(\d{1,3})$/.exec(cleaned);
  if (fullMatch) {
    const num = Number.parseInt(fullMatch[2], 10);
    if (num >= 1 && num <= 999) {
      return `${fullMatch[1]}${String(num).padStart(3, '0')}`;
    }
    return null;
  }

  const digitsOnly = /^(\d{1,3})$/.exec(cleaned);
  if (digitsOnly) {
    const num = Number.parseInt(digitsOnly[1], 10);
    if (num >= 1 && num <= 999) {
      return `${defaultDeck}${String(num).padStart(3, '0')}`;
    }
  }

  return null;
}

/**
 * Tách và sửa lỗi OCR cho các mã lá bài dạng `[A-E]\d{3}` trong một đoạn text.
 * Yêu cầu bắt buộc có ít nhất 2 chữ số ASCII thật để tránh nhận nhầm từ tiếng Anh (VD: "Also", "Area").
 */
export function extractCardCodesFromText(text: string): string[] {
  const results: string[] = [];
  const seen = new Set<string>();

  // Chuẩn hóa khoảng trắng / dấu gạch nhỏ giữa tiền tố và số (VD: "A 110", "A-095")
  const preprocessed = text.replace(/\b([A-Ea-e48])[\s._-]{1,2}([0-9OolISsBZbGq|!]{3})\b/g, '$1$2');

  // Tách thành từng token theo ranh giới ký tự không thuộc chữ-số
  const tokens = preprocessed.split(/[^A-Za-z0-9|!]+/).filter(Boolean);

  for (const rawToken of tokens) {
    if (rawToken.length !== 4) continue;

    const rawPrefix = rawToken[0].toUpperCase();
    const rawDigits = rawToken.slice(1);

    // Đếm số chữ số thật (0-9) trong 3 ký tự cuối
    let realDigitCount = 0;
    let repairedDigits = '';
    let validDigits = true;

    for (const ch of rawDigits) {
      if (ch >= '0' && ch <= '9') {
        realDigitCount += 1;
        repairedDigits += ch;
      } else if (DIGIT_CONFUSION_MAP[ch]) {
        repairedDigits += DIGIT_CONFUSION_MAP[ch];
      } else {
        validDigits = false;
        break;
      }
    }

    if (!validDigits || realDigitCount < 2) continue;

    const numericVal = Number.parseInt(repairedDigits, 10);
    if (numericVal < 1 || numericVal > 400) continue;

    let prefix: string | null = null;
    if (VALID_DECK_PREFIXES.has(rawPrefix)) {
      prefix = rawPrefix;
    } else if (PREFIX_CONFUSION_MAP[rawPrefix]) {
      // Chỉ chấp nhận sửa prefix (VD: 4110 -> A110) nếu mã kết quả có trong từ điển đã biết
      const candidatePrefix = PREFIX_CONFUSION_MAP[rawPrefix];
      const candidateCode = `${candidatePrefix}${repairedDigits}`;
      if (CARD_BY_CODE.has(candidateCode)) {
        prefix = candidatePrefix;
      }
    }

    if (!prefix) continue;

    const code = `${prefix}${repairedDigits}`;
    // Nếu không phải prefix gốc trong DB và có ký tự bị sửa, chỉ nhận khi thuộc DB hoặc là mã 3 chữ số nguyên bản
    if (!CARD_BY_CODE.has(code) && realDigitCount < 3) {
      continue;
    }

    if (!seen.has(code)) {
      seen.add(code);
      results.push(code);
    }
  }

  return results;
}

/**
 * Tầng 2 (Dự phòng): Khớp tên tiếng Anh của lá bài khi mã góc phải bị mờ/lóa.
 */
export function matchCardByTitle(text: string): { card: AgricolaCard; score: number } | null {
  const cleaned = normalizeTitle(text);
  const compact = compactTitle(text);

  if (compact.length < 5 || cleaned.length > 34) {
    return null;
  }

  // Bỏ qua các câu mô tả effect điển hình để tránh khớp nhầm
  if (
    cleaned.startsWith('each time') ||
    cleaned.startsWith('when you') ||
    cleaned.startsWith('during scoring') ||
    cleaned.startsWith('in the ') ||
    cleaned.startsWith('once you') ||
    cleaned.startsWith('for 1 ')
  ) {
    return null;
  }

  const exact = EXACT_TITLE_MAP.get(cleaned) ?? EXACT_TITLE_MAP.get(compact);
  if (exact) {
    return { card: exact, score: 0 };
  }

  const fuseMatches = TITLE_FUSE.search(cleaned);
  const best = fuseMatches[0];
  if (!best || best.score === undefined || best.score > 0.24) {
    return null;
  }

  const lengthRatio = compact.length / best.item.compact.length;
  if (lengthRatio < 0.72 || lengthRatio > 1.38) {
    return null;
  }

  const card = CARD_BY_CODE.get(best.item.code);
  if (!card) return null;

  return { card, score: best.score };
}

export function createPlaceholderCard(code: string): AgricolaCard {
  const deckChar = code[0];
  const deck = (deckChar === 'B' || deckChar === 'C' || deckChar === 'D' ? deckChar : 'A') as
    | 'A'
    | 'B'
    | 'C'
    | 'D';

  return {
    code,
    deck,
    category: 'Occupation',
    nameEn: `Card ${code} (Mock chưa có)`,
    nameVi: `Chưa có bản dịch mẫu cho ${code}`,
    effectEn: `Detected code ${code} from camera/photo, not yet present in the 23-card POC mock dataset.`,
    effectVi: `Hệ thống OCR đã nhận diện chính xác mã ${code}! Lá bài này chưa được nhập vào bộ dữ liệu mẫu 23 lá của bản POC. Khi nạp file JSON dịch đầy đủ của Agricola, nội dung dịch tiếng Việt sẽ tự động hiển thị tại đây.`,
  };
}

/**
 * Kết hợp toàn bộ kết quả OCR (nhiều hộp chữ trên 1 ảnh có 1–18 lá bài)
 * thành danh sách lá bài đã khử trùng lặp và sắp xếp theo thứ tự đọc (cột trái → phải, trên → dưới).
 */
export function matchCardsFromOcrItems(items: OcrTextItem[]): MatchedCardItem[] {
  const byCode = new Map<string, MatchedCardItem>();

  const registerMatch = (
    code: string,
    matchedBy: 'code' | 'title',
    confidence: number,
    rawText: string,
    box: OcrBox,
  ) => {
    const knownCard = CARD_BY_CODE.get(code);
    const card = knownCard ?? createPlaceholderCard(code);
    const existing = byCode.get(code);

    if (!existing) {
      byCode.set(code, {
        code,
        card,
        isPlaceholder: !knownCard,
        matchedBy,
        confidence,
        rawMatchedText: [rawText],
        box,
      });
      return;
    }

    if (existing.matchedBy !== matchedBy) {
      existing.matchedBy = 'both';
    }
    existing.confidence = Math.max(existing.confidence, confidence);
    if (!existing.rawMatchedText.includes(rawText)) {
      existing.rawMatchedText.push(rawText);
    }
    // Ưu tiên box của mã bài nếu có (nhỏ gọn, đúng góc phải)
    if (matchedBy === 'code') {
      existing.box = box;
    }
  };

  for (const item of items) {
    const text = item.text.trim();
    if (!text) continue;

    // Tầng 1: Trích xuất mã lá bài [A-E]###
    const codes = extractCardCodesFromText(text);
    for (const code of codes) {
      registerMatch(code, 'code', item.confidence, text, item.box);
    }

    // Tầng 2: Dự phòng theo tên tiếng Anh của lá bài
    const titleMatch = matchCardByTitle(text);
    if (titleMatch) {
      const titleConf = Math.min(item.confidence, 1 - titleMatch.score);
      registerMatch(titleMatch.card.code, 'title', titleConf, text, item.box);
    }
  }

  // Sắp xếp theo thứ tự tự nhiên trên bàn chơi:
  // Ước lượng tâm ngang (anchorX) của từng lá bài để hộp mã (góc phải) và hộp tên (giữa lá)
  // cùng rơi vào đúng một cột khi xếp dọc 1 cột hoặc xếp nhiều cột song song.
  const matched = Array.from(byCode.values());
  if (matched.length <= 1) return matched;

  const getAnchorX = (item: MatchedCardItem): number => {
    const centerX = item.box.x + item.box.width / 2;
    if (item.matchedBy === 'title') {
      return centerX;
    }
    // Mã bài nằm sát mép phải của lá bài (~2.4x chiều rộng hộp mã tính từ tâm lá)
    return Math.max(0, centerX - item.box.width * 2.4);
  };

  const anchors = matched.map((item) => ({ item, anchorX: getAnchorX(item) }));
  const xs = anchors.map((a) => a.anchorX);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const xSpan = maxX - minX;

  // Nếu mọi lá bài nằm gọn trong 1 cột dọc → chỉ cần sắp từ trên xuống dưới
  if (xSpan < 260) {
    return matched.sort((a, b) => a.box.y - b.box.y);
  }

  // Nhiều cột song song (VD: xếp 2-3 cột trên bàn) → gom theo cột trái -> phải, rồi trên -> dưới
  const colWidth = Math.max(260, xSpan / Math.max(2, Math.round(xSpan / 320) + 1));
  return anchors
    .sort((a, b) => {
      const colA = Math.floor((a.anchorX - minX) / colWidth);
      const colB = Math.floor((b.anchorX - minX) / colWidth);
      if (colA !== colB) return colA - colB;
      return a.item.box.y - b.item.box.y;
    })
    .map((entry) => entry.item);
}

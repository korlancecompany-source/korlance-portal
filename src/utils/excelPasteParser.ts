import { resolveCourseConfig } from '@/data/mock/courseCatalog';
import { CourseConfig } from '@/types/portal';

export interface ParsedExcelStudent {
  rowKey: string;
  fullName: string;
  email: string;
  phone: string;
  college: string;
  department: string;
  courseOrDomain: string;
  academicYear: string;
  graduationYear: number;
  valid: boolean;
  issue?: string;
}

const EMAIL_EXACT_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const EMAIL_IN_TEXT_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_CELL_RE = /^\+?(?:91[\s-]?)?[6-9]\d{9}$|^\+?\d[\d\s()-]{7,15}\d$/;

const BRANCH_CODES = new Set([
  'CSE',
  'ECE',
  'EEE',
  'IT',
  'MECH',
  'CIVIL',
  'AIDS',
  'AIML',
  'CSBS',
  'CSD',
  'IOT',
  'MCA',
  'BCA',
  'BSC',
  'MSC',
  'BTECH',
  'MTECH',
  'MBA',
  'BBA',
]);

export function splitStructuredRow(line: string): string[] | null {
  if (line.includes('\t')) return line.split('\t').map((v) => v.trim());
  if (line.includes(',')) {
    // Respect simple quoted CSV cells when present
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }
  if (line.includes(';')) return line.split(';').map((v) => v.trim());
  if (line.includes('|')) return line.split('|').map((v) => v.trim());
  return null;
}

function isTimestampOrDateCell(val: string): boolean {
  const s = val.trim();
  if (!s) return true;
  if (/^\d{1,2}[-/][A-Za-z]{3}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?(?:AM|PM))?)?$/i.test(s)) {
    return true;
  }
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?(?:AM|PM))?)?$/i.test(s)) {
    return true;
  }
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[T\s]\d{1,2}:\d{2}.*)?$/i.test(s)) {
    return true;
  }
  if (/^\d{1,2}:\d{2}(?::\d{2})?(?:\s?(?:AM|PM))?$/i.test(s)) {
    return true;
  }
  return false;
}

function isNoiseCell(val: string): boolean {
  const s = val.trim();
  if (!s || s === '-' || s === '—' || s === 'N/A' || s === 'NA') return true;
  if (isTimestampOrDateCell(s)) return true;
  if (/^\[[^\]]+\]\(https?:\/\//i.test(s) || /^https?:\/\//i.test(s)) return true;
  if (/^(?:KRL|KTC|APP|REF|STU)-[A-Z0-9-]+$/i.test(s)) return true;
  if (/^\d{2}[A-Z]{2,5}\d{3,6}$/i.test(s)) return true; // Reg/Roll no e.g. 23BCT0168, 23BAI0164
  if (/^Submitted(?:\s+by\s+student)?$/i.test(s) || /^Pending$/i.test(s) || /^Auto Submitted$/i.test(s)) {
    return true;
  }
  if (/^\d+\/\d+(?:\s*\(\d+\s*marks?\))?$/i.test(s)) return true; // e.g. 7/7 (10 marks)
  if (/^\d+(?:\.\d+)?$/.test(s) && s.replace(/\D/g, '').length <= 6) return true; // Marks / small counts / percentages
  return false;
}

function extractPhoneFromCell(val: string): string | null {
  const s = val.trim();
  if (!s || isTimestampOrDateCell(s)) return null;
  if (/^20[2-3]\d$/.test(s)) return null; // Grad year
  if (PHONE_CELL_RE.test(s)) {
    return s.replace(/\s+/g, ' ');
  }
  const digitsOnly = s.replace(/\D/g, '');
  if (digitsOnly.length >= 10 && digitsOnly.length <= 13 && /^[+]?[\d\s()-]+$/.test(s)) {
    return s;
  }
  return null;
}

function matchCourseFromText(text: string, courses: CourseConfig[]): CourseConfig | undefined {
  const lower = text.trim().toLowerCase();
  if (!lower) return undefined;

  // Prefer exact course name first, then longest alias/name substring match
  const exact = courses.find((c) => c.name.toLowerCase() === lower);
  if (exact) return exact;

  const candidates: Array<{ course: CourseConfig; score: number }> = [];
  for (const c of courses) {
    const names = [c.name, ...(c.aliases ?? [])];
    for (const alias of names) {
      const aLower = alias.toLowerCase().trim();
      if (aLower.length < 2) continue;
      if (lower === aLower) {
        candidates.push({ course: c, score: aLower.length + 1000 });
      } else if (lower.includes(aLower)) {
        candidates.push({ course: c, score: aLower.length });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.course;
}

function collapseAdjacentDuplicateName(rawName: string): string {
  const words = rawName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      return firstHalf;
    }
  }
  return words.join(' ');
}

function parseCellsForStudent(
  cells: string[],
  defaultCourse: string,
  courses: CourseConfig[]
): Omit<ParsedExcelStudent, 'rowKey' | 'valid' | 'issue'> {
  let email = '';
  let phone = 'Not provided';
  let department = 'Engineering';
  let matchedCourse: CourseConfig | undefined;
  let academicYear = '4th Year';
  let graduationYear = 2027;
  const textCandidates: string[] = [];

  for (const rawCell of cells) {
    const cell = rawCell.trim();
    if (!cell) continue;

    // 1. Check Email
    if (!email && EMAIL_EXACT_RE.test(cell)) {
      email = cell.toLowerCase();
      continue;
    }
    if (!email) {
      const embeddedEmail = cell.match(EMAIL_IN_TEXT_RE);
      if (embeddedEmail) {
        email = embeddedEmail[0].toLowerCase();
        const leftover = cell.replace(embeddedEmail[0], '').trim();
        if (!leftover || isNoiseCell(leftover)) continue;
      }
    }

    // 2. Skip known spreadsheet noise (timestamps, scores, markdown resume links, roll nos, KTC IDs)
    if (isNoiseCell(cell)) continue;

    // 3. Graduation year or Academic year
    if (/^20[2-3]\d$/.test(cell)) {
      graduationYear = Number(cell);
      continue;
    }
    if (/^(?:1st|2nd|3rd|4th)\s*(?:yr|year)?$/i.test(cell)) {
      academicYear = cell;
      continue;
    }

    // 4. Phone / Mobile
    if (phone === 'Not provided') {
      const detectedPhone = extractPhoneFromCell(cell);
      if (detectedPhone) {
        phone = detectedPhone;
        continue;
      }
    }

    // 5. Short branch code (CSE / ECE / etc.)
    const upper = cell.toUpperCase();
    if (BRANCH_CODES.has(upper) && cell.length <= 6) {
      if (upper === 'IOT' && !matchedCourse) {
        matchedCourse = matchCourseFromText('IOT', courses);
      } else {
        department = upper;
      }
      continue;
    }

    // 6. Course / Domain matching
    if (!matchedCourse) {
      const courseMatch = matchCourseFromText(cell, courses);
      if (courseMatch) {
        matchedCourse = courseMatch;
        continue;
      }
    }

    textCandidates.push(cell);
  }

  // Deduplicate adjacent repeated name cell (e.g. when sheet has student name in both Name & College columns)
  const rawName = textCandidates[0] ? collapseAdjacentDuplicateName(textCandidates[0]) : '';
  const secondText = textCandidates.find(
    (t, idx) => idx > 0 && t.toLowerCase() !== rawName.toLowerCase()
  );
  const fullName = rawName || (email ? email.split('@')[0] : '');
  const college = secondText || 'Campus / Direct Intake';

  return {
    fullName,
    email,
    phone,
    college,
    department,
    courseOrDomain: (matchedCourse ?? resolveCourseConfig(defaultCourse, courses)).name,
    academicYear,
    graduationYear,
  };
}

function parseFreeformSingleLine(
  line: string,
  defaultCourse: string,
  courses: CourseConfig[]
): Omit<ParsedExcelStudent, 'rowKey' | 'valid' | 'issue'> {
  let working = line.trim();

  // Strip markdown links, URLs, timestamps, portal IDs, score metrics, reg numbers
  working = working
    .replace(/\[[^\]]*\]\(https?:\/\/[^)]+\)/gi, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b\d{1,2}[-/][A-Za-z]{3}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?(?:AM|PM))?)?\b/gi, ' ')
    .replace(/\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2})?\b/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(?:\s?(?:AM|PM))\b/gi, ' ')
    .replace(/\b(?:KRL|KTC|APP|REF)-[A-Z0-9-]+\b/gi, ' ')
    .replace(/\b\d+\/\d+\s*\(\d+\s*marks?\)/gi, ' ')
    .replace(/\bSubmitted(?:\s+by\s+student)?\b/gi, ' ')
    .replace(/\b\d{2}[A-Z]{2,5}\d{3,6}\b/g, ' ');

  const cleanEmailMatch = working.match(EMAIL_IN_TEXT_RE);
  const email = cleanEmailMatch ? cleanEmailMatch[0].toLowerCase() : '';

  const matchedCourse = matchCourseFromText(working, courses);
  if (matchedCourse) {
    const aliasPatterns = [matchedCourse.name, ...(matchedCourse.aliases ?? [])]
      .filter((a) => a.trim().length > 2)
      .sort((a, b) => b.length - a.length);
    for (const pat of aliasPatterns) {
      const escaped = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escaped, 'ig');
      if (re.test(working)) {
        working = working.replace(re, ' ');
        break;
      }
    }
  }

  const tokens = working.split(/\s+/).filter(Boolean);
  const emailMarkerIdx = tokens.findIndex((t) => EMAIL_IN_TEXT_RE.test(t));
  const phoneIdx = tokens.findIndex(
    (t, i) => i !== emailMarkerIdx && /^\+?\d[\d()-]{7,15}$/.test(t)
  );
  const phone = phoneIdx >= 0 ? tokens[phoneIdx] : 'Not provided';
  const gradIdx = tokens.findIndex(
    (t, i) => i !== emailMarkerIdx && i !== phoneIdx && /^20[2-3]\d$/.test(t)
  );
  const graduationYear = gradIdx >= 0 ? Number(tokens[gradIdx]) : 2027;

  const anchor = Math.min(
    emailMarkerIdx >= 0 ? emailMarkerIdx : tokens.length,
    phoneIdx >= 0 ? phoneIdx : tokens.length
  );

  let department = 'Engineering';
  const beforeContact: string[] = [];
  const afterContact: string[] = [];
  tokens.forEach((tok, idx) => {
    if (idx === emailMarkerIdx || idx === phoneIdx || idx === gradIdx) return;
    if (/^\d+(?:\.\d+)?$/.test(tok) && tok.replace(/\D/g, '').length <= 6) return;
    if (BRANCH_CODES.has(tok.toUpperCase()) && tok.length <= 5) {
      department = tok.toUpperCase();
      return;
    }
    if (idx < anchor) {
      beforeContact.push(tok);
    } else {
      afterContact.push(tok);
    }
  });

  const beforeCollapsed = collapseAdjacentDuplicateName(beforeContact.join(' '));
  const afterCollapsed = collapseAdjacentDuplicateName(afterContact.join(' '));
  const fullName =
    beforeCollapsed || afterCollapsed || (email ? email.split('@')[0] : '');
  const college =
    beforeCollapsed && afterCollapsed && afterCollapsed.toLowerCase() !== beforeCollapsed.toLowerCase()
      ? afterCollapsed
      : 'Campus / Direct Intake';

  return {
    fullName,
    email,
    phone,
    college,
    department,
    courseOrDomain: (matchedCourse ?? resolveCourseConfig(defaultCourse, courses)).name,
    academicYear: '4th Year',
    graduationYear,
  };
}

export function parseExcelOrTextImport(
  rawText: string,
  defaultCourse: string,
  courses: CourseConfig[]
): ParsedExcelStudent[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  // Check if pasted content is a header-based horizontal sheet (TSV / CSV)
  const firstStructured = splitStructuredRow(lines[0]);
  const firstCellsLower = (firstStructured ?? []).map((c) => c.toLowerCase());
  const hasExplicitHeader =
    Boolean(firstStructured && firstStructured.length >= 2) &&
    firstCellsLower.some((c) => c.includes('mail')) &&
    firstCellsLower.some((c) => c.includes('name'));

  if (hasExplicitHeader && firstStructured) {
    const colIdx = {
      name: firstCellsLower.findIndex((c) => c.includes('name')),
      email: firstCellsLower.findIndex((c) => c.includes('mail')),
      phone: firstCellsLower.findIndex((c) => c.includes('phone') || c.includes('mobile')),
      college: firstCellsLower.findIndex(
        (c) => c.includes('college') || c.includes('univ') || c.includes('city')
      ),
      course: firstCellsLower.findIndex(
        (c) => c.includes('course') || c.includes('domain') || c.includes('track')
      ),
      year: firstCellsLower.findIndex((c) => c.includes('academic')),
      grad: firstCellsLower.findIndex((c) => c.includes('grad')),
    };

    return lines.slice(1).map((line, idx) => {
      const cells = splitStructuredRow(line) ?? [line];
      const hasMappedEmail =
        colIdx.email >= 0 && EMAIL_EXACT_RE.test((cells[colIdx.email] ?? '').trim());
      if (hasMappedEmail) {
        const fullName = collapseAdjacentDuplicateName(cells[colIdx.name >= 0 ? colIdx.name : 0] ?? '');
        const email = (cells[colIdx.email] ?? '').trim().toLowerCase();
        const phone = (colIdx.phone >= 0 ? cells[colIdx.phone] : '') || 'Not provided';
        const college = (colIdx.college >= 0 ? cells[colIdx.college] : '') || 'Imported Campus List';
        const rawCourse = (colIdx.course >= 0 ? cells[colIdx.course] : '') || defaultCourse;
        const academicYear = (colIdx.year >= 0 ? cells[colIdx.year] : '') || '4th Year';
        const gradRaw = Number(colIdx.grad >= 0 ? cells[colIdx.grad] : 2027);
        const graduationYear = Number.isFinite(gradRaw) && gradRaw > 2020 ? gradRaw : 2027;
        return {
          rowKey: `row-${idx}-${email}`,
          fullName,
          email,
          phone,
          college,
          department: 'Engineering',
          courseOrDomain: resolveCourseConfig(rawCourse, courses).name,
          academicYear,
          graduationYear,
          valid: Boolean(fullName) && EMAIL_EXACT_RE.test(email),
          issue: !EMAIL_EXACT_RE.test(email)
            ? 'Valid email ID not found'
            : !fullName
              ? 'Missing student name'
              : undefined,
        };
      }
      const parsed = parseCellsForStudent(cells, defaultCourse, courses);
      const valid = Boolean(parsed.fullName.trim()) && EMAIL_EXACT_RE.test(parsed.email);
      return {
        rowKey: `row-${idx}-${parsed.email}`,
        ...parsed,
        valid,
        issue: !EMAIL_EXACT_RE.test(parsed.email)
          ? 'Valid email ID not found'
          : !parsed.fullName.trim()
            ? 'Missing student name'
            : undefined,
      };
    });
  }

  // Detect Multi-Line Sheet Block paste (where each cell of a spreadsheet row landed on its own newline)
  const emailLineIndices: number[] = [];
  lines.forEach((line, idx) => {
    if (EMAIL_IN_TEXT_RE.test(line)) {
      emailLineIndices.push(idx);
    }
  });

  const isMultiLineBlocks =
    emailLineIndices.length > 0 &&
    lines.length > emailLineIndices.length * 1.6 &&
    !lines.every((l) => Boolean(splitStructuredRow(l)?.length && splitStructuredRow(l)!.length >= 2));

  if (isMultiLineBlocks) {
    const results: ParsedExcelStudent[] = [];
    let scanStart = 0;

    for (let k = 0; k < emailLineIndices.length; k++) {
      const eIdx = emailLineIndices[k];
      const nextEmailIdx = k + 1 < emailLineIndices.length ? emailLineIndices[k + 1] : lines.length;

      // Gather immediate post-email phone/course lines (only up to 3 lines, stop on noise or plain text)
      const postCells: string[] = [];
      let consumedUntil = eIdx + 1;
      for (let j = eIdx + 1; j < Math.min(nextEmailIdx, eIdx + 4); j++) {
        const line = lines[j];
        if (isNoiseCell(line)) break;
        const isPhone = Boolean(extractPhoneFromCell(line));
        const isCourse = Boolean(matchCourseFromText(line, courses));
        if (isPhone || isCourse) {
          postCells.push(line);
          consumedUntil = j + 1;
        } else {
          break;
        }
      }

      const blockCells = [...lines.slice(scanStart, eIdx + 1), ...postCells];
      const parsed = parseCellsForStudent(blockCells, defaultCourse, courses);
      const valid = Boolean(parsed.fullName.trim()) && EMAIL_EXACT_RE.test(parsed.email);

      results.push({
        rowKey: `blk-${k}-${parsed.email}`,
        ...parsed,
        valid,
        issue: !EMAIL_EXACT_RE.test(parsed.email)
          ? 'Valid email ID not found'
          : !parsed.fullName.trim()
            ? 'Missing student name'
            : undefined,
      });

      scanStart = consumedUntil;
    }
    return results;
  }

  // Horizontal Row Mode (1 student per line: TSV, CSV, or freeform text)
  return lines.map((line, idx) => {
    const cells = splitStructuredRow(line);
    const parsed =
      cells && cells.length >= 2
        ? parseCellsForStudent(cells, defaultCourse, courses)
        : parseFreeformSingleLine(line, defaultCourse, courses);

    const valid = Boolean(parsed.fullName.trim()) && EMAIL_EXACT_RE.test(parsed.email);
    return {
      rowKey: `line-${idx}-${parsed.email}`,
      ...parsed,
      valid,
      issue: !EMAIL_EXACT_RE.test(parsed.email)
        ? 'Valid email ID not found on line'
        : !parsed.fullName.trim()
          ? 'Missing name'
          : undefined,
    };
  });
}

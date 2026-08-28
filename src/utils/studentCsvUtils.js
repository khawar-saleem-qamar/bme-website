/** Parse student emails from a CSV (one email per row; optional "email" header). */
export function parseStudentEmailsFromCsv(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const header = lines[0].toLowerCase().replace(/"/g, "").split(",")[0].trim();
  const startIndex = header === "email" ? 1 : 0;

  return lines.slice(startIndex).map((line) => {
    if (line.startsWith('"')) {
      const match = line.match(/^"([^"]*)"/);
      return (match ? match[1] : line.split(",")[0]).trim();
    }
    return line.split(",")[0].trim().replace(/^"|"$/g, "");
  }).filter(Boolean);
}

export function isValidStudentEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((email || "").trim());
}

/**
 * Match CSV emails to institute seat students.
 * Returns matched student records, ignored emails, and duplicates found in the CSV.
 */
export function matchCsvEmailsToStudents(emails, instituteStudents = []) {
  const byEmail = new Map();
  instituteStudents.forEach((s) => {
    const key = (s.email || "").trim().toLowerCase();
    if (key) byEmail.set(key, s);
  });

  const matched = [];
  const matchedIdSet = new Set();
  const ignored = [];
  const duplicates = [];
  const seen = new Set();

  emails.forEach((raw) => {
    const email = (raw || "").trim().toLowerCase();
    if (!email) return;

    if (seen.has(email)) {
      if (!duplicates.includes(email)) duplicates.push(email);
      return;
    }
    seen.add(email);

    if (!isValidStudentEmail(email)) {
      ignored.push(email);
      return;
    }

    const student = byEmail.get(email);
    if (student) {
      if (!matchedIdSet.has(student.id)) {
        matched.push({
          id: student.id,
          email: student.email || email,
          name: student.name || "",
        });
        matchedIdSet.add(student.id);
      }
    } else {
      ignored.push(email);
    }
  });

  return {
    matched,
    ignored,
    duplicates,
    totalParsed: seen.size,
  };
}

export function downloadStudentCsvTemplate() {
  const template = "email\nstudent1@example.com\nstudent2@example.com\n";
  const blob = new Blob([template], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "material-assignment-students-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}

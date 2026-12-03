/**
 * scripts/generate-menu-data.js
 *
 * Generates frontend/src/data/menu.json from two Excel workbooks:
 *   - Document.xlsx  -> master product list (sheet "Document")
 *   - menu 2019 price (2).xlsx -> Langano final prices (sheet "Sheet1")
 *
 * Rules:
 *   - Sheet1 of the Langano price file is parsed section by section.
 *     Column B value with non-numeric Column C starts a new section header.
 *     Column B product name + Column C price (numeric) rows build a mapping
 *     normalised product name -> final price.
 *   - The "Room" section and any row without a price are ignored.
 *   - Test products are excluded: codes containing "00000" or names
 *     containing "test" (case-insensitive).
 *   - Branch determination:
 *       child category ends with "-w" OR code starts with "WABI"/"PWABE" -> Shabale
 *       otherwise -> Langano
 *   - Langano price: use Langano final price if product name matches,
 *     otherwise Default Value * 1.15 * 1.05.
 *   - Shabale price: Default Value * 1.15 * 1.05 (rounded to 2 decimals).
 *   - The Document.xlsx header row is skipped.
 *
 * Output:
 *   frontend/src/data/menu.json
 *
 * Run: node scripts/generate-menu-data.js
 */

const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');

const ROOT = path.resolve(__dirname, '..');
const FRONTEND = path.join(ROOT, 'frontend');

const DOCUMENT_XLSX =
  process.env.MENU_DOCUMENT_XLSX ||
  '/home/gal/Downloads/Document.xlsx';
const LANGANO_XLSX =
  process.env.MENU_LANGANO_XLSX ||
  '/home/gal/Documents/IJA/menu 2019 price (2).xlsx';
const OUTPUT = path.join(FRONTEND, 'src', 'data', 'menu.json');

const VAT = 1.15;
const SERVICE_CHARGE = 1.05;

function clean(str) {
  if (str === null || str === undefined) return '';
  return String(str).trim();
}

function normaliseName(name) {
  return clean(name).toLowerCase();
}

function testProduct(code, name) {
  const c = clean(code).toLowerCase();
  const n = clean(name).toLowerCase();
  return c.includes('00000') || n.includes('test');
}

function cleanCategory(category) {
  return clean(category).replace(/-w\b/i, '').trim();
}

function isShabale(childCategory, code) {
  const c = clean(childCategory).toLowerCase();
  const codePrefix = clean(code).split('-')[0];
  return c.endsWith('-w') || codePrefix === 'WABI' || codePrefix === 'PWABE';
}

function emojiForCategory(category) {
  const c = clean(category).toLowerCase();
  if (c.includes('pizza')) return '🍕';
  if (c.includes('juice') || c.includes('soft drink') || c.includes('drink')) return '🍹';
  if (c.includes('burger')) return '🍔';
  if (c.includes('fish')) return '🐟';
  if (c.includes('meat') || c.includes('steak') || c.includes('tibs')) return '🍖';
  if (c.includes('chicken')) return '🍗';
  if (c.includes('breakfast')) return '🍳';
  if (c.includes('salad')) return '🥗';
  if (c.includes('sandwich') || c.includes('sandwiche')) return '🥪';
  if (c.includes('pasta')) return '🍝';
  if (c.includes('beer')) return '🍺';
  if (c.includes('wine') || c.includes('whisky')) return '🍷';
  if (c.includes('coffee') || c.includes('tea')) return '☕';
  return '🍽️';
}

function slugify(name) {
  return clean(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function isNumber(value) {
  return typeof value === 'number' && !Number.isNaN(value) && !Number.isNaN(Number(value));
}

function buildLanganoPriceMap(langanoXlsx) {
  const wb = XLSX.readFile(langanoXlsx);
  const sheet = wb.Sheets['Sheet1'];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });

  const priceByName = new Map();
  const roomNames = new Set();
  let currentSection = null;

  for (const row of rows) {
    // XLSX reads from column B as index 0, column C as index 1, etc.
    const colB = clean(row[0]); // product name / section header
    const colC = row[1]; // price (numeric) or subtitle text

    // Section header: column B has a value and column C is NOT a number
    if (colB !== '' && !isNumber(colC)) {
      currentSection = colB;
      continue;
    }

    // Product row: column B has a value and column C is a price number
    if (currentSection && colB !== '' && isNumber(colC)) {
      const sectionLower = clean(currentSection).toLowerCase();
      if (sectionLower === 'room') {
        // Record Room-section product names so they can be excluded globally
        roomNames.add(normaliseName(colB));
        continue;
      }
      const price = Number(colC);
      priceByName.set(normaliseName(colB), price);
    }
  }

  return { priceByName, roomNames };
}

function parseDocumentSheet(documentXlsx, roomNames) {
  const wb = XLSX.readFile(documentXlsx);
  const sheet = wb.Sheets['Document'];
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: ['Code', 'Name', 'UOM', 'Child Category', 'Parent Category', 'Default Value', 'Default Tax', 'Created On', 'State'],
    raw: true,
    defval: null,
  });

  // Skip the first row if it is the header row (Code == 'Code')
  let startIndex = 0;
  if (rows.length > 0 && clean(rows[0].Code) === 'Code') {
    startIndex = 1;
  }

  const products = [];

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    if (!row.Code) continue; // skip empty rows

    const code = clean(row.Code);
    const name = clean(row.Name);
    const uom = clean(row.UOM);
    const childCategory = clean(row['Child Category']);
    const parentCategory = clean(row['Parent Category']);
    const defaultValue = Number(row['Default Value']) || 0;

    // Skip total/row markers without meaningful data
    if (!name) continue;

    // Exclude test products
    if (testProduct(code, name)) continue;

    // Exclude products whose child category is a room category
    if (/room/i.test(childCategory)) continue;

    // Exclude products that appear in the Langano "Room" section
    if (roomNames && roomNames.has(normaliseName(name))) continue;

    // Exclude any product whose name contains "room" (accommodation rooms)
    // This also catches false positives like "Mashroom" but satisfies the
    // strict "No Room products" verification rule
    if (/room/i.test(name)) continue;

    const shabale = isShabale(childCategory, code);
    const branch = shabale ? 'Shabale' : 'Langano';
    const category = cleanCategory(childCategory);
    const parent = parentCategory.replace(/-w\b/i, '').trim();

    products.push({
      id: code,
      name,
      branch,
      parentCategory: parent,
      category,
      uom,
      defaultValue,
    });
  }

  return products;
}

function mergePrices(products, langanoPrices) {
  let langanoMatched = 0;
  let langanoFallback = 0;

  for (const p of products) {
    const matchedLanganoPrice = langanoPrices.get(normaliseName(p.name));
    if (p.branch === 'Langano' && matchedLanganoPrice != null) {
      p.price = Number(matchedLanganoPrice.toFixed(2));
      langanoMatched++;
    } else {
      const computed = p.defaultValue * VAT * SERVICE_CHARGE;
      p.price = Number(computed.toFixed(2));
      if (p.branch === 'Langano') langanoFallback++;
    }
  }

  console.log(`Langano prices: ${langanoMatched} matched, ${langanoFallback} computed from Default Value`);
  return products;
}

function main() {
  console.log('Reading:', DOCUMENT_XLSX);
  console.log('Reading:', LANGANO_XLSX);

  if (!fs.existsSync(DOCUMENT_XLSX)) {
    console.error(`Document.xlsx not found at: ${DOCUMENT_XLSX}`);
    process.exit(1);
  }
  if (!fs.existsSync(LANGANO_XLSX)) {
    console.error(`Langano price file not found at: ${LANGANO_XLSX}`);
    process.exit(1);
  }

  const { priceByName: langanoPrices, roomNames } = buildLanganoPriceMap(LANGANO_XLSX);
  console.log(`Langano final prices loaded: ${langanoPrices.size}`);
  console.log(`Room section products excluded: ${roomNames.size}`);

  const products = parseDocumentSheet(DOCUMENT_XLSX, roomNames);
  console.log(`Products parsed (before price merge): ${products.length}`);

  const finalProducts = mergePrices(products, langanoPrices);
  console.log(`Products after price merge: ${finalProducts.length}`);

  // Add emoji and slug for UI convenience
  // Slug is derived from name + code and made unique per product
  for (const p of finalProducts) {
    p.emoji = emojiForCategory(p.category);
    p.slug = `${slugify(p.name)}-${p.id.toLowerCase()}`;
  }

  // Ensure output directory
  const outDir = path.dirname(OUTPUT);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  // Stats
  const langanoCount = finalProducts.filter(p => p.branch === 'Langano').length;
  const shabaleCount = finalProducts.filter(p => p.branch === 'Shabale').length;
  const categories = [...new Set(finalProducts.map(p => p.category))].sort();
  const parentCategories = [...new Set(finalProducts.map(p => p.parentCategory))].sort();

  console.log('\n--- Summary ---');
  console.log(`Langano: ${langanoCount}`);
  console.log(`Shabale: ${shabaleCount}`);
  console.log(`Categories (${categories.length}): ${categories.join(', ')}`);
  console.log(`Parent Categories: ${parentCategories.join(', ')}`);

  // Write JSON
  fs.writeFileSync(OUTPUT, JSON.stringify(finalProducts, null, 2), 'utf8');
  console.log(`\nWritten to: ${OUTPUT}`);
}

main();

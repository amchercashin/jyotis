import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = join(__dirname, '..');
const INDEX_HTML = readFileSync(join(WEB_ROOT, 'index.html'), 'utf8');
const APP_CSS = readFileSync(join(WEB_ROOT, 'src/styles/app.css'), 'utf8');
const SRC_DIR = join(WEB_ROOT, 'src');

const BASE_VIEWPORT = 'width=device-width, initial-scale=1.0, viewport-fit=cover';

const UA = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  iphonePwa:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  ipadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  ipadLegacy:
    'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
  android:
    'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
};

function getViewportScript(): string {
  const scripts = [...INDEX_HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '');
  const script = scripts.find((s) => s.includes('maximum-scale=1'));
  if (!script) throw new Error('apps/web/index.html has no inline iOS viewport script');
  return script;
}

function runViewportScript(
  userAgent: string,
  maxTouchPoints: number,
  initialContent = BASE_VIEWPORT,
): string {
  let content = initialContent;
  const mockMeta = {
    getAttribute: (name: string) => (name === 'content' ? content : null),
    setAttribute: (name: string, value: string) => {
      if (name === 'content') content = value;
    },
  };
  const mockDocument = {
    querySelector: (selector: string) => (selector === 'meta[name="viewport"]' ? mockMeta : null),
  };
  const mockNavigator = { userAgent, maxTouchPoints };
  const fn = new Function('navigator', 'document', getViewportScript());
  fn(mockNavigator, mockDocument);
  return content;
}

function listTsxFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...listTsxFiles(full));
    } else if (full.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

const FORM_TAGS = new Set(['input', 'select', 'textarea']);
const NON_TEXT_INPUT_TYPES = new Set(['checkbox', 'radio', 'range', 'file', 'hidden']);

interface InlineFontOffender {
  where: string;
  tag: string;
  fontSize: string;
}

function parsePx(expr: ts.Expression): number | null {
  if (ts.isNumericLiteral(expr)) return Number(expr.text);
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    const px = /^(\d+(?:\.\d+)?)px$/i.exec(expr.text.trim());
    if (px) return Number(px[1]);
    const rem = /^(\d+(?:\.\d+)?)rem$/i.exec(expr.text.trim());
    if (rem) return Number(rem[1]) * 16;
  }
  return null;
}

function scanInlineSmallFontSizes(filePath: string, source: string): InlineFontOffender[] {
  const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const offenders: InlineFontOffender[] = [];

  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf);
      if (FORM_TAGS.has(tag)) {
        let inputType: string | null = null;
        let styleAttr: ts.JsxAttribute | null = null;
        for (const prop of node.attributes.properties) {
          if (!ts.isJsxAttribute(prop)) continue;
          const attrName = prop.name.getText(sf);
          if (attrName === 'type' && prop.initializer && ts.isStringLiteral(prop.initializer)) {
            inputType = prop.initializer.text;
          } else if (attrName === 'style') {
            styleAttr = prop;
          }
        }

        if (
          !(tag === 'input' && inputType && NON_TEXT_INPUT_TYPES.has(inputType)) &&
          styleAttr?.initializer &&
          ts.isJsxExpression(styleAttr.initializer) &&
          styleAttr.initializer.expression &&
          ts.isObjectLiteralExpression(styleAttr.initializer.expression)
        ) {
          for (const prop of styleAttr.initializer.expression.properties) {
            if (!ts.isPropertyAssignment(prop)) continue;
            const key = prop.name.getText(sf).replace(/['"]/g, '');
            if (key !== 'fontSize') continue;
            const px = parsePx(prop.initializer);
            if (px === null || px < 16) {
              const { line } = sf.getLineAndCharacterOfPosition(prop.getStart(sf));
              offenders.push({
                where: `${filePath}:${line + 1}`,
                tag,
                fontSize: prop.initializer.getText(sf),
              });
            }
          }
        }
      }
    }
    node.forEachChild(visit);
  };

  visit(sf);
  return offenders;
}

describe('iOS zoom & horizontal overflow hardening', () => {
  it('keeps static viewport zoomable and runs iOS script before main.tsx', () => {
    const meta = /<meta name="viewport" content="([^"]+)"/.exec(INDEX_HTML);
    expect(meta?.[1]).toBe(BASE_VIEWPORT);
    expect(INDEX_HTML).not.toMatch(/user-scalable\s*=\s*(no|0)/i);
    expect(INDEX_HTML.indexOf(getViewportScript())).toBeLessThan(
      INDEX_HTML.indexOf('/src/main.tsx'),
    );
  });

  it('adds maximum-scale=1 on iPhone, iPhone PWA, and iPad (including desktop-mode iPadOS)', () => {
    expect(runViewportScript(UA.iphone, 5)).toBe(`${BASE_VIEWPORT}, maximum-scale=1`);
    expect(runViewportScript(UA.iphonePwa, 5)).toBe(`${BASE_VIEWPORT}, maximum-scale=1`);
    expect(runViewportScript(UA.ipadDesktop, 5)).toBe(`${BASE_VIEWPORT}, maximum-scale=1`);
    expect(runViewportScript(UA.ipadLegacy, 5)).toBe(`${BASE_VIEWPORT}, maximum-scale=1`);
    // Idempotent if viewport already contains maximum-scale=1
    expect(runViewportScript(UA.iphone, 5, `${BASE_VIEWPORT}, maximum-scale=1`)).toBe(
      `${BASE_VIEWPORT}, maximum-scale=1`,
    );
  });

  it('leaves Android and desktop browsers untouched', () => {
    expect(runViewportScript(UA.android, 5)).toBe(BASE_VIEWPORT);
    expect(runViewportScript(UA.mac, 0)).toBe(BASE_VIEWPORT);
    expect(runViewportScript(UA.windows, 0)).toBe(BASE_VIEWPORT);
  });

  it('has no inline style fontSize < 16px on input, select, or textarea in apps/web/src', () => {
    const files = listTsxFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.flatMap((file) =>
      scanInlineSmallFontSizes(file, readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('protects against horizontal page overflow and iOS auto-zoom in app.css', () => {
    expect(APP_CSS).toMatch(/html\s*\{[^}]*touch-action:\s*manipulation;/s);
    expect(APP_CSS).toMatch(/html\s*\{[^}]*overflow-x:\s*clip;/s);
    expect(APP_CSS).toMatch(/body\s*\{[^}]*overflow-x:\s*clip;/s);
    expect(APP_CSS).toMatch(
      /@media\s*\(max-width:\s*820px\),\s*\(pointer:\s*coarse\)\s*\{[^}]*font-size:\s*16px;/s,
    );
    // Intentional horizontal table scroll remains intact
    expect(APP_CSS).toMatch(/\.table-wrap\s*\{[^}]*overflow-x:\s*auto;/s);
    expect(APP_CSS).toMatch(/\.table-wrap\s*\{[^}]*max-width:\s*100%;/s);
    // Mobile workspace grid constrains tracks to minmax(0, 1fr) so wide tables cannot expand the page
    expect(APP_CSS).toMatch(
      /@media\s*\(max-width:\s*820px\)\s*\{[\s\S]*\.workspace[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\);/,
    );
  });
});

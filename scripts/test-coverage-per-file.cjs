'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const sourceRoot = path.join(root, 'src');
const coverageFile = path.join(root, 'coverage', 'coverage-final.json');
const threshold = 95;

function findProductionFiles(directory) {
  const result = [];

  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, item.name);

    if (item.isDirectory()) {
      result.push(...findProductionFiles(fullPath));
      continue;
    }

    if (!item.isFile() || !item.name.endsWith('.ts')) {
      continue;
    }

    const relative = path.relative(sourceRoot, fullPath).replace(/\\/g, '/');

    if (
      relative.endsWith('.spec.ts') ||
      relative.endsWith('.d.ts') ||
      relative.endsWith('.generated.ts') ||
      relative === 'app/app.config.ts' ||
      relative === 'app/app.routes.ts' ||
      relative.startsWith('environments/')
    ) {
      continue;
    }

    result.push(fullPath);
  }

  return result;
}

function percentage(values) {
  if (values.length === 0) return 100;

  const covered = values.filter((value) => Number(value) > 0).length;
  return (covered / values.length) * 100;
}

function calculateMetrics(entry) {
  const statements = entry.s || {};
  const functions = entry.f || {};
  const branches = entry.b || {};
  const statementMap = entry.statementMap || {};

  const statementValues = Object.keys(statementMap).map(
    (id) => statements[id] ?? 0
  );

  const functionValues = Object.values(functions);

  const branchValues = Object.values(branches).flatMap(
    (values) => Array.isArray(values) ? values : []
  );

  // Istanbul line coverage: a line is covered only when
  // every instrumented statement on that line is covered.
  const lineCounts = new Map();

  for (const [id, statement] of Object.entries(statementMap)) {
    const line = statement.start.line;
    const count = Number(statements[id] ?? 0);

    if (!lineCounts.has(line)) {
      lineCounts.set(line, count);
    } else {
      lineCounts.set(line, Math.min(lineCounts.get(line), count));
    }
  }

  const lineValues = [...lineCounts.values()];

  return {
    statements: percentage(statementValues),
    branches: percentage(branchValues),
    functions: percentage(functionValues),
    lines: percentage(lineValues),
  };
}

function printMetrics(file, metrics, status) {
  const name = path.relative(root, file).replace(/\\/g, '/');

  console.log(
    `${name.padEnd(48)} ` +
    `${metrics.statements.toFixed(2).padStart(7)} ` +
    `${metrics.branches.toFixed(2).padStart(7)} ` +
    `${metrics.functions.toFixed(2).padStart(7)} ` +
    `${metrics.lines.toFixed(2).padStart(7)}  ${status}`
  );
}

let finalExitCode = 1;

try {
  if (!fs.existsSync(sourceRoot)) {
    throw new Error('src directory was not found.');
  }

  const jestCli = path.join(root, 'node_modules', 'jest', 'bin', 'jest.js');

  if (!fs.existsSync(jestCli)) {
    throw new Error('Local Jest executable was not found. Run npm install first.');
  }

  console.log('\nRunning Angular Jest coverage...\n');

  const testResult = spawnSync(
    process.execPath,
    [jestCli, '--coverage', '--runInBand'],
    { cwd: root, stdio: 'inherit' }
  );

  if (testResult.error) throw testResult.error;

  if (testResult.status !== 0) {
    finalExitCode = testResult.status || 1;
    console.error('\nJest tests failed. Per-file check was not run.');
    process.exitCode = finalExitCode;
  } else {
    if (!fs.existsSync(coverageFile)) {
      throw new Error(
        'coverage-final.json was not generated. Check Jest JSON reporter configuration.'
      );
    }

    const coverage = JSON.parse(fs.readFileSync(coverageFile, 'utf8'));

    const coverageByPath = new Map(
      Object.entries(coverage).map(([file, entry]) => [
        path.resolve(file).toLowerCase(),
        entry,
      ])
    );

    const productionFiles = findProductionFiles(sourceRoot)
      .sort((a, b) => a.localeCompare(b));

    if (productionFiles.length === 0) {
      throw new Error('No eligible production TypeScript files were found.');
    }

    console.log('\nPER-FILE COVERAGE (minimum 95% for every metric)\n');
    console.log(
      `${'File'.padEnd(48)} ${'Stmts'.padStart(7)} ` +
      `${'Branch'.padStart(7)} ${'Funcs'.padStart(7)} ` +
      `${'Lines'.padStart(7)}  Status`
    );
    console.log('-'.repeat(100));

    const failures = [];

    for (const file of productionFiles) {
      const entry = coverageByPath.get(path.resolve(file).toLowerCase());

      if (!entry) {
        const missing = {
          statements: 0,
          branches: 0,
          functions: 0,
          lines: 0,
        };

        printMetrics(file, missing, 'MISSING FROM COVERAGE');
        failures.push({ file, missing: true });
        continue;
      }

      const metrics = calculateMetrics(entry);

      const passed = Object.values(metrics).every(
        (value) => value + Number.EPSILON >= threshold
      );

      printMetrics(file, metrics, passed ? 'PASS' : 'FAIL');

      if (!passed) {
        failures.push({ file, metrics });
      }
    }

    console.log('-'.repeat(100));
    console.log(`Production TypeScript files checked: ${productionFiles.length}`);
    console.log(`Files meeting all four thresholds: ${productionFiles.length - failures.length}`);
    console.log(`Files below threshold or missing: ${failures.length}`);

    if (failures.length > 0) {
      console.error('\nPER-FILE COVERAGE REQUIREMENT FAILED.');

      for (const failure of failures) {
        console.error(
          path.relative(root, failure.file),
          failure.missing ? 'is missing from coverage.' : failure.metrics
        );
      }

      finalExitCode = 1;
    } else {
      console.log('\nSUCCESS: Every eligible production TypeScript file meets 95% in all four metrics.');
      finalExitCode = 0;
    }
  }
} catch (error) {
  console.error('\nCoverage verification failed:', error.message);
  finalExitCode = 1;
} finally {
  // Intermediate JSON is used only by this checker.
  if (fs.existsSync(coverageFile)) {
    fs.rmSync(coverageFile, { force: true });
  }
}

process.exitCode = finalExitCode;
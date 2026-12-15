/**
 * @license
 * Copyright Google LLC All Rights Reserved.
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://angular.dev/license
 */

// The compiler is needed as tests are in JIT.
/* eslint-disable import/no-unassigned-import */
import '@angular/compiler';
/* eslint-enable import/no-unassigned-import */

import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CommonEngine } from '@angular/ssr/node';

describe('CommonEngine prerendered pages', () => {
  const initialCwd = process.cwd();
  const prerendered = '<html><body ng-server-context="ssg">prerendered</body></html>';
  let root: string;
  let engine: CommonEngine;

  beforeEach(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'common-engine-')));
    await mkdir(join(root, 'browser/about'), { recursive: true });
    await mkdir(join(root, 'browser/plain'), { recursive: true });
    await writeFile(join(root, 'browser/index.html'), '<html><body></body></html>');
    await writeFile(join(root, 'browser/about/index.html'), prerendered);
    await writeFile(join(root, 'browser/plain/index.html'), '<html><body>plain</body></html>');
    engine = new CommonEngine({
      allowedHosts: ['localhost'],
      bootstrap: () => Promise.reject(new Error('rendered by the application')),
    });
  });

  afterEach(async () => {
    process.chdir(initialCwd);
    await rm(root, { recursive: true, force: true });
  });

  function render(publicPath: string, pathname: string): Promise<string> {
    return engine.render({
      url: `http://localhost${pathname}`,
      documentFilePath: join(root, 'browser/index.html'),
      publicPath,
    });
  }

  it('are served from an absolute publicPath, also from the cache', async () => {
    expect(await render(join(root, 'browser'), '/about')).toBe(prerendered);
    expect(await render(join(root, 'browser'), '/about')).toBe(prerendered);
  });

  it('are served from a publicPath that is the working directory', async () => {
    process.chdir(join(root, 'browser'));

    expect(await render('.', '/about')).toBe(prerendered);
  });

  it('are not served without the prerender marker', async () => {
    await expectAsync(render(join(root, 'browser'), '/plain')).toBeRejectedWithError(
      'rendered by the application',
    );
  });
});

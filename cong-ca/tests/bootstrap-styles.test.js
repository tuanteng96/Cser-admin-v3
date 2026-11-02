// @vitest-environment node
import { createRequire } from 'node:module'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test, vi } from 'vitest'

const require = createRequire(import.meta.url)
const postcss = require('postcss')
const sass = require('sass-embedded')
const bootstrapStyles = require('../scripts/bootstrap-styles.cjs')

test('reuses compiled SCSS for Tailwind updates and invalidates imported SCSS without changing rule order', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'bootstrap-styles-'))
  const file = path.join(dir, 'bootstrap.scss')
  const theme = path.join(dir, '_theme.scss')
  const compile = vi.spyOn(sass, 'compileAsync')
  try {
    await writeFile(theme, '$color: #123456;')
    await writeFile(
      file,
      '@import "theme"; .bootstrap-sample { color: $color; display: flex; }'
    )
    const plugin = bootstrapStyles({ file })
    const render = css =>
      postcss([plugin]).process(css, { from: path.join(dir, 'tailwind.css') })
    await render('.ordinary-css { padding: 4px; }')
    expect(compile).not.toHaveBeenCalled()
    const first = await render(
      '.before { color: red; } @bootstrap-styles; .after { color: blue; }'
    )
    expect(compile).toHaveBeenCalledTimes(1)
    expect(first.css.indexOf('.before')).toBeLessThan(
      first.css.indexOf('.bootstrap-sample')
    )
    expect(first.css.indexOf('.bootstrap-sample')).toBeLessThan(
      first.css.indexOf('.after')
    )
    expect(first.css).toContain('color: #123456')
    expect(
      first.messages.some(
        message => message.type === 'dependency' && message.file === theme
      )
    ).toBe(true)

    await render('.new-tailwind-class { padding: 4px; } @bootstrap-styles;')
    expect(compile).toHaveBeenCalledTimes(1)

    await writeFile(theme, '$color: #abcdef;\n')
    const changed = await render('@bootstrap-styles;')
    expect(compile).toHaveBeenCalledTimes(2)
    expect(changed.css).toContain('color: #abcdef')
  } finally {
    compile.mockRestore()
    await rm(dir, { recursive: true, force: true })
  }
})
